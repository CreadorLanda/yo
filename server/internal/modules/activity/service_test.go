package activity

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func testDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func createUser(t *testing.T, pool *pgxpool.Pool, username string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, username).Scan(&id)
	if err != nil {
		t.Fatalf("create user %q: %v", username, err)
	}
	t.Cleanup(func() {
		pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id)
	})
	return id
}

type sent struct {
	live  []string
	push  []string
	title string
	body  string
}

func (s *sent) PublishJSON(_ []uuid.UUID, typ, _ string, _ any) { s.live = append(s.live, typ) }
func (s *sent) NotifyUser(_ context.Context, _ uuid.UUID, category, title, body string, data map[string]string) error {
	s.push = append(s.push, category+":"+data["kind"])
	s.title, s.body = title, body
	return nil
}

// Record stores, shows live and pushes each entry, skips what someone did
// themselves, and the list, unread count and read marks are each person's
// own (#547).
func TestRecordListAndRead(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	out := &sent{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(out).WithNotifier(out)

	me := createUser(t, pool, "act_me_"+uuid.NewString()[:8])
	bia := createUser(t, pool, "act_bia_"+uuid.NewString()[:8])
	story := uuid.New()
	var comment int64 = 7

	svc.Record(ctx,
		activityfeed.Item{UserID: me, ActorID: &bia, Kind: activityfeed.StoryCommentReply,
			StoryID: &story, StoryCommentID: &comment, Preview: "nice one"},
		activityfeed.Item{UserID: me, Kind: activityfeed.StoryMention, StoryID: &story},
		// Your own doing is never news to you.
		activityfeed.Item{UserID: bia, ActorID: &bia, Kind: activityfeed.StoryMention, StoryID: &story},
	)
	if len(out.live) != 2 || len(out.push) != 2 || out.push[0] != "stories:story_comment_reply" {
		t.Fatalf("live=%v push=%v", out.live, out.push)
	}

	page, err := svc.List(ctx, me, 0, 10)
	if err != nil || len(page.Items) != 2 || page.Unread != 2 {
		t.Fatalf("List: %v %+v", err, page)
	}
	newest, older := page.Items[0], page.Items[1]
	if newest.Kind != string(activityfeed.StoryMention) || newest.Actor != nil {
		t.Fatalf("newest = %+v", newest)
	}
	if older.Actor == nil || older.Actor.ID != bia || older.Preview != "nice one" ||
		older.StoryCommentID == nil || *older.StoryCommentID != 7 {
		t.Fatalf("older = %+v", older)
	}
	if p, _ := svc.List(ctx, me, newest.ID, 10); len(p.Items) != 1 || p.Items[0].ID != older.ID {
		t.Fatalf("paging past %d = %+v", newest.ID, p.Items)
	}
	if p, _ := svc.List(ctx, bia, 0, 10); len(p.Items) != 0 {
		t.Fatalf("bia sees %+v", p.Items)
	}

	// Someone else cannot mark my entries read.
	if err := svc.MarkRead(ctx, bia, ReadRequest{IDs: []int64{older.ID}}); err != nil {
		t.Fatal(err)
	}
	if n, _ := svc.Unread(ctx, me); n != 2 {
		t.Fatalf("unread after a stranger's mark = %d", n)
	}
	if err := svc.MarkRead(ctx, me, ReadRequest{IDs: []int64{older.ID}}); err != nil {
		t.Fatal(err)
	}
	if n, _ := svc.Unread(ctx, me); n != 1 {
		t.Fatalf("unread = %d, want 1", n)
	}
	if err := svc.MarkRead(ctx, me, ReadRequest{All: true}); err != nil {
		t.Fatal(err)
	}
	if n, _ := svc.Unread(ctx, me); n != 0 {
		t.Fatalf("unread = %d, want 0", n)
	}
}
