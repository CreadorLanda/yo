package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// An expired message goes even when it is someone's read mark and has a reply
// (#561). Before, that one row failed the sweep and nothing expired.
func TestSweepExpiredDeletesReadMarkAndRepliedMessages(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	repo := NewRepository(pool, "")
	alice := createTestUser(t, pool, "sweep_a_"+uuid.NewString()[:8])

	var chatID uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type) VALUES ('direct') RETURNING id`).Scan(&chatID); err != nil {
		t.Fatalf("chat: %v", err)
	}
	t.Cleanup(func() { pool.Exec(context.Background(), `DELETE FROM chats WHERE id = $1`, chatID) })

	var expired, kept int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO messages (chat_id, sender_id, content, expires_at)
		VALUES ($1, $2, 'gone', NOW() - INTERVAL '1 minute') RETURNING id`, chatID, alice).Scan(&expired); err != nil {
		t.Fatalf("expired message: %v", err)
	}
	if err := pool.QueryRow(ctx, `
		INSERT INTO messages (chat_id, sender_id, content, reply_to_id)
		VALUES ($1, $2, 'reply', $3) RETURNING id`, chatID, alice, expired).Scan(&kept); err != nil {
		t.Fatalf("reply: %v", err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, last_read_message_id) VALUES ($1, $2, $3)`,
		chatID, alice, expired); err != nil {
		t.Fatalf("participant: %v", err)
	}

	n, err := repo.SweepExpired(ctx)
	if err != nil {
		t.Fatalf("SweepExpired: %v", err)
	}
	if n < 1 {
		t.Fatalf("swept %d rows, want the expired one", n)
	}
	var left int
	pool.QueryRow(ctx, `SELECT COUNT(*) FROM messages WHERE id = $1`, expired).Scan(&left)
	if left != 0 {
		t.Fatal("the expired message is still there")
	}
	var replyTo *int64
	if err := pool.QueryRow(ctx, `SELECT reply_to_id FROM messages WHERE id = $1`, kept).Scan(&replyTo); err != nil || replyTo != nil {
		t.Fatalf("reply kept its pointer or vanished: %v %v", err, replyTo)
	}
	var mark int64
	if err := pool.QueryRow(ctx, `SELECT last_read_message_id FROM chat_participants WHERE chat_id = $1 AND user_id = $2`, chatID, alice).Scan(&mark); err != nil || mark != expired {
		t.Fatalf("read mark moved: %v %d, want %d", err, mark, expired)
	}
}
