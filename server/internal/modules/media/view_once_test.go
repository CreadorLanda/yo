package media

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// #498: the file of a view-once message closes to a recipient once they have
// used their view, per person in a group, and never to the sender.
func TestViewOnceMediaClosesAfterTheViewIsUsed(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping media access integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	sender := seedAccessUser(t, pool)
	alice := seedAccessUser(t, pool)
	bob := seedAccessUser(t, pool)
	repo := NewRepository(pool)

	chatID := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, created_by) VALUES ($1, 'group', $2)`, chatID, sender); err != nil {
		t.Fatal(err)
	}
	for _, u := range []uuid.UUID{sender, alice, bob} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chatID, u); err != nil {
			t.Fatal(err)
		}
	}
	mediaID := seedAccessMedia(t, ctx, pool, repo, sender)
	var messageID int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO messages (chat_id, sender_id, content, message_type, view_limit)
		VALUES ($1, $2, 'ciphertext', 'audio', 1) RETURNING id
	`, chatID, sender).Scan(&messageID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO chat_media_access (message_id, media_id) VALUES ($1, $2)`, messageID, mediaID); err != nil {
		t.Fatal(err)
	}
	can := func(u uuid.UUID, want bool, label string) {
		t.Helper()
		got, err := repo.CanRead(ctx, mediaID, u)
		if err != nil || got != want {
			t.Fatalf("CanRead %s = %v (err %v), want %v", label, got, err, want)
		}
	}

	can(alice, false, "recipient before opening")
	can(bob, false, "another recipient before opening")
	// Alice opens it: right after, the app still has to fetch the file.
	if _, err := pool.Exec(ctx, `INSERT INTO message_views (message_id, user_id, views) VALUES ($1, $2, 1)`, messageID, alice); err != nil {
		t.Fatal(err)
	}
	can(alice, true, "recipient seconds after opening")
	// Later, her view is spent and the file is closed to her only.
	if _, err := pool.Exec(ctx, `UPDATE message_views SET last_at = NOW() - interval '5 minutes' WHERE message_id = $1 AND user_id = $2`, messageID, alice); err != nil {
		t.Fatal(err)
	}
	can(alice, false, "recipient after the view is spent")
	can(bob, false, "another recipient, who has not opened it")
	can(sender, true, "sender")

	// A limit of two keeps it open after one view.
	if _, err := pool.Exec(ctx, `UPDATE messages SET view_limit = 2 WHERE id = $1`, messageID); err != nil {
		t.Fatal(err)
	}
	can(alice, true, "recipient with a view left")

	// A plain message is never affected.
	if _, err := pool.Exec(ctx, `UPDATE messages SET view_limit = NULL WHERE id = $1`, messageID); err != nil {
		t.Fatal(err)
	}
	can(alice, true, "unlimited message")
}
