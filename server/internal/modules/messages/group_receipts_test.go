package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// In a group the first reader must not turn the message blue for everyone:
// the counts have to say how many people it is for.
func TestGroupReceiptCountsSayHowManyItIsFor(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	repo := NewRepository(pool, "")

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "carol_"+uuid.NewString()[:8])
	bot := createTestUser(t, pool, "bot_"+uuid.NewString()[:8])
	if _, err := pool.Exec(ctx, `UPDATE users SET kind = 'bot' WHERE id = $1`, bot); err != nil {
		t.Fatal(err)
	}

	var chat uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, title, created_by, status) VALUES ('group','g',$1,'active') RETURNING id`, alice).Scan(&chat); err != nil {
		t.Fatal(err)
	}
	for _, u := range []uuid.UUID{alice, bob, carol, bot} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1,$2)`, chat, u); err != nil {
			t.Fatal(err)
		}
	}
	var msg int64
	if err := pool.QueryRow(ctx, `INSERT INTO messages (chat_id, sender_id, content, message_type) VALUES ($1,$2,'x','text') RETURNING id`, chat, alice).Scan(&msg); err != nil {
		t.Fatal(err)
	}

	counts := func() (int, int, int) {
		d, r, n, err := repo.ReceiptCounts(ctx, msg)
		if err != nil {
			t.Fatal(err)
		}
		return d, r, n
	}
	if d, r, n := counts(); d != 0 || r != 0 || n != 2 {
		t.Fatalf("fresh message: delivered=%d read=%d recipients=%d, want 0 0 2 (the bot is not a reader)", d, r, n)
	}
	if err := repo.UpsertReceipt(ctx, msg, bob, ReceiptRead); err != nil {
		t.Fatal(err)
	}
	if d, r, n := counts(); d != 1 || r != 1 || n != 2 {
		t.Fatalf("after bob read: delivered=%d read=%d recipients=%d, want 1 1 2", d, r, n)
	}
	if err := repo.UpsertReceipt(ctx, msg, carol, ReceiptDelivered); err != nil {
		t.Fatal(err)
	}
	if d, r, n := counts(); d != 2 || r != 1 || n != 2 {
		t.Fatalf("after carol received: delivered=%d read=%d recipients=%d, want 2 1 2", d, r, n)
	}

	// The history read reports the same numbers.
	page, err := repo.ListMessages(ctx, chat, alice, 10, 0, false)
	if err != nil || len(page) != 1 {
		t.Fatalf("list: %v %v", page, err)
	}
	if page[0].DeliveredTo != 2 || page[0].ReadBy != 1 || page[0].Recipients != 2 {
		t.Fatalf("history: %+v", page[0])
	}
}
