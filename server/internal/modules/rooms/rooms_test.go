package rooms

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

// ── fixtures ────────────────────────────────────────────────────────────────

func roomDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func mkUser(t *testing.T, pool *pgxpool.Pool) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	name := "room_" + uuid.NewString()[:8]
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, name).Scan(&id); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() { pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func mkChat(t *testing.T, pool *pgxpool.Pool, kind string, members ...uuid.UUID) uuid.UUID {
	t.Helper()
	ctx := context.Background()
	var id uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO chats (type, created_by, status) VALUES ($1, $2, 'active') RETURNING id
	`, kind, members[0]).Scan(&id); err != nil {
		t.Fatalf("create chat: %v", err)
	}
	for _, m := range members {
		if _, err := pool.Exec(ctx,
			`INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, id, m); err != nil {
			t.Fatalf("add participant: %v", err)
		}
	}
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM chats WHERE id = $1`, id) })
	return id
}

// fakeChats answers from the database for membership, so the room rules are
// tested against real chats, and from a map for moderators.
type fakeChats struct {
	pool *pgxpool.Pool
	mods map[uuid.UUID]bool
}

func (f fakeChats) IsParticipant(ctx context.Context, chatID, userID uuid.UUID) (bool, error) {
	var ok bool
	err := f.pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM chat_participants
		WHERE chat_id = $1 AND user_id = $2)`, chatID, userID).Scan(&ok)
	return ok, err
}

func (f fakeChats) MemberIDs(ctx context.Context, chatID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := f.pool.Query(ctx, `SELECT user_id FROM chat_participants WHERE chat_id = $1`, chatID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

func (f fakeChats) ModeratesChat(_ context.Context, _, userID uuid.UUID) (bool, error) {
	return f.mods[userID], nil
}

type names struct{}

func (names) DisplayName(context.Context, uuid.UUID) (string, error) { return "Someone", nil }

type event struct {
	name  string
	users []uuid.UUID
	body  map[string]any
}

type recorder struct {
	mu     sync.Mutex
	events []event
}

func (r *recorder) Announce(_ context.Context, users []uuid.UUID, name string, _ uuid.UUID, body map[string]any) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.events = append(r.events, event{name: name, users: users, body: body})
}

func (r *recorder) names() []string {
	r.mu.Lock()
	defer r.mu.Unlock()
	out := make([]string, len(r.events))
	for i, e := range r.events {
		out[i] = e.name
	}
	return out
}

func (r *recorder) reset() {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.events = nil
}

type fakeSFU struct{ removed []string }

func (f *fakeSFU) Remove(_ context.Context, room, identity string) error {
	f.removed = append(f.removed, room+"/"+identity)
	return nil
}

type fixture struct {
	pool *pgxpool.Pool
	svc  *Service
	rec  *recorder
	sfu  *fakeSFU
	mods map[uuid.UUID]bool
}

func newFixture(t *testing.T) fixture {
	t.Helper()
	pool := roomDB(t)
	f := fixture{pool: pool, rec: &recorder{}, sfu: &fakeSFU{}, mods: map[uuid.UUID]bool{}}
	signer := livekit.NewSigner(livekit.Config{
		URL: "ws://sfu.test", APIKey: "devkey", APISecret: "a-secret-long-enough-to-sign-with",
	})
	f.svc = NewService(signer, NewRepository(pool), fakeChats{pool: pool, mods: f.mods}, names{}, f.rec).
		WithSFU(f.sfu)
	// Rooms and their members go with the chats each test deletes.
	return f
}

// must unwraps a (value, error) pair. It panics rather than taking t: Go does
// not allow must(f()) when f returns two values, and a panic still fails
// the test with the line that did it.
func must[T any](v T, err error) T {
	if err != nil {
		panic(err)
	}
	return v
}

func noErr(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}

func wantErr(t *testing.T, err, want error) {
	t.Helper()
	if !errors.Is(err, want) {
		t.Fatalf("got error %v, want %v", err, want)
	}
}

// ── tests ───────────────────────────────────────────────────────────────────

func TestOpenThenDropIn(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	a, b, outsider := mkUser(t, f.pool), mkUser(t, f.pool), mkUser(t, f.pool)
	chat := mkChat(t, f.pool, "group", a, b)

	g := must(f.svc.Open(ctx, chat, a))
	if g.SFURoom != SFURoom(g.Room.ID) || g.Token == "" || g.Identity != a.String() {
		t.Fatalf("grant = %+v", g)
	}
	if len(g.Room.Members) != 1 || g.Room.Members[0].UserID != a {
		t.Fatalf("opener should be the only one in: %+v", g.Room.Members)
	}

	// Opening where a room is open joins it rather than making a second one.
	g2 := must(f.svc.Open(ctx, chat, b))
	if g2.Room.ID != g.Room.ID || len(g2.Room.Members) != 2 {
		t.Fatalf("second open should join the same room: %+v", g2.Room)
	}
	if got := f.rec.names(); len(got) != 2 || got[0] != EventOpened || got[1] != EventJoined {
		t.Fatalf("events = %v", got)
	}

	// Someone outside the chat gets the same not-found for opening and joining.
	_, err := f.svc.Open(ctx, chat, outsider)
	wantErr(t, err, ErrNotAllowed)
	_, err = f.svc.Join(ctx, g.Room.ID, outsider)
	wantErr(t, err, ErrNotAllowed)
}

func TestRejoinIsIdempotentAndLastOutEndsTheRoom(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	a, b := mkUser(t, f.pool), mkUser(t, f.pool)
	chat := mkChat(t, f.pool, "direct", a, b)

	room := must(f.svc.Open(ctx, chat, a)).Room
	must(f.svc.Join(ctx, room.ID, b))
	f.rec.reset()

	// A retried join changes nothing and announces nothing.
	again := must(f.svc.Join(ctx, room.ID, b))
	if len(again.Room.Members) != 2 || len(f.rec.names()) != 0 {
		t.Fatalf("retry should be a no-op: members=%d events=%v", len(again.Room.Members), f.rec.names())
	}

	// Leaving and coming back reuses the row.
	noErr(t, f.svc.Leave(ctx, room.ID, b))
	must(f.svc.Join(ctx, room.ID, b))
	var rows int
	f.pool.QueryRow(ctx, `SELECT count(*) FROM room_members WHERE room_id = $1`, room.ID).Scan(&rows)
	if rows != 2 {
		t.Fatalf("rejoin should reuse the row, got %d rows", rows)
	}

	f.rec.reset()
	noErr(t, f.svc.Leave(ctx, room.ID, a))
	noErr(t, f.svc.Leave(ctx, room.ID, b))
	if got := f.rec.names(); len(got) != 2 || got[0] != EventLeft || got[1] != EventEnded {
		t.Fatalf("events = %v", got)
	}
	_, err := f.svc.Join(ctx, room.ID, a)
	wantErr(t, err, ErrNoRoom)

	// An ended room frees the chat for a new one.
	next := must(f.svc.Open(ctx, chat, b)).Room
	if next.ID == room.ID {
		t.Fatal("opening after the end should make a new room")
	}
}

func TestLockedRoomKeepsItsPeopleAndRefusesNewOnes(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	a, b, c := mkUser(t, f.pool), mkUser(t, f.pool), mkUser(t, f.pool)
	chat := mkChat(t, f.pool, "group", a, b, c)

	room := must(f.svc.Open(ctx, chat, a)).Room
	must(f.svc.Join(ctx, room.ID, b))

	// Only someone in the room may lock it.
	_, err := f.svc.SetLocked(ctx, room.ID, c, true)
	wantErr(t, err, ErrNotInRoom)
	locked := must(f.svc.SetLocked(ctx, room.ID, b, true))
	if !locked.Locked {
		t.Fatal("room should be locked")
	}

	_, err = f.svc.Join(ctx, room.ID, c)
	wantErr(t, err, ErrLocked)
	// Opening from the chat is the same door.
	_, err = f.svc.Open(ctx, chat, c)
	wantErr(t, err, ErrLocked)
	// Someone already in is not turned away by their own lock.
	must(f.svc.Join(ctx, room.ID, a))

	must(f.svc.SetLocked(ctx, room.ID, a, false))
	must(f.svc.Join(ctx, room.ID, c))
}

func TestFullRoomRefusesTheNextPerson(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	a, b, c := mkUser(t, f.pool), mkUser(t, f.pool), mkUser(t, f.pool)
	chat := mkChat(t, f.pool, "group", a, b, c)

	room := must(f.svc.Open(ctx, chat, a)).Room
	f.pool.Exec(ctx, `UPDATE rooms SET max_participants = 2 WHERE id = $1`, room.ID)
	must(f.svc.Join(ctx, room.ID, b))
	_, err := f.svc.Join(ctx, room.ID, c)
	wantErr(t, err, ErrFull)
}

func TestKickRemovesFromTheSFUAndKeepsThemOut(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	owner, b, c, admin := mkUser(t, f.pool), mkUser(t, f.pool), mkUser(t, f.pool), mkUser(t, f.pool)
	chat := mkChat(t, f.pool, "group", owner, b, c, admin)
	f.mods[admin] = true

	room := must(f.svc.Open(ctx, chat, owner)).Room
	must(f.svc.Join(ctx, room.ID, b))
	must(f.svc.Join(ctx, room.ID, c))

	// A member who did not open the room may not remove anyone, nor the owner.
	wantErr(t, f.svc.Kick(ctx, room.ID, b, c), ErrForbidden)
	wantErr(t, f.svc.Kick(ctx, room.ID, b, owner), ErrForbidden)
	// Nobody removes themselves; that is leaving.
	wantErr(t, f.svc.Kick(ctx, room.ID, owner, owner), ErrForbidden)

	noErr(t, f.svc.Kick(ctx, room.ID, owner, c))
	if len(f.sfu.removed) != 1 || f.sfu.removed[0] != SFURoom(room.ID)+"/"+c.String() {
		t.Fatalf("SFU removals = %v", f.sfu.removed)
	}
	_, err := f.svc.Join(ctx, room.ID, c)
	wantErr(t, err, ErrKicked)
	if list := must(f.svc.OpenRooms(ctx, c)); len(list) != 0 {
		t.Fatalf("a room you were removed from should not be offered: %+v", list)
	}

	// An admin must be in the room to moderate it, and then may remove the owner.
	wantErr(t, f.svc.Kick(ctx, room.ID, admin, b), ErrNotInRoom)
	must(f.svc.Join(ctx, room.ID, admin))
	noErr(t, f.svc.Kick(ctx, room.ID, admin, owner))
	wantErr(t, f.svc.Kick(ctx, room.ID, admin, owner), ErrNotInRoom)
}

func TestOneRoomAtATime(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	a, b := mkUser(t, f.pool), mkUser(t, f.pool)
	first := mkChat(t, f.pool, "group", a, b)
	second := mkChat(t, f.pool, "group", a, b)

	r1 := must(f.svc.Open(ctx, first, a)).Room
	must(f.svc.Join(ctx, r1.ID, b))
	r2 := must(f.svc.Open(ctx, second, a)).Room

	after := must(f.svc.repo.Get(ctx, r1.ID))
	if after.Has(a) || !after.Has(b) || after.EndedAt != nil {
		t.Fatalf("a should have left the first room, which stays open for b: %+v", after)
	}

	// b follows; the first room is left empty and ends.
	must(f.svc.Join(ctx, r2.ID, b))
	if gone := must(f.svc.repo.Get(ctx, r1.ID)); gone.EndedAt == nil {
		t.Fatal("the empty room should have ended")
	}
}

func TestOpenRoomsListsWhoIsInAndRespectsBlocks(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	a, b, c := mkUser(t, f.pool), mkUser(t, f.pool), mkUser(t, f.pool)
	group := mkChat(t, f.pool, "group", a, b, c)
	direct := mkChat(t, f.pool, "direct", a, c)

	g := must(f.svc.Open(ctx, group, b)).Room
	must(f.svc.Open(ctx, direct, c))

	list := must(f.svc.OpenRooms(ctx, a))
	if len(list) != 2 {
		t.Fatalf("a should see both rooms, got %d", len(list))
	}
	for _, r := range list {
		if len(r.Members) != 1 {
			t.Fatalf("room %s members = %+v", r.ID, r.Members)
		}
	}

	// A block either way hides the one-to-one room, not the group's.
	f.pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, c, a)
	t.Cleanup(func() { f.pool.Exec(ctx, `DELETE FROM blocks WHERE blocker_id = $1`, c) })
	list = must(f.svc.OpenRooms(ctx, a))
	if len(list) != 1 || list[0].ID != g.ID {
		t.Fatalf("blocked direct room should be hidden: %+v", list)
	}
}

func TestSweepTakesOutSilentPhonesAndEndsEmptyRooms(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	a, b := mkUser(t, f.pool), mkUser(t, f.pool)
	chat := mkChat(t, f.pool, "group", a, b)

	room := must(f.svc.Open(ctx, chat, a)).Room
	must(f.svc.Join(ctx, room.ID, b))
	noErr(t, f.svc.Heartbeat(ctx, room.ID, b))

	f.pool.Exec(ctx, `UPDATE room_members SET last_seen_at = NOW() - interval '2 minutes'
		WHERE room_id = $1 AND user_id = $2`, room.ID, a)
	f.rec.reset()
	noErr(t, f.svc.Sweep(ctx, 45*time.Second, 12*time.Hour))
	after := must(f.svc.repo.Get(ctx, room.ID))
	if after.Has(a) || !after.Has(b) || after.EndedAt != nil {
		t.Fatalf("only the silent phone should be out: %+v", after)
	}
	if got := f.rec.names(); len(got) != 1 || got[0] != EventLeft {
		t.Fatalf("events = %v", got)
	}
	// A swept person's heartbeat tells their app to leave.
	wantErr(t, f.svc.Heartbeat(ctx, room.ID, a), ErrNotInRoom)

	f.pool.Exec(ctx, `UPDATE room_members SET last_seen_at = NOW() - interval '2 minutes'
		WHERE room_id = $1`, room.ID)
	f.rec.reset()
	noErr(t, f.svc.Sweep(ctx, 45*time.Second, 12*time.Hour))
	if gone := must(f.svc.repo.Get(ctx, room.ID)); gone.EndedAt == nil {
		t.Fatal("a room with nobody left should end")
	}
	if got := f.rec.names(); len(got) != 1 || got[0] != EventEnded {
		t.Fatalf("events = %v", got)
	}
}
