package stories

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// liveEvents collects the realtime events a collab's people would get.
type liveEvents struct {
	mu   sync.Mutex
	sent map[uuid.UUID]int
}

func (l *liveEvents) PublishJSON(ids []uuid.UUID, typ, _ string, _ any) {
	if typ != CollabEventType {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, id := range ids {
		l.sent[id]++
	}
}

func (l *liveEvents) count(id uuid.UUID) int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.sent[id]
}

// expectOne waits for one recording and checks it holds exactly one entry,
// for `to`, of `kind`, by `actor`, about `collab`.
func expectOne(t *testing.T, rec *capture, kind activityfeed.Kind, to, actor, collab uuid.UUID, silent bool) activityfeed.Item {
	t.Helper()
	got := rec.wait(t)
	if len(got) != 1 {
		t.Fatalf("%s: %d entries, want 1: %+v", kind, len(got), got)
	}
	it := got[0]
	if it.Kind != kind || it.UserID != to || it.ActorID == nil || *it.ActorID != actor ||
		it.CollabID == nil || *it.CollabID != collab || it.Silent != silent {
		t.Fatalf("%s: got %+v (to %s, actor %s, silent %v)", kind, it, to, actor, silent)
	}
	return it
}

// Every change to a collaborative story tells the right people, never the
// person who made it, and pushes only what is worth a push (#654).
func TestCollabEventsReachTheRightPeople(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := newCapture()
	live := &liveEvents{sent: map[uuid.UUID]int{}}
	svc := NewService(NewRepository(pool), nil).WithActivity(rec).WithBroadcaster(live)
	c := castCollab(t, pool)

	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{Title: "Praia", CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	it := expectOne(t, rec, activityfeed.StoryCollabInvite, c.maker, c.owner, collab.ID, false)
	if it.Preview != "Praia" {
		t.Fatalf("invite preview = %q, want the collab's name", it.Preview)
	}

	acceptCollab(t, svc, collab.ID, c.maker)
	expectOne(t, rec, activityfeed.StoryCollabAccepted, c.owner, c.maker, collab.ID, false)
	// Accepting again tells nobody again.
	if _, err := svc.AcceptCollab(ctx, collab.ID, c.maker); err != nil {
		t.Fatalf("accept twice: %v", err)
	}

	// A part: the owner hears, the author does not.
	part, err := svc.Create(ctx, c.maker, CreateRequest{Kind: KindText, Caption: "oi", CollabID: &collab.ID})
	if err != nil {
		t.Fatalf("contribute: %v", err)
	}
	it = expectOne(t, rec, activityfeed.StoryCollabContribution, c.owner, c.maker, collab.ID, false)
	if it.StoryID == nil || *it.StoryID != part.ID {
		t.Fatalf("contribution story = %v, want %s", it.StoryID, part.ID)
	}
	// The owner's own part tells the maker, not the owner.
	if _, err := svc.Create(ctx, c.owner, CreateRequest{Kind: KindText, Caption: "eu", CollabID: &collab.ID}); err != nil {
		t.Fatalf("owner contributes: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabContribution, c.maker, c.owner, collab.ID, false)

	// fan is invited and declines: the owner sees it, quietly.
	if _, err := svc.AddCollabMembers(ctx, collab.ID, c.owner, []uuid.UUID{c.fan}); err != nil {
		t.Fatalf("invite fan: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabInvite, c.fan, c.owner, collab.ID, false)
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.fan, c.fan); err != nil {
		t.Fatalf("decline: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabDeclined, c.owner, c.fan, collab.ID, true)

	// maker leaves: the owner sees it, quietly.
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.maker, c.maker); err != nil {
		t.Fatalf("leave: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabLeft, c.owner, c.maker, collab.ID, true)

	// Removed by the owner: the person removed is told, with a push.
	second, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatalf("create second: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabInvite, c.maker, c.owner, second.ID, false)
	acceptCollab(t, svc, second.ID, c.maker)
	expectOne(t, rec, activityfeed.StoryCollabAccepted, c.owner, c.maker, second.ID, false)
	if err := svc.RemoveCollabMember(ctx, second.ID, c.owner, c.maker); err != nil {
		t.Fatalf("remove: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabRemoved, c.maker, c.owner, second.ID, false)

	// Ended: everyone who had accepted sees it, quietly; the owner is not told.
	third, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatalf("create third: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabInvite, c.maker, c.owner, third.ID, false)
	acceptCollab(t, svc, third.ID, c.maker)
	expectOne(t, rec, activityfeed.StoryCollabAccepted, c.owner, c.maker, third.ID, false)
	before := live.count(c.maker)
	if err := svc.DeleteCollab(ctx, third.ID, c.owner); err != nil {
		t.Fatalf("end: %v", err)
	}
	expectOne(t, rec, activityfeed.StoryCollabEnded, c.maker, c.owner, third.ID, true)

	// The open apps heard about the end too. The event goes out just after
	// the activity entry, from the same goroutine, so it is waited for.
	deadline := time.Now().Add(2 * time.Second)
	for live.count(c.maker) <= before {
		if time.Now().After(deadline) {
			t.Fatal("no realtime event for the end of the collab")
		}
		time.Sleep(10 * time.Millisecond)
	}
	if live.count(c.stranger) != 0 {
		t.Fatal("a stranger got a collab event")
	}
}

// Someone who accepted and has added nothing is reminded once before the
// story ends; the owner and anyone who added are not (#654).
func TestCollabEndingReminder(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := &pushRecorder{sent: map[uuid.UUID]map[string]string{}, done: make(chan struct{}, 8)}
	svc := NewService(NewRepository(pool), nil).WithNotifier(rec)
	c := castCollab(t, pool)

	// One hour: inside the two-hour lead.
	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{TTLHours: 1, CollaboratorIDs: []uuid.UUID{c.maker, c.fan}})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	acceptCollab(t, svc, collab.ID, c.maker)
	acceptCollab(t, svc, collab.ID, c.fan)
	if _, err := svc.Create(ctx, c.fan, CreateRequest{Kind: KindText, Caption: "já", CollabID: &collab.ID}); err != nil {
		t.Fatalf("fan contributes: %v", err)
	}

	rec.mu.Lock()
	rec.sent = map[uuid.UUID]map[string]string{}
	rec.mu.Unlock()
	if _, err := svc.RemindEndingCollabs(ctx); err != nil {
		t.Fatalf("remind: %v", err)
	}
	rec.mu.Lock()
	got := rec.sent[c.maker]
	_, ownerTold := rec.sent[c.owner]
	_, fanTold := rec.sent[c.fan]
	rec.mu.Unlock()
	if got["type"] != "story.collab_expiring" || got["collab_id"] != collab.ID.String() {
		t.Fatalf("maker reminder = %v", got)
	}
	if ownerTold || fanTold {
		t.Fatalf("reminded the owner (%v) or someone who added (%v)", ownerTold, fanTold)
	}

	// Once only.
	rec.mu.Lock()
	rec.sent = map[uuid.UUID]map[string]string{}
	rec.mu.Unlock()
	if _, err := svc.RemindEndingCollabs(ctx); err != nil {
		t.Fatalf("remind again: %v", err)
	}
	rec.mu.Lock()
	_, again := rec.sent[c.maker]
	rec.mu.Unlock()
	if again {
		t.Fatal("reminded twice")
	}
}

func TestCollabReminderText(t *testing.T) {
	if title, body := collabReminderText("", "pt-PT"); title != "Story colaborativa" || body == "" {
		t.Fatalf("pt = %q / %q", title, body)
	}
	if title, _ := collabReminderText("Praia", "en"); title != "Praia" {
		t.Fatalf("named title = %q", title)
	}
}

// With the activity tab, the reminder is an entry there too.
func TestCollabReminderIsAnEntry(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := newCapture()
	svc := NewService(NewRepository(pool), nil).WithActivity(rec)
	c := castCollab(t, pool)
	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{TTLHours: 1, Title: "Praia", CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatal(err)
	}
	acceptCollab(t, svc, collab.ID, c.maker)
	if _, err := svc.RemindEndingCollabs(ctx); err != nil {
		t.Fatal(err)
	}
	// The invitation and its answer are recorded too, in their own time.
	for {
		for _, it := range rec.wait(t) {
			if it.Kind != activityfeed.StoryCollabExpiring {
				continue
			}
			if it.UserID != c.maker || *it.CollabID != collab.ID || it.Push == nil || it.Push.Data["type"] != "story.collab_expiring" {
				t.Fatalf("reminder = %+v", it)
			}
			return
		}
	}
}
