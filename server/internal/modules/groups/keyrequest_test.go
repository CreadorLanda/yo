package groups

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
)

type recordedEvent struct {
	to        []uuid.UUID
	typ       string
	requester string
}

type recordingBroadcaster struct {
	mu     sync.Mutex
	events []recordedEvent
}

func (b *recordingBroadcaster) PublishJSON(ids []uuid.UUID, typ, _ string, payload any) {
	b.mu.Lock()
	defer b.mu.Unlock()
	req := ""
	if m, ok := payload.(map[string]string); ok {
		req = m["requester_id"]
	}
	b.events = append(b.events, recordedEvent{to: ids, typ: typ, requester: req})
}

// #584: a member who cannot open a sender's messages can ask that sender for
// the key. Only members ask, only members are asked, and one member cannot
// flood a sender.
func TestRequestSenderKeysTellsOnlyMemberSendersAndIsRateLimited(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := &recordingBroadcaster{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(rec)
	alice := createTestUser(t, pool, "kr_alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "kr_bob_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "kr_carol_"+uuid.NewString()[:8])
	outsider := createTestUser(t, pool, "kr_out_"+uuid.NewString()[:8])
	g, err := svc.Create(ctx, alice, CreateGroupRequest{Title: "keys", MemberIDs: []uuid.UUID{bob, carol}})
	if err != nil {
		t.Fatal(err)
	}

	rec.events = nil // making the group told its members; only the requests count here

	// Bob asks Alice, himself, an outsider and Carol: himself and the outsider are dropped.
	told, err := svc.RequestSenderKeys(ctx, g.ID, bob, []uuid.UUID{alice, bob, outsider, carol, alice})
	if err != nil {
		t.Fatal(err)
	}
	if told != 2 {
		t.Fatalf("told = %d, want 2 (alice and carol, once each)", told)
	}
	got := map[uuid.UUID]bool{}
	for _, e := range rec.events {
		if e.typ != "group.key_requested" || e.requester != bob.String() || len(e.to) != 1 {
			t.Fatalf("unexpected event %+v", e)
		}
		got[e.to[0]] = true
	}
	if !got[alice] || !got[carol] || len(got) != 2 {
		t.Fatalf("senders told = %v", got)
	}

	// Asking again straight away says nothing: it is a nudge, not a queue.
	if told, _ := svc.RequestSenderKeys(ctx, g.ID, bob, []uuid.UUID{alice}); told != 0 {
		t.Fatalf("repeat request told %d, want 0", told)
	}
	// Someone else asking the same sender is their own request.
	if told, _ := svc.RequestSenderKeys(ctx, g.ID, carol, []uuid.UUID{alice}); told != 1 {
		t.Fatalf("another member's request told %d, want 1", told)
	}

	// A non-member cannot use the group to nudge anyone.
	if _, err := svc.RequestSenderKeys(ctx, g.ID, outsider, []uuid.UUID{alice}); !errors.Is(err, ErrNotMember) {
		t.Fatalf("outsider request = %v, want ErrNotMember", err)
	}
}

func TestKeyRequestLimiterForgetsAfterTheInterval(t *testing.T) {
	var l keyRequestLimiter
	now := time.Now()
	if !l.allow("a", now) || l.allow("a", now.Add(KeyRequestEvery/2)) {
		t.Fatal("second request inside the interval must be refused")
	}
	if !l.allow("a", now.Add(KeyRequestEvery+time.Second)) {
		t.Fatal("a request after the interval must be allowed")
	}
	if !l.allow("b", now) {
		t.Fatal("a different key is independent")
	}
}

// The people a group is made with get it on their list at once: before this it
// only appeared when somebody wrote in it.
func TestCreateTellsEveryMember(t *testing.T) {
	pool := testDB(t)
	rec := &recordingBroadcaster{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(rec)
	alice := createTestUser(t, pool, "cr_alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "cr_bob_"+uuid.NewString()[:8])
	if _, err := svc.Create(context.Background(), alice, CreateGroupRequest{Title: "new", MemberIDs: []uuid.UUID{bob}}); err != nil {
		t.Fatal(err)
	}
	if len(rec.events) != 1 || rec.events[0].typ != "group.members.changed" {
		t.Fatalf("events = %+v, want one group.members.changed", rec.events)
	}
	told := map[uuid.UUID]bool{}
	for _, id := range rec.events[0].to {
		told[id] = true
	}
	if !told[alice] || !told[bob] {
		t.Fatalf("told %v, want both members", rec.events[0].to)
	}
}
