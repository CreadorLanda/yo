package messages

import (
	"context"
	"testing"
)

// The chat list carries the peer's badge, so the app can draw it beside the
// name without fetching every profile.
func TestChatListCarriesPeerVerification(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)

	peerBadge := func() string {
		got, err := svc.repo.ChatForUser(ctx, chat, alice)
		if err != nil {
			t.Fatal(err)
		}
		return got.PeerVerification
	}

	if got := peerBadge(); got != "" {
		t.Fatalf("badge of an unverified peer = %q, want none", got)
	}
	if _, err := pool.Exec(ctx, `UPDATE users SET verification = 'brand' WHERE id = $1`, bob); err != nil {
		t.Fatal(err)
	}
	if got := peerBadge(); got != "brand" {
		t.Fatalf("badge of a brand peer = %q, want brand", got)
	}
	chats, err := svc.ListChats(ctx, alice, ListChatsOptions{})
	if err != nil {
		t.Fatal(err)
	}
	for _, c := range chats {
		if c.ID == chat && c.PeerVerification != "brand" {
			t.Fatalf("chat list badge = %q, want brand", c.PeerVerification)
		}
	}
}
