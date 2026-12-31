package play

import (
	"math/rand/v2"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

func bookOf(t *testing.T) *Openings {
	t.Helper()
	o, err := HelioOpenings()
	if err != nil {
		t.Fatal(err)
	}
	if len(o.at) < 1000 {
		t.Fatalf("only %d positions", len(o.at))
	}
	return o
}

// Along every line that the book knows, what it plays is a move that our own
// rules allow. Two people of the book play each other, with either colour.
func TestHeKnowsHowToBegin(t *testing.T) {
	o, now := bookOf(t), time.Now()
	rnd := rand.New(rand.NewPCG(7, 7))
	long := 0
	first := map[string]int{}
	for range 400 {
		moves := []string{}
		for {
			state, err := engine.ChessFrom([2]string{"a", "b"}, moves, now)
			if err != nil {
				t.Fatalf("after %v: %v", moves, err)
			}
			m := o.next(state, func() *rand.Rand { return rnd })
			if m == "" {
				break
			}
			moves = append(moves, m)
		}
		long = max(long, len(moves))
		first[moves[0]]++
	}
	if long < 10 || first["e2e4"] == 0 {
		t.Errorf("the longest is %d, and he begins with %v", long, first)
	}
}

func TestTheBookComesBeforeTheEngine(t *testing.T) {
	him, me := &scripted{moves: []string{"b7b6"}}, uuid.New()
	s := founderOf(him).WithOpenings(bookOf(t))
	g, err := s.PlayFounder(bg, me, Helio, true, []string{"e2e4"})
	if err != nil || len(g.Moves) != 2 || len(him.saw) != 0 {
		t.Fatalf("got %+v, asked %v, %v", g.Moves, him.saw, err)
	}
	// A beginning that is in no book is for the engine.
	odd := []string{"h2h4", "a7a5", "h1h3", "a8a6", "h3a3"}
	if g, err = s.PlayFounder(bg, me, Helio, true, odd); err != nil || !slices.Equal(g.Moves, append(odd, "b7b6")) || len(him.saw) != 1 {
		t.Fatalf("got %+v, asked %v, %v", g.Moves, him.saw, err)
	}
}

func TestABookThatCannotBeRead(t *testing.T) {
	for _, bad := range []string{"name e2e4", "name e2e4:x", "name e2e4:0"} {
		if _, err := readOpenings([]byte(bad)); err == nil {
			t.Errorf("%q passed", bad)
		}
	}
	if o, err := readOpenings([]byte("# a word\n\nname e2e4:3 d2d4:1\n")); err != nil || len(o.at["name"]) != 2 {
		t.Errorf("%+v, %v", o, err)
	}
	if strings.ContainsAny(positionName("x"), "+/=") {
		t.Error("a name that does not fit in a line")
	}
}
