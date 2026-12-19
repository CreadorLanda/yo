package messages

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// A retry after a lost response must not write the message twice.
func TestSendMessageWithSameClientMsgIDStoresOnce(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	req := SendMessageRequest{Content: testDirectEnvelope("once"), ClientMsgID: "tmp_abc"}
	first, err := svc.SendMessage(ctx, chat.ID, alice, req)
	if err != nil {
		t.Fatalf("first send: %v", err)
	}
	second, err := svc.SendMessage(ctx, chat.ID, alice, req)
	if err != nil {
		t.Fatalf("retry: %v", err)
	}
	if first.ID != second.ID {
		t.Fatalf("retry wrote a new message: %d then %d", first.ID, second.ID)
	}
	var n int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM messages WHERE chat_id = $1`, chat.ID).Scan(&n); err != nil {
		t.Fatal(err)
	}
	if n != 1 {
		t.Fatalf("%d rows for one message", n)
	}

	// The same id from another sender, or a message without one, is a new message.
	if _, err := svc.SendMessage(ctx, chat.ID, bob, req); err != nil {
		t.Fatalf("other sender with the same id: %v", err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("no id")}); err != nil {
		t.Fatalf("send without id: %v", err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("no id")}); err != nil {
		t.Fatalf("second send without id: %v", err)
	}
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM messages WHERE chat_id = $1`, chat.ID).Scan(&n); err != nil {
		t.Fatal(err)
	}
	if n != 4 {
		t.Fatalf("%d rows, want 4", n)
	}
}

func TestSendMessageRejectsOversizedClientMsgID(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}
	_, err = svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("x"), ClientMsgID: strings.Repeat("a", 65)})
	if !errors.Is(err, ErrInvalidClientMsgID) {
		t.Fatalf("oversized id: %v, want ErrInvalidClientMsgID", err)
	}
}
