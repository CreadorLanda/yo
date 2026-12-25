package play

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

// ludoSeen is what an app reads of a game of Ludo.
type ludoSeen struct {
	Seats []struct {
		UserID uuid.UUID `json:"user_id"`
		Color  int       `json:"color"`
		Pieces []int     `json:"pieces"`
		Place  int       `json:"place"`
		Gone   bool      `json:"gone"`
	} `json:"seats"`
	Phase   string `json:"phase"`
	Ply     int    `json:"ply"`
	Die     int    `json:"die"`
	CanRoll bool   `json:"can_roll"`
	Movable []int  `json:"movable"`
	Event   struct {
		Seq   int    `json:"seq"`
		Kind  string `json:"kind"`
		Die   int    `json:"die"`
		Piece *int   `json:"piece"`
		To    int    `json:"to"`
		Auto  bool   `json:"auto"`
	} `json:"event"`
	Standings []uuid.UUID `json:"standings"`
}

func (e *env) ludo(id, user uuid.UUID) (ludoSeen, TableView) {
	e.t.Helper()
	v := e.view(id, user)
	var seen ludoSeen
	if v.Match != nil {
		e.ok(json.Unmarshal(raw(v.Match.View), &seen))
	}
	return seen, v
}

// ludoTable sits these many people down to a match that has begun.
func (e *env) ludoTable(n int, options any) (id uuid.UUID, people []uuid.UUID) {
	e.t.Helper()
	host := e.user()
	people = []uuid.UUID{host}
	id = e.open(host, engine.GameLudo, AccessFriends)
	for range n - 1 {
		p := e.user()
		e.befriend(host, p)
		_, err := e.svc.Join(bg, id, p)
		e.ok(err)
		people = append(people, p)
	}
	if options != nil {
		e.ok(e.svc.Patch(bg, id, host, TablePatch{Options: raw(options)}))
	}
	e.ok(e.svc.Start(bg, id, host))
	return id, people
}

func (s ludoSeen) move() map[string]any {
	switch {
	case s.CanRoll:
		return map[string]any{"type": "roll", "ply": s.Ply}
	case len(s.Movable) > 0:
		return map[string]any{"type": "move", "piece": s.Movable[0], "ply": s.Ply}
	}
	return nil
}

// doctor changes the state of a game by hand, for a test about what follows.
func (e *env) doctor(id uuid.UUID, change func(map[string]any)) {
	e.t.Helper()
	e.ok(e.svc.play(bg, id, func(tt *TableTx, _ engine.Rules) (json.RawMessage, error) {
		var s map[string]any
		e.ok(json.Unmarshal(tt.T.State, &s))
		change(s)
		return raw(s), nil
	}))
}

// A whole match over the service, every move taken from what the app is shown.
func TestLudoAtATable(t *testing.T) {
	e := setup(t)
	id, people := e.ludoTable(4, map[string]any{"short": true})
	moves := 0
	for ; moves < 3000; moves++ {
		v := e.view(id, people[0])
		if v.Status != StatusPlaying {
			break
		}
		up := uuid.MustParse(v.Match.Turn)
		seen, _ := e.ludo(id, up)
		if seen.move() == nil {
			t.Fatalf("move %d: %s is up and may do nothing: %+v", moves, up, seen)
		}
		if other, _ := e.ludo(id, people[(slices.Index(people, up)+1)%4]); other.move() != nil {
			t.Fatalf("move %d: someone else may play: %+v", moves, other)
		}
		e.ok(e.svc.Move(bg, id, up, raw(seen.move())))
	}
	seen, v := e.ludo(id, people[1])
	if v.Status != StatusFinished || v.Match.Reason != engine.ReasonWin || len(seen.Standings) != 4 || v.Match.Winner != seen.Standings[0].String() {
		t.Fatalf("after %d moves: %s %+v", moves, v.Status, v.Match)
	}
	for _, p := range v.People {
		if (p.Wins == 1) != (p.UserID == seen.Standings[0]) {
			t.Errorf("%s has %d wins", p.UserID, p.Wins)
		}
	}
	e.ok(e.svc.Start(bg, id, people[0]))
	if again, v := e.ludo(id, people[0]); v.Status != StatusPlaying || again.Phase != "roll" || !slices.Equal(again.Seats[0].Pieces, []int{-1, -1}) {
		t.Errorf("another match keeps the options and starts over: %+v", again)
	}
}

func TestLudoComingBack(t *testing.T) {
	e := setup(t)
	id, people := e.ludoTable(3, nil)
	a := people[1]
	e.doctor(id, func(s map[string]any) {
		s["pieces"] = [][]int{{-1, -1, -1, -1}, {3, 20, -1, -1}, {-1, -1, -1, -1}}
		s["up"], s["phase"], s["die"] = a.String(), "move", 4
	})
	seen, v := e.ludo(id, a)
	if seen.Die != 4 || !slices.Equal(seen.Movable, []int{0, 1}) || v.Match.Turn != a.String() || v.Match.Deadline == nil {
		t.Fatalf("what they came back to: %+v", seen)
	}
	res, err := e.svc.Join(bg, id, a)
	e.ok(err)
	var again ludoSeen
	e.ok(json.Unmarshal(raw(res.Table.Match.View), &again))
	if !slices.Equal(again.Movable, seen.Movable) || again.Die != 4 {
		t.Errorf("by the door: %+v", again)
	}
	e.ok(e.svc.Move(bg, id, a, raw(map[string]any{"type": "move", "piece": 1, "ply": seen.Ply})))
	if seen, _ = e.ludo(id, people[0]); !slices.Equal(seen.Seats[1].Pieces, []int{3, 24, -1, -1}) {
		t.Errorf("after the move: %+v", seen.Seats)
	}
}

func TestLudoMovesThatCross(t *testing.T) {
	e := setup(t)
	id, people := e.ludoTable(3, nil)
	v := e.view(id, people[0])
	up := uuid.MustParse(v.Match.Turn)
	roll := raw(map[string]any{"type": "roll", "ply": 0})
	errs := make([]error, 10)
	var wg sync.WaitGroup
	for i := range errs {
		wg.Go(func() { errs[i] = e.svc.Move(bg, id, up, roll) })
	}
	wg.Wait()
	for _, err := range errs {
		if err != nil && !errors.Is(err, engine.ErrStale) {
			t.Errorf("refused with %v", err)
		}
	}
	seen, now := e.ludo(id, up)
	if seen.Ply != 1 || now.Version != v.Version+1 || seen.Event.Die < 1 || seen.Event.Die > 6 {
		t.Fatalf("one die for ten requests: %+v, version %d after %d", seen, now.Version, v.Version)
	}
	// The end of the time and the move that arrives with it: one of them.
	up = uuid.MustParse(now.Match.Turn)
	seen, _ = e.ludo(id, up)
	e.now = e.now.Add(21 * time.Second)
	wg.Go(func() { _ = e.svc.timeout(bg, id) })
	wg.Go(func() { _ = e.svc.Move(bg, id, up, raw(seen.move())) })
	wg.Wait()
	if after, _ := e.ludo(id, up); after.Ply != seen.Ply+1 {
		t.Errorf("ply %d after %d", after.Ply, seen.Ply)
	}
}

func TestLudoSomeoneGoesQuiet(t *testing.T) {
	e := setup(t)
	id, people := e.ludoTable(3, nil)
	e.doctor(id, func(s map[string]any) {
		s["pieces"] = [][]int{{5, 9, -1, -1}, {3, 20, -1, -1}, {-1, -1, -1, -1}}
		s["up"], s["phase"] = people[0].String(), "roll"
	})
	e.exec(`UPDATE play_people SET last_seen_at = NOW() - INTERVAL '1 minute' WHERE table_id = $1 AND user_id = $2`, id, people[0])
	NewSweeper(e.svc, time.Second, 45*time.Second).people(bg)
	seen, v := e.ludo(id, people[1])
	if v.Status != StatusPlaying || v.Match.Turn != people[1].String() || !seen.Seats[0].Gone || !slices.Equal(seen.Seats[0].Pieces, []int{-1, -1, -1, -1}) {
		t.Fatalf("after a went quiet: %+v %+v", v.Match, seen)
	}
	_, err := e.svc.Join(bg, id, people[0])
	e.ok(err)
	if seen, _ = e.ludo(id, people[0]); seen.move() != nil {
		t.Errorf("back to watch, and may play: %+v", seen)
	}
	e.ok(e.svc.Leave(bg, id, people[2]))
	if v = e.view(id, people[1]); v.Status != StatusFinished || v.Match.Reason != engine.ReasonLeft || v.Match.Winner != people[1].String() {
		t.Errorf("alone at the table: %+v", v.Match)
	}
}

// Everyone sees the board, and nobody but whoever is up what may move. What
// comes next is nowhere to be read: there is no die until it is thrown.
func TestLudoWhatIsSent(t *testing.T) {
	e := setup(t)
	id, people := e.ludoTable(2, nil)
	up := uuid.MustParse(e.view(id, people[0]).Match.Turn)
	for _, p := range people {
		if seen, v := e.ludo(id, p); seen.Die != 0 || strings.Contains(string(raw(v)), `"idle"`) || strings.Contains(string(raw(v)), `"done"`) {
			t.Errorf("%+v", seen)
		}
	}
	// A phone that says what it threw is not believed.
	e.ok(e.svc.Move(bg, id, up, raw(map[string]any{"type": "roll", "ply": 0, "die": 9, "to": 56})))
	if seen, _ := e.ludo(id, up); seen.Event.Die > 6 || slices.Contains(seen.Seats[slices.Index(people, up)].Pieces, 56) {
		t.Errorf("%+v", seen)
	}
}

func TestLudoIsFoundByStrangers(t *testing.T) {
	e := setup(t)
	e.exec(`DELETE FROM play_queue`)
	a, b := e.user(), e.user()
	_, err := e.svc.Match(bg, a, engine.GameLudo)
	e.ok(err)
	r, err := e.svc.Match(bg, b, engine.GameLudo)
	e.ok(err)
	if r.TableID == nil {
		t.Fatal("two people who want Ludo were not put together")
	}
	if seen, v := e.ludo(*r.TableID, a); v.Status != StatusPlaying || seen.Seats[0].Color != 0 || seen.Seats[1].Color != 2 {
		t.Errorf("%s %+v", v.Status, seen.Seats)
	}
	e.ok(e.svc.SetFavorite(bg, a, engine.GameLudo, true))
}

func TestLudoOverHTTP(t *testing.T) {
	e := setup(t)
	id, people := e.ludoTable(2, nil)
	up := uuid.MustParse(e.view(id, people[0]).Match.Turn)
	other := people[1-slices.Index(people, up)]
	c := NewController(e.svc)
	if w := post(c.PostMove, id, other, `{"type":"roll","ply":0}`); w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "not_your_turn") {
		t.Errorf("out of turn: %d %s", w.Code, w.Body)
	}
	for i := range 2 {
		if w := post(c.PostMove, id, up, `{"type":"roll","ply":0}`); w.Code != http.StatusNoContent {
			t.Errorf("sent %d times: %d %s", i+1, w.Code, w.Body)
		}
	}
	if w := post(c.PostMove, id, up, `{"type":"move","piece":0,"ply":0}`); w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "stale_move") {
		t.Errorf("too late: %d %s", w.Code, w.Body)
	}
	lobby := e.open(other, engine.GameLudo, AccessFriends)
	if w := post(c.PatchTable, lobby, other, `{"options":{"dice":2}}`); w.Code != http.StatusBadRequest {
		t.Errorf("an option there is not: %d %s", w.Code, w.Body)
	}
	if w := post(c.PatchTable, lobby, other, `{"options":{"blocks":false}}`); w.Code != http.StatusNoContent {
		t.Errorf("no barriers: %d %s", w.Code, w.Body)
	}
}
