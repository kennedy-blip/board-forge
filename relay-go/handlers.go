package main

import (
	"bytes"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var (
	workspacePattern = regexp.MustCompile(`^[a-f0-9-]{36}$`)
	uuidPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
)

type Relay struct {
	store   *Store
	token   string
	origins map[string]bool
}

type incomingOperation struct {
	OperationID string `json:"operationId"`
	Payload     string `json:"payload"`
}
type operationsRequest struct {
	Operations []incomingOperation `json:"operations"`
}
type acceptedOperation struct {
	OperationID string `json:"operationId"`
	Status      string `json:"status"`
}
type rejectedOperation struct {
	OperationID string `json:"operationId"`
	Reason      string `json:"reason"`
}

func NewRelay(store *Store, token, allowedOrigins string) (*Relay, error) {
	if store == nil || len(token) < 32 { return nil, errors.New("RELAY_CONFIGURATION_INVALID") }
	origins := make(map[string]bool)
	for _, origin := range strings.Split(allowedOrigins, ",") {
		origin = strings.TrimSpace(origin)
		if origin == "" { continue }
		if origin == "*" { return nil, errors.New("CORS_WILDCARD_FORBIDDEN") }
		origins[origin] = true
	}
	return &Relay{store: store, token: token, origins: origins}, nil
}

func (r *Relay) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", r.health)
	mux.HandleFunc("POST /v1/{resource}/{id}/operations", r.postOperations)
	mux.HandleFunc("GET /v1/{resource}/{id}/operations", r.getOperations)
	return r.cors(mux)
}

func (r *Relay) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status":"ok","service":"board-forge-relay"})
}

func (r *Relay) authenticate(request *http.Request) bool {
	header := request.Header.Get("Authorization")
	if !strings.HasPrefix(header, "Bearer ") { return false }
	presented := strings.TrimPrefix(header, "Bearer ")
	wantHash := sha256.Sum256([]byte(r.token))
	gotHash := sha256.Sum256([]byte(presented))
	return subtle.ConstantTimeCompare(wantHash[:], gotHash[:]) == 1
}

func validResource(resource string) bool {
	return resource == "library" || resource == "moves" || resource == "positions"
}
func validWorkspace(id string) bool { return workspacePattern.MatchString(id) }
func validUUID(id string) bool { return uuidPattern.MatchString(id) }

func (r *Relay) postOperations(w http.ResponseWriter, request *http.Request) {
	resource, workspace := request.PathValue("resource"), request.PathValue("id")
	if !validResource(resource) || !validWorkspace(workspace) { http.NotFound(w, request); return }
	if !r.authenticate(request) { writeError(w, http.StatusUnauthorized, "UNAUTHORIZED"); return }
	request.Body = http.MaxBytesReader(w, request.Body, 8<<20)
	decoder := json.NewDecoder(request.Body)
	decoder.DisallowUnknownFields()
	var body operationsRequest
	if err := decoder.Decode(&body); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) { writeError(w, http.StatusRequestEntityTooLarge, "BODY_LIMIT"); return }
		writeError(w, http.StatusBadRequest, "JSON_INVALID"); return
	}
	if err := decoder.Decode(new(any)); !errors.Is(err, io.EOF) { writeError(w, http.StatusBadRequest, "JSON_TRAILING_DATA"); return }
	if len(body.Operations) == 0 { writeError(w, http.StatusBadRequest, "OPERATIONS_EMPTY"); return }
	if len(body.Operations) > 500 { writeError(w, http.StatusRequestEntityTooLarge, "BATCH_LIMIT"); return }
	accepted := make([]acceptedOperation,0,len(body.Operations))
	rejected := make([]rejectedOperation,0)
	for _, operation := range body.Operations {
		if !validUUID(operation.OperationID) { writeError(w,http.StatusBadRequest,"OPERATION_ID_INVALID");return }
		if len([]byte(operation.Payload)) > 256*1024 { writeError(w,http.StatusRequestEntityTooLarge,"PAYLOAD_LIMIT");return }
		status,err:=r.store.SaveOperation(request.Context(),resource,workspace,operation.OperationID,operation.Payload,time.Now().UnixMilli())
		if err!=nil {
			if err.Error()=="OPERATION_ID_PAYLOAD_CONFLICT" { rejected=append(rejected,rejectedOperation{operation.OperationID,"OPERATION_ID_PAYLOAD_CONFLICT"});continue }
			writeError(w,http.StatusInternalServerError,"STORE_FAILURE");return
		}
		accepted=append(accepted,acceptedOperation{operation.OperationID,status})
	}
	writeJSON(w,http.StatusOK,map[string]any{"accepted":accepted,"rejected":rejected})
}

func (r *Relay) getOperations(w http.ResponseWriter, request *http.Request) {
	resource,workspace:=request.PathValue("resource"),request.PathValue("id")
	if !validResource(resource)||!validWorkspace(workspace){http.NotFound(w,request);return}
	if !r.authenticate(request){writeError(w,http.StatusUnauthorized,"UNAUTHORIZED");return}
	after:=int64(0)
	if raw:=request.URL.Query().Get("after");raw!=""{value,err:=strconv.ParseInt(raw,10,64);if err!=nil||value<0{writeError(w,http.StatusBadRequest,"CURSOR_INVALID");return};after=value}
	limit:=100
	if raw:=request.URL.Query().Get("limit");raw!=""{value,err:=strconv.Atoi(raw);if err!=nil||value<1||value>500{writeError(w,http.StatusBadRequest,"LIMIT_INVALID");return};limit=value}
	operations,err:=r.store.ListOperations(request.Context(),resource,workspace,after,limit)
	if err!=nil{writeError(w,http.StatusInternalServerError,"STORE_FAILURE");return}
	writeJSON(w,http.StatusOK,map[string]any{"operations":operations})
}

func (r *Relay) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter,request *http.Request){
		origin:=request.Header.Get("Origin")
		if origin!=""{
			if !r.origins[origin]{http.Error(w,"CORS_ORIGIN_REJECTED",http.StatusForbidden);return}
			w.Header().Set("Access-Control-Allow-Origin",origin)
			w.Header().Add("Vary","Origin")
			if request.Method=="OPTIONS"{
				w.Header().Set("Access-Control-Allow-Methods","GET, POST, OPTIONS")
				w.Header().Set("Access-Control-Allow-Headers","Authorization, Content-Type")
				w.Header().Set("Access-Control-Max-Age","600")
				w.WriteHeader(http.StatusNoContent);return
			}
		}
		next.ServeHTTP(w,request)
	})
}

func writeJSON(w http.ResponseWriter,status int,value any){
	var buffer bytes.Buffer
	if err:=json.NewEncoder(&buffer).Encode(value);err!=nil{http.Error(w,"JSON_ENCODING_FAILED",http.StatusInternalServerError);return}
	w.Header().Set("Content-Type","application/json; charset=utf-8")
	w.WriteHeader(status);_,_=w.Write(buffer.Bytes())
}
func writeError(w http.ResponseWriter,status int,code string){writeJSON(w,status,map[string]string{"error":code})}
