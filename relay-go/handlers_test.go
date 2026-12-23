package main

import (
 "bytes"
 "encoding/json"
 "fmt"
 "net/http"
 "net/http/httptest"
 "strings"
 "testing"
)

const testToken="board-forge-test-token-0123456789abcdef"
const testWorkspace="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
const testOperation="11111111-1111-1111-1111-111111111111"

func testHandler(t *testing.T)(http.Handler,*Store){
 t.Helper()
 store,err:=NewStore(fmt.Sprintf("file:%s?mode=memory&cache=shared",t.Name()))
 if err!=nil{t.Fatal(err)}
 relay,err:=NewRelay(store,testToken,"https://study.example,https://another.example")
 if err!=nil{t.Fatal(err)}
 t.Cleanup(func(){_ = store.Close()})
 return relay.Handler(),store
}
func perform(handler http.Handler,method,path,token,origin string,body []byte)*httptest.ResponseRecorder{
 req:=httptest.NewRequest(method,path,bytes.NewReader(body))
 if token!=""{req.Header.Set("Authorization","Bearer "+token)}
 if origin!=""{req.Header.Set("Origin",origin)}
 rec:=httptest.NewRecorder();handler.ServeHTTP(rec,req);return rec
}
func TestHealthAndBearerAuthentication(t *testing.T){
 handler,_:=testHandler(t)
 health:=perform(handler,http.MethodGet,"/health","","",nil)
 if health.Code!=http.StatusOK||!strings.Contains(health.Body.String(),"board-forge-relay"){t.Fatalf("health: %d %s",health.Code,health.Body.String())}
 unauth:=perform(handler,http.MethodPost,"/v1/library/"+testWorkspace+"/operations","","",[]byte("{\"operations\":[]}"))
 if unauth.Code!=http.StatusUnauthorized{t.Fatalf("expected 401, got %d",unauth.Code)}
 wrong:=perform(handler,http.MethodGet,"/v1/library/"+testWorkspace+"/operations","wrong-token","",nil)
 if wrong.Code!=http.StatusUnauthorized{t.Fatalf("expected 401 for wrong token, got %d",wrong.Code)}
}
func TestPostDuplicateConflictAndCursorList(t *testing.T){
 handler,_:=testHandler(t);path:="/v1/library/"+testWorkspace+"/operations"
 body:=[]byte("{\"operations\":[{\"operationId\":\""+testOperation+"\",\"payload\":\"encrypted-envelope\"}]}")
 first:=perform(handler,http.MethodPost,path,testToken,"",body)
 if first.Code!=http.StatusOK||!strings.Contains(first.Body.String(),"\"status\":\"stored\""){t.Fatalf("store response: %d %s",first.Code,first.Body.String())}
 duplicate:=perform(handler,http.MethodPost,path,testToken,"",body)
 if duplicate.Code!=http.StatusOK||!strings.Contains(duplicate.Body.String(),"\"status\":\"duplicate\""){t.Fatalf("duplicate response: %d %s",duplicate.Code,duplicate.Body.String())}
 conflictBody:=[]byte("{\"operations\":[{\"operationId\":\""+testOperation+"\",\"payload\":\"different\"}]}")
 conflict:=perform(handler,http.MethodPost,path,testToken,"",conflictBody)
 if conflict.Code!=http.StatusOK||!strings.Contains(conflict.Body.String(),"OPERATION_ID_PAYLOAD_CONFLICT"){t.Fatalf("conflict response: %d %s",conflict.Code,conflict.Body.String())}
 listed:=perform(handler,http.MethodGet,path+"?after=0&limit=10",testToken,"",nil)
 if listed.Code!=http.StatusOK||!strings.Contains(listed.Body.String(),"\"seq\":1"){t.Fatalf("list response: %d %s",listed.Code,listed.Body.String())}
}
func TestRequestLimitsAndValidation(t *testing.T){
 handler,_:=testHandler(t);path:="/v1/library/"+testWorkspace+"/operations"
 tooLarge:=[]byte("{\"operations\":[{\"operationId\":\""+testOperation+"\",\"payload\":\""+strings.Repeat("x",256*1024+1)+"\"}]}")
 if rec:=perform(handler,http.MethodPost,path,testToken,"",tooLarge);rec.Code!=http.StatusRequestEntityTooLarge{t.Fatalf("payload limit status: %d",rec.Code)}
 invalid:=[]byte("{\"operations\":[{\"operationId\":\"UPPERCASE\",\"payload\":\"x\"}]}")
 if rec:=perform(handler,http.MethodPost,path,testToken,"",invalid);rec.Code!=http.StatusBadRequest{t.Fatalf("invalid UUID status: %d",rec.Code)}
 batch:=operationsRequest{Operations:make([]incomingOperation,501)}
 for i:=range batch.Operations{batch.Operations[i]=incomingOperation{OperationID:fmt.Sprintf("%08x-1111-1111-1111-%012x",i+1,i+1),Payload:"x"}}
 encoded,_:=json.Marshal(batch)
 if rec:=perform(handler,http.MethodPost,path,testToken,"",encoded);rec.Code!=http.StatusRequestEntityTooLarge{t.Fatalf("batch limit status: %d",rec.Code)}
}
func TestRestrictedCORSAndWrongMethod(t *testing.T){
 handler,_:=testHandler(t)
 allowed:=perform(handler,http.MethodGet,"/health","","https://study.example",nil)
 if allowed.Code!=http.StatusOK||allowed.Header().Get("Access-Control-Allow-Origin")!="https://study.example"{t.Fatalf("allowed CORS: %d %#v",allowed.Code,allowed.Header())}
 denied:=perform(handler,http.MethodGet,"/health","","https://evil.example",nil)
 if denied.Code!=http.StatusForbidden{t.Fatalf("expected denied CORS, got %d",denied.Code)}
 preflight:=perform(handler,http.MethodOptions,"/v1/library/"+testWorkspace+"/operations","","https://study.example",nil)
 if preflight.Code!=http.StatusNoContent||preflight.Header().Get("Access-Control-Allow-Origin")!="https://study.example"{t.Fatalf("preflight: %d",preflight.Code)}
 wrongMethod:=perform(handler,http.MethodPut,"/v1/library/"+testWorkspace+"/operations",testToken,"",nil)
 if wrongMethod.Code!=http.StatusMethodNotAllowed{t.Fatalf("wrong method: %d",wrongMethod.Code)}
}
func TestWorkspaceAndResourceValidation(t *testing.T){
 handler,_:=testHandler(t)
 invalid:=perform(handler,http.MethodGet,"/v1/admin/"+testWorkspace+"/operations",testToken,"",nil)
 if invalid.Code!=http.StatusNotFound{t.Fatalf("invalid resource: %d",invalid.Code)}
 invalidWorkspace:=perform(handler,http.MethodGet,"/v1/library/not-a-uuid/operations",testToken,"",nil)
 if invalidWorkspace.Code!=http.StatusNotFound{t.Fatalf("invalid workspace: %d",invalidWorkspace.Code)}
}
