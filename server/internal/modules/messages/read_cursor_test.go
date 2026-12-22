package messages

import (
	"context"
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
)

// Turning read receipts off hides that you read, not what you read: the chat
// must still stop counting as unread for you.
func TestReadingClearsUnreadWithReceiptsOffOrGhost(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	usersRepo := users.NewRepository(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)

	unread := func() int {
		t.Helper()
		c, err := svc.repo.ChatForUser(ctx, chat, alice)
		if err != nil {
			t.Fatal(err)
		}
		return c.UnreadCount
	}

	off := false
	if _, err := usersRepo.Patch(ctx, alice, users.PatchRequest{ReadReceipts: &off}); err != nil {
		t.Fatalf("patch: %v", err)
	}
	m := send(t, svc, chat, bob, "oi")
	if got := unread(); got != 1 {
		t.Fatalf("unread before reading = %d, want 1", got)
	}
	if err := svc.MarkRead(ctx, chat, alice, m.ID); err != nil {
		t.Fatalf("MarkRead: %v", err)
	}
	if got := unread(); got != 0 {
		t.Fatalf("unread after reading with receipts off = %d, want 0", got)
	}

	if _, err := pool.Exec(ctx, `UPDATE users SET ghost_mode = TRUE, ghost_mode_started_at = NOW(), ghost_mode_expires_at = NOW() + INTERVAL '1 hour' WHERE id = $1`, alice); err != nil {
		t.Fatal(err)
	}
	m2 := send(t, svc, chat, bob, "ainda aí?")
	if err := svc.MarkRead(ctx, chat, alice, m2.ID); err != nil {
		t.Fatalf("MarkRead in ghost mode: %v", err)
	}
	if got := unread(); got != 0 {
		t.Fatalf("unread after reading in ghost mode = %d, want 0", got)
	}
}
