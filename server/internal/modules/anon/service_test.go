package anon

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

// Integration tests: they self-skip unless TEST_POSTGRES_URL points at a
// migrated database (see make docker-up-local).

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

type user struct {
	id   uuid.UUID
	name string
}

func createUser(t *testing.T, pool *pgxpool.Pool, prefix string) user {
	t.Helper()
	name := prefix + "_" + uuid.NewString()[:8]
	var id uuid.UUID
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name, avatar_uri)
		VALUES (gen_random_bytes(32), $1, $1, $2) RETURNING id
	`, name, "https://cdn.example/"+name+".jpg").Scan(&id); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() { pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return user{id: id, name: name}
}

// event is one realtime publish, recorded as the JSON that would go out.
type event struct {
	to  []uuid.UUID
	typ string
	raw string
}

type fakeBus struct {
	mu     sync.Mutex
	events []event
}

func (b *fakeBus) PublishJSON(to []uuid.UUID, typ, _ string, payload any) {
	raw, _ := json.Marshal(payload)
	b.mu.Lock()
	defer b.mu.Unlock()
	b.events = append(b.events, event{to: to, typ: typ, raw: string(raw)})
}
func (b *fakeBus) Online(uuid.UUID) bool { return false }

type push struct {
	to          uuid.UUID
	title, body string
	data        map[string]string
}

type fakePush struct {
	mu   sync.Mutex
	sent []push
}

func (p *fakePush) NotifyUser(_ context.Context, to uuid.UUID, _, title, body string, data map[string]string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.sent = append(p.sent, push{to, title, body, data})
	return nil
}

type fakeMedia struct {
	owner map[uuid.UUID]uuid.UUID
	kind  map[uuid.UUID]string
	exp   map[uuid.UUID]time.Time
}

func (m *fakeMedia) OwnedKind(_ context.Context, id, owner uuid.UUID) (string, error) {
	if m.owner[id] != owner {
		return "", ErrNotFound
	}
	return m.kind[id], nil
}
func (m *fakeMedia) ExpireAt(_ context.Context, id uuid.UUID, at time.Time) error {
	m.exp[id] = at
	return nil
}
func (m *fakeMedia) Open(context.Context, uuid.UUID) (string, time.Time, *os.File, error) {
	return "", time.Time{}, nil, ErrNotFound
}

type fakeOpener struct{ calls int }

func (o *fakeOpener) OpenDirectChat(context.Context, uuid.UUID, uuid.UUID) (uuid.UUID, error) {
	o.calls++
	return uuid.Nil, errors.New("no chats table in this test")
}

type harness struct {
	pool  *pgxpool.Pool
	svc   *Service
	bus   *fakeBus
	push  *fakePush
	media *fakeMedia
}

func newHarness(t *testing.T) *harness {
	pool := testDB(t)
	h := &harness{
		pool: pool, bus: &fakeBus{}, push: &fakePush{},
		media: &fakeMedia{owner: map[uuid.UUID]uuid.UUID{}, kind: map[uuid.UUID]string{}, exp: map[uuid.UUID]time.Time{}},
	}
	h.svc = NewService(NewRepository(pool), h.media, &fakeOpener{}).WithBroadcaster(h.bus).WithNotifier(h.push)
	return h
}

// mediaObject inserts a real media row so the foreign key holds.
func (h *harness) mediaObject(t *testing.T, owner uuid.UUID, kind string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := h.pool.QueryRow(context.Background(), `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path, original_name)
		VALUES ($1, $2, 'image/jpeg', 10, 'x/y.jpg', 'photo_of_me.jpg') RETURNING id
	`, owner, kind).Scan(&id); err != nil {
		t.Fatalf("media row: %v", err)
	}
	h.media.owner[id] = owner
	h.media.kind[id] = kind
	return id
}

func mustJSON(t *testing.T, v any) string {
	t.Helper()
	raw, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return string(raw)
}

// assertHidden fails if anything identifying u appears in s.
func assertHidden(t *testing.T, where, s string, u user) {
	t.Helper()
	for _, leak := range []string{u.id.String(), u.name} {
		if strings.Contains(s, leak) {
			t.Fatalf("%s leaks %q:\n%s", where, leak, s)
		}
	}
}

// TestAnonGroupNeverNamesAnAlias walks a group through everything a member
// can read or receive, and checks the alias is in none of it.
func TestAnonGroupNeverNamesAnAlias(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	admin := createUser(t, h.pool, "admin")
	ghost := createUser(t, h.pool, "ghost")
	named := createUser(t, h.pool, "named")

	g, err := h.svc.CreateGroup(ctx, admin.id, CreateGroupRequest{Title: "Turma", TTLSeconds: 3600})
	if err != nil {
		t.Fatalf("CreateGroup: %v", err)
	}
	if g.InviteToken == "" || g.E2EE || g.TTLSeconds != 3600 {
		t.Fatalf("admin view: %+v", g)
	}
	if _, err := h.svc.Join(ctx, ghost.id, g.InviteToken, true); err != nil {
		t.Fatalf("Join anonymous: %v", err)
	}
	if _, err := h.svc.Join(ctx, named.id, g.InviteToken, false); err != nil {
		t.Fatalf("Join named: %v", err)
	}

	photo := h.mediaObject(t, ghost.id, "image")
	sent, err := h.svc.Send(ctx, g.ID, ghost.id, SendRequest{Body: "olá", MediaID: &photo})
	if err != nil {
		t.Fatalf("Send: %v", err)
	}
	if sent.Media == nil || sent.Media.URL != mediaURL(sent.ID) {
		t.Fatalf("media ref: %+v", sent.Media)
	}
	if exp, ok := h.media.exp[photo]; !ok || exp.Sub(sent.ExpiresAt).Abs() > time.Second {
		t.Fatalf("media expiry %v, message expiry %v", exp, sent.ExpiresAt)
	}

	for _, viewer := range []user{admin, named} {
		conv, err := h.svc.Get(ctx, g.ID, viewer.id)
		if err != nil {
			t.Fatalf("Get: %v", err)
		}
		assertHidden(t, "conversation for "+viewer.name, mustJSON(t, conv), ghost)
		if !strings.Contains(mustJSON(t, conv), named.name) {
			t.Fatalf("a member who joined by name should be named")
		}
		msgs, err := h.svc.Messages(ctx, g.ID, viewer.id, 0)
		if err != nil || len(msgs) != 1 {
			t.Fatalf("Messages: %v %d", err, len(msgs))
		}
		raw := mustJSON(t, msgs)
		assertHidden(t, "messages", raw, ghost)
		if strings.Contains(raw, "photo_of_me") || strings.Contains(raw, photo.String()) {
			t.Fatalf("messages expose the media object: %s", raw)
		}
		list, err := h.svc.List(ctx, viewer.id)
		if err != nil {
			t.Fatalf("List: %v", err)
		}
		assertHidden(t, "list", mustJSON(t, list), ghost)
	}
	// Members are not admins: no invite link.
	if conv, _ := h.svc.Get(ctx, g.ID, named.id); conv.InviteToken != "" {
		t.Fatalf("a member received the invite link")
	}
	for _, e := range h.bus.events {
		assertHidden(t, "event "+e.typ, e.raw, ghost)
	}
	for _, p := range h.push.sent {
		assertHidden(t, "push", p.title+p.body+mustJSON(t, p.data), ghost)
		if strings.Contains(p.body, "olá") {
			t.Fatalf("push carries the message text: %+v", p)
		}
	}

	// The admin moderates the alias without learning who it is.
	conv, _ := h.svc.Get(ctx, g.ID, admin.id)
	var ghostSeat uuid.UUID
	for _, p := range conv.Participants {
		if p.Anonymous {
			ghostSeat = p.ID
		}
	}
	if err := h.svc.Remove(ctx, g.ID, admin.id, ghostSeat, true); err != nil {
		t.Fatalf("Remove: %v", err)
	}
	if _, err := h.svc.Join(ctx, ghost.id, g.InviteToken, true); !errors.Is(err, ErrBanned) {
		t.Fatalf("banned rejoin: got %v", err)
	}
	if _, err := h.svc.Messages(ctx, g.ID, ghost.id, 0); !errors.Is(err, ErrNotFound) {
		t.Fatalf("banned read: got %v", err)
	}

	// Reports keep who really sent it.
	if err := h.svc.Report(ctx, g.ID, admin.id, ReportRequest{Reason: "spam", ParticipantID: &ghostSeat, MessageIDs: []int64{sent.ID}}); err != nil {
		t.Fatalf("Report: %v", err)
	}
	var evidence string
	h.pool.QueryRow(ctx, `SELECT evidence::text FROM anon_reports WHERE conversation_id = $1`, g.ID).Scan(&evidence)
	if !strings.Contains(evidence, ghost.id.String()) {
		t.Fatalf("report evidence lost the sender: %s", evidence)
	}
}

// Leaving and coming back by name must not tie that name to the alias's
// earlier messages.
func TestRejoinGetsAFreshSeat(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	admin := createUser(t, h.pool, "admin")
	ghost := createUser(t, h.pool, "ghost")

	g, _ := h.svc.CreateGroup(ctx, admin.id, CreateGroupRequest{Title: "Turma"})
	first, err := h.svc.Join(ctx, ghost.id, g.InviteToken, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := h.svc.Send(ctx, g.ID, ghost.id, SendRequest{Body: "segredo"}); err != nil {
		t.Fatal(err)
	}
	if err := h.svc.Leave(ctx, g.ID, ghost.id); err != nil {
		t.Fatal(err)
	}
	second, err := h.svc.Join(ctx, ghost.id, g.InviteToken, false)
	if err != nil {
		t.Fatal(err)
	}
	if first.Me.ID == second.Me.ID {
		t.Fatalf("rejoin reused the alias seat")
	}
	msgs, _ := h.svc.Messages(ctx, g.ID, admin.id, 0)
	if len(msgs) != 1 || msgs[0].ParticipantID != first.Me.ID {
		t.Fatalf("old message should stay with the old seat: %+v", msgs)
	}
}

func TestDMBlockIsSilentAndRevealIsMutual(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	starter := createUser(t, h.pool, "starter")
	target := createUser(t, h.pool, "target")

	dm, err := h.svc.StartDM(ctx, starter.id, StartDMRequest{UserID: target.id, Anonymous: true})
	if err != nil {
		t.Fatalf("StartDM: %v", err)
	}
	again, _ := h.svc.StartDM(ctx, starter.id, StartDMRequest{UserID: target.id, Anonymous: true})
	if again.ID != dm.ID {
		t.Fatalf("a second start opened a second conversation")
	}
	tv, err := h.svc.Get(ctx, dm.ID, target.id)
	if err != nil {
		t.Fatal(err)
	}
	assertHidden(t, "target's view", mustJSON(t, tv), starter)

	// Revealing one side is not enough.
	if chat, err := h.svc.Reveal(ctx, dm.ID, starter.id); err != nil || chat != nil {
		t.Fatalf("one-sided reveal: %v %v", chat, err)
	}
	tv, _ = h.svc.Get(ctx, dm.ID, target.id)
	if !strings.Contains(mustJSON(t, tv), starter.name) {
		t.Fatalf("a revealed starter should be named")
	}

	// Block: the starter keeps sending without an error, the target sees none
	// of it and loses the conversation from their list.
	if err := h.svc.Block(ctx, dm.ID, target.id); err != nil {
		t.Fatal(err)
	}
	h.push.sent = nil
	if _, err := h.svc.Send(ctx, dm.ID, starter.id, SendRequest{Body: "estás aí?"}); err != nil {
		t.Fatalf("send after block must look normal: %v", err)
	}
	if msgs, _ := h.svc.Messages(ctx, dm.ID, target.id, 0); len(msgs) != 0 {
		t.Fatalf("blocker received %d messages", len(msgs))
	}
	if len(h.push.sent) != 0 {
		t.Fatalf("blocker was pushed")
	}
	list, _ := h.svc.List(ctx, target.id)
	for _, c := range list {
		if c.ID == dm.ID {
			t.Fatalf("blocked conversation still listed")
		}
	}
}

func TestExpiredMessagesAreGone(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	a := createUser(t, h.pool, "a")
	b := createUser(t, h.pool, "b")
	dm, _ := h.svc.StartDM(ctx, a.id, StartDMRequest{UserID: b.id, TTLSeconds: 300})
	m, err := h.svc.Send(ctx, dm.ID, a.id, SendRequest{Body: "efémero"})
	if err != nil {
		t.Fatal(err)
	}
	if d := time.Until(m.ExpiresAt); d < 290*time.Second || d > 310*time.Second {
		t.Fatalf("expires in %v, want ~5m", d)
	}
	// Past the deadline by the server's clock: hidden at once, then deleted.
	h.pool.Exec(ctx, `UPDATE anon_messages SET expires_at = NOW() - interval '1 second' WHERE id = $1`, m.ID)
	if msgs, _ := h.svc.Messages(ctx, dm.ID, b.id, 0); len(msgs) != 0 {
		t.Fatalf("expired message still readable")
	}
	if _, err := h.svc.PurgeExpired(ctx); err != nil {
		t.Fatal(err)
	}
	var n int
	h.pool.QueryRow(ctx, `SELECT count(*) FROM anon_messages WHERE id = $1`, m.ID).Scan(&n)
	if n != 0 {
		t.Fatalf("expired message not deleted")
	}
}

func TestRateLimitAndMediaRules(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	a := createUser(t, h.pool, "a")
	b := createUser(t, h.pool, "b")
	dm, _ := h.svc.StartDM(ctx, a.id, StartDMRequest{UserID: b.id})

	doc := h.mediaObject(t, a.id, "document")
	if _, err := h.svc.Send(ctx, dm.ID, a.id, SendRequest{MediaID: &doc}); !errors.Is(err, ErrInvalidMedia) {
		t.Fatalf("document: got %v", err)
	}
	theirs := h.mediaObject(t, b.id, "image")
	if _, err := h.svc.Send(ctx, dm.ID, a.id, SendRequest{MediaID: &theirs}); !errors.Is(err, ErrInvalidMedia) {
		t.Fatalf("someone else's file: got %v", err)
	}
	for i := range msgMaxPerWindow {
		if _, err := h.svc.Send(ctx, dm.ID, a.id, SendRequest{Body: "x"}); err != nil {
			t.Fatalf("send %d: %v", i, err)
		}
	}
	if _, err := h.svc.Send(ctx, dm.ID, a.id, SendRequest{Body: "x"}); !errors.Is(err, ErrRateLimited) {
		t.Fatalf("over the limit: got %v", err)
	}
	// Someone outside never learns the conversation exists.
	stranger := createUser(t, h.pool, "stranger")
	if _, err := h.svc.Messages(ctx, dm.ID, stranger.id, 0); !errors.Is(err, ErrNotFound) {
		t.Fatalf("stranger: got %v", err)
	}
}

func TestInviteThenAcceptAsAlias(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	admin := createUser(t, h.pool, "admin")
	friend := createUser(t, h.pool, "friend")
	g, _ := h.svc.CreateGroup(ctx, admin.id, CreateGroupRequest{Title: "Turma", Anonymous: true})
	if !g.Me.Anonymous || g.Me.AliasNo == nil || *g.Me.AliasNo != 1 {
		t.Fatalf("anonymous creator should be Anónimo#1: %+v", g.Me)
	}
	if err := h.svc.Invite(ctx, g.ID, admin.id, []uuid.UUID{friend.id}); err != nil {
		t.Fatal(err)
	}
	inv, err := h.svc.Get(ctx, g.ID, friend.id)
	if err != nil || inv.Me.Status != StatusInvited || len(inv.Participants) != 0 {
		t.Fatalf("invitation view: %+v %v", inv, err)
	}
	if _, err := h.svc.Messages(ctx, g.ID, friend.id, 0); !errors.Is(err, ErrNotFound) {
		t.Fatalf("invited but not accepted should not read: %v", err)
	}
	got, err := h.svc.Accept(ctx, g.ID, friend.id, true)
	if err != nil || got.Me.AliasNo == nil || *got.Me.AliasNo != 2 {
		t.Fatalf("accept as alias: %+v %v", got.Me, err)
	}
	assertHidden(t, "admin's view after accept", mustJSON(t, mustGet(t, h, g.ID, admin.id)), friend)
}

func mustGet(t *testing.T, h *harness, convID, userID uuid.UUID) Conversation {
	t.Helper()
	c, err := h.svc.Get(context.Background(), convID, userID)
	if err != nil {
		t.Fatal(err)
	}
	return c
}
