package messages

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestCanSeePresence(t *testing.T) {
	show := presenceFacts{Visibility: "everyone"}
	contacts := presenceFacts{Visibility: "contacts"}
	hide := presenceFacts{Visibility: "nobody"}
	ghost := presenceFacts{Visibility: "everyone", Ghost: true}
	cases := []struct {
		name            string
		viewer, subject presenceFacts
		want            bool
	}{
		{"both show", show, show, true},
		{"contacts setting counts for someone in a conversation", show, contacts, true},
		{"subject hides", show, hide, false},
		{"viewer hides: you do not see what you do not share", hide, show, false},
		{"subject in ghost mode", show, ghost, false},
		{"viewer in ghost mode", ghost, show, false},
	}
	for _, c := range cases {
		if got := canSeePresence(c.viewer, c.subject); got != c.want {
			t.Errorf("%s: %v, want %v", c.name, got, c.want)
		}
	}
}

type onlineSet map[uuid.UUID]bool

func (o onlineSet) PublishJSON([]uuid.UUID, string, string, any) {}
func (o onlineSet) Online(id uuid.UUID) bool                     { return o[id] }

func TestChatListShowsPresenceOnlyWhereAllowed(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "carol_"+uuid.NewString()[:8])
	for _, peer := range []uuid.UUID{bob, carol} {
		chat, err := svc.CreateDirectChat(ctx, alice, peer)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := svc.AcceptChat(ctx, chat.ID, peer); err != nil {
			t.Fatal(err)
		}
	}
	seen := time.Now().UTC().Add(-3 * time.Hour).Truncate(time.Second)
	if err := svc.repo.TouchLastSeen(ctx, bob, seen); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE users SET last_seen_visibility = 'nobody' WHERE id = $1`, carol); err != nil {
		t.Fatal(err)
	}
	svc.hub = onlineSet{}

	find := func(peer uuid.UUID) Chat {
		chats, err := svc.ListChats(ctx, alice, ListChatsOptions{})
		if err != nil {
			t.Fatal(err)
		}
		for _, c := range chats {
			if c.PeerUserID != nil && *c.PeerUserID == peer {
				return c
			}
		}
		t.Fatal("chat not listed")
		return Chat{}
	}

	b := find(bob)
	if b.PeerOnline == nil || *b.PeerOnline || b.PeerLastSeenAt == nil || !b.PeerLastSeenAt.Equal(seen) {
		t.Fatalf("offline bob: online=%v lastSeen=%v", b.PeerOnline, b.PeerLastSeenAt)
	}
	if c := find(carol); c.PeerOnline != nil || c.PeerLastSeenAt != nil {
		t.Fatalf("carol hides her presence but it was sent: %v %v", c.PeerOnline, c.PeerLastSeenAt)
	}

	svc.hub = onlineSet{bob: true}
	if b := find(bob); b.PeerOnline == nil || !*b.PeerOnline || b.PeerLastSeenAt != nil {
		t.Fatalf("online bob: online=%v lastSeen=%v", b.PeerOnline, b.PeerLastSeenAt)
	}

	// If alice hides hers, she sees nobody's.
	if _, err := pool.Exec(ctx, `UPDATE users SET last_seen_visibility = 'nobody' WHERE id = $1`, alice); err != nil {
		t.Fatal(err)
	}
	if b := find(bob); b.PeerOnline != nil || b.PeerLastSeenAt != nil {
		t.Fatalf("alice hides hers yet sees bob: %v %v", b.PeerOnline, b.PeerLastSeenAt)
	}
}
