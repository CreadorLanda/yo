package stories

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// capture collects what would land in the activity tab.
type capture struct {
	mu    sync.Mutex
	items []activityfeed.Item
	got   chan struct{}
}

func newCapture() *capture { return &capture{got: make(chan struct{}, 16)} }

func (c *capture) Record(_ context.Context, items ...activityfeed.Item) {
	c.mu.Lock()
	c.items = append(c.items, items...)
	c.mu.Unlock()
	c.got <- struct{}{}
}

func (c *capture) wait(t *testing.T) []activityfeed.Item {
	t.Helper()
	select {
	case <-c.got:
	case <-time.After(3 * time.Second):
		t.Fatal("nothing recorded")
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	out := c.items
	c.items = nil
	return out
}

// A reply tells the person answered, a mention tells the person named, and
// nobody is told twice or about their own comment (#547).
func TestCommentRepliesAndMentionsReachTheActivityTab(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := newCapture()
	svc := NewService(NewRepository(pool), nil).WithActivity(rec)

	author := createUser(t, pool, "act_author_"+uuid.NewString()[:8])
	aName := "act_a_" + uuid.NewString()[:8]
	a := createUser(t, pool, aName)
	b := createUser(t, pool, "act_b_"+uuid.NewString()[:8])

	story, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "x", Visibility: VisPublic})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	top, err := svc.AddComment(ctx, story.ID, a, nil, "first", false)
	if err != nil {
		t.Fatalf("AddComment: %v", err)
	}
	if got := rec.wait(t); len(got) != 0 {
		t.Fatalf("a plain comment told someone: %+v", got)
	}

	// b replies to a and also names a: one entry, the reply.
	if _, err := svc.AddComment(ctx, story.ID, b, &top.ID, "hey @"+aName, false); err != nil {
		t.Fatalf("reply: %v", err)
	}
	got := rec.wait(t)
	if len(got) != 1 || got[0].UserID != a || got[0].Kind != activityfeed.StoryCommentReply ||
		got[0].ActorID == nil || *got[0].ActorID != b || got[0].StoryID == nil || *got[0].StoryID != story.ID {
		t.Fatalf("reply items = %+v", got)
	}

	// An anonymous mention names nobody as the actor.
	if _, err := svc.AddComment(ctx, story.ID, b, nil, "cc @"+aName, false); err != nil {
		t.Fatalf("mention: %v", err)
	}
	got = rec.wait(t)
	if len(got) != 1 || got[0].UserID != a || got[0].Kind != activityfeed.StoryCommentMention || got[0].Preview != "cc @"+aName {
		t.Fatalf("mention items = %+v", got)
	}
}
