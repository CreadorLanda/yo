package play

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

type frenchCard struct {
	ID   int    `json:"id"`
	Suit string `json:"suit"`
	Rank int    `json:"rank"`
}

// burroSeen is what an app reads of a game of Burro.
type burroSeen struct {
	Seats []struct {
		UserID uuid.UUID `json:"user_id"`
		Cards  int       `json:"cards"`
		Place  int       `json:"place"`
	} `json:"seats"`
	Hand      []frenchCard `json:"hand"`
	Phase     string       `json:"phase"`
	Ply       int          `json:"ply"`
	Playable  []int        `json:"playable"`
	CanDraw   bool         `json:"can_draw"`
	CanGive   bool         `json:"can_give"`
	Left      string       `json:"left"`
	Right     string       `json:"right"`
	Standings []uuid.UUID  `json:"standings"`
	Burro     string       `json:"burro"`
}

func (e *env) burro(id, user uuid.UUID) (burroSeen, TableView) {
	e.t.Helper()
	v := e.view(id, user)
	var seen burroSeen
	if v.Match != nil {
		e.ok(json.Unmarshal(raw(v.Match.View), &seen))
	}
	return seen, v
}

// burroTable sits these many people down to a game that has begun.
func (e *env) burroTable(n int) (id uuid.UUID, people []uuid.UUID) {
	e.t.Helper()
	host := e.user()
	people = []uuid.UUID{host}
	id = e.open(host, engine.GameBurro, AccessFriends)
	for range n - 1 {
		p := e.user()
		e.befriend(host, p)
		_, err := e.svc.Join(bg, id, p)
		e.ok(err)
		people = append(people, p)
	}
	e.ok(e.svc.Start(bg, id, host))
	return id, people
}

// burroMove is a move this person may make, the first of them.
func (s burroSeen) move() map[string]any {
	switch {
	case s.CanGive:
		return map[string]any{"type": "give", "to": "left", "ply": s.Ply}
	case s.CanDraw:
		return map[string]any{"type": "draw", "ply": s.Ply}
	case len(s.Playable) > 0:
		return map[string]any{"type": "play", "card": s.Playable[0], "ply": s.Ply}
	}
	return nil
}

// rig puts a game in the state a test is about: hands by person, in the order
// they sit, whoever is first leading.
func (e *env) rig(id uuid.UUID, people []uuid.UUID, hands ...[]frenchCard) {
	e.t.Helper()
	players, held := []string{}, map[string][]frenchCard{}
	for i, p := range people {
		players = append(players, p.String())
		held[p.String()] = hands[i]
	}
	e.exec(`UPDATE play_tables SET state = $2::jsonb, status = 'playing' WHERE id = $1`, id, string(raw(map[string]any{
		"players": players, "hands": held, "stock": []frenchCard{}, "discard": []frenchCard{}, "trick": []any{},
		"phase": "lead", "up": players[0], "out": []string{}, "gone": []string{}, "idle": map[string]int{},
		"turn_start": e.now, "event": map[string]any{"seq": 1, "kind": "deal"},
	})))
}

func hearts(ranks ...int) []frenchCard {
	out := []frenchCard{}
	for _, r := range ranks {
		out = append(out, frenchCard{ID: r - 1, Suit: "h", Rank: r})
	}
	return out
}

// A whole game over the service, every move taken from what the app is shown.
func TestBurroAtATable(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(4)
	moves := 0
	for ; moves < 3000; moves++ {
		v := e.view(id, people[0])
		if v.Status != StatusPlaying {
			break
		}
		up := uuid.MustParse(v.Match.Turn)
		seen, _ := e.burro(id, up)
		if seen.move() == nil {
			t.Fatalf("move %d: %s is up and may do nothing: %+v", moves, up, seen)
		}
		e.ok(e.svc.Move(bg, id, up, raw(seen.move())))
	}
	seen, v := e.burro(id, people[1])
	if v.Status != StatusFinished || !v.Match.Over || v.Match.Turn != "" {
		t.Fatalf("after %d moves: %s %+v", moves, v.Status, v.Match)
	}
	switch v.Match.Reason {
	case engine.ReasonWin:
		if len(seen.Standings) != 4 || seen.Standings[3].String() != seen.Burro || seen.Standings[0].String() != v.Match.Winner {
			t.Errorf("the end: %+v", seen)
		}
	default:
		t.Errorf("ended by %s", v.Match.Reason)
	}

	// Revanche: the same people, new cards.
	e.ok(e.svc.Start(bg, id, people[0]))
	if again, v := e.burro(id, people[2]); v.Status != StatusPlaying || len(again.Hand) != 6 || again.Ply != 0 || len(again.Standings) != 0 {
		t.Errorf("another game: %+v", again)
	}
}

func TestBurroTheEndIsKept(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(3)
	a, b, c := people[0], people[1], people[2]
	e.rig(id, people, hearts(14), hearts(5), hearts(3, 4))
	e.ok(e.svc.Move(bg, id, a, raw(map[string]any{"type": "play", "card": 13, "ply": 0})))
	last := raw(map[string]any{"type": "play", "card": 4, "ply": 1})
	e.ok(e.svc.Move(bg, id, b, last))
	seen, v := e.burro(id, c)
	if v.Status != StatusFinished || seen.Burro != c.String() || !slices.Equal(seen.Standings, []uuid.UUID{a, b, c}) {
		t.Fatalf("%+v", seen)
	}
	for _, p := range v.People {
		if (p.Wins == 1) != (p.UserID == a) {
			t.Errorf("%s has %d wins", p.UserID, p.Wins)
		}
	}
	// The answer to the last move was lost, and the app sends it again.
	before := v.Version
	e.ok(e.svc.Move(bg, id, b, last))
	if v := e.view(id, c); v.Version != before {
		t.Errorf("sent again after the end: version %d, was %d", v.Version, before)
	}
	e.want(e.svc.Move(bg, id, c, raw(map[string]any{"type": "play", "card": 2, "ply": 2})), ErrNotPlaying)
}

func TestBurroMovesThatCross(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(3)
	e.rig(id, people, hearts(4, 5, 6), hearts(7, 8, 9), hearts(10, 11, 12))
	a, b := people[0], people[1]
	before := e.view(id, a).Version

	// The same request eight times at once, and two different ones.
	sent := []json.RawMessage{}
	for range 8 {
		sent = append(sent, raw(map[string]any{"type": "play", "card": 3, "ply": 0}))
	}
	sent = append(sent, raw(map[string]any{"type": "play", "card": 4, "ply": 0}), raw(map[string]any{"type": "play", "card": 5, "ply": 0}))
	errs := make([]error, len(sent))
	var wg sync.WaitGroup
	for i, m := range sent {
		wg.Go(func() { errs[i] = e.svc.Move(bg, id, a, m) })
	}
	wg.Wait()
	ok := 0
	for _, err := range errs {
		switch {
		case err == nil:
			ok++
		case !errors.Is(err, engine.ErrStale):
			t.Errorf("refused with %v", err)
		}
	}
	seen, v := e.burro(id, a)
	if len(seen.Hand) != 2 || v.Version != before+1 || v.Match.Turn != b.String() || (ok != 8 && ok != 1) {
		t.Fatalf("%d of %d went through, version %d→%d, hand %v", ok, len(sent), before, v.Version, seen.Hand)
	}

	// Everyone at once: only whoever is up.
	for i, p := range people {
		wg.Go(func() {
			_ = e.svc.Move(bg, id, p, raw(map[string]any{"type": "play", "card": []int{4, 6, 9}[i], "ply": 1}))
		})
	}
	wg.Wait()
	if v := e.view(id, a); v.Version != before+2 || v.Match.Turn != people[2].String() {
		t.Errorf("version %d, turn %s", v.Version, v.Match.Turn)
	}
	// A turn that ends on time and a move that arrives with it: one of them.
	e.now = e.now.Add(26 * time.Second)
	wg.Go(func() { _ = e.svc.timeout(bg, id) })
	wg.Go(func() {
		_ = e.svc.Move(bg, id, people[2], raw(map[string]any{"type": "play", "card": 10, "ply": 2}))
	})
	wg.Wait()
	if seen, _ := e.burro(id, people[2]); len(seen.Hand) != 2 || seen.Ply != 3 {
		t.Errorf("after both: %+v", seen)
	}
}

func TestBurroComingBack(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(3)
	a, b, c := people[0], people[1], people[2]

	// In their turn: the app comes back and reads the table again.
	e.rig(id, people, hearts(14), hearts(5, 6), hearts(3, 4))
	first, v := e.burro(id, a)
	again, v2 := e.burro(id, a)
	if fmt.Sprint(first) != fmt.Sprint(again) || v.Version != v2.Version || !slices.Equal(again.Playable, []int{13}) {
		t.Fatalf("what a came back to: %+v", again)
	}
	e.ok(e.svc.Move(bg, id, a, raw(again.move())))
	e.ok(e.svc.Move(bg, id, b, raw(map[string]any{"type": "play", "card": 5, "ply": 1})))
	e.ok(e.svc.Move(bg, id, c, raw(map[string]any{"type": "play", "card": 2, "ply": 2})))

	// And while choosing who leads.
	seen, v := e.burro(id, a)
	if seen.Phase != "give" || !seen.CanGive || seen.Right != b.String() || seen.Left != c.String() || v.Match.Turn != a.String() || v.Match.Deadline == nil {
		t.Fatalf("a took the trick with a last card: %+v", seen)
	}
	if other, _ := e.burro(id, b); other.CanGive || other.Phase != "give" {
		t.Errorf("b sees: %+v", other)
	}
	e.want(e.svc.Move(bg, id, b, raw(map[string]any{"type": "give", "to": "right", "ply": 3})), engine.ErrNotYourTurn)
	e.ok(e.svc.Move(bg, id, a, raw(map[string]any{"type": "give", "to": "left", "ply": 3})))
	if v := e.view(id, a); v.Match.Turn != c.String() {
		t.Errorf("the lead went to %s", v.Match.Turn)
	}
}

// Whoever opens the app again walks back in: from there they are here, and not
// as silent as they were a moment before.
func TestComingBackIsASignOfLife(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(3)
	e.exec(`UPDATE play_people SET last_seen_at = NOW() - INTERVAL '44 seconds' WHERE table_id = $1 AND user_id = $2`, id, people[0])
	if res, err := e.svc.Join(bg, id, people[0]); err != nil || res.Table == nil {
		t.Fatalf("back at the table: %+v %v", res, err)
	}
	NewSweeper(e.svc, time.Second, 2*time.Second).people(bg)
	if v := e.view(id, people[1]); len(v.People) != 3 {
		t.Errorf("%d people left at the table", len(v.People))
	}
}

func TestBurroSomeoneGoesQuiet(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(3)
	e.rig(id, people, hearts(4, 5), hearts(7, 8), hearts(10, 11))
	e.exec(`UPDATE play_people SET last_seen_at = NOW() - INTERVAL '1 minute' WHERE table_id = $1 AND user_id = $2`, id, people[0])
	NewSweeper(e.svc, time.Second, 45*time.Second).people(bg)
	seen, v := e.burro(id, people[1])
	if v.Status != StatusPlaying || v.Match.Turn != people[1].String() || seen.Seats[0].Cards != 0 || v.HostID == people[0] {
		t.Fatalf("after a went quiet: %+v %+v", v.Match, seen)
	}
	// They come back to watch, with no hand.
	_, err := e.svc.Join(bg, id, people[0])
	e.ok(err)
	if seen, _ := e.burro(id, people[0]); len(seen.Hand) != 0 || seen.move() != nil {
		t.Errorf("back at the table: %+v", seen)
	}
	e.want(e.svc.Move(bg, id, people[0], raw(map[string]any{"type": "play", "card": 3, "ply": seen.Ply})), engine.ErrNotYourTurn)
}

// Nothing that is sent says what another holds, or what comes next.
func TestBurroKeepsSecrets(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(3)
	watcher := e.user()
	e.befriend(people[0], watcher)
	for range 25 {
		v := e.view(id, people[0])
		if v.Status != StatusPlaying {
			break
		}
		e.w.forget()
		up := uuid.MustParse(v.Match.Turn)
		seen, _ := e.burro(id, up)
		e.ok(e.svc.Move(bg, id, up, raw(seen.move())))
		tbl, err := e.svc.repo.Get(bg, id)
		e.ok(err)
		var state struct {
			Hands map[string][]frenchCard `json:"hands"`
			Stock []frenchCard            `json:"stock"`
			Last  *struct {
				Cards []struct {
					Card frenchCard `json:"card"`
				} `json:"cards"`
			} `json:"last"`
		}
		e.ok(json.Unmarshal(tbl.State, &state))
		// The last trick was played face up for the whole table to see, and it
		// stays on show after its cards go back to the stock.
		shown := map[int]bool{}
		if state.Last != nil {
			for _, p := range state.Last.Cards {
				shown[p.Card.ID] = true
			}
		}
		for _, ev := range e.w.events {
			text := string(raw(ev.body))
			secret := slices.Clone(state.Stock)
			for p, h := range state.Hands {
				if p != ev.to.String() {
					secret = append(secret, h...)
				}
			}
			for _, c := range secret {
				if shown[c.ID] {
					continue
				}
				if strings.Contains(text, fmt.Sprintf(`"id":%d,"suit"`, c.ID)) {
					t.Fatalf("%s was sent %+v: %s", ev.to, c, text)
				}
			}
		}
	}
	// From the outside there is no game at all to read.
	card, err := e.svc.Look(bg, id, watcher)
	e.ok(err)
	if text := string(raw(card)); strings.Contains(text, "hand") || strings.Contains(text, "stock") {
		t.Errorf("the card of the table: %s", text)
	}
}

func TestBurroOptions(t *testing.T) {
	e := setup(t)
	host, second := e.user(), e.user()
	e.befriend(host, second)
	id := e.open(host, engine.GameBurro, AccessFriends)
	_, err := e.svc.Join(bg, id, second)
	e.ok(err)
	if o := string(e.view(id, second).Options); o != `{"hand":6}` {
		t.Errorf("a new table: %s", o)
	}
	e.want(e.svc.Patch(bg, id, second, TablePatch{Options: raw(map[string]int{"hand": 4})}), ErrForbidden)
	e.want(e.svc.Patch(bg, id, host, TablePatch{Options: raw(map[string]int{"hand": 20})}), engine.ErrOptions)
	e.ok(e.svc.Patch(bg, id, host, TablePatch{Options: raw(map[string]int{"hand": 4})}))
	e.ok(e.svc.Start(bg, id, host))
	seen, v := e.burro(id, second)
	if len(seen.Hand) != 4 || string(v.Options) != `{"hand":4}` {
		t.Errorf("dealt %d with %s", len(seen.Hand), v.Options)
	}
	e.want(e.svc.Patch(bg, id, host, TablePatch{Options: raw(map[string]int{"hand": 5})}), ErrPlaying)
	e.ok(e.svc.Leave(bg, id, second))

	// Another game has none, and coming back starts over.
	chess, burro := engine.GameChess, engine.GameBurro
	e.ok(e.svc.Patch(bg, id, host, TablePatch{Game: &chess}))
	if o := e.view(id, host).Options; len(o) != 0 {
		t.Errorf("chess with %s", o)
	}
	e.want(e.svc.Patch(bg, id, host, TablePatch{Options: raw(map[string]int{"hand": 4})}), engine.ErrOptions)
	e.ok(e.svc.Patch(bg, id, host, TablePatch{Game: &burro}))
	if o := string(e.view(id, host).Options); o != `{"hand":6}` {
		t.Errorf("back to Burro: %s", o)
	}
}

// Until the update has reached people, the apps they have must not meet a game
// they cannot draw.
func TestNewGamesHeldBack(t *testing.T) {
	e := setup(t)
	host := e.user()
	chat := e.chat("group", host, e.user())
	places := inCall(e, host)
	e.svc.WithoutNewGames()
	if got := e.svc.Games(); !slices.Equal(got, engine.Released) {
		t.Errorf("offered: %v", got)
	}
	home, err := e.svc.Home(bg, host)
	e.ok(err)
	if slices.ContainsFunc(home.Games, func(g GameInfo) bool { return g.ID == engine.GameBurro }) {
		t.Error("on the home screen")
	}
	_, err = e.svc.Open(bg, host, engine.GameBurro, AccessFriends, nil)
	e.want(err, engine.ErrUnknownGame)
	_, _, err = e.svc.Meet(bg, chat, host, engine.GameBurro)
	e.want(err, engine.ErrUnknownGame)
	_, err = e.svc.OpenAt(bg, OriginCall, places.chat, host, engine.GameBurro)
	e.want(err, engine.ErrUnknownGame)
	_, err = e.svc.Match(bg, host, engine.GameBurro)
	e.want(err, engine.ErrUnknownGame)
	id := e.open(host, engine.GameMaka, AccessFriends)
	burro := engine.GameBurro
	e.want(e.svc.Patch(bg, id, host, TablePatch{Game: &burro}), engine.ErrUnknownGame)
}

func TestBurroOverHTTP(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(2)
	e.rig(id, people, hearts(4, 5), hearts(7, 8))
	c := NewController(e.svc)
	move := `{"type":"play","card":3,"ply":0}`
	for i := range 2 {
		if w := post(c.PostMove, id, people[0], move); w.Code != http.StatusNoContent {
			t.Errorf("sent %d times: %d %s", i+1, w.Code, w.Body)
		}
	}
	if w := post(c.PostMove, id, people[0], `{"type":"play","card":4,"ply":0}`); w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "stale_move") {
		t.Errorf("too late: %d %s", w.Code, w.Body)
	}
	if w := post(c.PostMove, id, people[1], `{"type":"play","card":3,"ply":1}`); w.Code != http.StatusUnprocessableEntity {
		t.Errorf("someone else's card: %d %s", w.Code, w.Body)
	}
	other := e.open(people[0], engine.GameBurro, AccessFriends)
	if w := post(c.PatchTable, other, people[0], `{"options":{"hand":99}}`); w.Code != http.StatusBadRequest {
		t.Errorf("a hand of 99: %d %s", w.Code, w.Body)
	}
}
