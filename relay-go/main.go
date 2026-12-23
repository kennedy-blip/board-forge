package main

import (
	"log"
	"net/http"
	"os"
)

func main() {
	token := os.Getenv("BOARD_FORGE_RELAY_TOKEN")
	origins := os.Getenv("BOARD_FORGE_ALLOWED_ORIGINS")
	if len(token) < 32 {
		log.Fatal("BOARD_FORGE_RELAY_TOKEN must contain at least 32 characters")
	}
	dsn := os.Getenv("BOARD_FORGE_DB")
	if dsn == "" {
		dsn = "board-forge-relay.db"
	}
	store, err := NewStore(dsn)
	if err != nil {
		log.Fatal("relay database initialization failed")
	}
	defer store.Close()
	relay, err := NewRelay(store, token, origins)
	if err != nil {
		log.Fatal("relay configuration is invalid")
	}
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = ":8080"
	}
	server := &http.Server{Addr: addr, Handler: relay.Handler(), ReadHeaderTimeout: 5_000_000_000}
	log.Fatal(server.ListenAndServe())
}
