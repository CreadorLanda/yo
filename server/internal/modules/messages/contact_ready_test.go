package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// ContactReady (calls.Contacts) blocks pending direct contact requests only (#506).
func TestContactReadyPendingDirect(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	repo := NewRepository(pool, "")

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}

	ready, err := repo.ContactReady(ctx, chat.ID)
	if err != nil {
		t.Fatal(err)
	}
	if ready {
		t.Fatal("pending contact request ready for calls")
	}

	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	ready, err = repo.ContactReady(ctx, chat.ID)
	if err != nil {
		t.Fatal(err)
	}
	if !ready {
		t.Fatal("accepted contact not ready for calls")
	}

	// groups are never blocked by contact readiness
	var groupID uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, title, created_by, status) VALUES ('group','g',$1,'active') RETURNING id`, alice).Scan(&groupID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1,$2)`, groupID, alice); err != nil {
		t.Fatal(err)
	}
	ready, err = repo.ContactReady(ctx, groupID)
	if err != nil {
		t.Fatal(err)
	}
	if !ready {
		t.Fatal("group blocked by contact readiness")
	}
}
