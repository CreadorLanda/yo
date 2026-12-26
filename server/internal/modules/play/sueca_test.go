package play

import (
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

// suecaSeen is what an app reads of a game of Sueca.
type suecaSeen struct {
	Seats []struct {
		UserID uuid.UUID `json:"user_id"`
		Cards  int       `json:"cards"`
		Away   bool      `json:"away"`
	} `json:"seats"`
	Hand     []frenchCard `json:"hand"`
	Phase    string       `json:"phase"`
	Ply      int          `json:"ply"`
	Playable []int        `json:"playable"`
	CanNext  bool         `json:"can_next"`
	CanBack  bool         `json:"can_back"`
	Points   *[2]int      `json:"points"`
	Games    [2]int       `json:"games"`
	Target   int          `json:"target"`
}

func (e *env) sueca(id, user uuid.UUID) (suecaSeen, TableView) {
	e.t.Helper()
	v := e.view(id, user)
	var seen suecaSeen
	if v.Match != nil {
		e.ok(json.Unmarshal(raw(v.Match.View), &seen))
	}
	return seen, v
}

// suecaTable sits these many people down to a match that has begun.
func (e *env) suecaTable(n int, options any) (id uuid.UUID, people []uuid.UUID) {
	e.t.Helper()
	host := e.user()
	people = []uuid.UUID{host}
	id = e.open(host, engine.GameSueca, AccessFriends)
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

// turnSueca plays whatever is next: a card of whoever is up, or the next hand.
// Away people are left to the clock.
func (e *env) turnSueca(id uuid.UUID, watching uuid.UUID) {
	e.t.Helper()
	seen, v := e.sueca(id, watching)
	switch {
	case v.Match.Turn == "":
		for _, p := range v.People {
			if s, _ := e.sueca(id, p.UserID); s.CanNext {
				e.ok(e.svc.Move(bg, id, p.UserID, raw(map[string]any{"type": "next", "ply": s.Ply})))
				return
			}
		}
		e.t.Fatalf("nobody may go on: %+v", seen)
	case slices.ContainsFunc(v.People, func(p Person) bool { return p.UserID.String() == v.Match.Turn }):
		up := uuid.MustParse(v.Match.Turn)
		s, _ := e.sueca(id, up)
		if len(s.Playable) == 0 {
			e.t.Fatalf("%s is up and may do nothing: %+v", up, s)
		}
		e.ok(e.svc.Move(bg, id, up, raw(map[string]any{"type": "play", "card": s.Playable[0], "ply": s.Ply})))
	default:
		e.now = v.Match.Deadline.Add(time.Millisecond)
		e.ok(e.svc.timeout(bg, id))
	}
}

// untilSueca plays on until the table is as asked.
func (e *env) untilSueca(id, watching uuid.UUID, there func(suecaSeen, TableView) bool) (suecaSeen, TableView) {
	e.t.Helper()
	for range 4000 {
		seen, v := e.sueca(id, watching)
		if there(seen, v) {
			return seen, v
		}
		if v.Status != StatusPlaying {
			e.t.Fatalf("stopped before that: %s %+v", v.Status, seen)
		}
		e.turnSueca(id, watching)
	}
	e.t.Fatal("never got there")
	return suecaSeen{}, TableView{}
}

// suecaCounted is a table of four with one hand over and the match not: now and
// then one hand is worth all the games there are.
func (e *env) suecaCounted() (id uuid.UUID, people []uuid.UUID) {
	e.t.Helper()
	for {
		id, people = e.suecaTable(4, nil)
		s, _ := e.untilSueca(id, people[0], func(s suecaSeen, v TableView) bool { return s.Phase == "count" || finished(s, v) })
		if s.Phase == "count" {
			return id, people
		}
	}
}

// lastHand puts a short match at one game each, so that the hand being played
// ends it.
func (e *env) lastHand(id uuid.UUID) {
	e.t.Helper()
	e.ok(e.svc.play(bg, id, func(tt *TableTx, _ engine.Rules) (json.RawMessage, error) {
		var s map[string]any
		e.ok(json.Unmarshal(tt.T.State, &s))
		s["games"] = []int{1, 1}
		return raw(s), nil
	}))
}

func finished(_ suecaSeen, v TableView) bool { return v.Status == StatusFinished }

func order(v TableView) []uuid.UUID {
	out := []uuid.UUID{}
	for _, p := range v.People {
		out = append(out, p.UserID)
	}
	return out
}

// A whole match over the service, every move taken from what the app is shown.
func TestSuecaAtATable(t *testing.T) {
	e := setup(t)
	id, people := e.suecaTable(4, map[string]any{"short": true})
	first, _ := e.sueca(id, people[0])
	if first.Target != 2 || len(first.Hand) != 10 || len(first.Seats) != 4 {
		t.Fatalf("the deal: %+v", first)
	}
	seen, v := e.untilSueca(id, people[0], finished)
	if len(v.Match.Winners) != 2 || v.Match.Reason != engine.ReasonWin || max(seen.Games[0], seen.Games[1]) < 2 {
		t.Fatalf("the end: %+v %+v", v.Match, seen.Games)
	}
	for i, p := range people {
		won := slices.Contains(v.Match.Winners, p.String())
		if won != slices.Contains(v.Match.Winners, people[(i+2)%4].String()) {
			t.Errorf("a pair split: %v of %v", v.Match.Winners, people)
		}
		if wins := v.People[i].Wins; (wins == 1) != won {
			t.Errorf("%s won %v and has %d wins", p, won, wins)
		}
	}
	// The next one starts from nothing.
	e.ok(e.svc.Start(bg, id, people[0]))
	if again, v := e.sueca(id, people[0]); v.Status != StatusPlaying || again.Games != [2]int{} {
		t.Errorf("again: %s %+v", v.Status, again.Games)
	}
}

// Whoever leaves gets their cards back on returning, and nobody loses the match.
func TestSuecaLeavingAndComingBack(t *testing.T) {
	e := setup(t)
	id, people := e.suecaTable(4, nil)
	before, _ := e.sueca(id, people[1])
	e.ok(e.svc.Leave(bg, id, people[1]))
	seen, v := e.sueca(id, people[0])
	if v.Status != StatusPlaying || !seen.Seats[1].Away || len(v.People) != 3 {
		t.Fatalf("someone left: %s %+v", v.Status, seen.Seats)
	}
	r, err := e.svc.Join(bg, id, people[1])
	e.ok(err)
	if r.Table == nil {
		t.Fatal("not let back in")
	}
	back, v := e.sueca(id, people[1])
	if back.Seats[1].Away || !slices.Equal(back.Hand, before.Hand) || v.Status != StatusPlaying {
		t.Errorf("their cards: %+v, had %+v", back, before.Hand)
	}
}

// With a place empty the match stands in the waiting room, score and all, and
// goes on by itself when there are four, the newcomer in the empty place.
func TestSuecaWaitsForAFourth(t *testing.T) {
	e := setup(t)
	id, people := e.suecaCounted()
	kept, _ := e.sueca(id, people[0])
	e.ok(e.svc.Leave(bg, id, people[1]))
	e.turnSueca(id, people[0])
	seen, v := e.sueca(id, people[0])
	if v.Status != StatusLobby || v.Match == nil || v.Match.Over || seen.Phase != "wait" || seen.Games != kept.Games || v.Match.Deadline != nil {
		t.Fatalf("three left: %s %+v", v.Status, seen)
	}
	e.want(e.svc.Start(bg, id, v.HostID), ErrNotEnough)
	e.want(e.svc.Move(bg, id, people[0], raw(map[string]any{"type": "next", "ply": seen.Ply})), engine.ErrIllegalMove)

	other := e.user()
	e.befriend(people[0], other)
	_, err := e.svc.Join(bg, id, other)
	e.ok(err)
	seen, v = e.sueca(id, other)
	want := []uuid.UUID{people[0], other, people[2], people[3]}
	at := []uuid.UUID{}
	for _, s := range seen.Seats {
		at = append(at, s.UserID)
	}
	if v.Status != StatusPlaying || v.Match.Deadline == nil || seen.Games != kept.Games || len(seen.Hand) != 10 || !slices.Equal(at, want) {
		t.Errorf("four again: %s games %v seats %v, want %v", v.Status, seen.Games, at, want)
	}
	if !slices.Equal(order(v), want) {
		t.Errorf("the table sits %v, the match %v", order(v), want)
	}
}

// Someone who was watching takes the empty place as soon as the hand is over.
func TestSuecaAWatcherTakesThePlace(t *testing.T) {
	e := setup(t)
	id, people := e.suecaTable(5, nil)
	e.ok(e.svc.Leave(bg, id, people[2]))
	seen, _ := e.untilSueca(id, people[0], func(s suecaSeen, _ TableView) bool { return s.Seats[2].UserID == people[4] })
	if seen.Phase != "play" || seen.Seats[2].Away {
		t.Errorf("the fifth sat down: %+v", seen)
	}
}

// Someone at the table whom it plays for is not a fourth until they say so.
func TestSuecaBackFromTheWaitingRoom(t *testing.T) {
	e := setup(t)
	var (
		id     uuid.UUID
		people []uuid.UUID
		seen   suecaSeen
		v      = TableView{Status: StatusFinished}
	)
	// Now and then the first hand is worth all the games there are, and nobody
	// is waited for: then it is another table.
	for finished(seen, v) {
		id, people = e.suecaTable(4, nil)
		// They never play, so the clock runs out on them until the table plays for
		// them, and they are still sitting at it when the hand ends.
		for range 400 {
			if seen, v = e.sueca(id, people[0]); v.Status != StatusPlaying {
				break
			}
			if v.Match.Turn == people[3].String() || seen.Phase == "count" {
				e.now = v.Match.Deadline.Add(time.Millisecond)
				e.ok(e.svc.timeout(bg, id))
				continue
			}
			e.turnSueca(id, people[0])
		}
		seen, v = e.sueca(id, people[3])
	}
	if v.Status != StatusLobby || !seen.CanBack {
		t.Fatalf("waiting for them: %s %+v", v.Status, seen)
	}
	e.ok(e.svc.Move(bg, id, people[3], raw(map[string]any{"type": "back"})))
	if seen, v = e.sueca(id, people[3]); v.Status != StatusPlaying || seen.CanBack || len(seen.Hand) != 10 {
		t.Errorf("back: %s %+v", v.Status, seen)
	}
}

// Another game, or other rules, is another match.
func TestSuecaChangingWhileItWaits(t *testing.T) {
	for name, p := range map[string]TablePatch{
		"options": {Options: raw(map[string]any{"short": true})},
		"game":    {Game: ptr(engine.GameChess)},
	} {
		t.Run(name, func(t *testing.T) {
			e := setup(t)
			id, people := e.suecaCounted()
			e.ok(e.svc.Leave(bg, id, people[1]))
			e.turnSueca(id, people[0])
			e.want(e.svc.Patch(bg, id, people[0], TablePatch{Seats: []uuid.UUID{people[2], people[0], people[3]}}), ErrPlaying)
			e.ok(e.svc.Patch(bg, id, people[0], p))
			if v := e.view(id, people[0]); v.Match != nil || v.Status != StatusLobby {
				t.Errorf("the old match is still there: %s %+v", v.Status, v.Match)
			}
		})
	}
}

// Whoever loses gives up the place, and the winners stay across from each other.
func TestSuecaLosersGiveUpTheirPlaces(t *testing.T) {
	for _, n := range []int{5, 6} {
		e := setup(t)
		id, people := e.suecaTable(n, map[string]any{"short": true})
		e.lastHand(id)
		_, v := e.untilSueca(id, people[0], finished)
		pair := 0
		if v.Match.Winners[0] != people[0].String() {
			pair = 1
		}
		now := order(v)
		if now[pair] != people[pair] || now[pair+2] != people[pair+2] {
			t.Fatalf("%d people: the winners moved: %v, were %v", n, now, people)
		}
		playing := now[:4]
		for _, waited := range people[4:] {
			if !slices.Contains(playing, waited) {
				t.Errorf("%d people: %s still waits: %v", n, waited, now)
			}
		}
		if len(now) != n || slices.Contains(people[4:], now[4]) {
			t.Errorf("%d people: the back of the line: %v", n, now)
		}
	}
}

// Leaving and coming back seats someone last at the table, and that is not
// where they play: the pairs are still the ones of the match when it ends.
func TestSuecaSeatsAfterSomeoneCameBack(t *testing.T) {
	for _, n := range []int{4, 5} {
		for range 2 {
			e := setup(t)
			id, people := e.suecaTable(n, map[string]any{"short": true})
			e.lastHand(id)
			e.ok(e.svc.Leave(bg, id, people[1]))
			_, err := e.svc.Join(bg, id, people[1])
			e.ok(err)
			_, v := e.untilSueca(id, people[0], finished)
			now := order(v)
			if n == 4 {
				if !slices.Equal(now, people) {
					t.Fatalf("the pairs changed: %v, were %v", now, people)
				}
				continue
			}
			pair := slices.Index(people, uuid.MustParse(v.Match.Winners[0])) % 2
			if now[pair] != people[pair] || now[pair+2] != people[pair+2] || !slices.Contains(now[:4], people[4]) {
				t.Fatalf("the winners moved, or who waited still does: %v, were %v, won by %v", now, people, v.Match.Winners)
			}
		}
	}
}

// Someone who left for good leaves an empty seat, and it is the first to go to
// whoever waits.
func TestSuecaSeatsAfterSomeoneLeft(t *testing.T) {
	for range 12 {
		e := setup(t)
		id, people := e.suecaTable(6, map[string]any{"short": true})
		e.lastHand(id)
		e.ok(e.svc.Leave(bg, id, people[1]))
		seen, v := e.untilSueca(id, people[0], func(s suecaSeen, v TableView) bool { return v.Status == StatusFinished || s.Phase == "count" })
		if seen.Phase == "count" || slices.Contains(v.Match.Winners, people[1].String()) {
			continue // A tie, or it was theirs all the same.
		}
		now := order(v)
		if now[0] != people[0] || now[2] != people[2] {
			t.Fatalf("the winners are not across: %v, were %v", now, people)
		}
		if !slices.Contains(now[:4], people[4]) || !slices.Contains(now[:4], people[5]) {
			t.Fatalf("they still wait: %v, were %v", now, people)
		}
		return
	}
	t.Fatal("the pair of whoever stayed never won")
}

// While the match keeps someone's cards, their seat is theirs, whoever is the
// host by now. Once it is over the door is the table's again.
func TestSuecaTheSeatIsTheirs(t *testing.T) {
	e := setup(t)
	id, people := e.suecaTable(4, map[string]any{"short": true})
	e.ok(e.svc.Leave(bg, id, people[0]))
	e.ok(e.svc.Leave(bg, id, people[2]))
	if v := e.view(id, people[1]); v.HostID != people[1] {
		t.Fatalf("the host is %v", v.HostID)
	}
	_, err := e.svc.Join(bg, id, people[2])
	e.ok(err)
	if seen, _ := e.sueca(id, people[2]); len(seen.Hand) != 10 || seen.CanBack {
		t.Errorf("their cards: %+v", seen)
	}
	res, err := e.svc.Join(bg, id, e.user())
	if err == nil && res.Table != nil {
		t.Error("someone else came in by the same door")
	}
	_, err = e.svc.Join(bg, id, people[0])
	e.ok(err)
	e.lastHand(id)
	_, v := e.untilSueca(id, people[1], finished)
	e.ok(e.svc.Leave(bg, id, people[2]))
	if _, err = e.svc.Join(bg, id, people[2]); err == nil {
		t.Errorf("the match is over, and the table is friends only: %+v", v.Access)
	}
}

// With one winner nothing changes: one person gives up the place, the first of
// those who lost.
func TestOneWinnerRotation(t *testing.T) {
	e := setup(t)
	host := e.user()
	id := e.open(host, engine.GameMaka, AccessFriends)
	people := []uuid.UUID{host}
	for range 5 {
		p := e.user()
		e.befriend(host, p)
		_, err := e.svc.Join(bg, id, p)
		e.ok(err)
		people = append(people, p)
	}
	e.ok(e.svc.Start(bg, id, host))
	e.ok(e.svc.play(bg, id, func(tt *TableTx, _ engine.Rules) (json.RawMessage, error) {
		var s map[string]any
		e.ok(json.Unmarshal(tt.T.State, &s))
		s["over"], s["winner"], s["reason"] = true, people[0].String(), engine.ReasonWin
		return raw(s), nil
	}))
	want := []uuid.UUID{people[0], people[2], people[3], people[4], people[5], people[1]}
	if now := order(e.view(id, host)); !slices.Equal(now, want) {
		t.Errorf("seats %v, want %v", now, want)
	}
}

// Both of a pair win, and it counts for both in the ranking.
func TestSuecaInTheRanking(t *testing.T) {
	e := setup(t)
	id, people := e.suecaTable(4, map[string]any{"short": true})
	e.lastHand(id)
	_, v := e.untilSueca(id, people[0], finished)
	for _, p := range people {
		r, won := e.rating(p, engine.GameSueca), slices.Contains(v.Match.Winners, p.String())
		if r.Played != 1 || (r.Won == 1) != won || (r.Streak == 1) != won || (r.Points == firstPoints+16) != won || r.Drawn != 0 {
			t.Errorf("won %v: %+v", won, r)
		}
	}
}

func TestSuecaPairsAreTheHosts(t *testing.T) {
	e := setup(t)
	host := e.user()
	id := e.open(host, engine.GameSueca, AccessFriends)
	people := []uuid.UUID{host}
	for range 3 {
		p := e.user()
		e.befriend(host, p)
		_, err := e.svc.Join(bg, id, p)
		e.ok(err)
		people = append(people, p)
	}
	turned := []uuid.UUID{people[0], people[2], people[3], people[1]}
	e.want(e.svc.Patch(bg, id, people[1], TablePatch{Seats: turned}), ErrForbidden)
	for _, bad := range [][]uuid.UUID{turned[:3], {people[0], people[0], people[1], people[2]}, append(slices.Clone(turned[:3]), e.user()), append(slices.Clone(turned), e.user())} {
		e.want(e.svc.Patch(bg, id, host, TablePatch{Seats: bad}), ErrInvalid)
	}
	e.ok(e.svc.Patch(bg, id, host, TablePatch{Seats: turned}))
	if got := order(e.view(id, host)); !slices.Equal(got, turned) {
		t.Fatalf("seats %v, want %v", got, turned)
	}
	e.ok(e.svc.Start(bg, id, host))
	seen, _ := e.sueca(id, host)
	if seen.Seats[2].UserID != people[3] {
		t.Errorf("across from the host: %+v", seen.Seats)
	}
	e.want(e.svc.Patch(bg, id, host, TablePatch{Seats: people}), ErrPlaying)
}

// Two strangers are not four.
func TestSuecaHasNoQueue(t *testing.T) {
	e := setup(t)
	a := e.user()
	_, err := e.svc.Match(bg, a, engine.GameSueca)
	e.want(err, ErrInvalid)
}

func TestSuecaKeepsSecrets(t *testing.T) {
	e := setup(t)
	id, people := e.suecaTable(5, map[string]any{"points": false})
	mine, _ := e.sueca(id, people[0])
	theirs, _ := e.sueca(id, people[1])
	watcher, _ := e.sueca(id, people[4])
	if len(watcher.Hand) != 0 || len(watcher.Playable) != 0 || watcher.CanNext || mine.Points != nil {
		t.Errorf("someone watching: %+v", watcher)
	}
	if slices.ContainsFunc(theirs.Hand, func(c frenchCard) bool { return slices.Contains(mine.Hand, c) }) {
		t.Error("two people hold the same card")
	}
	v := e.view(id, people[0])
	var all struct {
		Trump frenchCard `json:"trump_card"`
	}
	e.ok(json.Unmarshal(raw(v.Match.View), &all))
	for _, c := range theirs.Hand {
		if c != all.Trump && slices.Contains(ids(v.Match.View), c.ID) {
			t.Errorf("card %d of theirs is in my view", c.ID)
		}
	}
}

// ids is every card id anywhere in a view.
func ids(view any) []int {
	out := []int{}
	var walk func(any)
	walk = func(v any) {
		switch x := v.(type) {
		case map[string]any:
			if id, ok := x["id"].(float64); ok && x["suit"] != nil {
				out = append(out, int(id))
			}
			for _, w := range x {
				walk(w)
			}
		case []any:
			for _, w := range x {
				walk(w)
			}
		}
	}
	var v any
	_ = json.Unmarshal(raw(view), &v)
	walk(v)
	return out
}

func ptr[T any](v T) *T { return &v }

func TestSuecaOverHTTP(t *testing.T) {
	e := setup(t)
	id, people := e.suecaTable(4, nil)
	c := NewController(e.svc)
	v := e.view(id, people[0])
	up := uuid.MustParse(v.Match.Turn)
	seen, _ := e.sueca(id, up)
	body := fmt.Sprintf(`{"type":"play","card":%d,"ply":%d}`, seen.Playable[0], seen.Ply)
	for i := range 2 {
		if w := post(c.PostMove, id, up, body); w.Code != http.StatusNoContent {
			t.Errorf("sent %d times: %d %s", i+1, w.Code, w.Body)
		}
	}
	if w := post(c.PatchTable, id, people[0], string(raw(map[string]any{"seats": people}))); w.Code != http.StatusConflict {
		t.Errorf("changing pairs in a game: %d %s", w.Code, w.Body)
	}
	other := e.open(people[0], engine.GameSueca, AccessFriends)
	if w := post(c.PatchTable, other, people[0], `{"seats":["`+people[1].String()+`"]}`); w.Code != http.StatusBadRequest {
		t.Errorf("a seat for someone who is not here: %d %s", w.Code, w.Body)
	}
	if w := post(c.PatchTable, other, people[0], `{"options":{"cards":9}}`); w.Code != http.StatusBadRequest {
		t.Errorf("an option it does not have: %d %s", w.Code, w.Body)
	}
}
