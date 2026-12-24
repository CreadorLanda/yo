package engine

import (
	"encoding/json"
	"errors"
	"testing"
	"time"
)

// An answer that gets lost on the way is asked for again. The same move sent
// twice is one move, in every game, and one made for a turn that has gone by
// is turned away instead of being played on the next one.
func TestAMoveSentTwiceIsOneMove(t *testing.T) {
	chess := []map[string]any{
		{"type": "move", "from": sq("e2"), "to": sq("e4"), "ply": 0},
		{"type": "move", "from": sq("e7"), "to": sq("e5"), "ply": 1},
	}
	men := []map[string]any{
		{"type": "move", "path": []int{sq("a3"), sq("b4")}, "ply": 0},
		{"type": "move", "path": []int{sq("h6"), sq("g5")}, "ply": 1},
	}
	drops := []map[string]any{{"type": "drop", "col": 3, "ply": 0}, {"type": "drop", "col": 3, "ply": 1}}
	for _, c := range []struct {
		game  string
		moves []map[string]any
		other map[string]any
	}{
		{GameChess, chess, map[string]any{"type": "move", "from": sq("d2"), "to": sq("d4"), "ply": 0}},
		{GameCheckers, men, map[string]any{"type": "move", "path": []int{sq("c3"), sq("d4")}, "ply": 0}},
		{GameConnect4, drops, map[string]any{"type": "drop", "col": 4, "ply": 0}},
	} {
		t.Run(c.game, func(t *testing.T) {
			r, err := Get(c.game)
			if err != nil {
				t.Fatal(err)
			}
			once, ok := r.(Once)
			if !ok {
				t.Fatalf("%s does not know a move it has played", c.game)
			}
			raw, err := r.Start([]string{"a", "b"}, t0, seeded(1))
			if err != nil {
				t.Fatal(err)
			}
			st, _ := r.Status(raw)
			first, second := st.Turn, "a"
			if first == "a" {
				second = "b"
			}
			mv := func(m map[string]any) json.RawMessage { return mustJSON(t, m) }
			if once.Repeated(raw, first, mv(c.moves[0])) {
				t.Error("a move nobody made was taken for one already played")
			}
			play := func(who string, m map[string]any) {
				t.Helper()
				if raw, err = r.Move(raw, who, mv(m), t0.Add(time.Second), seeded(2)); err != nil {
					t.Fatalf("%v: %v", m, err)
				}
			}
			play(first, c.moves[0])
			if !once.Repeated(raw, first, mv(c.moves[0])) {
				t.Error("the same move again is a new one")
			}
			if once.Repeated(raw, second, mv(c.moves[0])) {
				t.Error("someone else's move counts as mine")
			}
			if once.Repeated(raw, first, mv(c.other)) {
				t.Error("another move for the same turn counts as the one played")
			}
			play(second, c.moves[1])
			if !once.Repeated(raw, first, mv(c.moves[0])) {
				t.Error("forgotten once the other person has answered")
			}
			if _, err := r.Move(raw, first, mv(c.other), t0.Add(2*time.Second), seeded(2)); !errors.Is(err, ErrStale) {
				t.Errorf("a move for a turn that has gone by: %v", err)
			}
		})
	}
}

// Apps that are out there do not say which turn a move is for.
func TestAMoveWithoutItsTurnStillCounts(t *testing.T) {
	r := chessRules{}
	raw, err := r.Start([]string{"a", "b"}, t0, seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	st, _ := r.Status(raw)
	move := mustJSON(t, map[string]any{"type": "move", "from": sq("e2"), "to": sq("e4")})
	if r.Repeated(raw, st.Turn, move) {
		t.Error("a move without a turn cannot be told from another")
	}
	if _, err := r.Move(raw, st.Turn, move, t0.Add(time.Second), nil); err != nil {
		t.Error(err)
	}
}

func TestAMakaCardSentTwiceIsOneCard(t *testing.T) {
	r := makaRules{}
	raw, err := r.Start([]string{"a", "b"}, t0, seeded(3))
	if err != nil {
		t.Fatal(err)
	}
	s, _ := decode[makaState](raw)
	who := s.up()
	draw := mustJSON(t, map[string]any{"type": "draw", "ply": s.Event.Seq})
	if r.Repeated(raw, who, draw) {
		t.Error("a card nobody drew")
	}
	if raw, err = r.Move(raw, who, draw, t0.Add(time.Second), seeded(4)); err != nil {
		t.Fatal(err)
	}
	if !r.Repeated(raw, who, draw) {
		t.Error("drawing would cost two cards when the answer gets lost")
	}
	s, _ = decode[makaState](raw)
	if again := mustJSON(t, map[string]any{"type": "draw", "ply": s.Event.Seq}); r.Repeated(raw, who, again) {
		t.Error("a new draw is taken for the last one")
	}
}

// Two people, so that a card that skips gives the turn back.
func makaPair(t *testing.T) (makaState, string, string) {
	t.Helper()
	raw, err := makaRules{}.Start([]string{"a", "b"}, t0, seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	s, _ := decode[makaState](raw)
	s.Color, s.Pile = "r", []makaCard{{ID: 200, Color: "r", Value: "9"}}
	s.Hands["a"] = []makaCard{{ID: 201, Color: "r", Value: "skip"}, {ID: 202, Color: "r", Value: "1"}, {ID: 203, Color: "r", Value: "2"}, {ID: 204, Color: "r", Value: "3"}}
	s.Hands["b"] = []makaCard{{ID: 211, Color: "r", Value: "4"}, {ID: 212, Color: "r", Value: "5"}, {ID: 213, Color: "g", Value: "6"}}
	s.Turn = indexOf(s.Players, "a")
	return s, "a", "b"
}

func TestMakaRefusesAMoveForATurnThatIsOver(t *testing.T) {
	r := makaRules{}
	s, me, other := makaPair(t)
	late := mustJSON(t, map[string]any{"type": "play", "card": 202, "ply": s.Event.Seq})
	// Mine ran out, and it came round again.
	raw, err := r.Timeout(mustJSON(t, s), t0, seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	s, _ = decode[makaState](raw)
	raw, err = r.Move(raw, other, mustJSON(t, map[string]any{"type": "play", "card": 211, "ply": s.Event.Seq}), t0, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := r.Move(raw, me, late, t0, nil); !errors.Is(err, ErrStale) {
		t.Fatalf("the move of the turn before came out as %v", err)
	}
	s, _ = decode[makaState](raw)
	if _, err := r.Move(raw, me, mustJSON(t, map[string]any{"type": "play", "card": 202, "ply": s.Event.Seq}), t0, nil); err != nil {
		t.Fatalf("the move of this turn: %v", err)
	}
	if _, err := r.Move(raw, me, mustJSON(t, map[string]any{"type": "play", "card": 202}), t0, nil); err != nil {
		t.Fatalf("a move with no turn on it: %v", err)
	}
}

func TestMakaRefusesAMoveMadeOnTopOfOneThatNeverCame(t *testing.T) {
	r := makaRules{}
	s, me, _ := makaPair(t)
	// The skip was lost on the way: the card after it was for a turn that is not there.
	if _, err := r.Move(mustJSON(t, s), me, mustJSON(t, map[string]any{"type": "play", "card": 202, "ply": s.Event.Seq + 1}), t0, nil); !errors.Is(err, ErrStale) {
		t.Fatalf("it came out as %v", err)
	}
}

func TestMakaTakesAMoveWhenSomeoneSpokeInBetween(t *testing.T) {
	r := makaRules{}
	s, me, other := makaPair(t)
	seen := s.Event.Seq
	raw, err := r.Move(mustJSON(t, s), me, mustJSON(t, map[string]any{"type": "play", "card": 201, "ply": seen}), t0, nil)
	if err != nil {
		t.Fatal(err)
	}
	s, _ = decode[makaState](raw)
	// The turn is mine still, and the other one said something meanwhile.
	s.event(makaCall, other)
	if _, err := r.Move(mustJSON(t, s), me, mustJSON(t, map[string]any{"type": "play", "card": 202, "ply": seen + 1}), t0, nil); err != nil {
		t.Fatalf("it came out as %v", err)
	}
}

func TestMakaSaysWhenAPersonWhoLeavesPassesTheTurnOn(t *testing.T) {
	r := makaRules{}
	raw, err := r.Start([]string{"a", "b", "c"}, t0, seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	s, _ := decode[makaState](raw)
	up, next, before := s.up(), s.Players[s.seatAfter(1)], s.Event.Seq
	if raw, err = r.Leave(raw, up, t0, seeded(1)); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Move(raw, next, mustJSON(t, map[string]any{"type": "draw", "ply": before}), t0, seeded(1)); !errors.Is(err, ErrStale) {
		t.Fatalf("a move from before it was their turn came out as %v", err)
	}
}
