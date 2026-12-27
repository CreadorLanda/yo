package engine

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"
)

// ── reading and writing a game by hand ──────────────────────────────────────

// cardOf reads "10h": a value and a suit, h copas, d ouros, s espadas, c paus.
func cardOf(t *testing.T, s string) card {
	t.Helper()
	for _, c := range frenchDeck() {
		if c.String() == s {
			return c
		}
	}
	t.Fatalf("no card %q", s)
	return card{}
}

func cardsOf(t *testing.T, list string) []card {
	t.Helper()
	out := []card{}
	for _, s := range strings.Fields(list) {
		out = append(out, cardOf(t, s))
	}
	return out
}

// burroAt is a game with these hands, a leading, and the rest of the deck in
// the stock unless it is given.
func burroAt(t *testing.T, stock string, hands ...string) burroState {
	t.Helper()
	s := burroState{
		Hands: map[string][]card{}, Idle: map[string]int{}, Phase: burroLead, TurnStart: t0,
		Stock: cardsOf(t, stock), Discard: []card{}, Trick: []played{},
	}
	for i, h := range hands {
		p := string(rune('a' + i))
		s.Players = append(s.Players, p)
		s.Hands[p] = cardsOf(t, h)
	}
	s.Up = "a"
	return s
}

type burroGame struct {
	t   *testing.T
	raw json.RawMessage
	rnd uint64
	// took: somebody has taken the table.
	took bool
}

func (s burroState) game(t *testing.T) *burroGame {
	return &burroGame{t: t, raw: mustJSON(t, s), rnd: 1}
}

func (g *burroGame) state() burroState {
	g.t.Helper()
	s, err := decode[burroState](g.raw)
	if err != nil {
		g.t.Fatal(err)
	}
	return s
}

func (g *burroGame) try(player string, move map[string]any) error {
	g.t.Helper()
	if _, given := move["ply"]; !given {
		move["ply"] = g.state().Ply
	}
	g.rnd++
	next, err := burroRules{}.Move(g.raw, player, mustJSON(g.t, move), t0, seeded(g.rnd))
	if err == nil {
		g.raw = next
		g.took = g.took || g.state().Event.Kind == "take"
	}
	return err
}

func (g *burroGame) do(player string, move map[string]any) *burroGame {
	g.t.Helper()
	if err := g.try(player, move); err != nil {
		g.t.Fatalf("%s %v: %v", player, move, err)
	}
	return g
}

func (g *burroGame) play(player, c string) *burroGame {
	g.t.Helper()
	return g.do(player, map[string]any{"type": "play", "card": cardOf(g.t, c).ID})
}

func (g *burroGame) refuse(want error, player string, move map[string]any) {
	g.t.Helper()
	if err := g.try(player, move); !errors.Is(err, want) {
		g.t.Fatalf("%s %v: got %v, want %v", player, move, err, want)
	}
}

func (g *burroGame) view(who string) burroView {
	g.t.Helper()
	v, err := burroRules{}.View(g.raw, who)
	if err != nil {
		g.t.Fatal(err)
	}
	return v.(burroView)
}

// whole checks that the fifty-two cards are each in one place.
func (g *burroGame) whole(want int) {
	g.t.Helper()
	s := g.state()
	seen := map[int]string{}
	count := func(where string, cards []card) {
		for _, c := range cards {
			if was, dup := seen[c.ID]; dup {
				g.t.Fatalf("%v is in %s and in %s", c, was, where)
			}
			seen[c.ID] = where
		}
	}
	for p, h := range s.Hands {
		count("hand of "+p, h)
	}
	count("stock", s.Stock)
	count("discard", s.Discard)
	for _, p := range s.Trick {
		count("trick", []card{p.Card})
	}
	if len(seen) != want {
		g.t.Fatalf("%d cards, want %d", len(seen), want)
	}
}

// ── dealing ─────────────────────────────────────────────────────────────────

func TestBurroDeal(t *testing.T) {
	first := map[string]bool{}
	for n := 2; n <= 6; n++ {
		players := strings.Split("abcdef", "")[:n]
		for seed := range uint64(40) {
			raw, err := burroRules{}.Start(players, t0, seeded(seed))
			if err != nil {
				t.Fatal(err)
			}
			g := &burroGame{t: t, raw: raw}
			g.whole(52)
			s := g.state()
			for _, p := range players {
				if len(s.Hands[p]) != 6 {
					t.Fatalf("%s got %d cards", p, len(s.Hands[p]))
				}
			}
			if s.Phase != burroLead || len(s.Stock) != 52-6*n || !slices.Contains(players, s.Up) {
				t.Fatalf("start: %+v", s)
			}
			first[s.Up] = true
		}
	}
	if len(first) != 6 {
		t.Errorf("only %v ever began", first)
	}
	a, _ := burroRules{}.Start([]string{"a", "b"}, t0, seeded(9))
	b, _ := burroRules{}.Start([]string{"a", "b"}, t0, seeded(9))
	if string(a) != string(b) {
		t.Error("the same seed deals two games")
	}
	for _, bad := range [][]string{{"a"}, {"a", "a"}, strings.Split("abcdefg", "")} {
		if _, err := (burroRules{}).Start(bad, t0, seeded(1)); !errors.Is(err, ErrPlayers) {
			t.Errorf("%v: %v", bad, err)
		}
	}
}

func TestBurroHandSize(t *testing.T) {
	six := strings.Split("abcdef", "")
	for size := 1; size <= 12; size++ {
		opts, err := burroRules{}.Options(mustJSON(t, map[string]any{"hand": size}))
		if ok := size >= burroHandMin && size <= burroHandMax; ok != (err == nil) {
			t.Fatalf("hand of %d: %v", size, err)
		}
		if err != nil {
			continue
		}
		raw, err := burroRules{}.StartWith(six, opts, t0, seeded(3))
		if err != nil {
			t.Fatalf("six people with %d: %v", size, err)
		}
		g := &burroGame{t: t, raw: raw}
		g.whole(52)
		if n := len(g.state().Hands["f"]); n != size {
			t.Errorf("asked for %d, got %d", size, n)
		}
	}
	if o, err := (burroRules{}).Options(nil); err != nil || string(o) != `{"hand":6}` {
		t.Errorf("default: %s %v", o, err)
	}
	if _, err := (burroRules{}).Options(json.RawMessage(`{"jokers":true}`)); !errors.Is(err, ErrOptions) {
		t.Errorf("an option nobody wrote: %v", err)
	}
}

// ── the trick ───────────────────────────────────────────────────────────────

func TestBurroRanks(t *testing.T) {
	// Ás > 7 > Rei > Dama > Valete > 10 > ... > 2, in every suit.
	order := []string{"A", "7", "K", "Q", "J", "10", "9", "8", "6", "5", "4", "3", "2"}
	for _, suit := range suits {
		for i := range order[1:] {
			hi, lo := order[i]+suit, order[i+1]+suit
			g := burroAt(t, "", hi+" "+other(suit), lo+" "+other2(suit)).game(t).play("a", hi).play("b", lo)
			if up := g.state().Up; up != "a" {
				t.Errorf("%s led, %s followed: %s won", hi, lo, up)
			}
			g = burroAt(t, "", lo+" "+other(suit), hi+" "+other2(suit)).game(t).play("a", lo).play("b", hi)
			if up := g.state().Up; up != "b" {
				t.Errorf("%s led, %s followed: %s won", lo, hi, up)
			}
		}
	}
}

func other(suit string) string  { return "5" + suits[(slices.Index(suits, suit)+1)%4] }
func other2(suit string) string { return "6" + suits[(slices.Index(suits, suit)+1)%4] }

// The example the rules give: 4, 10, 8 and 2 of copas.
func TestBurroTheExample(t *testing.T) {
	g := burroAt(t, "", "4h 3s", "10h 3d", "8h 3c", "2h 4c").game(t)
	g.play("a", "4h").play("b", "10h").play("c", "8h")
	if s := g.state(); s.Phase != burroFollow || s.Up != "d" || s.Suit != "h" || len(s.Trick) != 3 {
		t.Fatalf("before the last: %+v", s)
	}
	g.play("d", "2h")
	s := g.state()
	if s.Phase != burroLead || s.Up != "b" || s.Suit != "" || len(s.Trick) != 0 || len(s.Discard) != 4 {
		t.Fatalf("after the trick: %+v", s)
	}
	if v := g.view("a"); v.LastTrick == nil || v.LastTrick.Winner != "b" || len(v.LastTrick.Cards) != 4 {
		t.Errorf("the trick as it is shown: %+v", v.LastTrick)
	}

	// With the ten as their last card, b says who goes on.
	g = burroAt(t, "", "4h 3s", "10h", "8h 3c", "2h 4c").game(t)
	g.play("a", "4h").play("b", "10h").play("c", "8h").play("d", "2h")
	if s := g.state(); s.Phase != burroGive || s.Up != "b" {
		t.Fatalf("dê mão: %+v", s)
	}
}

func TestBurroFollowsTheSuit(t *testing.T) {
	g := burroAt(t, "2d 3d", "4h 9s", "As 7h Kd").game(t).play("a", "4h")
	g.refuse(ErrIllegalMove, "b", map[string]any{"type": "play", "card": cardOf(t, "As").ID})
	g.refuse(ErrIllegalMove, "b", map[string]any{"type": "play", "card": cardOf(t, "9s").ID}) // not theirs
	g.refuse(ErrIllegalMove, "b", map[string]any{"type": "play", "card": 99})
	if v := g.view("b"); !slices.Equal(v.Playable, []int{cardOf(t, "7h").ID}) || v.CanDraw || !v.MayDraw {
		t.Errorf("b may play %v, draw %v", v.Playable, v.CanDraw)
	}
	g.play("b", "7h")
	// The winner opens with whatever they like: the suit changes.
	if v := g.view("b"); len(v.Playable) != 2 || v.Suit != "" || v.MayDraw {
		t.Errorf("leading: %+v", v)
	}
	g.refuse(ErrIllegalMove, "b", map[string]any{"type": "draw"}) // nobody draws to lead
	g.play("b", "As")
	if s := g.state(); s.Suit != "s" {
		t.Errorf("the suit is %q", s.Suit)
	}
}

// ── drawing ─────────────────────────────────────────────────────────────────

func TestBurroDrawsOneAtATime(t *testing.T) {
	g := burroAt(t, "2d 5h Ks 9h", "4h 9s", "As Kd").game(t).play("a", "4h")
	if v := g.view("b"); len(v.Playable) != 0 || !v.CanDraw || v.MayDraw {
		t.Fatalf("b has no copas: %+v", v)
	}
	started := g.state().TurnStart
	first := map[string]any{"type": "draw", "ply": g.state().Ply}
	g.do("b", first)
	if s := g.state(); len(s.Hands["b"]) != 3 || len(s.Stock) != 3 || s.Up != "b" || s.Phase != burroFollow {
		t.Fatalf("after one: %+v", s)
	}
	if e := g.state().Event; e.Kind != "draw" || e.Count != 1 || e.Card != nil {
		t.Errorf("what is said of it: %+v", e)
	}
	if v := g.view("b"); !v.CanDraw || v.MustTake {
		t.Errorf("it was not of the suit: %+v", v)
	}
	g.refuse(ErrStale, "b", first)
	g.do("b", map[string]any{"type": "draw"})
	if v := g.view("b"); !slices.Equal(v.Playable, []int{cardOf(t, "5h").ID}) || v.CanDraw || !v.MayDraw {
		t.Fatalf("what was found: %+v", v)
	}
	// Having found one, they may go on.
	g.do("b", map[string]any{"type": "draw"}).do("b", map[string]any{"type": "draw"})
	if v := g.view("b"); len(v.Playable) != 2 || !v.MayDraw || v.Stock != 0 {
		t.Errorf("after going on: %+v", v)
	}
	if !g.state().TurnStart.Equal(started) {
		t.Error("drawing bought time")
	}
	g.play("b", "9h")
	g.whole(8)
}

// Drawing takes from the same time as playing does.
func TestBurroDrawingDoesNotStopTheClock(t *testing.T) {
	g := burroAt(t, "2d 5h", "4h 9s", "As Kd").game(t).play("a", "4h")
	next, err := burroRules{}.Move(g.raw, "b", mustJSON(t, map[string]any{"type": "draw", "ply": g.state().Ply}), t0.Add(20*time.Second), seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	if st, _ := (burroRules{}).Status(next); !st.Deadline.Equal(t0.Add(burroTurn)) {
		t.Errorf("b has until %v", st.Deadline)
	}
}

// ── taking the table ────────────────────────────────────────────────────────

// names is a hand as it is written here, in order of card.
func names(cards []card) string {
	out := []string{}
	for _, c := range slices.SortedFunc(slices.Values(cards), func(a, b card) int { return a.ID - b.ID }) {
		out = append(out, c.String())
	}
	return strings.Join(out, " ")
}

// With the stock gone, drawing is taking the table. Past tricks stay where they are.
func TestBurroTakesTheTable(t *testing.T) {
	s := burroAt(t, "2d 3d", "4h 9h 9s", "As Kd", "10h 2s")
	s.Discard = cardsOf(t, "5d 6d")
	g := s.game(t).play("a", "4h").do("b", map[string]any{"type": "draw"}).do("b", map[string]any{"type": "draw"})
	if v := g.view("b"); !v.CanDraw || !v.MustTake || v.Stock != 0 {
		t.Fatalf("there is nothing left to draw: %+v", v)
	}
	g.do("b", map[string]any{"type": "draw"})
	got := g.state()
	if st, _ := (burroRules{}).Status(g.raw); st.Over || st.Turn != "a" {
		t.Fatalf("the game goes on, and a had the highest card: %+v", st)
	}
	if want := names(cardsOf(t, "As Kd 2d 3d 4h")); names(got.Hands["b"]) != want {
		t.Errorf("b holds %s, want %s", names(got.Hands["b"]), want)
	}
	if got.Phase != burroLead || got.Suit != "" || len(got.Trick) != 0 || len(got.Stock) != 0 || len(got.Discard) != 2 {
		t.Errorf("the table is not clear: %+v", got)
	}
	if e := got.Event; e.Kind != "take" || e.By != "b" || e.Count != 0 || e.Card != nil {
		t.Errorf("what is said of it: %+v", e)
	}
	if l := got.Last; l == nil || l.Taker != "b" || l.Winner != "a" || len(l.Cards) != 1 || l.Seq != got.Event.Seq {
		t.Errorf("what is shown of it: %+v", l)
	}
	g.whole(11)
	// The next trick is like any other.
	g.play("a", "9s").play("b", "As")
}

func TestBurroWhoLeadsAfterTheTableIsTaken(t *testing.T) {
	// The highest card on it, whoever has not played yet.
	g := burroAt(t, "", "4h 9s", "10h 3c", "2s 5c", "Ah 7c").game(t)
	g.play("a", "4h").play("b", "10h").do("c", map[string]any{"type": "draw"})
	if s := g.state(); s.Up != "b" || s.Phase != burroLead || names(s.Hands["c"]) != names(cardsOf(t, "2s 5c 4h 10h")) {
		t.Fatalf("%+v", s)
	}
	// When that was their last one they are out all the same, and say who leads.
	g = burroAt(t, "", "4h 9s", "10h", "2s 5c", "Ah 7c").game(t)
	g.play("a", "4h").play("b", "10h").do("c", map[string]any{"type": "draw"})
	if s := g.state(); s.Up != "b" || s.Phase != burroGive || !slices.Equal(s.Out, []string{"b"}) {
		t.Fatalf("%+v", s)
	}
	if v := g.view("b"); !v.CanGive || v.Left != "a" || v.Right != "c" {
		t.Errorf("%+v", v)
	}
	g.do("b", map[string]any{"type": "give", "to": "right"})
	if s := g.state(); s.Up != "c" || s.Phase != burroLead {
		t.Errorf("%+v", s)
	}
	g.whole(7)
	// Unless they went home before it was taken: it is up to who sits next.
	g = burroAt(t, "", "4h 9s", "10h", "2s 5c", "Ah 7c").game(t)
	g.play("a", "4h").play("b", "10h").leave("b").do("c", map[string]any{"type": "draw"})
	if s := g.state(); s.Up != "c" || s.Phase != burroLead || !slices.Equal(s.Out, []string{"b"}) {
		t.Fatalf("%+v", s)
	}
	g.whole(7)
}

// Nobody has to play the card they have: they may take the table instead.
func TestBurroMayTakeTheTableWithACardThatFollows(t *testing.T) {
	g := burroAt(t, "", "4h 9s", "5h Kd", "10h 2s").game(t).play("a", "4h")
	if v := g.view("b"); len(v.Playable) != 1 || !v.MayDraw || v.CanDraw || v.MustTake {
		t.Fatalf("%+v", v)
	}
	g.do("b", map[string]any{"type": "draw"})
	if s := g.state(); s.Event.Kind != "take" || s.Up != "a" || s.Phase != burroLead || names(s.Hands["b"]) != names(cardsOf(t, "5h Kd 4h")) {
		t.Errorf("%+v", s)
	}
	if v := g.view("c"); v.CanDraw || v.MayDraw || v.MustTake {
		t.Errorf("it is not c's turn: %+v", v)
	}
	g.whole(6)
}

func TestBurroTheTableIsTakenOnce(t *testing.T) {
	g := burroAt(t, "", "4h 9s", "As Kd", "10h 2s").game(t).play("a", "4h")
	draw := map[string]any{"type": "draw", "ply": g.state().Ply}
	g.do("b", draw)
	if !(burroRules{}).Repeated(g.raw, "b", mustJSON(t, draw)) {
		t.Error("sent again, it is taken for another move")
	}
	g.refuse(ErrStale, "b", draw)
}

func TestBurroTheClockTakesTheTable(t *testing.T) {
	g := burroAt(t, "2d", "4h 9s", "As Kd", "10h 2s").game(t).play("a", "4h").late()
	s := g.state()
	if e := s.Event; e.Kind != "take" || e.By != "b" || !e.Auto || e.Count != 1 || e.Card != nil {
		t.Errorf("%+v", e)
	}
	if s.Up != "a" || s.Over || names(s.Hands["b"]) != names(cardsOf(t, "As Kd 2d 4h")) || s.Idle["b"] != 1 {
		t.Errorf("%+v", s)
	}
	g.whole(7)
}

// ── going out, and dê mão ───────────────────────────────────────────────────

func TestBurroGoingOutDuringATrick(t *testing.T) {
	g := burroAt(t, "", "4h 9s", "2h", "8h 3c", "Kh 4c").game(t)
	g.play("a", "4h").play("b", "2h")
	s := g.state()
	if !slices.Equal(s.Out, []string{"b"}) || s.Up != "c" || s.Phase != burroFollow {
		t.Fatalf("b is out and it goes on: %+v", s)
	}
	g.play("c", "8h").play("d", "Kh")
	if s = g.state(); s.Up != "d" || s.Phase != burroLead {
		t.Fatalf("d won: %+v", s)
	}
	// b is passed over from now on.
	g.play("d", "4c")
	if s = g.state(); s.Up != "a" {
		t.Errorf("after d comes %s", s.Up)
	}
	g.refuse(ErrNotYourTurn, "b", map[string]any{"type": "draw"})
	if v := g.view("b"); len(v.Hand) != 0 || v.Seats[1].Place != 1 {
		t.Errorf("b's view: %+v", v)
	}
}

func TestBurroDeMao(t *testing.T) {
	deal := func() *burroGame {
		g := burroAt(t, "", "4h 3s", "10h", "8h 3c", "2h 4c").game(t)
		return g.play("a", "4h").play("b", "10h").play("c", "8h").play("d", "2h")
	}
	// The next to play sits on the right, the one before on the left.
	v := deal().view("b")
	if !v.CanGive || v.Right != "c" || v.Left != "a" {
		t.Fatalf("b is offered %q and %q (%v)", v.Left, v.Right, v.CanGive)
	}
	if v := deal().view("a"); v.CanGive || v.Phase != burroGive || v.Left != "a" || v.Right != "c" {
		t.Errorf("a sees it is being chosen: %+v", v)
	}
	for side, to := range map[string]string{"left": "a", "right": "c"} {
		g := deal()
		g.refuse(ErrNotYourTurn, to, map[string]any{"type": "give", "to": side})
		g.refuse(ErrIllegalMove, "b", map[string]any{"type": "give", "to": "d"})
		g.refuse(ErrIllegalMove, "b", map[string]any{"type": "play", "card": 1})
		g.do("b", map[string]any{"type": "give", "to": side})
		s := g.state()
		if s.Up != to || s.Phase != burroLead || s.Event.Kind != "give" || s.Event.Target != to {
			t.Fatalf("%s: %+v", side, s)
		}
	}
	// It is only the lead that moves: play goes on the same way round.
	g := deal().do("b", map[string]any{"type": "give", "to": "left"}).play("a", "3s")
	if up := g.state().Up; up != "c" {
		t.Errorf("after a, with b out, comes %s", up)
	}
}

func TestBurroDeMaoPastThoseWhoAreOut(t *testing.T) {
	// b and f, on both sides of a, are out already.
	s := burroAt(t, "", "Ah", "", "7h 3c", "2h 4c", "3h 5c", "")
	s.Out = []string{"f", "b"}
	g := s.game(t).play("a", "Ah").play("c", "7h").play("d", "2h").play("e", "3h")
	v := g.view("a")
	if v.Phase != burroGive || v.Right != "c" || v.Left != "e" {
		t.Fatalf("a is offered %q and %q in %s", v.Left, v.Right, v.Phase)
	}
	g.do("a", map[string]any{"type": "give", "to": "left"})
	if s := g.state(); s.Up != "e" || !slices.Equal(s.Out, []string{"f", "b", "a"}) {
		t.Errorf("%+v", s)
	}
}

func TestBurroNoDeMaoWithOneLeft(t *testing.T) {
	g := burroAt(t, "", "Ah", "7h 3c").game(t).play("a", "Ah")
	st, _ := burroRules{}.Status(g.raw)
	if s := g.state(); !st.Over || st.Winner != "a" || s.Burro != "b" || st.Reason != ReasonWin {
		t.Fatalf("status %+v, state %+v", st, g.state())
	}
	if v := g.view("b"); v.Burro != "b" || !slices.Equal(v.Standings, []string{"a", "b"}) || v.Phase != burroOver {
		t.Errorf("the end: %+v", v)
	}
	g.refuse(ErrOver, "b", map[string]any{"type": "play", "card": cardOf(t, "7h").ID})
}

// ── turns, repeats and cheating ─────────────────────────────────────────────

func TestBurroOneMoveOnce(t *testing.T) {
	g := burroAt(t, "", "4h 3s", "10h 3d").game(t)
	move := mustJSON(t, map[string]any{"type": "play", "card": cardOf(t, "4h").ID, "ply": 0})
	if (burroRules{}).Repeated(g.raw, "a", move) {
		t.Fatal("not played yet")
	}
	g.play("a", "4h")
	if !(burroRules{}).Repeated(g.raw, "a", move) {
		t.Error("the same request again is the same move")
	}
	if (burroRules{}).Repeated(g.raw, "b", move) {
		t.Error("someone else sending it is not")
	}
	// Something else, thought of before the last move.
	g.refuse(ErrStale, "a", map[string]any{"type": "play", "card": cardOf(t, "3s").ID, "ply": 0})
	g.refuse(ErrStale, "b", map[string]any{"type": "play", "card": cardOf(t, "10h").ID, "ply": 7})
	g.play("b", "10h")
	if !(burroRules{}).Repeated(g.raw, "a", move) {
		t.Error("the answer was lost, others played meanwhile, and it is sent again")
	}
	if _, err := (burroRules{}).Move(g.raw, "b", json.RawMessage(`{"type":"play","card":1}`), t0, seeded(1)); !errors.Is(err, ErrStale) {
		t.Errorf("without saying which move it is: %v", err)
	}
	for _, junk := range []string{`{}`, `[]`, `"x"`, `{"type":"win"}`, `{"type":"play","card":"4h"}`, `{"type":"give","to":"left","ply":2}`} {
		if _, err := (burroRules{}).Move(g.raw, "b", json.RawMessage(junk), t0, seeded(1)); err == nil {
			t.Errorf("%s went through", junk)
		}
	}
}

func TestBurroNobodySeesTheRest(t *testing.T) {
	raw, _ := burroRules{}.Start([]string{"a", "b", "c"}, t0, seeded(5))
	g := &burroGame{t: t, raw: raw}
	s := g.state()
	for _, who := range []string{"a", "b", "c", "someone"} {
		text := string(mustJSON(t, g.view(who)))
		for p, hand := range s.Hands {
			for _, c := range hand {
				if p != who && strings.Contains(text, fmt.Sprintf(`"id":%d,`, c.ID)) {
					t.Errorf("%s sees %v of %s", who, c, p)
				}
			}
		}
		for _, c := range s.Stock {
			if strings.Contains(text, fmt.Sprintf(`"id":%d,`, c.ID)) {
				t.Errorf("%s sees %v in the stock", who, c)
			}
		}
	}
	// What someone draws is theirs to know; the others hear how many.
	g = burroAt(t, "2d Ks 5h", "4h 9s", "As Kd").game(t).play("a", "4h").do("b", map[string]any{"type": "draw"})
	if text := string(mustJSON(t, g.view("a"))); strings.Contains(text, fmt.Sprintf(`"id":%d,`, cardOf(t, "5h").ID)) {
		t.Errorf("a sees what b drew: %s", text)
	}
	// The same after the end, for the hands that never came down.
	g = burroAt(t, "", "Ah", "7h 3c").game(t).play("a", "Ah")
	if text := string(mustJSON(t, g.view("a"))); strings.Contains(text, fmt.Sprintf(`"id":%d,`, cardOf(t, "3c").ID)) {
		t.Errorf("a sees the hand of b: %s", text)
	}
}

// ── time, and people who go ─────────────────────────────────────────────────

func (g *burroGame) late() *burroGame {
	g.t.Helper()
	g.rnd++
	next, err := burroRules{}.Timeout(g.raw, t0.Add(time.Minute), seeded(g.rnd))
	if err != nil {
		g.t.Fatal(err)
	}
	g.raw = next
	return g
}

func (g *burroGame) leave(p string) *burroGame {
	g.t.Helper()
	g.rnd++
	next, err := burroRules{}.Leave(g.raw, p, t0, seeded(g.rnd))
	if err != nil {
		g.t.Fatal(err)
	}
	g.raw = next
	return g
}

func TestBurroTimeRunsOut(t *testing.T) {
	// It opens with the lowest, follows with the lowest, and draws and plays.
	g := burroAt(t, "2d 6h", "9s 4h", "Kh 8h", "As 3s").game(t).late()
	if s := g.state(); s.Suit != "h" || s.Up != "b" || !s.Event.Auto {
		t.Fatalf("a's turn: %+v", s)
	}
	g.late()
	if s := g.state(); s.Trick[1].Card.String() != "8h" {
		t.Fatalf("b's turn: %+v", s.Trick)
	}
	g.late()
	s := g.state()
	if len(s.Hands["c"]) != 3 || s.Up != "b" || s.Phase != burroLead {
		t.Fatalf("c drew two and played one: %+v", s)
	}
	// Not choosing gives the lead to the next, on the right.
	g = burroAt(t, "", "4h 3s", "10h", "8h 3c").game(t).play("a", "4h").play("b", "10h").play("c", "8h").late()
	if s := g.state(); s.Phase != burroLead || s.Up != "c" || !s.Event.Auto {
		t.Fatalf("dê mão without an answer: %+v", s)
	}
}

func TestBurroSomeoneAway(t *testing.T) {
	// Two misses are forgiven, the third in a row is leaving.
	s := burroAt(t, "", "4h 5h 6h 7h 8h", "2s 3h 9h 10h Jh", "3s 4s 2h Qh Kh")
	s.Idle["a"] = 2
	g := s.game(t).late()
	if s := g.state(); !slices.Equal(s.Gone, []string{"a"}) || s.Up != "b" || s.Phase != burroLead || s.Over {
		t.Fatalf("a is away: %+v", s)
	}
	g.whole(15)
	if v := g.view("b"); !v.Seats[0].Gone || v.Seats[0].Cards != 0 {
		t.Errorf("a's seat: %+v", v.Seats)
	}
	// A move of their own starts the count again.
	s = burroAt(t, "", "4h 5h", "3h 9h")
	s.Idle["a"] = 2
	if g := s.game(t).play("a", "4h"); g.state().Idle["a"] != 0 {
		t.Error("still counted as away")
	}
}

func TestBurroSomeoneLeaves(t *testing.T) {
	deal := func() *burroGame {
		return burroAt(t, "2d", "4h 3s", "10h 9c", "8h 3c", "2h 4c").game(t).play("a", "4h")
	}
	// On their turn: it goes to the next, and their cards are drawn again some day.
	g := deal().leave("b")
	if s := g.state(); s.Up != "c" || s.Phase != burroFollow || len(s.Discard) != 2 {
		t.Fatalf("b left: %+v", s)
	}
	g.whole(9)
	// Before their turn: they are not waited for.
	g = deal().leave("d").play("b", "10h").play("c", "8h")
	if s := g.state(); s.Up != "b" || s.Phase != burroLead {
		t.Fatalf("d left: %+v", s)
	}
	// Leaving does not take back whose move it is.
	if g = deal(); g.state().Ply != g.leave("d").state().Ply {
		t.Error("b's move would come too late")
	}
	// Their card stays in the trick. Winning it, the next one opens.
	g = burroAt(t, "", "Ah 3s", "10h 9c", "8h 3c").game(t).play("a", "Ah").leave("a").play("b", "10h").play("c", "8h")
	if s := g.state(); s.Up != "b" || s.Phase != burroLead {
		t.Fatalf("a won and is gone: %+v", s)
	}
	// Someone who is out goes: the place is kept, and dê mão does not wait.
	g = burroAt(t, "", "4h 3s", "10h", "8h 3c").game(t).play("a", "4h").play("b", "10h").play("c", "8h").leave("b")
	if s := g.state(); !slices.Equal(s.Out, []string{"b"}) || len(s.Gone) != 0 || s.Up != "c" || s.Phase != burroLead {
		t.Fatalf("b was out: %+v", s)
	}
}

// Out, about to win the trick, and gone before it ends: nobody is waited for.
func TestBurroTheWinnerIsNotThere(t *testing.T) {
	g := burroAt(t, "", "4h 3s", "Kh", "7h 3c", "2h 4c").game(t)
	g.play("a", "4h").play("b", "Kh").leave("b").play("c", "7h").play("d", "2h")
	if s := g.state(); s.Phase != burroLead || s.Up != "c" || !slices.Equal(s.Out, []string{"b"}) {
		t.Fatalf("%+v", s)
	}
}

func TestBurroNobodyIsBurroByAnothersLeaving(t *testing.T) {
	g := burroAt(t, "", "4h 3s", "10h 9c").game(t).leave("b")
	st, _ := burroRules{}.Status(g.raw)
	if s := g.state(); !st.Over || st.Winner != "a" || st.Reason != ReasonLeft || s.Burro != "" {
		t.Fatalf("%+v %+v", st, s)
	}
	// With someone out already, they won.
	s := burroAt(t, "", "4h 3s", "10h 9c", "")
	s.Out = []string{"c"}
	g = s.game(t).leave("a")
	st, _ = burroRules{}.Status(g.raw)
	if v := g.view("b"); st.Winner != "c" || v.Burro != "" || !slices.Equal(v.Standings, []string{"c", "b", "a"}) {
		t.Fatalf("%+v %+v", st, v)
	}
}

// What the ranking goes by: everyone who was dealt in, and whether it counts.
func TestBurroWhenAGameCounts(t *testing.T) {
	for name, c := range map[string]struct {
		g      *burroGame
		played bool
		winner string
	}{
		"to the end":         {burroAt(t, "", "Ah Kh", "7h 3c").game(t).play("a", "Ah").play("b", "7h").play("a", "Kh"), true, "a"},
		"left before a turn": {burroAt(t, "", "4h 3s", "10h 9c").game(t).leave("b"), false, "a"},
		"left halfway":       {burroAt(t, "", "4h 3s", "10h 9c").game(t).play("a", "4h").play("b", "10h").leave("a"), true, "b"},
	} {
		st, err := burroRules{}.Status(c.g.raw)
		if err != nil || !st.Over || st.Played != c.played || st.Winner != c.winner || !slices.Equal(st.Players, []string{"a", "b"}) {
			t.Errorf("%s: %+v %v", name, st, err)
		}
	}
}

// ── whole games ─────────────────────────────────────────────────────────────

// playOut plays a game to its end with moves taken from what each person sees.
func (g *burroGame) playOut(pick func(v burroView) map[string]any, limit int) (steps int) {
	g.t.Helper()
	for steps = 0; steps < limit; steps++ {
		st, err := burroRules{}.Status(g.raw)
		if err != nil {
			g.t.Fatal(err)
		}
		if st.Over {
			return steps
		}
		v := g.view(st.Turn)
		if steps%7 == 0 {
			g.whole(52)
		}
		for _, p := range v.Seats {
			if steps%7 != 0 {
				break
			}
			if p.UserID != st.Turn {
				if o := g.view(p.UserID); len(o.Playable) > 0 || o.CanDraw || o.CanGive {
					g.t.Fatalf("%s may move in %s's turn", p.UserID, st.Turn)
				}
			}
		}
		g.do(st.Turn, pick(v))
	}
	return steps
}

func TestBurroWholeGames(t *testing.T) {
	ended, taken, unfinished, longest := 0, 0, 0, 0
	for seed := range uint64(300) {
		n := 2 + int(seed%5)
		players := strings.Split("abcdef", "")[:n]
		raw, err := burroRules{}.Start(players, t0, seeded(seed))
		if err != nil {
			t.Fatal(err)
		}
		g := &burroGame{t: t, raw: raw, rnd: seed * 1000}
		rnd := seeded(seed + 9999)
		steps := g.playOut(func(v burroView) map[string]any {
			switch {
			case v.CanGive:
				return map[string]any{"type": "give", "to": []string{"left", "right"}[rnd.IntN(2)]}
			case v.CanDraw, v.MayDraw && rnd.IntN(4) == 0:
				return map[string]any{"type": "draw"}
			}
			if seed%3 > 0 {
				// Always the highest, or always the lowest, of what follows.
				hand := slices.DeleteFunc(slices.Clone(v.Hand), func(c card) bool { return !slices.Contains(v.Playable, c.ID) })
				slices.SortFunc(hand, func(a, b card) int { return burroWorth(a) - burroWorth(b) })
				if seed%3 == 1 {
					return map[string]any{"type": "play", "card": hand[len(hand)-1].ID}
				}
				return map[string]any{"type": "play", "card": hand[0].ID}
			}
			return map[string]any{"type": "play", "card": v.Playable[rnd.IntN(len(v.Playable))]}
		}, 4000)
		longest = max(longest, steps)
		s := g.state()
		if g.took {
			taken++
		}
		if !s.Over {
			unfinished++
			continue
		}
		ended++
		v := g.view("someone")
		if s.Burro == "" || len(s.Hands[s.Burro]) == 0 || len(s.Out) != n-1 || len(v.Standings) != n || v.Standings[n-1] != s.Burro {
			t.Fatalf("game %d ended badly: %+v", seed, s)
		}
		for _, p := range s.Out {
			if len(s.Hands[p]) != 0 {
				t.Fatalf("game %d: %s is out with cards", seed, p)
			}
		}
	}
	t.Logf("%d ended, the table was taken in %d, the longest took %d", ended, taken, longest)
	if unfinished > 0 || taken < 15 {
		t.Errorf("%d ended and %d never did", ended, unfinished)
	}
}
