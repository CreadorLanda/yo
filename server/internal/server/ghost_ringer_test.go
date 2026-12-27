package server

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/messages"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func TestGhostParticipantDoesNotReceiveIncomingCall(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set")
	}
	ctx := context.Background()
	pool, err := postgres.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)

	mk := func(ghost bool) uuid.UUID {
		t.Helper()
		var id uuid.UUID
		if err := pool.QueryRow(ctx, `
			INSERT INTO users (phone_hash, username, display_name, ghost_mode, ghost_mode_expires_at)
			VALUES (gen_random_bytes(32), $1, 'Test', $2, CASE WHEN $2 THEN NOW() + interval '1 hour' ELSE NULL END)
			RETURNING id
		`, "ghost_"+uuid.NewString()[:8], ghost).Scan(&id); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
		return id
	}
	caller := mk(false)
	ghost := mk(true)
	visible := mk(false)

	var chatID uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, created_by, status) VALUES ('group', $1, 'active') RETURNING id`, caller).Scan(&chatID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM chats WHERE id = $1`, chatID) })
	for _, u := range []uuid.UUID{caller, ghost, visible} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chatID, u); err != nil {
			t.Fatal(err)
		}
	}

	ringer := callRinger{repo: messages.NewRepository(pool, "")}
	got, err := ringer.ringTargets(ctx, chatID, caller)
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range got {
		if id == ghost {
			t.Fatal("a participant in ghost mode was selected to receive call.incoming")
		}
		if id == caller {
			t.Fatal("the caller was selected to receive their own call.incoming")
		}
	}
	found := false
	for _, id := range got {
		if id == visible {
			found = true
		}
	}
	if !found {
		t.Fatal("the visible participant was not selected to receive call.incoming")
	}

	invited, err := messages.NewRepository(pool, "").NonGhostIDs(ctx, []uuid.UUID{ghost, visible})
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range invited {
		if id == ghost {
			t.Fatal("RingUsers would still reach a ghost invitee")
		}
	}
}
