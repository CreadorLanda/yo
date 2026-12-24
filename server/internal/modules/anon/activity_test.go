package anon

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// feed is an activity tab that only remembers.
type feed struct{ items []activityfeed.Item }

func (f *feed) Record(_ context.Context, items ...activityfeed.Item) {
	f.items = append(f.items, items...)
}

func (f *feed) of(kind activityfeed.Kind) []activityfeed.Item {
	var out []activityfeed.Item
	for _, it := range f.items {
		if it.Kind == kind {
			out = append(out, it)
		}
	}
	return out
}

// An invitation stays in the activity tab, and says who invited to nobody; a
// message is not an entry.
func TestInviteIsAnEntryWithoutAName(t *testing.T) {
	h := newHarness(t)
	f := &feed{}
	h.svc.WithActivity(f)
	ctx := context.Background()
	admin, friend := createUser(t, h.pool, "admin"), createUser(t, h.pool, "friend")
	g, err := h.svc.CreateGroup(ctx, admin.id, CreateGroupRequest{Title: "Turma", Anonymous: true})
	if err != nil {
		t.Fatal(err)
	}
	if err := h.svc.Invite(ctx, g.ID, admin.id, []uuid.UUID{friend.id}); err != nil {
		t.Fatal(err)
	}
	if len(f.items) != 1 {
		t.Fatalf("entries = %+v", f.items)
	}
	it := f.items[0]
	if it.Kind != activityfeed.AnonInvite || it.UserID != friend.id || *it.ConversationID != g.ID || it.Preview != "Turma" {
		t.Fatalf("entry = %+v", it)
	}
	if it.ActorID != nil {
		t.Fatal("the entry names whoever invited")
	}
	if it.Push == nil || it.Push.Data["type"] != "anon.invite" {
		t.Fatalf("push = %+v", it.Push)
	}
	assertHidden(t, "invitation entry", mustJSON(t, it), admin)

	if _, err := h.svc.Accept(ctx, g.ID, friend.id, true); err != nil {
		t.Fatal(err)
	}
	h.svc.notify(ctx, friend.id, "Turma", "message", g.ID)
	if len(f.items) != 1 {
		t.Fatalf("a message became an entry: %+v", f.items)
	}
}
