package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	_ "modernc.org/sqlite"
)

type Operation struct {
	Seq         int64  `json:"seq"`
	OperationID string `json:"operationId"`
	Payload     string `json:"payload"`
}

type Store struct { db *sql.DB }

func NewStore(dsn string) (*Store, error) {
	db, err := sql.Open("sqlite", dsn)
	if err != nil { return nil, err }
	db.SetMaxOpenConns(1)
	if _, err = db.Exec("PRAGMA journal_mode=WAL"); err != nil { db.Close(); return nil, err }
	if _, err = db.Exec("PRAGMA busy_timeout=5000"); err != nil { db.Close(); return nil, err }
	if _, err = db.Exec("PRAGMA foreign_keys=ON"); err != nil { db.Close(); return nil, err }
	s := &Store{db: db}
	if err = s.initialize(context.Background()); err != nil { db.Close(); return nil, err }
	return s, nil
}

func (s *Store) initialize(ctx context.Context) error {
	_, err := s.db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS operations (
		resource TEXT NOT NULL,
		workspace_id TEXT NOT NULL,
		seq INTEGER NOT NULL,
		operation_id TEXT NOT NULL,
		payload TEXT NOT NULL,
		created_at_ms INTEGER NOT NULL,
		PRIMARY KEY(resource, workspace_id, seq),
		UNIQUE(resource, workspace_id, operation_id)
	)`)
	return err
}

func (s *Store) Close() error { return s.db.Close() }

func (s *Store) SaveOperation(ctx context.Context, resource, workspaceID, operationID, payload string, createdAt int64) (string, error) {
	conn, err := s.db.Conn(ctx)
	if err != nil { return "", err }
	defer conn.Close()
	if _, err = conn.ExecContext(ctx, "BEGIN IMMEDIATE"); err != nil { return "", err }
	committed := false
	defer func() { if !committed { _, _ = conn.ExecContext(context.Background(), "ROLLBACK") } }()

	var existing string
	err = conn.QueryRowContext(ctx, "SELECT payload FROM operations WHERE resource=? AND workspace_id=? AND operation_id=?", resource, workspaceID, operationID).Scan(&existing)
	if err == nil {
		if _, err = conn.ExecContext(ctx, "COMMIT"); err != nil { return "", err }
		committed = true
		if existing == payload { return "duplicate", nil }
		return "", errors.New("OPERATION_ID_PAYLOAD_CONFLICT")
	}
	if !errors.Is(err, sql.ErrNoRows) { return "", err }

	var seq int64
	if err = conn.QueryRowContext(ctx, "SELECT COALESCE(MAX(seq),0)+1 FROM operations WHERE resource=? AND workspace_id=?", resource, workspaceID).Scan(&seq); err != nil { return "", err }
	if _, err = conn.ExecContext(ctx, "INSERT INTO operations(resource,workspace_id,seq,operation_id,payload,created_at_ms) VALUES(?,?,?,?,?,?)", resource, workspaceID, seq, operationID, payload, createdAt); err != nil { return "", err }
	if _, err = conn.ExecContext(ctx, "COMMIT"); err != nil { return "", err }
	committed = true
	return "stored", nil
}

func (s *Store) ListOperations(ctx context.Context, resource, workspaceID string, after int64, limit int) ([]Operation, error) {
	rows, err := s.db.QueryContext(ctx, "SELECT seq,operation_id,payload FROM operations WHERE resource=? AND workspace_id=? AND seq>? ORDER BY seq ASC LIMIT ?", resource, workspaceID, after, limit)
	if err != nil { return nil, err }
	defer rows.Close()
	result := make([]Operation, 0, limit)
	for rows.Next() {
		var op Operation
		if err := rows.Scan(&op.Seq, &op.OperationID, &op.Payload); err != nil { return nil, err }
		result = append(result, op)
	}
	if err := rows.Err(); err != nil { return nil, fmt.Errorf("list operations: %w", err) }
	return result, nil
}
