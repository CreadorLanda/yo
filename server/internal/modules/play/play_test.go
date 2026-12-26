package play

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

// ── fixtures ────────────────────────────────────────────────────────────────

type sent struct {
	to   uuid.UUID
	typ  string
	body map[string]any
}

// fakeWorld is everyone the service talks to, remembering what it was told.
type fakeWorld struct {
	mu      sync.Mutex
	events  []sent
	pushes  []sent
	publish map[string]bool
	// What each one may do in each room, as "room identity", and who was put out of it.
	roles map[string]livekit.Role
	out   []string
}

func (f *fakeWorld) PublishJSON(users []uuid.UUID, typ, _ string, payload any) {
	f.mu.Lock()
	defer f.mu.Unlock()
	body, _ := payload.(map[string]any)
	for _, u := range users {
		f.events = append(f.events, sent{to: u, typ: typ, body: body})
	}
}
func (f *fakeWorld) Online(uuid.UUID) bool { return true }
func (f *fakeWorld) NotifyUser(_ context.Context, u uuid.UUID, _, title, _ string, data map[string]string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.pushes = append(f.pushes, sent{to: u, typ: data["type"], body: map[string]any{"title": title}})
	return nil
}
func (f *fakeWorld) NotifyUserNative(ctx context.Context, u uuid.UUID, c, title, b string, d map[string]string) error {
	return f.NotifyUser(ctx, u, c, title, b, d)
}
func (f *fakeWorld) UserLocale(context.Context, uuid.UUID) string { return "pt-AO" }
func (f *fakeWorld) DisplayName(_ context.Context, u uuid.UUID) (string, error) {
	return "n" + u.String()[:4], nil
}
func (f *fakeWorld) Enabled() bool { return true }
func (f *fakeWorld) URL() string   { return "ws://sfu" }
func (f *fakeWorld) Sign(id, _, room string, r livekit.Role) (string, time.Time, error) {
	f.role(room, id, r)
	return fmt.Sprintf("%s:%v", id, r.Publish), time.Now(), nil
}
func (f *fakeWorld) SetPublish(_ context.Context, _, id string, on, _ bool) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.publish[id] = on
	return nil
}
func (f *fakeWorld) SetRole(_ context.Context, room, id string, r livekit.Role) error {
	f.role(room, id, r)
	return nil
}
func (f *fakeWorld) Remove(_ context.Context, room, id string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.out = append(f.out, room+" "+id)
	return nil
}
func (f *fakeWorld) role(room, id string, r livekit.Role) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.roles == nil {
		f.roles = map[string]livekit.Role{}
	}
	f.roles[room+" "+id] = r
}

func (f *fakeWorld) got(to uuid.UUID, typ string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return slices.ContainsFunc(f.events, func(s sent) bool { return s.to == to && s.typ == typ })
}

func (f *fakeWorld) pushed(to uuid.UUID, typ string) string {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, p := range f.pushes {
		if p.to == to && p.typ == typ {
			return p.body["title"].(string)
		}
	}
	return ""
}

// buzzed: any push at all went to this person.
func (f *fakeWorld) buzzed(to uuid.UUID) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return slices.ContainsFunc(f.pushes, func(s sent) bool { return s.to == to })
}

// forget what was sent so far, to look only at what comes next.
func (f *fakeWorld) forget() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.events, f.pushes = nil, nil
}

type env struct {
	t   *testing.T
	db  *pgxpool.Pool
	svc *Service
	w   *fakeWorld
	now time.Time
}

func setup(t *testing.T) *env {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test")
	}
	db, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(db.Close)
	w := &fakeWorld{publish: map[string]bool{}}
	e := &env{t: t, db: db, w: w, now: time.Now()}
	e.svc = NewService(NewRepository(db), w, w).WithPush(w).WithMedia(w, w)
	e.svc.now = func() time.Time { return e.now }
	return e
}

func (e *env) exec(sql string, args ...any) {
	e.t.Helper()
	if _, err := e.db.Exec(context.Background(), sql, args...); err != nil {
		e.t.Fatalf("%s: %v", sql, err)
	}
}

func (e *env) user() uuid.UUID {
	e.t.Helper()
	var id uuid.UUID
	if err := e.db.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id`, "play_"+uuid.NewString()[:8]).Scan(&id); err != nil {
		e.t.Fatalf("create user: %v", err)
	}
	e.t.Cleanup(func() { e.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) }) //nolint:errcheck
	e.exec(`INSERT INTO play_settings (user_id, strangers_ok_at) VALUES ($1, NOW())`, id)
	return id
}

func (e *env) befriend(a, b uuid.UUID) uuid.UUID { return e.chat("direct", a, b) }

func (e *env) chat(kind string, members ...uuid.UUID) uuid.UUID {
	e.t.Helper()
	var id uuid.UUID
	if err := e.db.QueryRow(context.Background(),
		`INSERT INTO chats (type, created_by, status) VALUES ($1, $2, 'active') RETURNING id`, kind, members[0]).Scan(&id); err != nil {
		e.t.Fatalf("create chat: %v", err)
	}
	for _, m := range members {
		e.exec(`INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, id, m)
	}
	return id
}

func (e *env) open(host uuid.UUID, game string, access Access) uuid.UUID {
	e.t.Helper()
	v, err := e.svc.Open(context.Background(), host, game, access, nil)
	if err != nil {
		e.t.Fatalf("open: %v", err)
	}
	return v.ID
}

func (e *env) want(err, want error) {
	e.t.Helper()
	if !errors.Is(err, want) {
		e.t.Fatalf("got %v, want %v", err, want)
	}
}

func (e *env) ok(err error) { e.t.Helper(); e.want(err, nil) }

func (e *env) view(id, user uuid.UUID) TableView {
	e.t.Helper()
	v, err := e.svc.View(context.Background(), id, user)
	e.ok(err)
	return v
}

var bg = context.Background()

func raw(v any) json.RawMessage { b, _ := json.Marshal(v); return b }

// ── who may sit down ────────────────────────────────────────────────────────

func TestWhoMaySitDown(t *testing.T) {
	e := setup(t)
	host, friend, stranger, blocked := e.user(), e.user(), e.user(), e.user()
	e.befriend(host, friend)
	e.befriend(host, blocked)
	e.exec(`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, host, blocked)

	id := e.open(host, engine.GameMaka, AccessFriends)
	_, err := e.svc.Join(bg, id, stranger)
	e.want(err, ErrFriendsOnly)
	_, err = e.svc.Join(bg, id, blocked)
	e.want(err, ErrNoTable)
	r, err := e.svc.Join(bg, id, friend)
	e.ok(err)
	if r.Table == nil || len(r.Table.People) != 2 {
		t.Fatalf("friend not seated: %+v", r)
	}
	if card, _ := e.svc.Look(bg, id, blocked); card.Can != CanClosed || len(card.People) != 0 {
		t.Errorf("blocked person sees %+v", card)
	}

	// Asking: the host hears of it, says yes, and only then may they sit.
	ask := AccessAsk
	e.ok(e.svc.Patch(bg, id, host, TablePatch{Access: &ask}))
	r, err = e.svc.Join(bg, id, stranger)
	e.ok(err)
	if !r.Requested || r.Table != nil {
		t.Fatalf("stranger at an ask table: %+v", r)
	}
	if got := e.w.pushed(host, "play.request"); !strings.Contains(got, "quer entrar na sua mesa") {
		t.Errorf("host's push: %q", got)
	}
	if v := e.view(id, host); len(v.Requests) != 1 || v.Requests[0].UserID != stranger {
		t.Errorf("host sees requests %+v", v.Requests)
	}
	if v := e.view(id, friend); len(v.Requests) != 0 {
		t.Error("someone who is not the host sees the requests")
	}
	e.want(e.svc.Answer(bg, id, friend, stranger, true), ErrForbidden)
	e.ok(e.svc.Answer(bg, id, host, stranger, true))
	r, err = e.svc.Join(bg, id, stranger)
	e.ok(err)
	if len(r.Table.People) != 3 {
		t.Errorf("accepted stranger not seated")
	}

	// Removed is removed, even from an open table.
	e.want(e.svc.Kick(bg, id, friend, stranger), ErrForbidden)
	e.ok(e.svc.Kick(bg, id, host, stranger))
	open := AccessOpen
	e.ok(e.svc.Patch(bg, id, host, TablePatch{Access: &open}))
	_, err = e.svc.Join(bg, id, stranger)
	e.want(err, ErrNoTable)
}

func TestStrangersNeedConsent(t *testing.T) {
	e := setup(t)
	host, stranger := e.user(), e.user()
	e.exec(`UPDATE play_settings SET strangers_ok_at = NULL WHERE user_id = $1`, stranger)
	id := e.open(host, engine.GameMaka, AccessOpen)
	_, err := e.svc.Join(bg, id, stranger)
	e.want(err, ErrConsent)
	_, err = e.svc.Match(bg, stranger, engine.GameMaka)
	e.want(err, ErrConsent)
	yes := true
	_, err = e.svc.PatchSettings(bg, stranger, SettingsPatch{StrangersOK: &yes})
	e.ok(err)
	r, err := e.svc.Join(bg, id, stranger)
	e.ok(err)

	// Seated, but muted until the host says otherwise.
	if r.Table.MediaOpen {
		t.Error("a stranger can be heard at once")
	}
	if g, _ := e.svc.Media(bg, id, stranger); g.Publish {
		t.Error("the token lets a stranger publish")
	}
	e.want(e.svc.SetMedia(bg, id, stranger, stranger, true), ErrForbidden)
	e.ok(e.svc.SetMedia(bg, id, host, stranger, true))
	if !e.w.publish[stranger.String()] || !e.view(id, stranger).MediaOpen {
		t.Error("the host's yes did not reach the SFU")
	}
}

func TestLastPlace(t *testing.T) {
	e := setup(t)
	host := e.user()
	id := e.open(host, engine.GameMaka, AccessOpen)
	people := []uuid.UUID{}
	for range MaxPeople + 3 {
		people = append(people, e.user())
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	full := 0
	for _, p := range people {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := e.svc.Join(bg, id, p); errors.Is(err, ErrFull) {
				mu.Lock()
				full++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	if n := len(e.view(id, host).People); n != MaxPeople || full != 4 {
		t.Errorf("%d seated, %d refused", n, full)
	}
}

// ── playing ─────────────────────────────────────────────────────────────────

func TestChessAtATable(t *testing.T) {
	e := setup(t)
	host, second, third := e.user(), e.user(), e.user()
	id := e.open(host, engine.GameChess, AccessOpen)
	e.want(e.svc.Start(bg, id, host), ErrNotEnough)
	for _, p := range []uuid.UUID{second, third} {
		_, err := e.svc.Join(bg, id, p)
		e.ok(err)
	}
	e.want(e.svc.Start(bg, id, second), ErrForbidden)
	e.ok(e.svc.Start(bg, id, host))
	e.want(e.svc.Start(bg, id, host), ErrPlaying)
	maka := engine.GameMaka
	e.want(e.svc.Patch(bg, id, host, TablePatch{Game: &maka}), ErrPlaying)

	v := e.view(id, third)
	if v.Match == nil || v.Match.Turn == third.String() || v.Status != StatusPlaying {
		t.Fatalf("spectator's view: %+v", v.Match)
	}
	e.want(e.svc.Move(bg, id, third, raw(map[string]any{"type": "resign"})), engine.ErrNotYourTurn)
	white := uuid.MustParse(v.Match.Turn)
	black := host
	if white == host {
		black = second
	}
	e.want(e.svc.Move(bg, id, black, raw(map[string]any{"type": "move", "from": 12, "to": 28})), engine.ErrNotYourTurn)
	e.want(e.svc.Move(bg, id, white, raw(map[string]any{"type": "move", "from": 52, "to": 20})), engine.ErrIllegalMove)
	before := e.view(id, host).Version
	e.ok(e.svc.Move(bg, id, white, raw(map[string]any{"type": "move", "from": 52, "to": 36})))
	if after := e.view(id, host); after.Version != before+1 || after.Match.Turn != black.String() {
		t.Errorf("after e4: version %d→%d, turn %s", before, after.Version, after.Match.Turn)
	}

	// Black gives up: white is credited, and the loser goes behind the one
	// who was watching.
	e.ok(e.svc.Move(bg, id, black, raw(map[string]any{"type": "resign"})))
	v = e.view(id, host)
	if v.Status != StatusFinished || v.Match.Winner != white.String() || v.Match.Reason != engine.ReasonResign {
		t.Fatalf("after resigning: %+v", v.Match)
	}
	order := []uuid.UUID{}
	for _, p := range v.People {
		order = append(order, p.UserID)
		if (p.Wins == 1) != (p.UserID == white) {
			t.Errorf("wins of %s: %d", p.UserID, p.Wins)
		}
	}
	if order[2] != black {
		t.Errorf("the loser kept the seat: %v", order)
	}
	e.ok(e.svc.Start(bg, id, host))
	if e.view(id, black).Match.View == nil || slices.Contains([]string{e.view(id, black).Match.Turn}, black.String()) {
		t.Error("the loser is playing again")
	}
}

func TestTimeRunsOut(t *testing.T) {
	e := setup(t)
	host, second := e.user(), e.user()
	e.befriend(host, second)
	id := e.open(host, engine.GameConnect4, AccessFriends)
	_, err := e.svc.Join(bg, id, second)
	e.ok(err)
	e.ok(e.svc.Start(bg, id, host))
	e.ok(e.svc.timeout(bg, id))
	if v := e.view(id, host); v.Status != StatusPlaying {
		t.Fatal("ended before its time")
	}
	late := e.view(id, host).Match.Turn
	e.now = e.now.Add(31 * time.Second)
	e.ok(e.svc.timeout(bg, id))
	if v := e.view(id, host); v.Match.Reason != engine.ReasonTime || v.Match.Winner == late {
		t.Errorf("after 31s: %+v", v.Match)
	}
}

func TestLeavingAPlayingTable(t *testing.T) {
	e := setup(t)
	host, second := e.user(), e.user()
	e.befriend(host, second)
	id := e.open(host, engine.GameCheckers, AccessFriends)
	_, err := e.svc.Join(bg, id, second)
	e.ok(err)
	e.ok(e.svc.Start(bg, id, host))
	e.ok(e.svc.Leave(bg, id, host))
	v := e.view(id, second)
	if v.Match.Winner != second.String() || v.HostID != second || v.People[0].Wins != 1 {
		t.Errorf("after the host left: host %s, %+v", v.HostID, v.Match)
	}
	e.ok(e.svc.Leave(bg, id, second))
	_, err = e.svc.View(bg, id, second)
	e.want(err, ErrNoTable)
	_, err = e.svc.Join(bg, id, host)
	e.want(err, ErrNoTable)
}

func TestStaleAndOneTableAtATime(t *testing.T) {
	e := setup(t)
	host := e.user()
	first := e.open(host, engine.GameMaka, AccessFriends)
	second := e.open(host, engine.GameChess, AccessFriends)
	if at, _ := e.svc.repo.TablesOf(bg, host); len(at) != 1 || at[0] != second {
		t.Errorf("at tables %v, want only %s", at, second)
	}
	_, err := e.svc.View(bg, first, host)
	e.want(err, ErrNoTable)
	e.exec(`UPDATE play_people SET last_seen_at = NOW() - INTERVAL '5 minutes' WHERE table_id = $1`, second)
	NewSweeper(e.svc, time.Second, 45*time.Second).people(bg)
	_, err = e.svc.View(bg, second, host)
	e.want(err, ErrNoTable)
}

func TestBroadcastHidesHands(t *testing.T) {
	e := setup(t)
	host, second := e.user(), e.user()
	e.befriend(host, second)
	id := e.open(host, engine.GameMaka, AccessFriends)
	_, err := e.svc.Join(bg, id, second)
	e.ok(err)
	e.ok(e.svc.Start(bg, id, host))
	hands := map[uuid.UUID]string{}
	for _, ev := range e.w.events {
		if v, ok := ev.body["table"].(TableView); ok && v.Match != nil {
			b, _ := json.Marshal(v.Match.View)
			var seen struct {
				Hand []struct {
					ID int `json:"id"`
				} `json:"hand"`
			}
			if json.Unmarshal(b, &seen) != nil || len(seen.Hand) != 7 {
				t.Fatalf("view sent to %s: %s", ev.to, b)
			}
			hands[ev.to] = fmt.Sprint(seen.Hand)
		}
	}
	if len(hands) != 2 || hands[host] == hands[second] {
		t.Errorf("hands sent: %v", hands)
	}
}

// ── finding someone ─────────────────────────────────────────────────────────

func TestMatch(t *testing.T) {
	e := setup(t)
	e.exec(`DELETE FROM play_queue`)
	a, b, c := e.user(), e.user(), e.user()

	r, err := e.svc.Match(bg, a, engine.GameCheckers)
	e.ok(err)
	if r.TableID != nil {
		t.Fatal("matched with nobody")
	}
	r, _ = e.svc.Match(bg, c, engine.GameChess)
	if r.TableID != nil {
		t.Fatal("matched across games")
	}
	r, err = e.svc.Match(bg, b, engine.GameCheckers)
	e.ok(err)
	if r.TableID == nil || !e.w.got(a, "play.matched") {
		t.Fatalf("b found %+v", r)
	}
	id := *r.TableID
	if r, _ = e.svc.Match(bg, a, engine.GameCheckers); r.TableID == nil || *r.TableID != id {
		t.Errorf("a asks again and gets %+v", r)
	}
	if v := e.view(id, a); v.Status != StatusPlaying || v.MediaOpen {
		t.Errorf("match table: %s, media %v", v.Status, v.MediaOpen)
	}
	_, err = e.svc.Join(bg, id, c)
	e.want(err, ErrNoTable)
	e.want(e.svc.Invite(bg, id, a, []uuid.UUID{c}), ErrForbidden)

	// Voice and video need both, and either can take it back.
	e.ok(e.svc.SetMedia(bg, id, a, a, true))
	if e.view(id, a).MediaOpen || e.w.publish[a.String()] {
		t.Error("one yes opened the camera")
	}
	e.want(e.svc.SetMedia(bg, id, a, b, true), ErrForbidden)
	e.ok(e.svc.SetMedia(bg, id, b, b, true))
	if !e.view(id, a).MediaOpen || !e.w.publish[a.String()] || !e.w.publish[b.String()] {
		t.Error("two yeses did not open it")
	}
	e.ok(e.svc.SetMedia(bg, id, a, a, false))
	if e.view(id, b).MediaOpen || e.w.publish[b.String()] {
		t.Error("taking it back left the other on")
	}

	// Leaving halfway keeps the two apart.
	e.ok(e.svc.Report(bg, id, a, b, "abuse", " rude "))
	e.want(e.svc.Report(bg, id, a, c, "abuse", ""), ErrNotAtTable)
	e.ok(e.svc.Leave(bg, id, b))
	e.ok(e.svc.Leave(bg, id, a))
	_, _ = e.svc.Match(bg, a, engine.GameCheckers)
	if r, _ = e.svc.Match(bg, b, engine.GameCheckers); r.TableID != nil {
		t.Error("put together again after leaving")
	}
}

func TestRematchBetweenStrangers(t *testing.T) {
	e := setup(t)
	e.exec(`DELETE FROM play_queue`)
	a, b := e.user(), e.user()
	_, _ = e.svc.Match(bg, a, engine.GameConnect4)
	r, err := e.svc.Match(bg, b, engine.GameConnect4)
	e.ok(err)
	id := *r.TableID
	e.ok(e.svc.Move(bg, id, a, raw(map[string]any{"type": "resign"})))
	e.ok(e.svc.Start(bg, id, a))
	if v := e.view(id, b); v.Status != StatusFinished {
		t.Fatal("one of two started the rematch")
	}
	e.ok(e.svc.Start(bg, id, b))
	if v := e.view(id, b); v.Status != StatusPlaying || v.People[0].Ready {
		t.Errorf("rematch: %s %+v", v.Status, v.People)
	}
}

func TestTwoPeoplePressPlayTogether(t *testing.T) {
	e := setup(t)
	for range 10 {
		e.exec(`DELETE FROM play_queue`)
		a, b := e.user(), e.user()
		var wg sync.WaitGroup
		for _, u := range []uuid.UUID{a, b} {
			wg.Add(1)
			go func() { defer wg.Done(); _, _ = e.svc.Match(bg, u, engine.GameMaka) }()
		}
		wg.Wait()
		ra, _ := e.svc.Match(bg, a, engine.GameMaka)
		rb, _ := e.svc.Match(bg, b, engine.GameMaka)
		if ra.TableID == nil || rb.TableID == nil || *ra.TableID != *rb.TableID {
			t.Fatalf("a %v, b %v", ra.TableID, rb.TableID)
		}
	}
}

// ── who is told ─────────────────────────────────────────────────────────────

func TestFansAreTold(t *testing.T) {
	e := setup(t)
	host, friend, quiet, stranger, curious, other := e.user(), e.user(), e.user(), e.user(), e.user(), e.user()
	e.befriend(host, friend)
	e.befriend(host, quiet)
	for _, u := range []uuid.UUID{friend, quiet, stranger, curious} {
		e.ok(e.svc.SetFavorite(bg, u, engine.GameChess, true))
	}
	e.ok(e.svc.SetFavorite(bg, other, engine.GameMaka, true))
	e.want(e.svc.SetFavorite(bg, other, "poker", true), engine.ErrUnknownGame)
	yes, no := true, false
	_, err := e.svc.PatchSettings(bg, quiet, SettingsPatch{NotifyFriends: &no})
	e.ok(err)
	_, err = e.svc.PatchSettings(bg, curious, SettingsPatch{NotifyAnyone: &yes})
	e.ok(err)

	told := func(u uuid.UUID) bool { return e.w.got(u, "play.wanted") }
	e.svc.tellFans(bg, host, engine.GameChess, false, uuid.Nil)
	if !told(friend) || told(quiet) || told(stranger) || told(curious) || told(other) {
		t.Errorf("friends table: friend %v quiet %v stranger %v curious %v other %v",
			told(friend), told(quiet), told(stranger), told(curious), told(other))
	}
	e.svc.tellFans(bg, host, engine.GameChess, true, uuid.Nil)
	if !told(curious) || told(stranger) {
		t.Errorf("open to anyone: curious %v stranger %v", told(curious), told(stranger))
	}
	if got := e.w.pushed(curious, "play.wanted_anyone"); got != "Há alguém para jogar Xadrez" {
		t.Errorf("a stranger's name got out, or the text is wrong: %q", got)
	}
	n := len(e.w.events)
	e.svc.tellFans(bg, host, engine.GameChess, true, uuid.Nil)
	if len(e.w.events) != n {
		t.Error("told twice within the hour")
	}
}

func TestInvitesAndHome(t *testing.T) {
	e := setup(t)
	host, friend, stranger, member := e.user(), e.user(), e.user(), e.user()
	e.befriend(host, friend)
	group := e.chat("group", host, member)
	e.befriend(host, member)
	id := e.open(host, engine.GameMaka, AccessFriends)
	e.ok(e.svc.Invite(bg, id, host, []uuid.UUID{friend, stranger}))
	if !e.w.got(friend, "play.invite") || e.w.got(stranger, "play.invite") {
		t.Error("invitations go to friends only")
	}
	home := func(u uuid.UUID) string {
		h, err := e.svc.Home(bg, u)
		e.ok(err)
		for _, c := range h.Tables {
			if c.ID == id {
				return c.Can
			}
		}
		return ""
	}
	if got := home(friend); got != CanJoin {
		t.Errorf("friend's home: %q", got)
	}
	if got := home(stranger); got != "" {
		t.Errorf("a friends' table on a stranger's home: %q", got)
	}
	e.ok(e.svc.Invite(bg, id, host, []uuid.UUID{member}))
	e.want(e.svc.Invite(bg, id, host, nil), ErrInvalid)
	if _, err := e.svc.Join(bg, id, member); err != nil {
		t.Errorf("invited by name: %v", err)
	}
	_, err := e.svc.Open(bg, stranger, engine.GameMaka, AccessFriends, &group)
	e.want(err, ErrInvalid)
	h, err := e.svc.Home(bg, host)
	e.ok(err)
	if h.Current == nil || *h.Current != id || len(h.Games) != len(engine.All()) {
		t.Errorf("host's home: %+v", h)
	}
}

// ── the road through life ───────────────────────────────────────────────────

func TestSixPeopleTakeTheRoad(t *testing.T) {
	e := setup(t)
	people := []uuid.UUID{e.user(), e.user(), e.user(), e.user(), e.user(), e.user()}
	host := people[0]
	id := e.open(host, engine.GameLife, AccessOpen)
	for _, u := range people[1:] {
		_, err := e.svc.Join(bg, id, u)
		e.ok(err)
	}
	e.ok(e.svc.Start(bg, id, host))
	v := e.view(id, host)
	if v.MaxPlayers != 6 || v.Match == nil || v.Match.Turn == "" {
		t.Fatalf("started: %+v", v.Match)
	}
	up := uuid.MustParse(v.Match.Turn)
	other := people[0]
	if other == up {
		other = people[1]
	}
	e.want(e.svc.Move(bg, id, other, raw(map[string]string{"type": "choose", "option": "work"})), engine.ErrNotYourTurn)
	e.want(e.svc.Move(bg, id, up, raw(map[string]string{"type": "spin"})), engine.ErrIllegalMove)
	e.ok(e.svc.Move(bg, id, up, raw(map[string]string{"type": "choose", "option": "study"})))
	e.ok(e.svc.Move(bg, id, up, raw(map[string]string{"type": "spin"})))

	// Whoever leaves is out, and the rest go on.
	e.ok(e.svc.Leave(bg, id, up))
	if v = e.view(id, other); v.Status != StatusPlaying || len(v.People) != 5 || v.Match.Turn == up.String() {
		t.Errorf("after one left: %s, %d people, turn %s", v.Status, len(v.People), v.Match.Turn)
	}
	e.ok(e.svc.SetFavorite(bg, host, engine.GameLife, true))
}
