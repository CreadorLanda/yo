package users

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

// A private name is not found by strangers, and is by whoever has a chat with
// that person, until one blocks the other (#813).
func TestAPrivateProfileOpensForWhoeverTheyTalkTo(t *testing.T) {
	pool := ghostTestDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	hidden, friend, stranger := ghostTestUser(t, pool), ghostTestUser(t, pool), ghostTestUser(t, pool)
	off := false
	me, err := svc.Patch(ctx, hidden, PatchRequest{UsernamePublic: &off})
	if err != nil {
		t.Fatal(err)
	}
	var chat uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, created_by, status) VALUES ('direct', $1, 'pending') RETURNING id`, hidden).Scan(&chat); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM chats WHERE id = $1`, chat) })
	if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2), ($1, $3)`, chat, hidden, friend); err != nil {
		t.Fatal(err)
	}
	sees := func(who uuid.UUID) bool {
		_, err := svc.ByUsernamePublic(ctx, who, me.Username)
		if err != nil && !errors.Is(err, ErrNotFound) {
			t.Fatal(err)
		}
		return err == nil
	}
	if !sees(friend) || !sees(hidden) {
		t.Fatal("their profile is not found by whoever they write to, or by themselves")
	}
	if sees(stranger) {
		t.Fatal("a stranger found a private name")
	}
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, hidden, friend); err != nil {
		t.Fatal(err)
	}
	if sees(friend) {
		t.Fatal("found across a block")
	}
}

func TestChoosingANameEndsTheWaitForOne(t *testing.T) {
	pool := ghostTestDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	id := ghostTestUser(t, pool)
	if _, err := pool.Exec(ctx, `UPDATE users SET username_pending = TRUE, username = $2 WHERE id = $1`, id, "u"+uuid.NewString()[:8]); err != nil {
		t.Fatal(err)
	}
	bio := "hello"
	if u, err := svc.Patch(ctx, id, PatchRequest{Bio: &bio}); err != nil || !u.UsernamePending {
		t.Fatalf("a bio is not a name: %v", err)
	}
	same, err := svc.Me(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	if u, err := svc.Patch(ctx, id, PatchRequest{Username: &same.Username}); err != nil || !u.UsernamePending {
		t.Fatalf("the name of the server sent back is taken for a choice: %v", err)
	}
	name := "n" + uuid.NewString()[:8]
	if u, err := svc.Patch(ctx, id, PatchRequest{Username: &name}); err != nil || u.UsernamePending {
		t.Fatalf("still waiting for a name: %v", err)
	}
}
