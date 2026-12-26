package play

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/stockfish"
)

// scripted answers with the next of these moves.
type scripted struct {
	moves []string
	saw   [][]string
	err   error
}

func (s *scripted) Best(_ context.Context, moves []string) (string, error) {
	s.saw = append(s.saw, slices.Clone(moves))
	if s.err != nil || len(s.moves) == 0 {
		return "", errors.Join(s.err, stockfish.ErrNoMove)
	}
	m := s.moves[0]
	s.moves = s.moves[1:]
	return m, nil
}

func founderOf(m Mover) *Service {
	s := &Service{now: time.Now}
	if m != nil {
		s.WithFounder(m)
	}
	return s
}

func TestHelioAnswersInTheSameBreath(t *testing.T) {
	him, me := &scripted{moves: []string{"e7e5", "d8h4"}}, uuid.New()
	s := founderOf(him)
	g, err := s.PlayFounder(bg, me, Helio, true, nil)
	if err != nil || len(g.Moves) != 0 || g.Match.Turn != me.String() {
		t.Fatalf("white begins: %+v, %v", g, err)
	}
	if len(him.saw) != 0 {
		t.Fatal("asked for a move on my turn")
	}
	if g, err = s.PlayFounder(bg, me, Helio, true, []string{"f2f3"}); err != nil || !slices.Equal(g.Moves, []string{"f2f3", "e7e5"}) {
		t.Fatalf("got %+v, %v", g, err)
	}
	g, err = s.PlayFounder(bg, me, Helio, true, append(g.Moves, "g2g4"))
	if err != nil || !g.Match.Over || g.Match.Winner != Helio || g.Match.Reason != engine.ReasonCheckmate {
		t.Fatalf("no mate: %+v, %v", g.Match, err)
	}
	// Over is over: read again, nothing is played.
	if again, err := s.PlayFounder(bg, me, Helio, true, g.Moves); err != nil || !again.Match.Over || len(him.saw) != 2 {
		t.Fatalf("played after the end: %+v, %v", again, err)
	}
}

func TestHelioBeginsWithWhite(t *testing.T) {
	me := uuid.New()
	g, err := founderOf(&scripted{moves: []string{"e2e4"}}).PlayFounder(bg, me, Helio, false, nil)
	if err != nil || !slices.Equal(g.Moves, []string{"e2e4"}) || g.Match.Turn != me.String() {
		t.Fatalf("got %+v, %v", g, err)
	}
}

func TestAGameThatCannotBeIsRefused(t *testing.T) {
	me := uuid.New()
	s := founderOf(&scripted{moves: []string{"e7e5"}})
	for _, moves := range [][]string{{"e2e5"}, {"e2"}, {"z9e4"}, {"e2e4", "e2e4"}, {"e2e4\nquit"}, {"f2f3", "e7e5", "g2g4", "d8h4", "a2a3"}} {
		if g, err := s.PlayFounder(bg, me, Helio, true, moves); err == nil {
			t.Errorf("%q passed: %+v", moves, g)
		}
	}
	if _, err := s.PlayFounder(bg, me, Helio, true, make([]string, founderMoves+1)); !errors.Is(err, ErrInvalid) {
		t.Errorf("a game without end: %v", err)
	}
	for _, c := range []struct {
		s    *Service
		name string
	}{{founderOf(nil), Helio}, {s, "somebody"}, {founderOf(&scripted{err: errors.New("fell")}), Helio}} {
		if _, err := c.s.PlayFounder(bg, me, c.name, false, nil); !errors.Is(err, ErrFounderAway) {
			t.Errorf("%s: %v", c.name, err)
		}
	}
	if founderOf(nil).founders() != nil {
		t.Error("offered with no engine")
	}
}

// Stockfish against itself: every move it makes is one our own rules allow, and
// the game comes to an end that both sides see.
func TestAWholeGameWithTheRealOne(t *testing.T) {
	him := stockfish.Find("")
	if him == nil || testing.Short() {
		t.Skip("stockfish is not installed")
	}
	me, s := uuid.New(), founderOf(him)
	moves, slowest := []string{}, time.Duration(0)
	for range 24 {
		mine, err := him.Best(bg, moves)
		if err != nil {
			t.Fatal(err)
		}
		began := time.Now()
		g, err := s.PlayFounder(bg, me, Helio, true, append(moves, mine))
		if err != nil {
			t.Fatalf("after %v, %s: %v", moves, mine, err)
		}
		slowest = max(slowest, time.Since(began))
		if moves = g.Moves; g.Match.Over {
			break
		}
	}
	t.Logf("%d moves, the slowest answer in %s", len(moves), slowest)
}

func TestVoiceOfAChatIsForWhoIsInIt(t *testing.T) {
	e := setup(t)
	a, b, c := e.user(), e.user(), e.user()
	pair, group := e.befriend(a, b), e.chat("group", a, b, c)
	g, err := e.svc.ChatVoice(bg, pair, a)
	e.ok(err)
	role := e.w.roles[chatRoomName(pair)+" "+a.String()]
	if g.Token == "" || !role.AudioOnly || !role.Publish || !role.Subscribe {
		t.Fatalf("got %+v with %+v", g, role)
	}
	_, err = e.svc.ChatVoice(bg, pair, c)
	e.want(err, ErrNoTable)
	e.exec(`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, a, b)
	_, err = e.svc.ChatVoice(bg, pair, b)
	e.want(err, ErrNoTable)
	_, err = e.svc.ChatVoice(bg, group, b)
	e.ok(err)
}
