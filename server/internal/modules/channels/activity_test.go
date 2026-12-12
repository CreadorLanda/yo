package channels

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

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

// A new post reaches the followers who left notifications on, not its
// author; a reply reaches the comment's author (#547).
func TestPostsAndRepliesReachTheActivityTab(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := newCapture()
	svc := NewService(NewRepository(pool)).WithActivity(rec)

	owner := createUser(t, pool, "actc_owner_"+uuid.NewString()[:8])
	on := createUser(t, pool, "actc_on_"+uuid.NewString()[:8])
	off := createUser(t, pool, "actc_off_"+uuid.NewString()[:8])
	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Act", Handle: "act_" + uuid.NewString()[:8], WhoCanPost: PostAdmins,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	join(t, svc, ch.ID, on)
	join(t, svc, ch.ID, off)
	got, err := svc.SetNotifications(ctx, ch.ID, off, false)
	if err != nil || got.Notifications == nil || *got.Notifications {
		t.Fatalf("SetNotifications: %v %+v", err, got.Notifications)
	}
	stranger := createUser(t, pool, "actc_x_"+uuid.NewString()[:8])
	if _, err := svc.SetNotifications(ctx, ch.ID, stranger, false); err != ErrNotFollowing {
		t.Fatalf("a non-follower toggled: %v", err)
	}

	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "news"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}
	items := rec.wait(t)
	if len(items) != 1 || items[0].UserID != on || items[0].Kind != activityfeed.ChannelPost ||
		items[0].ActorID != nil || *items[0].PostID != post.ID || items[0].Preview != "news" {
		t.Fatalf("post items = %+v", items)
	}

	top, err := svc.Comment(ctx, post.ID, on, CommentRequest{Text: "first"})
	if err != nil {
		t.Fatalf("Comment: %v", err)
	}
	if items := rec.wait(t); len(items) != 0 {
		t.Fatalf("a plain comment told someone: %+v", items)
	}
	if _, err := svc.Comment(ctx, post.ID, off, CommentRequest{Text: "reply", ParentID: &top.ID}); err != nil {
		t.Fatalf("reply: %v", err)
	}
	items = rec.wait(t)
	if len(items) != 1 || items[0].UserID != on || items[0].Kind != activityfeed.ChannelCommentReply ||
		items[0].ActorID == nil || *items[0].ActorID != off {
		t.Fatalf("reply items = %+v", items)
	}
}
