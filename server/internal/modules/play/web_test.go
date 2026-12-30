package play

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
)

// fakePages is one game that runs in a page, "duel", for two people.
type fakePages struct {
	mu    sync.Mutex
	build string
	// gone builds are no longer handed out, and off is the game switched off.
	gone []string
	off  bool
	// barred may not open it: it is in a gallery that they are not let into.
	barred []uuid.UUID
}

func (f *fakePages) WebGame(_ context.Context, user uuid.UUID, id, build string) (Web, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if id != "duel" || f.off || slices.Contains(f.barred, user) {
		return Web{}, engine.ErrUnknownGame
	}
	if slices.Contains(f.gone, build) {
		return Web{}, ErrOldBuild
	}
	if build == "" {
		build = f.build
	}
	return Web{Build: build, Name: "Trumuno", Seats: 2}, nil
}

const duel = "web:duel"

func withPages(e *env) *fakePages {
	f := &fakePages{build: "one"}
	e.svc.WithWebGames(f)
	return f
}

// seatsAt is who sits where, and nobody for who only watches.
func (e *env) seatsAt(id, viewer uuid.UUID) (seats map[int]uuid.UUID, watching []uuid.UUID) {
	e.t.Helper()
	v := e.view(id, viewer)
	seats = map[int]uuid.UUID{}
	for _, p := range v.People {
		if p.Seat < v.Web.Seats {
			if _, taken := seats[p.Seat]; taken {
				e.t.Fatalf("two people in seat %d: %+v", p.Seat, v.People)
			}
			seats[p.Seat] = p.UserID
		} else {
			watching = append(watching, p.UserID)
		}
	}
	return seats, watching
}

func (e *env) wantSeats(id, viewer uuid.UUID, seats []uuid.UUID, watching ...uuid.UUID) {
	e.t.Helper()
	got, watch := e.seatsAt(id, viewer)
	for i, u := range seats {
		if got[i] != u {
			e.t.Fatalf("seat %d is of %s and not of %s", i, got[i], u)
		}
	}
	if len(got) != len(seats) || !slices.Equal(watch, watching) {
		e.t.Fatalf("seats %v, watching %v and not %v", got, watch, watching)
	}
}

func TestATableForAPage(t *testing.T) {
	e := setup(t)
	a, b := e.user(), e.user()
	chat := e.befriend(a, b)

	// Nobody has told this server of such games.
	_, err := e.svc.Open(bg, a, duel, AccessFriends, nil)
	e.want(err, engine.ErrUnknownGame)
	withPages(e)
	for _, game := range []string{"web:", "web:nothing", "duel", "web:duel "} {
		_, err := e.svc.Open(bg, a, game, AccessFriends, nil)
		e.want(err, engine.ErrUnknownGame)
	}

	v, opened, err := e.svc.Meet(bg, chat, a, duel)
	e.ok(err)
	if !opened || v.Game != duel || v.Web == nil || *v.Web != (Web{ID: "duel", Build: "one", Name: "Trumuno", Seats: 2}) {
		t.Fatalf("opened %+v with %+v", v, v.Web)
	}
	if v.MaxPlayers != 2 || v.MinPlayers != 1 || v.Status != StatusLobby || v.Match != nil || v.Options != nil {
		t.Errorf("a table for a page: %+v", v)
	}
	// The other one of the chat ends up at the same table.
	w, opened, err := e.svc.Meet(bg, chat, b, duel)
	e.ok(err)
	if opened || w.ID != v.ID {
		t.Errorf("another table was opened: %+v", w)
	}
	e.wantSeats(v.ID, a, []uuid.UUID{a, b})

	// There is nothing in it that the server could judge, start or change.
	e.want(e.svc.Start(bg, v.ID, a), ErrInvalid)
	e.want(e.svc.Move(bg, v.ID, a, raw(map[string]any{"type": "resign"})), ErrNotPlaying)
	chess := engine.GameChess
	e.want(e.svc.Patch(bg, v.ID, a, TablePatch{Game: &chess}), ErrInvalid)
	e.want(e.svc.Patch(bg, v.ID, a, TablePatch{Seats: []uuid.UUID{b, a}}), ErrInvalid)
	e.want(e.svc.Patch(bg, v.ID, a, TablePatch{Options: raw(map[string]any{"hand": 3})}), engine.ErrOptions)
	web := duel
	board := e.open(e.user(), engine.GameChess, AccessFriends)
	host := e.hostOf(board)
	e.want(e.svc.Patch(bg, board, host, TablePatch{Game: &web}), engine.ErrUnknownGame)
	e.want(e.svc.SetFavorite(bg, a, duel, true), engine.ErrUnknownGame)
	_, err = e.svc.Match(bg, a, "web:nothing")
	e.want(err, engine.ErrUnknownGame)
	_, err = e.svc.Ranking(bg, a, duel, RankFriends)
	e.want(err, engine.ErrUnknownGame)

	// Nobody is ever late in it.
	e.exec(`UPDATE play_tables SET created_at = NOW() - INTERVAL '3 days' WHERE id = $1`, v.ID)
	late, err := e.svc.repo.Late(bg)
	e.ok(err)
	if slices.Contains(late, v.ID) {
		t.Error("a table without a clock is late")
	}
	// A board has no seats to leave to others, and no room for moves.
	e.want(e.svc.Sit(bg, board, host, SeatChange{Play: true}), ErrInvalid)
	_, err = e.svc.Wire(bg, board, host)
	e.want(err, ErrInvalid)
}

func (e *env) hostOf(id uuid.UUID) (host uuid.UUID) {
	e.t.Helper()
	e.ok(e.db.QueryRow(bg, `SELECT host_id FROM play_tables WHERE id = $1`, id).Scan(&host))
	return host
}

func TestSeatsArePeoplesToKeep(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b, c, d, w := e.user(), e.user(), e.user(), e.user(), e.user()
	chat := e.chat("group", a, b, c, d, w)
	v, err := e.svc.Open(bg, a, duel, AccessFriends, &chat)
	e.ok(err)
	id := v.ID
	join := func(u uuid.UUID) { t.Helper(); _, err := e.svc.Join(bg, id, u); e.ok(err) }

	// One comes only to watch while there is a seat, and it stays free.
	r, err := e.svc.Watch(bg, id, w)
	e.ok(err)
	if p := r.Table.People[1]; p.UserID != w || !p.Watching {
		t.Fatalf("came to watch: %+v", r.Table.People)
	}
	join(b)
	join(c)
	join(d)
	e.wantSeats(id, a, []uuid.UUID{a, b}, w, c, d)

	// The seat goes to whoever has waited longest and wants it. The others keep theirs.
	e.ok(e.svc.Leave(bg, id, a))
	e.wantSeats(id, b, []uuid.UUID{c, b}, w, d)
	if host := e.hostOf(id); host != c {
		t.Errorf("the host is %s, and %s has the lowest seat", host, c)
	}

	// Back, there is a line.
	join(a)
	e.wantSeats(id, b, []uuid.UUID{c, b}, w, d, a)
	// Giving up the seat is watching from then on, and not going to the end of the line.
	e.ok(e.svc.Sit(bg, id, b, SeatChange{}))
	e.wantSeats(id, b, []uuid.UUID{c, d}, w, a, b)
	e.ok(e.svc.Leave(bg, id, d))
	e.wantSeats(id, b, []uuid.UUID{c, a}, w, b)
	e.ok(e.svc.Leave(bg, id, a))
	e.wantSeats(id, b, []uuid.UUID{c}, w, b)
	// Until they want to play again.
	e.ok(e.svc.Sit(bg, id, b, SeatChange{Play: true}))
	e.wantSeats(id, b, []uuid.UUID{c, b}, w)

	// A seat can be left to somebody, ahead of the line, and only by whoever has it.
	join(a)
	e.want(e.svc.Sit(bg, id, a, SeatChange{To: &w}), ErrInvalid)
	e.want(e.svc.Sit(bg, id, c, SeatChange{To: &b}), ErrInvalid)
	e.want(e.svc.Sit(bg, id, c, SeatChange{To: &d}), ErrNotAtTable)
	e.want(e.svc.Sit(bg, id, d, SeatChange{Play: true}), ErrNotAtTable)
	e.want(e.svc.Sit(bg, id, c, SeatChange{Play: true, To: &w}), ErrInvalid)
	e.ok(e.svc.Sit(bg, id, c, SeatChange{To: &w}))
	e.wantSeats(id, b, []uuid.UUID{w, b}, c, a)

	// Whoever is gone for good loses the seat, and it is somebody's at once.
	e.exec(`UPDATE play_people SET last_seen_at = NOW() - INTERVAL '1 minute' WHERE table_id = $1 AND user_id = $2`, id, w)
	NewSweeper(e.svc, time.Second, 45*time.Second).people(bg)
	e.wantSeats(id, b, []uuid.UUID{a, b}, c)

	// The last to leave closes it.
	for _, u := range []uuid.UUID{a, b, c} {
		e.ok(e.svc.Leave(bg, id, u))
	}
	_, err = e.svc.View(bg, id, a)
	e.want(err, ErrNoTable)
}

// Everybody of a big group presses at the same time.
func TestSixteenAtOnce(t *testing.T) {
	e := setup(t)
	withPages(e)
	people := make([]uuid.UUID, 19)
	for i := range people {
		people[i] = e.user()
	}
	chat := e.chat("group", people...)
	v, err := e.svc.Open(bg, people[0], duel, AccessFriends, &chat)
	e.ok(err)
	var wg sync.WaitGroup
	errs := make([]error, len(people))
	for i, u := range people[1:] {
		wg.Go(func() { _, errs[i] = e.svc.Join(bg, v.ID, u) })
	}
	wg.Wait()
	full := 0
	for _, err := range errs {
		if err != nil {
			e.want(err, ErrFull)
			full++
		}
	}
	seats, watching := e.seatsAt(v.ID, people[0])
	if full != 3 || len(seats) != 2 || len(watching) != 14 {
		t.Errorf("%d were told that it is full, %d sit and %d watch", full, len(seats), len(watching))
	}
	card, err := e.svc.Look(bg, v.ID, people[0])
	e.ok(err)
	if card.MaxPeople != 16 || card.Web == nil {
		t.Errorf("its card: %+v", card)
	}
}

func TestTheRightToSendFollowsTheSeat(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b, c, out := e.user(), e.user(), e.user(), e.user()
	chat := e.chat("group", a, b, c, out)
	v, err := e.svc.Open(bg, a, duel, AccessFriends, &chat)
	e.ok(err)
	room := "game:" + v.ID.String()
	may := func(u uuid.UUID) livekit.Role {
		e.w.mu.Lock()
		defer e.w.mu.Unlock()
		return e.w.roles[room+" "+u.String()]
	}
	sends, listens := livekit.Role{Subscribe: true, Data: true}, livekit.Role{Subscribe: true}

	for i, u := range []uuid.UUID{a, b, c} {
		_, err := e.svc.Join(bg, v.ID, u)
		e.ok(err)
		w, err := e.svc.Wire(bg, v.ID, u)
		e.ok(err)
		want := sends
		if i == 2 {
			want = listens
		}
		if w.Room != room || w.URL == "" || w.Token == "" || w.Place != "" || (w.Seat != nil) != (i < 2) || i < 2 && *w.Seat != i || may(u) != want {
			t.Fatalf("person %d was let into %+v with %+v", i, w, may(u))
		}
	}
	// Whoever is not at the table is not let in, however they know of it.
	_, err = e.svc.Wire(bg, v.ID, out)
	e.want(err, ErrNotAtTable)

	e.ok(e.svc.Sit(bg, v.ID, a, SeatChange{To: &c}))
	if may(a) != listens || may(c) != sends || may(b) != sends {
		t.Errorf("after giving the seat: %+v %+v %+v", may(a), may(b), may(c))
	}
	e.ok(e.svc.Sit(bg, v.ID, a, SeatChange{Play: true}))
	e.ok(e.svc.Leave(bg, v.ID, b))
	if may(a) != sends {
		t.Error("whoever got the free seat cannot send")
	}
	if !slices.Contains(e.w.out, room+" "+b.String()) {
		t.Errorf("whoever left is still in the room: %v", e.w.out)
	}
	_, err = e.svc.Wire(bg, v.ID, b)
	e.want(err, ErrNotAtTable)
	// The host puts somebody out, and they are out of the moves too.
	e.ok(e.svc.Kick(bg, v.ID, a, c))
	if !slices.Contains(e.w.out, room+" "+c.String()) {
		t.Errorf("whoever was put out is still in the room: %v", e.w.out)
	}
	_, err = e.svc.Join(bg, v.ID, c)
	e.want(err, ErrNoTable)

	// The voice is of those who play: sixteen at once are too many.
	_, err = e.svc.Join(bg, v.ID, b)
	e.ok(err)
	_, err = e.svc.Watch(bg, v.ID, out)
	e.ok(err)
	for u, want := range map[uuid.UUID]bool{a: true, b: true, out: false} {
		g, err := e.svc.Media(bg, v.ID, u)
		e.ok(err)
		if g.Publish != want || e.view(v.ID, u).MediaOpen != want {
			t.Errorf("may be heard: %v, and not %v", g.Publish, want)
		}
	}
}

func TestABuildIsKept(t *testing.T) {
	e := setup(t)
	pages := withPages(e)
	a, b, c := e.user(), e.user(), e.user()
	chat := e.chat("group", a, b, c)
	v, _, err := e.svc.Meet(bg, chat, a, duel)
	e.ok(err)

	// A new release does not change what people are playing.
	pages.build = "two"
	w, opened, err := e.svc.Meet(bg, chat, b, duel)
	e.ok(err)
	if opened || w.ID != v.ID || w.Web.Build != "one" {
		t.Fatalf("the table changed under them: %+v", w.Web)
	}
	// Its files are gone: whoever has it open goes on, and whoever comes gets a table with the new one.
	pages.gone = []string{"one"}
	_, err = e.svc.Join(bg, v.ID, c)
	e.want(err, ErrOldBuild)
	_, err = e.svc.Heartbeat(bg, v.ID, a)
	e.ok(err)
	w, opened, err = e.svc.Meet(bg, chat, c, duel)
	e.ok(err)
	if !opened || w.ID == v.ID || w.Web.Build != "two" {
		t.Fatalf("met at %+v", w)
	}
	// Somebody who may not open the game does not come in by a link to its table.
	pages.barred = []uuid.UUID{b}
	_, err = e.svc.Join(bg, w.ID, b)
	e.want(err, engine.ErrUnknownGame)
	_, _, err = e.svc.Meet(bg, chat, b, duel)
	e.want(err, engine.ErrUnknownGame)

	// Switched off, it is over for everybody with the next sign that they are there.
	pages.barred, pages.off = nil, true
	_, err = e.svc.Heartbeat(bg, w.ID, c)
	e.want(err, ErrNotAtTable)
	_, err = e.svc.View(bg, w.ID, c)
	e.want(err, ErrNoTable)
}

func TestWhichBuildsArePlayed(t *testing.T) {
	e := setup(t)
	pages := withPages(e)
	on, off := uuid.New(), uuid.New()
	a := e.user()
	pages.build = off.String()
	id := e.open(a, duel, AccessFriends)
	pages.build = on.String()
	e.ok(e.svc.Leave(bg, id, a))
	e.open(a, duel, AccessFriends)
	got, err := e.svc.Playing(bg, []uuid.UUID{on, off, uuid.New()})
	e.ok(err)
	if len(got) != 1 || !got[on] {
		t.Errorf("played now: %v, and it is %s", got, on)
	}
	if got, err := e.svc.Playing(bg, nil); err != nil || len(got) != 0 {
		t.Errorf("of none, %v %v", got, err)
	}
}

func TestAPageInACall(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b, c := e.user(), e.user(), e.user()
	p := inCall(e, a, b, c)
	e.w.forget()
	v, err := e.svc.OpenAt(bg, OriginCall, p.chat, a, duel)
	e.ok(err)
	if v.Table == nil || v.Table.Web == nil || v.Table.Origin != OriginCall {
		t.Fatalf("in the call: %+v", v)
	}
	// Told under a name that apps from before these games leave alone.
	if !e.w.got(b, "play.web.place") || e.w.got(b, "play.place") {
		t.Error("whoever is in the call was not told, or was told in a way that breaks an older app")
	}
	_, err = e.svc.Join(bg, v.Table.ID, b)
	e.ok(err)
	// There is a room already, the one of the call, for those with a seat and for those without.
	for u, seat := range map[uuid.UUID]int{a: 0, b: 1, c: -1} {
		w, err := e.svc.Wire(bg, v.Table.ID, u)
		e.ok(err)
		if w.Place != OriginCall || w.Token != "" || w.Room != "" || (w.Seat != nil) != (seat >= 0) || seat >= 0 && *w.Seat != seat {
			t.Errorf("seat %d: %+v", seat, w)
		}
	}
	_, err = e.svc.Wire(bg, v.Table.ID, e.user())
	e.want(err, ErrNoTable)
	// One who hangs up loses the seat.
	p.inCall = []uuid.UUID{a, c}
	_, err = e.svc.Heartbeat(bg, v.Table.ID, b)
	e.want(err, ErrNotAtTable)
	e.wantSeats(v.Table.ID, a, []uuid.UUID{a})
}

func TestInvitedToAPage(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b := e.user(), e.user()
	e.befriend(a, b)
	e.exec(`INSERT INTO play_favorites (user_id, game) VALUES ($1, 'chess')`, b)
	id := e.open(a, duel, AccessFriends)
	e.ok(e.svc.Invite(bg, id, a, []uuid.UUID{b}))
	if !e.w.got(b, "play.web.invite") || e.w.got(b, "play.invite") {
		t.Error("the invitation has the name that an older app would act on")
	}
	if title := e.w.pushed(b, "play.web.invite"); !strings.Contains(title, "enviou-lhe um convite para a mesa") {
		t.Errorf("the push says %q", title)
	}
	for lang, want := range map[string]string{"pt": "Trumuno, e há um lugar para si", "en": "Trumuno, and there is a seat for you"} {
		if _, body := pushText(pushInvite, "Bia", Table{Game: duel, Web: &Web{Name: "Trumuno"}}, lang); body != want {
			t.Errorf("%s: %q", lang, body)
		}
	}
	time.Sleep(50 * time.Millisecond)
	if e.w.got(b, "play.wanted") {
		t.Error("told as if it were one of the games that people wait for")
	}
}

// An app from before these games does not hear of their tables: it would fail to
// draw them, in the list of a chat as much as by a link.
func TestOlderAppsAreNotToldOfPages(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b := e.user(), e.user()
	chat := e.befriend(a, b)
	page := e.openIn(a, duel, &chat)
	other := e.user()
	e.befriend(other, b)
	e.open(other, engine.GameChess, AccessFriends)

	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r.Group("/api", func(c *gin.Context) {
		c.Set("auth.user_id", uuid.MustParse(c.GetHeader("X-User"))) // what the Auth middleware leaves
	}), NewController(e.svc))
	ask := func(user uuid.UUID, method, path, body string) (int, string) {
		t.Helper()
		req := httptest.NewRequest(method, "/api/play"+path, strings.NewReader(body))
		req.Header.Set("X-User", user.String())
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code, w.Body.String()
	}
	at := "/tables/" + page.String()
	for _, path := range []string{"/home", "/chats/" + chat.String()} {
		if code, body := ask(b, "GET", path, ""); code != http.StatusOK || strings.Contains(body, duel) {
			t.Errorf("%s: %d %s", path, code, body)
		}
		if code, body := ask(b, "GET", path+"?web=1", ""); code != http.StatusOK || !strings.Contains(body, duel) {
			t.Errorf("%s with the pages: %d %s", path, code, body)
		}
	}
	if _, body := ask(b, "GET", "/home", ""); !strings.Contains(body, engine.GameChess) {
		t.Errorf("the others are gone too: %s", body)
	}
	// The way back to a table of theirs, and the table itself, by a link.
	for path, user := range map[string]uuid.UUID{at: a, at + "/card": b} {
		if code, _ := ask(user, "GET", path, ""); code != http.StatusNotFound {
			t.Errorf("%s: %d", path, code)
		}
		if code, _ := ask(user, "GET", path+"?web=1", ""); code != http.StatusOK {
			t.Errorf("%s with the pages: %d", path, code)
		}
	}
	var home struct{ Current *uuid.UUID }
	_, body := ask(a, "GET", "/home", "")
	if json.Unmarshal([]byte(body), &home); home.Current != nil {
		t.Error("an older app is sent back to a table that it cannot show")
	}
	_, body = ask(a, "GET", "/home?web=1", "")
	if json.Unmarshal([]byte(body), &home); home.Current == nil || *home.Current != page {
		t.Errorf("no way back: %s", body)
	}

	// Coming in with and without a body, the seat, and the wire.
	if code, body := ask(b, "POST", at+"/join", `{"watch": true}`); code != http.StatusOK || !strings.Contains(body, `"watching":true`) {
		t.Fatalf("to watch: %d %s", code, body)
	}
	if code, body := ask(b, "PUT", at+"/seat", `{"play": true}`); code != http.StatusNoContent {
		t.Fatalf("to play: %d %s", code, body)
	}
	if code, body := ask(b, "GET", at+"/wire", ""); code != http.StatusOK || !strings.Contains(body, `"seat":1`) || !strings.Contains(body, `"room":"game:`) {
		t.Fatalf("the wire: %d %s", code, body)
	}
	if code, _ := ask(b, "POST", at+"/leave", ""); code != http.StatusNoContent {
		t.Fatal("cannot leave")
	}
	if code, body := ask(b, "POST", at+"/join", ""); code != http.StatusOK || strings.Contains(body, `"watching":true`) {
		t.Fatalf("to play from the start: %d %s", code, body)
	}
	if code, _ := ask(b, "POST", at+"/join", `{"watch": 3}`); code != http.StatusBadRequest {
		t.Errorf("a body that makes no sense: %d", code)
	}
}

func (e *env) openIn(host uuid.UUID, game string, chat *uuid.UUID) uuid.UUID {
	e.t.Helper()
	v, err := e.svc.Open(bg, host, game, AccessFriends, chat)
	e.ok(err)
	return v.ID
}

// strangerAt looks for somebody to play the page with, and says at which table.
func (e *env) strangerAt(user uuid.UUID) uuid.UUID {
	e.t.Helper()
	m, err := e.svc.Match(bg, user, duel)
	e.ok(err)
	if m.TableID == nil {
		e.t.Fatal("no table")
	}
	return *m.TableID
}

func TestStrangersAtAPage(t *testing.T) {
	e := setup(t)
	pages := withPages(e)
	a, b, c := e.user(), e.user(), e.user()
	e.exec(`UPDATE play_settings SET strangers_ok_at = NULL WHERE user_id = $1`, a)
	_, err := e.svc.Match(bg, a, duel)
	e.want(err, ErrConsent)
	yes := true
	_, err = e.svc.PatchSettings(bg, a, SettingsPatch{StrangersOK: &yes})
	e.ok(err)

	// The first one is at a table alone, asked for once or twice.
	at := e.strangerAt(a)
	if again := e.strangerAt(a); again != at {
		t.Fatal("asked again, and it is another table")
	}
	e.wantSeats(at, a, []uuid.UUID{a})
	// The next one comes to it, and the third finds no seat there.
	if got := e.strangerAt(b); got != at {
		t.Fatal("the second did not find the first")
	}
	e.wantSeats(at, a, []uuid.UUID{a, b})
	third := e.strangerAt(c)
	if third == at {
		t.Fatal("three at a game for two")
	}

	// Nobody gets in with the address, calls others to it, or talks.
	d := e.user()
	_, err = e.svc.Join(bg, at, d)
	e.want(err, ErrNoTable)
	e.want(e.svc.Invite(bg, at, a, []uuid.UUID{d}), ErrForbidden)
	if g, err := e.svc.Media(bg, at, a); err != nil || g.Publish {
		t.Fatalf("a stranger may speak: %+v, %v", g, err)
	}

	// One gets up. For a while they are not put together again, and others are.
	e.ok(e.svc.Leave(bg, at, b))
	if got := e.strangerAt(b); got != third {
		t.Fatal("back with who they had just left, or alone")
	}
	e.wantSeats(at, a, []uuid.UUID{a})

	// Another version is another game.
	pages.mu.Lock()
	pages.build = "two"
	pages.mu.Unlock()
	if got := e.strangerAt(d); got == at {
		t.Fatal("two versions at one table")
	}
}

func TestStrangersWhoAreKeptApart(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b, c := e.user(), e.user(), e.user()
	at := e.strangerAt(a)
	e.exec(`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, a, b)
	if e.strangerAt(b) == at {
		t.Fatal("put with somebody who blocked them")
	}
	// Whoever closed the app without a word is not waiting.
	e.exec(`UPDATE play_people SET last_seen_at = NOW() - INTERVAL '1 minute' WHERE user_id = ANY($1::uuid[])`, []string{a.String(), b.String()})
	if got := e.strangerAt(c); got == at {
		t.Fatal("put with somebody who is gone")
	}
}

func TestManyPressItTogether(t *testing.T) {
	e := setup(t)
	withPages(e)
	const n = 8
	who := make([]uuid.UUID, n)
	for i := range who {
		who[i] = e.user()
	}
	got := make([]uuid.UUID, n)
	var wg sync.WaitGroup
	for i, u := range who {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if m, err := e.svc.Match(bg, u, duel); err == nil && m.TableID != nil {
				got[i] = *m.TableID
			}
		}()
	}
	wg.Wait()
	count := map[uuid.UUID]int{}
	for _, id := range got {
		count[id]++
	}
	if len(count) != n/2 || count[uuid.Nil] != 0 {
		t.Fatalf("%d people at %v", n, count)
	}
}
