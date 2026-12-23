package main

import (
	"context"
	"fmt"
	"sync"
	"testing"
)

func testStore(t *testing.T) *Store {
	t.Helper()
	dsn:=fmt.Sprintf("file:%s?mode=memory&cache=shared",t.Name())
	store,err:=NewStore(dsn);if err!=nil{t.Fatal(err)}
	t.Cleanup(func(){_ = store.Close()})
	return store
}

func TestStoreIdempotencyAndPayloadConflict(t *testing.T){
	store:=testStore(t);ctx:=context.Background()
	status,err:=store.SaveOperation(ctx,"library","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","11111111-1111-1111-1111-111111111111","ciphertext",1)
	if err!=nil||status!="stored"{t.Fatalf("first write: %s %v",status,err)}
	status,err=store.SaveOperation(ctx,"library","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","11111111-1111-1111-1111-111111111111","ciphertext",2)
	if err!=nil||status!="duplicate"{t.Fatalf("duplicate write: %s %v",status,err)}
	_,err=store.SaveOperation(ctx,"library","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","11111111-1111-1111-1111-111111111111","different",3)
	if err==nil||err.Error()!="OPERATION_ID_PAYLOAD_CONFLICT"{t.Fatalf("expected payload conflict, got %v",err)}
}

func TestStoreWorkspaceAndResourceIsolation(t *testing.T){
	store:=testStore(t);ctx:=context.Background()
	_,_ = store.SaveOperation(ctx,"library","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","11111111-1111-1111-1111-111111111111","one",1)
	_,_ = store.SaveOperation(ctx,"moves","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","22222222-2222-2222-2222-222222222222","two",2)
	other,err:=store.ListOperations(ctx,"library","bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",0,100)
	if err!=nil||len(other)!=0{t.Fatalf("workspace isolation failed: %#v %v",other,err)}
	moves,err:=store.ListOperations(ctx,"moves","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",0,100)
	if err!=nil||len(moves)!=1||moves[0].Seq!=1{t.Fatalf("resource sequence failed: %#v %v",moves,err)}
}

func TestStoreConcurrentWritesHaveOrderedUniqueCursors(t *testing.T){
	store:=testStore(t);ctx:=context.Background();const count=24
	var wg sync.WaitGroup;errs:=make(chan error,count)
	for i:=0;i<count;i++{wg.Add(1);go func(i int){defer wg.Done();id:=fmt.Sprintf("%08x-1111-1111-1111-%012x",i+1,i+1);_,err:=store.SaveOperation(ctx,"positions","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",id,fmt.Sprintf("payload-%d",i),int64(i));errs<-err}(i)}
	wg.Wait();close(errs);for err:=range errs{if err!=nil{t.Fatal(err)}}
	rows,err:=store.ListOperations(ctx,"positions","aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",0,500)
	if err!=nil||len(rows)!=count{t.Fatalf("expected %d rows, got %d (%v)",count,len(rows),err)}
	for i,row:=range rows{if row.Seq!=int64(i+1){t.Fatalf("cursor %d at row %d",row.Seq,i)}}
}
