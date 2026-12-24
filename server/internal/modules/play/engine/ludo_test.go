package engine

import (
	"encoding/json"
	"errors"
	"math/rand/v2"
	"slices"
	"testing"
	"time"
)

type ludoGame struct {
	t   *testing.T
	raw json.RawMessage
	now time.Time
}

// ludoAt is a game with these pieces, a up and about to roll. Pieces are how
// far each has gone: -1 at home base, 0 where it comes out, 56 at the end.
func ludoAt(t *testing.T, pieces ...[]int) *ludoGame {
	t.Helper()
	s := ludoState{Idle: map[string]int{}, Phase: ludoRoll, Up: "a", TurnStart: t0, Options: ludoOptions{Blocks: true}}
	for i, p := range pieces {
		s.Players = append(s.Players, string(rune('a'+i)))
		s.Pieces = append(s.Pieces, p)
	}
	return &ludoGame{t: t, raw: mustJSON(t, s), now: t0}
}

func (g *ludoGame) state() ludoState {
	g.t.Helper()
	s, err := decode[ludoState](g.raw)
	if err != nil {
		g.t.Fatal(err)
	}
	return s
}

func (g *ludoGame) set(change func(*ludoState)) *ludoGame {
	s := g.state()
	change(&s)
	g.raw = mustJSON(g.t, s)
	return g
}

func (g *ludoGame) view(who string) ludoView {
	g.t.Helper()
	v, err := ludoRules{}.View(g.raw, who)
	if err != nil {
		g.t.Fatal(err)
	}
	return v.(ludoView)
}

func (g *ludoGame) status() Status {
	g.t.Helper()
	st, err := ludoRules{}.Status(g.raw)
	if err != nil {
		g.t.Fatal(err)
	}
	return st
}

// throws is a die that falls on n first.
func throws(n int) *rand.Rand {
	for seed := uint64(1); ; seed++ {
		if seeded(seed).IntN(6)+1 == n {
			return seeded(seed)
		}
	}
}

func (g *ludoGame) try(who string, move map[string]any, rnd *rand.Rand) error {
	if _, given := move["ply"]; !given {
		move["ply"] = g.state().Ply
	}
	next, err := ludoRules{}.Move(g.raw, who, mustJSON(g.t, move), g.now, rnd)
	if err == nil {
		g.raw = next
	}
	return err
}

func (g *ludoGame) roll(who string, n int) *ludoGame {
	g.t.Helper()
	if err := g.try(who, map[string]any{"type": "roll"}, throws(n)); err != nil {
		g.t.Fatalf("%s rolls %d: %v", who, n, err)
	}
	if got := g.state().Event.Die; got != n {
		g.t.Fatalf("the die fell on %d, not %d", got, n)
	}
	return g
}

func (g *ludoGame) move(who string, piece int) *ludoGame {
	g.t.Helper()
	if err := g.try(who, map[string]any{"type": "move", "piece": piece}, seeded(1)); err != nil {
		g.t.Fatalf("%s moves %d: %v", who, piece, err)
	}
	return g
}

func (g *ludoGame) refuse(want error, who string, move map[string]any) {
	g.t.Helper()
	if err := g.try(who, move, seeded(1)); !errors.Is(err, want) {
		g.t.Fatalf("%s %v: got %v, want %v", who, move, err, want)
	}
}

func (g *ludoGame) at(who string, want ...int) {
	g.t.Helper()
	s := g.state()
	if got := s.Pieces[indexOf(s.Players, who)]; !slices.Equal(got, want) {
		g.t.Fatalf("%s has pieces at %v, want %v", who, got, want)
	}
}

func (g *ludoGame) up(who string, phase ludoPhase) {
	g.t.Helper()
	if s := g.state(); s.Up != who || s.Phase != phase {
		g.t.Fatalf("%s to %s, want %s to %s", s.Up, s.Phase, who, phase)
	}
}

func TestLudoStart(t *testing.T) {
	first := map[string]bool{}
	for n := 2; n <= 4; n++ {
		for seed := range uint64(30) {
			raw, err := ludoRules{}.Start(four[:n], t0, seeded(seed))
			if err != nil {
				t.Fatal(err)
			}
			g := &ludoGame{t: t, raw: raw, now: t0}
			first[g.state().Up] = true
			for _, seat := range g.view("a").Seats {
				if !slices.Equal(seat.Pieces, []int{-1, -1, -1, -1}) {
					t.Fatalf("everyone starts at base: %+v", seat)
				}
			}
			g.up(g.state().Up, ludoRoll)
		}
	}
	if len(first) != 4 {
		t.Errorf("who starts is drawn: %v", first)
	}
	for _, bad := range [][]string{{"a"}, {"a", "a"}, {"a", "b", "c", "d", "e"}} {
		if _, err := (ludoRules{}).Start(bad, t0, seeded(1)); !errors.Is(err, ErrPlayers) {
			t.Errorf("%v: %v", bad, err)
		}
	}
}

// Two people sit across from each other, whatever the number each has its own
// colour.
func TestLudoColours(t *testing.T) {
	for n, want := range map[int][]int{2: {0, 2}, 3: {0, 1, 2}, 4: {0, 1, 2, 3}} {
		raw, _ := ludoRules{}.Start(four[:n], t0, seeded(1))
		got := []int{}
		for _, seat := range (&ludoGame{t: t, raw: raw}).view("").Seats {
			got = append(got, seat.Color)
		}
		if !slices.Equal(got, want) {
			t.Errorf("%d people: colours %v", n, got)
		}
	}
}

func TestLudoOptions(t *testing.T) {
	for asked, want := range map[string]string{
		"": `{"short":false,"blocks":true}`, `{"short":true}`: `{"short":true,"blocks":true}`, `{"blocks":false}`: `{"short":false,"blocks":false}`,
	} {
		got, err := ludoRules{}.Options(json.RawMessage(asked))
		if err != nil || string(got) != want {
			t.Errorf("%q: %s %v", asked, got, err)
		}
	}
	for _, bad := range []string{`{"die":6}`, `{"short":2}`, `[]`} {
		if _, err := (ludoRules{}).Options(json.RawMessage(bad)); !errors.Is(err, ErrOptions) {
			t.Errorf("%s: %v", bad, err)
		}
	}
	raw, err := ludoRules{}.StartWith(four, json.RawMessage(`{"short":true}`), t0, seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	if got := (&ludoGame{t: t, raw: raw}).view("a").Seats[0].Pieces; len(got) != 2 {
		t.Errorf("a short match is with two pieces each: %v", got)
	}
}

// Only a six takes a piece out, and it gives another throw.
func TestLudoComingOut(t *testing.T) {
	g := ludoAt(t, []int{-1, -1, -1, -1}, []int{-1, -1, -1, -1})
	g.roll("a", 5)
	g.at("a", -1, -1, -1, -1)
	g.up("b", ludoRoll)
	// All four are the same choice, so nobody is asked.
	g.roll("b", 6)
	g.at("b", 0, -1, -1, -1)
	g.up("b", ludoRoll)
	if e := g.state().Event; e.Piece == nil || *e.Piece != 0 || e.From != -1 || e.To != 0 || !e.Again {
		t.Errorf("what happened: %+v", e)
	}
	g.roll("b", 3)
	g.at("b", 3, -1, -1, -1)
	g.up("a", ludoRoll)
}

// With a choice the table waits for it, and takes no other.
func TestLudoChoosing(t *testing.T) {
	g := ludoAt(t, []int{10, 20, -1, 56}, []int{5, 6, 7, 9}, []int{-1, -1, -1, -1})
	g.roll("a", 4)
	g.up("a", ludoMove)
	if v := g.view("a"); !slices.Equal(v.Movable, []int{0, 1}) || v.CanRoll || v.Die != 4 {
		t.Fatalf("what a may do: %+v", v)
	}
	if v := g.view("b"); len(v.Movable) != 0 || v.CanRoll {
		t.Fatalf("what b may do: %+v", v)
	}
	g.refuse(ErrNotYourTurn, "b", map[string]any{"type": "move", "piece": 0})
	g.refuse(ErrIllegalMove, "a", map[string]any{"type": "roll"})
	for _, piece := range []any{2, 3, 4, -1, nil} {
		g.refuse(ErrIllegalMove, "a", map[string]any{"type": "move", "piece": piece})
	}
	g.move("a", 1)
	g.at("a", 10, 24, -1, 56)
	g.up("b", ludoRoll)
	g.refuse(ErrIllegalMove, "b", map[string]any{"type": "move", "piece": 0})
}

// Pieces on the same square are the same choice.
func TestLudoOneChoiceOnly(t *testing.T) {
	g := ludoAt(t, []int{10, 10, -1, -1}, []int{5, 6, 7, 9})
	g.roll("a", 2)
	g.at("a", 12, 10, -1, -1)
	g.up("b", ludoRoll)
}

// a's square 14 is b's square 1 (b comes out thirteen further on).
func TestLudoSendingHome(t *testing.T) {
	g := ludoAt(t, []int{12, -1, -1, -1}, []int{1, 30, -1, -1}, []int{-1, -1, -1, -1})
	g.roll("a", 2)
	g.at("a", 14, -1, -1, -1)
	g.at("b", -1, 30, -1, -1)
	g.up("a", ludoRoll) // and throws again
	if e := g.state().Event; len(e.Sent) != 1 || e.Sent[0] != (ludoSent{By: "b", Piece: 0, From: 1}) || !e.Again {
		t.Errorf("what happened: %+v", e)
	}
}

// Nobody is sent home from where a colour comes out, nor from a star.
func TestLudoShelter(t *testing.T) {
	for _, tc := range []struct{ a, die, b int }{
		{11, 2, 0}, // b's own way out
		{5, 3, 47}, // the star after a's: a's 8 is b's 47
	} {
		g := ludoAt(t, []int{tc.a, -1, -1, -1}, []int{tc.b, -1, -1, -1}, []int{-1, -1, -1, -1})
		g.roll("a", tc.die)
		g.at("a", tc.a+tc.die, -1, -1, -1)
		g.at("b", tc.b, -1, -1, -1)
		g.up("b", ludoRoll)
	}
}

// Two of a colour on a square: nobody else passes, or stops there.
func TestLudoBarrier(t *testing.T) {
	// b's 3 and 3 are a's 16.
	g := ludoAt(t, []int{14, 30, -1, -1}, []int{3, 3, -1, -1}, []int{-1, -1, -1, -1})
	g.roll("a", 2) // stopping
	g.at("a", 14, 32, -1, -1)
	g.set(func(s *ludoState) { s.Up = "a" }).roll("a", 5) // passing
	g.at("a", 14, 37, -1, -1)
	// Its own colour goes through it.
	g.set(func(s *ludoState) { s.Up, s.Pieces[1] = "b", []int{3, 3, 1, 56} }).roll("b", 4)
	g.up("b", ludoMove)
	g.move("b", 2)
	g.at("b", 3, 3, 5, 56)
}

func TestLudoNoBarriers(t *testing.T) {
	g := ludoAt(t, []int{14, -1, -1, -1}, []int{3, 3, -1, -1}, []int{-1, -1, -1, -1}).set(func(s *ludoState) { s.Options.Blocks = false })
	g.roll("a", 2)
	g.at("a", 16, -1, -1, -1)
	g.at("b", -1, -1, -1, -1)
	if e := g.state().Event; len(e.Sent) != 2 {
		t.Errorf("both go home: %+v", e)
	}
}

// Where a colour comes out, two of another do not keep it in.
func TestLudoNoBarrierOnAShelter(t *testing.T) {
	// a's start is b's 39.
	g := ludoAt(t, []int{-1, -1, -1, -1}, []int{39, 39, -1, -1})
	g.roll("a", 6)
	g.at("a", 0, -1, -1, -1)
	g.at("b", 39, 39, -1, -1)
}

// The end takes the exact number, and arriving gives another throw.
func TestLudoArriving(t *testing.T) {
	g := ludoAt(t, []int{53, -1, -1, -1}, []int{-1, -1, -1, -1})
	g.roll("a", 4)
	g.at("a", 53, -1, -1, -1)
	g.up("b", ludoRoll)
	g.roll("b", 1).roll("a", 3)
	g.at("a", 56, -1, -1, -1)
	g.up("a", ludoRoll)
	// In the last stretch nobody meets anybody: a's 51 is no square of b's.
	g = ludoAt(t, []int{50, -1, -1, -1}, []int{37, 38, -1, -1}, []int{-1, -1, -1, -1})
	g.roll("a", 2)
	g.at("a", 52, -1, -1, -1)
	g.at("b", 37, 38, -1, -1)
}

// The third six in a row is not played, and the turn passes.
func TestLudoThreeSixes(t *testing.T) {
	g := ludoAt(t, []int{0, 56, 56, 56}, []int{-1, -1, -1, -1})
	g.roll("a", 6).roll("a", 6)
	g.at("a", 12, 56, 56, 56)
	g.roll("a", 6)
	g.at("a", 12, 56, 56, 56)
	g.up("b", ludoRoll)
	if e := g.state().Event; !e.Lost || e.Piece != nil {
		t.Errorf("what happened: %+v", e)
	}
	// Not in a row: b's turn is between them.
	g.roll("b", 2).roll("a", 6)
	g.at("a", 18, 56, 56, 56)
	g.up("a", ludoRoll)

	// Nor when another number falls between them in the same turn.
	g = ludoAt(t, []int{0, 56, 56, 56}, []int{2, -1, -1, -1}) // b's piece is on a's 28
	g.roll("a", 6).roll("a", 6)
	g.set(func(s *ludoState) { s.Pieces[0][0] = 25 })
	g.roll("a", 3) // sends it home, and throws again
	g.at("b", -1, -1, -1, -1)
	g.roll("a", 6)
	g.at("a", 34, 56, 56, 56)
	g.up("a", ludoRoll)
}

// A six that can move nothing still gives another throw.
func TestLudoSixWithNothingToMove(t *testing.T) {
	g := ludoAt(t, []int{55, 56, 56, 56}, []int{-1, -1, -1, -1})
	g.roll("a", 6)
	g.at("a", 55, 56, 56, 56)
	g.up("a", ludoRoll)
}

// Whoever brings them all home is out in that order, and the rest play on for
// their places until one is left.
func TestLudoPlaces(t *testing.T) {
	g := ludoAt(t, []int{56, 56, 56, 55}, []int{56, 56, 56, 54}, []int{-1, -1, -1, -1})
	g.roll("a", 1)
	if g.status().Over {
		t.Fatal("two people still play")
	}
	g.up("b", ludoRoll)
	g.roll("b", 1).roll("c", 1)
	g.up("b", ludoRoll)
	g.roll("b", 1)
	st, v := g.status(), g.view("c")
	if !st.Over || st.Winner != "a" || st.Reason != ReasonWin || !slices.Equal(v.Standings, []string{"a", "b", "c"}) {
		t.Fatalf("the end: %+v %+v", st, v.Standings)
	}
	if v.Seats[0].Place != 1 || v.Seats[1].Place != 2 || v.Seats[2].Place != 0 {
		t.Errorf("places: %+v", v.Seats)
	}
	g.refuse(ErrOver, "c", map[string]any{"type": "roll"})
}

// The same throw sent twice counts once, and one for a turn that has passed is
// known for what it is.
func TestLudoOnce(t *testing.T) {
	g := ludoAt(t, []int{10, 20, -1, -1}, []int{-1, -1, -1, -1})
	roll := mustJSON(t, map[string]any{"type": "roll", "ply": 0})
	g.roll("a", 3)
	if !(ludoRules{}).Repeated(g.raw, "a", roll) || (ludoRules{}).Repeated(g.raw, "b", roll) {
		t.Error("the throw sent again is the one a made")
	}
	g.refuse(ErrStale, "a", map[string]any{"type": "roll", "ply": 0})
	pick := mustJSON(t, map[string]any{"type": "move", "piece": 1, "ply": 1})
	g.move("a", 1)
	if !(ludoRules{}).Repeated(g.raw, "a", pick) {
		t.Error("the move sent again is the one a made")
	}
	if (ludoRules{}).Repeated(g.raw, "a", mustJSON(t, map[string]any{"type": "move", "piece": 0, "ply": 1})) {
		t.Error("another piece is another move")
	}
	for _, junk := range []string{`{}`, `[]`, `"x"`, `{"type":"six","ply":2}`, `{"type":"roll","ply":2,"die":6}`} {
		if _, err := (ludoRules{}).Move(g.raw, "b", json.RawMessage(junk), t0, throws(2)); junk[0] != '{' && !errors.Is(err, ErrIllegalMove) {
			t.Errorf("%s: %v", junk, err)
		}
	}
	// A number sent with the throw is worth nothing.
	next, err := ludoRules{}.Move(g.raw, "b", json.RawMessage(`{"type":"roll","ply":2,"die":6}`), t0, throws(2))
	if err != nil {
		t.Fatal(err)
	}
	if s, _ := decode[ludoState](next); s.Event.Die != 2 {
		t.Errorf("the phone chose the die: %+v", s.Event)
	}
}

// Late: the table throws, and moves what does most good. The third in a row is
// leaving.
func TestLudoLate(t *testing.T) {
	g := ludoAt(t, []int{10, 20, -1, -1}, []int{9, -1, -1, -1}, []int{-1, -1, -1, -1})
	st := g.status()
	if st.Turn != "a" || st.Deadline.Sub(st.Started) != ludoTurn {
		t.Fatalf("the clock: %+v", st)
	}
	late := func(n int) {
		t.Helper()
		next, err := ludoRules{}.Timeout(g.raw, g.now, throws(n))
		if err != nil {
			t.Fatal(err)
		}
		g.raw = next
	}
	late(2) // a's 20 to 22 takes b's 9
	g.at("a", 10, 22, -1, -1)
	g.at("b", -1, -1, -1, -1)
	if e := g.state().Event; !e.Auto || e.Piece == nil || *e.Piece != 1 {
		t.Errorf("what happened: %+v", e)
	}
	g.up("a", ludoRoll)
	// Thrown by a, but not moved: that is late too, and a's own throw counts as being there.
	g.roll("a", 3)
	late(1)
	g.at("a", 10, 25, -1, -1)
	g.up("b", ludoRoll)
	for range 2 {
		g.set(func(s *ludoState) { s.Up = "b" })
		late(1)
	}
	if g.view("a").Seats[1].Gone {
		t.Fatal("two in a row are forgiven")
	}
	g.set(func(s *ludoState) { s.Up = "b" })
	late(1)
	if !g.view("a").Seats[1].Gone {
		t.Fatal("the third is leaving")
	}
	g.up("c", ludoRoll)
}

// What the ranking goes by: everyone who was dealt in, and whether each had a turn.
func TestLudoWhenAGameCounts(t *testing.T) {
	leave := func(g *ludoGame, who string) *ludoGame {
		next, err := ludoRules{}.Leave(g.raw, who, t0, seeded(1))
		if err != nil {
			t.Fatal(err)
		}
		g.raw = next
		return g
	}
	three := func() *ludoGame { return ludoAt(t, []int{-1, -1}, []int{-1, -1}, []int{-1, -1}) }
	for name, c := range map[string]struct {
		game   *ludoGame
		played bool
	}{
		"nobody threw":               {leave(leave(three(), "b"), "c"), false},
		"one threw, the others left": {leave(leave(three().roll("a", 6).roll("a", 4), "b"), "c"), false},
		"everyone threw":             {leave(leave(three().roll("a", 4).roll("b", 4).roll("c", 4), "b"), "c"), true},
	} {
		st := c.game.status()
		if !st.Over || st.Winner != "a" || st.Played != c.played || !slices.Equal(st.Players, []string{"a", "b", "c"}) {
			t.Errorf("%s: %+v", name, st)
		}
	}
}

func TestLudoLeaving(t *testing.T) {
	leave := func(g *ludoGame, who string) {
		t.Helper()
		next, err := ludoRules{}.Leave(g.raw, who, t0, seeded(1))
		if err != nil {
			t.Fatal(err)
		}
		g.raw = next
	}
	g := ludoAt(t, []int{10, 20, -1, -1}, []int{9, 30, -1, 56}, []int{4, -1, -1, -1}, []int{-1, -1, -1, -1})
	leave(g, "b")
	g.up("a", ludoRoll)
	if s := g.view("a").Seats[1]; !s.Gone || !slices.Equal(s.Pieces, []int{-1, -1, -1, -1}) {
		t.Fatalf("the pieces leave with them: %+v", s)
	}
	g.roll("a", 1) // one of two to choose, and a goes
	g.up("a", ludoMove)
	leave(g, "a")
	g.up("c", ludoRoll)
	leave(g, "someone")
	leave(g, "a")
	leave(g, "d")
	st := g.status()
	if !st.Over || st.Winner != "c" || st.Reason != ReasonLeft || !slices.Equal(g.view("").Standings, []string{"c", "d", "a", "b"}) {
		t.Fatalf("alone at the table: %+v %v", st, g.view("").Standings)
	}

	// Someone who finished has their place, there or not.
	g = ludoAt(t, []int{56, 56, 56, 55}, []int{5, -1, -1, -1}, []int{4, -1, -1, -1})
	g.roll("a", 1)
	leave(g, "a")
	if v := g.view("b"); v.Seats[0].Gone || v.Seats[0].Place != 1 {
		t.Fatalf("a won: %+v", v.Seats[0])
	}
	leave(g, "b")
	if st := g.status(); !st.Over || st.Winner != "a" || !slices.Equal(g.view("").Standings, []string{"a", "c", "b"}) {
		t.Fatalf("the end: %+v %v", st, g.view("").Standings)
	}
}

// Whole matches by chance: they end, and every square always holds what the
// rules allow.
func TestLudoWholeGames(t *testing.T) {
	turns := map[string][]int{}
	for seed := range uint64(120) {
		n, short, blocks := 2+int(seed%3), seed%2 == 0, seed%5 != 0
		rnd := seeded(seed + 1)
		options := mustJSON(t, map[string]any{"short": short, "blocks": blocks})
		raw, err := ludoRules{}.StartWith(four[:n], options, t0, rnd)
		if err != nil {
			t.Fatal(err)
		}
		g := &ludoGame{t: t, raw: raw, now: t0}
		steps := 0
		for ; !g.status().Over; steps++ {
			if steps > 20000 {
				t.Fatalf("seed %d: a match with no end", seed)
			}
			s := g.state()
			v := g.view(s.Up)
			move := map[string]any{"type": "roll", "ply": s.Ply}
			if v.Phase == ludoMove {
				if len(v.Movable) < 2 {
					t.Fatalf("seed %d: asked to choose from %v", seed, v.Movable)
				}
				move = map[string]any{"type": "move", "piece": v.Movable[rnd.IntN(len(v.Movable))], "ply": s.Ply}
			}
			if err := g.try(s.Up, move, rnd); err != nil {
				t.Fatalf("seed %d: %v %v", seed, move, err)
			}
			ludoCheck(t, g.state())
		}
		if v := g.view(""); len(v.Standings) != n || g.status().Winner != v.Standings[0] {
			t.Fatalf("seed %d: standings %v", seed, v.Standings)
		}
		if n == 4 {
			key := map[bool]string{true: "short", false: "whole"}[short]
			turns[key] = append(turns[key], steps)
		}
	}
	for key, all := range turns {
		slices.Sort(all)
		t.Logf("%s matches of four: %d moves in the middle, %d at most", key, all[len(all)/2], all[len(all)-1])
	}
}

func ludoCheck(t *testing.T, s ludoState) {
	t.Helper()
	on := map[int]map[int]int{}
	for i, pieces := range s.Pieces {
		for _, at := range pieces {
			if at < ludoBase || at > ludoEnd {
				t.Fatalf("a piece at %d", at)
			}
			if sq, ok := s.square(i, at); ok {
				if on[sq] == nil {
					on[sq] = map[int]int{}
				}
				on[sq][i]++
			}
		}
	}
	for sq, who := range on {
		if len(who) > 1 && !ludoShelter(sq) {
			t.Fatalf("two colours on square %d: %v", sq, who)
		}
	}
}
