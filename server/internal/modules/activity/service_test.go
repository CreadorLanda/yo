package activity

import (
	"context"
	"os"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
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

func (s *sent) PublishJSON(_ []uuid.UUID, typ, _ string, _ any)                  { s.live = append(s.live, typ) }
func (s *sent) Wants(context.Context, uuid.UUID, string, map[string]string) bool { return true }

func (s *sent) NotifyUser(_ context.Context, _ uuid.UUID, category, title, body string, data map[string]string) error {
	s.push = append(s.push, category+":"+data["kind"])
	s.title, s.body = title, body
	return nil
}

func (s *sent) NotifyUserNative(ctx context.Context, u uuid.UUID, category, title, body string, data map[string]string) error {
	return s.NotifyUser(ctx, u, category, title, body, data)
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

type fixedLocale string

func (l fixedLocale) UserLocale(context.Context, uuid.UUID) string { return string(l) }

// Collab entries carry the collab, quiet ones reach the tab and the open app
// but not a push, pushes read in the person's language, and new parts of
// one collab are pushed once per window, then as a count (#654).
func TestCollabEntries(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	out := &sent{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(out).WithNotifier(out).WithLocales(fixedLocale("pt-PT"))
	clock := time.Date(2026, 12, 20, 12, 0, 0, 0, time.UTC)
	svc.now = func() time.Time { return clock }

	owner := createUser(t, pool, "act_co_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "act_ana_"+uuid.NewString()[:8])
	rui := createUser(t, pool, "act_rui_"+uuid.NewString()[:8])
	collab := uuid.New()

	svc.Record(ctx, activityfeed.Item{UserID: owner, ActorID: &ana, Kind: activityfeed.StoryCollabLeft,
		CollabID: &collab, Silent: true, Preview: "Praia"})
	if len(out.live) != 1 || len(out.push) != 0 {
		t.Fatalf("silent entry: live=%v push=%v", out.live, out.push)
	}
	page, _ := svc.List(ctx, owner, 0, 10)
	if len(page.Items) != 1 || page.Items[0].CollabID == nil || *page.Items[0].CollabID != collab {
		t.Fatalf("collab entry = %+v", page.Items)
	}

	part := func(actor *uuid.UUID) {
		svc.Record(ctx, activityfeed.Item{UserID: owner, ActorID: actor, Kind: activityfeed.StoryCollabContribution,
			CollabID: &collab, Preview: "Praia"})
	}
	part(&ana)
	if len(out.push) != 1 || out.body != "Acrescentou a “Praia”" {
		t.Fatalf("first part: push=%v body=%q", out.push, out.body)
	}
	part(&rui)
	if len(out.push) != 1 {
		t.Fatalf("second part inside the window pushed: %v", out.push)
	}
	clock = clock.Add(CollabPushWindow + time.Second)
	part(&ana)
	if len(out.push) != 2 || out.title != "Praia" || out.body != "2 pessoas acrescentaram à story" {
		t.Fatalf("grouped push: %v %q / %q", out.push, out.title, out.body)
	}
}

func TestPushTextLanguage(t *testing.T) {
	it := Item{Kind: string(activityfeed.StoryCollabInvite), Actor: &Actor{Name: "Ana"}}
	if _, body := pushText(it, "en"); body != "Invited you to add to a collaborative story" {
		t.Fatalf("en = %q", body)
	}
	if _, body := pushText(it, "pt-BR"); body != "Enviou-lhe um convite para acrescentar a uma story colaborativa" {
		t.Fatalf("pt = %q", body)
	}
	it.Preview = "Praia"
	if _, body := pushText(it, ""); body != "Invited you to add to the story “Praia”" {
		t.Fatalf("default = %q", body)
	}
}

// buzz is one push, kept whole.
type buzz struct {
	to                    uuid.UUID
	category, title, body string
	data                  map[string]string
	native                bool
}

type buzzes struct {
	got []buzz
	// only is who or what is heard. Empty: everyone.
	only []string
}

func (b *buzzes) Wants(_ context.Context, _ uuid.UUID, _ string, data map[string]string) bool {
	from, _ := pushfrom.Take(data)
	return len(b.only) == 0 || slices.ContainsFunc(from, func(f string) bool { return slices.Contains(b.only, f) })
}

func (b *buzzes) NotifyUser(_ context.Context, to uuid.UUID, category, title, body string, data map[string]string) error {
	b.got = append(b.got, buzz{to, category, title, body, data, false})
	return nil
}
func (b *buzzes) NotifyUserNative(_ context.Context, to uuid.UUID, category, title, body string, data map[string]string) error {
	b.got = append(b.got, buzz{to, category, title, body, data, true})
	return nil
}

// What already had a push of its own keeps its words and its type, which
// released apps route by, and gains the entry's id.
func TestEntryWithItsOwnPush(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	out := &buzzes{}
	svc := NewService(NewRepository(pool)).WithNotifier(out)
	me := createUser(t, pool, "act_own_"+uuid.NewString()[:8])
	bia := createUser(t, pool, "act_by_"+uuid.NewString()[:8])
	table, live := uuid.New(), uuid.New()

	shared := map[string]string{"type": "play.invite", "game": "chess"}
	svc.Record(ctx,
		activityfeed.Item{UserID: me, ActorID: &bia, Kind: activityfeed.GameInvite, TableID: &table, Detail: "chess",
			Push: &activityfeed.Push{Category: "games", Title: "Bia", Body: "Xadrez", Data: shared, NativeOnly: true}},
		// Online already: the entry stays, the phone does not buzz.
		activityfeed.Item{UserID: me, ActorID: &bia, Kind: activityfeed.LiveInvite, LiveID: &live, Silent: true,
			Push: &activityfeed.Push{Category: "lives", Title: "Bia", Data: shared}},
	)
	page, err := svc.List(ctx, me, 0, 10)
	if err != nil || len(page.Items) != 2 {
		t.Fatalf("List: %v %+v", err, page)
	}
	game := page.Items[1]
	if game.Kind != "game_invite" || game.Detail != "chess" || game.TableID == nil || *game.TableID != table {
		t.Fatalf("game entry = %+v", game)
	}
	if len(out.got) != 1 {
		t.Fatalf("pushes = %+v, want only the game's", out.got)
	}
	p := out.got[0]
	if !p.native || p.category != "games" || p.title != "Bia" || p.body != "Xadrez" ||
		p.data["type"] != "play.invite" || p.data["activity_id"] != itoa(game.ID) {
		t.Fatalf("push = %+v", p)
	}
	if _, leaked := shared["activity_id"]; leaked {
		t.Fatal("one person's entry id was written into the data everyone shares")
	}

	// The entry cannot be stored (nobody by that id): the phone still hears.
	svc.Record(ctx, activityfeed.Item{UserID: uuid.New(), Kind: activityfeed.NewLogin,
		Push: &activityfeed.Push{Category: "security", Title: "x", Data: map[string]string{"type": "new_login"}}})
	if len(out.got) != 2 || out.got[1].data["type"] != "new_login" || out.got[1].data["activity_id"] != "" {
		t.Fatalf("push without an entry = %+v", out.got)
	}
}

// A group's name is on the entry while its reader is in the group.
func TestChatTitleIsForMembers(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	me := createUser(t, pool, "act_grp_"+uuid.NewString()[:8])
	host := createUser(t, pool, "act_host_"+uuid.NewString()[:8])
	var chat uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, title, created_by) VALUES ('group', 'Família', $1) RETURNING id`, host).Scan(&chat); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { pool.Exec(context.Background(), `DELETE FROM chats WHERE id = $1`, chat) })
	if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chat, me); err != nil {
		t.Fatal(err)
	}
	live := uuid.New()
	svc.Record(ctx, activityfeed.Item{UserID: me, ActorID: &host, Kind: activityfeed.LiveStarted, LiveID: &live, ChatID: &chat})
	if p, _ := svc.List(ctx, me, 0, 10); len(p.Items) != 1 || p.Items[0].ChatTitle != "Família" {
		t.Fatalf("member sees %+v", p.Items)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM chat_participants WHERE chat_id = $1`, chat); err != nil {
		t.Fatal(err)
	}
	if p, _ := svc.List(ctx, me, 0, 10); len(p.Items) != 1 || p.Items[0].ChatTitle != "" {
		t.Fatalf("someone who left sees %+v", p.Items)
	}
}

// Seeing the missed calls of one conversation, or of all, reads their entries
// and nothing else, and only the caller's own.
func TestMarkMissedCallsRead(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	me := createUser(t, pool, "act_mc_"+uuid.NewString()[:8])
	bia := createUser(t, pool, "act_mcb_"+uuid.NewString()[:8])
	one, two := uuid.New(), uuid.New()
	missed := func(to uuid.UUID, chat *uuid.UUID) activityfeed.Item {
		return activityfeed.Item{UserID: to, Kind: activityfeed.CallMissed, ChatID: chat}
	}
	svc.Record(ctx, missed(me, &one), missed(me, &one), missed(me, &two), missed(bia, &one),
		activityfeed.Item{UserID: me, Kind: activityfeed.ChatAccepted, ChatID: &one})

	unread := func(who uuid.UUID, want int, what string) {
		t.Helper()
		if n, err := svc.Unread(ctx, who); err != nil || n != want {
			t.Fatalf("%s: unread = %d (%v), want %d", what, n, err, want)
		}
	}
	unread(me, 4, "before")
	if err := svc.MarkRead(ctx, me, ReadRequest{Kind: "call_missed", ChatID: &one}); err != nil {
		t.Fatal(err)
	}
	unread(me, 2, "one conversation")
	if err := svc.MarkRead(ctx, me, ReadRequest{Kind: "call_missed"}); err != nil {
		t.Fatal(err)
	}
	unread(me, 1, "every missed call")
	unread(bia, 1, "someone else's")
}

// Someone who is notified only of some people, groups, channels or games is
// told apart by what each entry comes from.
func TestComesFrom(t *testing.T) {
	who, where := uuid.New(), uuid.New()
	for _, c := range []struct {
		name string
		it   activityfeed.Item
		want []string
	}{
		{"a mention in a story", activityfeed.Item{Kind: activityfeed.StoryMention, ActorID: &who}, []string{"person:" + who.String()}},
		{"an anonymous one names nobody", activityfeed.Item{Kind: activityfeed.StoryMention}, nil},
		{"a post", activityfeed.Item{Kind: activityfeed.ChannelPost, ActorID: &who, ChannelID: &where}, []string{"person:" + who.String(), "channel:" + where.String()}},
		{"a live in a group", activityfeed.Item{Kind: activityfeed.LiveStarted, ActorID: &who, ChatID: &where}, []string{"person:" + who.String(), "group:" + where.String()}},
		{"an invitation to a table", activityfeed.Item{Kind: activityfeed.GameInvite, ActorID: &who, Detail: "chess"}, []string{"person:" + who.String(), "game:chess"}},
		{"a no-contact period is for the account", activityfeed.Item{Kind: activityfeed.ChatNoContact, ChatID: &where}, []string{pushfrom.Everyone}},
	} {
		got, _ := pushfrom.Take(pushfrom.Mark(nil, comesFrom(c.it)...))
		if !slices.Equal(got, c.want) {
			t.Errorf("%s: %v, want %v", c.name, got, c.want)
		}
	}
}
