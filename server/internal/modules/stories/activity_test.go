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
	// A plain comment is news for the story's author, and nobody else.
	if got := rec.wait(t); len(got) != 1 || got[0].UserID != author || got[0].Kind != activityfeed.StoryComment ||
		got[0].Preview != "first" || got[0].Member == nil || got[0].Member.Key != a {
		t.Fatalf("plain comment items = %+v", got)
	}

	// b replies to a and also names a: one entry, the reply.
	if _, err := svc.AddComment(ctx, story.ID, b, &top.ID, "hey @"+aName, false); err != nil {
		t.Fatalf("reply: %v", err)
	}
	got := others(rec.wait(t), author)
	if len(got) != 1 || got[0].UserID != a || got[0].Kind != activityfeed.StoryCommentReply ||
		got[0].ActorID == nil || *got[0].ActorID != b || got[0].StoryID == nil || *got[0].StoryID != story.ID {
		t.Fatalf("reply items = %+v", got)
	}

	// An anonymous mention names nobody as the actor.
	if _, err := svc.AddComment(ctx, story.ID, b, nil, "cc @"+aName, false); err != nil {
		t.Fatalf("mention: %v", err)
	}
	got = others(rec.wait(t), author)
	if len(got) != 1 || got[0].UserID != a || got[0].Kind != activityfeed.StoryCommentMention || got[0].Preview != "cc @"+aName {
		t.Fatalf("mention items = %+v", got)
	}
}

// others is what was told to anyone but one person.
func others(items []activityfeed.Item, but uuid.UUID) []activityfeed.Item {
	var out []activityfeed.Item
	for _, it := range items {
		if it.UserID != but {
			out = append(out, it)
		}
	}
	return out
}

// A story's author hears what people react with, the emoji they picked and not
// a heart, and stops hearing it when it is taken back. Their own is no news.
func TestReactionsReachTheAuthor(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := newCapture()
	svc := NewService(NewRepository(pool), nil).WithActivity(rec)
	author := createUser(t, pool, "act_ra_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "act_rb_"+uuid.NewString()[:8])
	// Anonymous: the story hides its author from ana, and still tells them.
	story, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "x", Visibility: VisPublic, IsAnonymous: true})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	react := func(who uuid.UUID, emojis ...string) {
		t.Helper()
		if emojis == nil {
			emojis = []string{}
		}
		if _, err := svc.React(ctx, story.ID, who, ReactRequest{Reactions: &emojis}); err != nil {
			t.Fatalf("React: %v", err)
		}
	}

	react(ana, "🔥", "😂")
	got := rec.wait(t)
	if len(got) != 1 || got[0].UserID != author || got[0].Kind != activityfeed.StoryReaction || got[0].Detail != "🔥 😂" ||
		got[0].ActorID == nil || *got[0].ActorID != ana || !got[0].Member.Once || got[0].Member.Gone {
		t.Fatalf("reaction items = %+v", got)
	}
	react(ana)
	if got := rec.wait(t); len(got) != 1 || !got[0].Member.Gone {
		t.Fatalf("taken back = %+v", got)
	}
	react(author, "❤️")
	select {
	case <-rec.got:
		t.Fatalf("own reaction told: %+v", rec.items)
	case <-time.After(100 * time.Millisecond):
	}
}

// A deleted comment takes its words out of the author's entry, and the person
// with them when it was their only one. Someone anonymous is never told apart
// by their account.
func TestDeletedCommentLeavesTheActivity(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := newCapture()
	svc := NewService(NewRepository(pool), nil).WithActivity(rec)
	author := createUser(t, pool, "act_da_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "act_db_"+uuid.NewString()[:8])
	yes := true
	story, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindText, Caption: "x", Visibility: VisPublic, AllowAnonymousReplies: &yes,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	write := func(body string, anon bool) (StoryComment, activityfeed.Item) {
		t.Helper()
		c, err := svc.AddComment(ctx, story.ID, ana, nil, body, anon)
		if err != nil {
			t.Fatalf("AddComment: %v", err)
		}
		return c, rec.wait(t)[0]
	}
	remove := func(id int64) activityfeed.Item {
		t.Helper()
		if err := svc.DeleteComment(ctx, id, ana); err != nil {
			t.Fatalf("DeleteComment: %v", err)
		}
		return rec.wait(t)[0]
	}
	one, _ := write("one", false)
	two, _ := write("two", false)
	secret, it := write("secret", true)
	if it.ActorID != nil || it.Member.Key == ana {
		t.Fatalf("anonymous comment gives its author away: %+v", it)
	}

	if it := remove(two.ID); it.Member.Gone || !it.Member.Quiet || it.Preview != "one" || it.Member.Key != ana {
		t.Fatalf("one of two deleted = %+v", it)
	}
	if it := remove(one.ID); !it.Member.Gone || it.Member.Key != ana {
		t.Fatalf("last one deleted = %+v", it)
	}
	if it := remove(secret.ID); !it.Member.Gone || it.Member.Key == ana {
		t.Fatalf("anonymous one deleted = %+v", it)
	}
}

// Stories that ended are told once and together, when the last of them ends.
func TestRecapOfEndedStories(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := newCapture()
	svc := NewService(NewRepository(pool), nil).WithActivity(rec)
	author := createUser(t, pool, "act_ea_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "act_eb_"+uuid.NewString()[:8])
	rui := createUser(t, pool, "act_ec_"+uuid.NewString()[:8])
	var ids []uuid.UUID
	for range 2 {
		st, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "x", Visibility: VisPublic})
		if err != nil {
			t.Fatalf("Create: %v", err)
		}
		ids = append(ids, st.ID)
		for _, who := range []uuid.UUID{ana, rui, author} {
			if _, err := pool.Exec(ctx, `INSERT INTO story_views (story_id, viewer_id) VALUES ($1, $2)`, st.ID, who); err != nil {
				t.Fatal(err)
			}
		}
		if err := svc.repo.SetReactions(ctx, st.ID, ana, []string{"🔥"}); err != nil {
			t.Fatal(err)
		}
	}
	if err := svc.repo.SetReactions(ctx, ids[0], rui, []string{"😂"}); err != nil {
		t.Fatal(err)
	}
	end := func(id uuid.UUID) {
		if _, err := pool.Exec(ctx, `UPDATE stories SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, id); err != nil {
			t.Fatal(err)
		}
	}
	// The sweep is for everyone: only this author's entries are looked at.
	mine := func() []activityfeed.Item {
		t.Helper()
		if _, err := svc.SummariseEnded(ctx); err != nil {
			t.Fatalf("SummariseEnded: %v", err)
		}
		var out []activityfeed.Item
		rec.mu.Lock()
		defer rec.mu.Unlock()
		for _, it := range rec.items {
			if it.UserID == author {
				out = append(out, it)
			}
		}
		rec.items = nil
		for len(rec.got) > 0 {
			<-rec.got
		}
		return out
	}
	end(ids[0])
	if got := mine(); len(got) != 0 {
		t.Fatalf("told with a story still up: %+v", got)
	}
	end(ids[1])
	got := mine()
	if len(got) != 1 || !got[0].Read || got[0].ActorID == nil || *got[0].ActorID != ana ||
		got[0].Detail != `{"stories":2,"views":4,"reactions":3,"comments":0,"emojis":["🔥","😂"]}` {
		t.Fatalf("recap = %+v", got)
	}
	if got := mine(); len(got) != 0 {
		t.Fatalf("told twice: %+v", got)
	}
}
