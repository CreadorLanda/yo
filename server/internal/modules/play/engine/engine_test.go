package engine

import (
	"encoding/json"
	"errors"
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"
	"testing"
	"time"
)

var t0 = time.Date(2026, 12, 22, 20, 0, 0, 0, time.UTC)

func seeded(n uint64) *rand.Rand { return rand.New(rand.NewPCG(n, 7)) }

func mustJSON(t *testing.T, v any) json.RawMessage {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func fromFEN(fen string) chessPos {
	f := strings.Fields(fen)
	p := chessPos{White: f[1] == "w", EP: -1}
	i := 0
	for _, c := range []byte(f[0]) {
		switch {
		case c == '/':
		case c >= '1' && c <= '8':
			for range int(c - '0') {
				p.Board[i] = '.'
				i++
			}
		default:
			p.Board[i] = c
			i++
		}
	}
	for k, c := range []string{"K", "Q", "k", "q"} {
		p.Castle[k] = strings.Contains(f[2], c)
	}
	if f[3] != "-" {
		p.EP = int('8'-f[3][1])*8 + int(f[3][0]-'a')
	}
	return p
}

func perft(p *chessPos, depth int) int {
	moves := p.legal()
	if depth == 1 {
		return len(moves)
	}
	n := 0
	for _, m := range moves {
		next := *p
		next.apply(m)
		n += perft(&next, depth-1)
	}
	return n
}

// The published node counts for these positions. Between them they exercise
// castling, en passant, promotion, pins and every kind of check, so a wrong
// rule shows up as a wrong number.
func TestChessPerft(t *testing.T) {
	cases := []struct {
		name, fen string
		want      []int
	}{
		{"start", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", []int{20, 400, 8902, 197281}},
		{"kiwipete", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", []int{48, 2039, 97862}},
		{"endgame", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", []int{14, 191, 2812, 43238}},
		{"promotions", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", []int{6, 264, 9467}},
		{"checks", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", []int{44, 1486, 62379}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			t.Parallel()
			p := fromFEN(c.fen)
			for d, want := range c.want {
				if got := perft(&p, d+1); got != want {
					t.Errorf("depth %d: got %d, want %d", d+1, got, want)
				}
			}
		})
	}
}

func sq(name string) int { return int('8'-name[1])*8 + int(name[0]-'a') }

// playChess plays "e2e4 e7e5 …" from the start.
func playChess(t *testing.T, line string) chessState {
	t.Helper()
	r := chessRules{}
	raw, err := r.Start([]string{"a", "b"}, t0, seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	for i, m := range strings.Fields(line) {
		s, _ := decode[chessState](raw)
		mv := map[string]any{"type": "move", "from": sq(m[:2]), "to": sq(m[2:4])}
		if len(m) == 5 {
			mv["promo"] = m[4:]
		}
		raw, err = r.Move(raw, s.Players[s.Turn], mustJSON(t, mv), t0.Add(time.Duration(i+1)*time.Second), nil)
		if err != nil {
			t.Fatalf("move %d %s: %v", i, m, err)
		}
	}
	s, _ := decode[chessState](raw)
	return s
}

func TestChessEndings(t *testing.T) {
	mate := playChess(t, "f2f3 e7e5 g2g4 d8h4")
	if !mate.Over || mate.Winner != 1 || mate.Reason != ReasonCheckmate || mate.Moves[3] != "Qh4#" {
		t.Errorf("fool's mate: %+v", mate.duel)
	}
	rep := playChess(t, "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8")
	if !rep.Over || rep.Winner != -1 || rep.Reason != ReasonRepetition {
		t.Errorf("repetition: %+v", rep.duel)
	}
	stale := playChess(t, "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6")
	if !stale.Over || stale.Winner != -1 || stale.Reason != ReasonStalemate {
		t.Errorf("stalemate: %+v", stale.duel)
	}
}

func TestChessClockAndTurns(t *testing.T) {
	r := chessRules{}
	raw, _ := r.Start([]string{"a", "b"}, t0, seeded(1))
	s, _ := decode[chessState](raw)
	e4 := mustJSON(t, map[string]any{"type": "move", "from": sq("e2"), "to": sq("e4")})
	if _, err := r.Move(raw, s.Players[1], e4, t0, nil); err != ErrNotYourTurn {
		t.Errorf("black moving first: %v", err)
	}
	if _, err := r.Move(raw, "stranger", e4, t0, nil); err != ErrNotYourTurn {
		t.Errorf("spectator moving: %v", err)
	}
	next, err := r.Move(raw, s.Players[0], e4, t0.Add(40*time.Second), nil)
	if err != nil {
		t.Fatal(err)
	}
	n, _ := decode[chessState](next)
	if n.BankMs[0] != (chessBank-40*time.Second).Milliseconds() || n.BankMs[1] != chessBank.Milliseconds() {
		t.Errorf("bank after 40s: %v", n.BankMs)
	}
	view, _ := r.View(next, s.Players[0])
	if len(view.(chessView).Legal) != 0 {
		t.Error("moves offered to the player who is waiting")
	}
	out, _ := r.Timeout(next, t0, nil)
	if st, _ := r.Status(out); st.Winner != s.Players[0] || st.Reason != ReasonTime {
		t.Errorf("flag: %+v", st)
	}
}

func board(rows ...string) string { return strings.Join(rows, "") }

func paths(ms []checkersMove) []string {
	out := []string{}
	for _, m := range ms {
		names := []string{}
		for _, s := range m.Path {
			names = append(names, squareName(s))
		}
		out = append(out, strings.Join(names, "-"))
	}
	slices.Sort(out)
	return out
}

func TestCheckersRules(t *testing.T) {
	raw, _ := checkersRules{}.Start([]string{"a", "b"}, t0, seeded(1))
	s, _ := decode[checkersState](raw)
	if strings.Count(s.Board, "w") != 12 || strings.Count(s.Board, "b") != 12 || s.Board[sq("a1")] != 'w' {
		t.Fatalf("opening board: %s", s.Board)
	}
	if n := len(checkersLegal(s.Board, 0)); n != 7 {
		t.Errorf("opening moves: %d, want 7", n)
	}

	// Two captures available; the one that takes two is the only legal one.
	most := board(
		"........",
		"........",
		".....b..",
		"........",
		"...b....",
		"..w...b.",
		".......w",
		"........",
	)
	if got := paths(checkersLegal(most, 0)); !slices.Equal(got, []string{"c3-e5-g7"}) {
		t.Errorf("majority rule: %v", got)
	}

	// A man may capture backwards.
	back := board(
		"........",
		"........",
		"........",
		"..w.....",
		"...b....",
		"........",
		"........",
		"........",
	)
	if got := paths(checkersLegal(back, 0)); !slices.Equal(got, []string{"c5-e3"}) {
		t.Errorf("backward capture: %v", got)
	}

	// A king flies, and may land anywhere past the piece it takes.
	king := board(
		"........",
		"........",
		"........",
		"........",
		"...b....",
		"........",
		".W......",
		"........",
	)
	if got := paths(checkersLegal(king, 0)); !slices.Equal(got, []string{"b2-e5", "b2-f6", "b2-g7", "b2-h8"}) {
		t.Errorf("flying king: %v", got)
	}
}

func TestCheckersCrownAndWin(t *testing.T) {
	r := checkersRules{}
	s := checkersState{Board: board(
		"........",
		"..w.....",
		"........",
		"........",
		"........",
		"......b.",
		".......w",
		"........",
	)}
	s.duel = duel{Players: [2]string{"a", "b"}, BankMs: [2]int64{1e5, 1e5}, TurnStart: t0, DrawBy: -1, Winner: -1}
	move := func(path ...string) json.RawMessage {
		p := []int{}
		for _, n := range path {
			p = append(p, sq(n))
		}
		return mustJSON(t, map[string]any{"type": "move", "path": p})
	}
	if _, err := r.Move(mustJSON(t, s), "a", move("c7", "b8"), t0, nil); err != ErrIllegalMove {
		t.Errorf("quiet move with a capture pending: %v", err)
	}
	out, err := r.Move(mustJSON(t, s), "a", move("h2", "f4"), t0, nil)
	if err != nil {
		t.Fatal(err)
	}
	if st, _ := r.Status(out); !st.Over || st.Winner != "a" {
		t.Errorf("last piece taken: %+v", st)
	}
	s.Board = strings.Replace(s.Board, "b", ".", 1)
	s.Board = s.Board[:sq("a3")] + "b" + s.Board[sq("a3")+1:]
	out, err = r.Move(mustJSON(t, s), "a", move("c7", "d8"), t0, nil)
	if err != nil {
		t.Fatal(err)
	}
	if n, _ := decode[checkersState](out); n.Board[sq("d8")] != 'W' {
		t.Error("a man on the last row was not crowned")
	}
}

func TestConnect4(t *testing.T) {
	r := connect4Rules{}
	raw, _ := r.Start([]string{"a", "b"}, t0, seeded(3))
	drop := func(col int) error {
		s, _ := decode[connect4State](raw)
		next, err := r.Move(raw, s.Players[s.Turn], mustJSON(t, map[string]any{"type": "drop", "col": col}), t0, nil)
		if err == nil {
			raw = next
		}
		return err
	}
	for _, c := range []int{0, 1, 1, 2, 2, 3, 2, 3, 3, 6} {
		if err := drop(c); err != nil {
			t.Fatal(err)
		}
	}
	if err := drop(7); err != ErrIllegalMove {
		t.Errorf("column off the board: %v", err)
	}
	if err := drop(3); err != nil {
		t.Fatal(err)
	}
	s, _ := decode[connect4State](raw)
	if !s.Over || s.Winner != 0 || len(s.Line) != 4 {
		t.Errorf("diagonal: %+v line %v", s.duel, s.Line)
	}
	if err := drop(0); err != ErrOver {
		t.Errorf("move after the end: %v", err)
	}
}

// makaGame builds a state with chosen hands. Player a is up.
func makaGame(top makaCard, color string, hands ...[]makaCard) makaState {
	s := makaState{Hands: map[string][]makaCard{}, Dir: 1, Called: map[string]bool{}, Idle: map[string]int{},
		TurnStart: t0, Pile: []makaCard{top}, Color: color}
	for i, h := range hands {
		p := string(rune('a' + i))
		s.Players = append(s.Players, p)
		s.Hands[p] = h
	}
	for i := range 30 {
		s.Deck = append(s.Deck, makaCard{ID: 500 + i, Color: "g", Value: "1"})
	}
	return s
}

func force(id int, color, value string) makaCard { return makaCard{ID: id, Color: color, Value: value} }

func makaDo(t *testing.T, s makaState, player string, move map[string]any) (makaState, error) {
	t.Helper()
	out, err := makaRules{}.Move(mustJSON(t, s), player, mustJSON(t, move), t0, seeded(5))
	if err != nil {
		return s, err
	}
	n, err := decode[makaState](out)
	if err != nil {
		t.Fatal(err)
	}
	return n, nil
}

func TestMakaCards(t *testing.T) {
	filler := func(base int) []makaCard {
		return []makaCard{force(base, "b", "3"), force(base+1, "b", "4"), force(base+2, "b", "6")}
	}
	three := func(c makaCard) makaState {
		return makaGame(force(99, "r", "5"), "r", append([]makaCard{c}, filler(10)...), filler(20), filler(30))
	}
	cases := []struct {
		name  string
		card  makaCard
		turn  string
		drawn int
		dir   int
	}{
		{"number", force(1, "r", "2"), "b", 0, 1},
		{"same value, other colour", force(1, "b", "5"), "b", 0, 1},
		{"skip", force(1, "r", "skip"), "c", 0, 1},
		{"reverse", force(1, "r", "reverse"), "c", 0, -1},
		{"draw two", force(1, "r", "+2"), "c", 2, 1},
		{"wild", force(1, "", "wild"), "b", 0, 1},
		{"draw four", force(1, "", "+4"), "c", 4, 1},
	}
	for _, c := range cases {
		n, err := makaDo(t, three(c.card), "a", map[string]any{"type": "play", "card": 1, "color": "g"})
		if err != nil {
			t.Errorf("%s: %v", c.name, err)
			continue
		}
		if n.up() != c.turn || len(n.Hands["b"]) != 3+c.drawn || n.Dir != c.dir {
			t.Errorf("%s: turn %s, b holds %d, dir %d", c.name, n.up(), len(n.Hands["b"]), n.Dir)
		}
		if c.card.wild() && n.Color != "g" {
			t.Errorf("%s: colour %q", c.name, n.Color)
		}
	}

	if _, err := makaDo(t, three(force(1, "y", "2")), "a", map[string]any{"type": "play", "card": 1}); err != ErrIllegalMove {
		t.Errorf("card that does not follow: %v", err)
	}
	if _, err := makaDo(t, three(force(1, "", "wild")), "a", map[string]any{"type": "play", "card": 1}); err != ErrIllegalMove {
		t.Errorf("wild without a colour: %v", err)
	}
	if _, err := makaDo(t, three(force(1, "r", "2")), "b", map[string]any{"type": "play", "card": 20}); err != ErrNotYourTurn {
		t.Errorf("out of turn: %v", err)
	}
	if _, err := makaDo(t, three(force(1, "r", "2")), "a", map[string]any{"type": "play", "card": 20}); err != ErrIllegalMove {
		t.Errorf("someone else's card: %v", err)
	}
	held := three(force(1, "", "+4"))
	held.Hands["a"] = append(held.Hands["a"], force(2, "r", "9"))
	if _, err := makaDo(t, held, "a", map[string]any{"type": "play", "card": 1, "color": "g"}); err != ErrIllegalMove {
		t.Errorf("+4 while holding the colour: %v", err)
	}
	two := makaGame(force(99, "r", "5"), "r", append([]makaCard{force(1, "r", "reverse")}, filler(10)...), filler(20))
	if n, _ := makaDo(t, two, "a", map[string]any{"type": "play", "card": 1}); n.up() != "a" {
		t.Error("reverse between two people should keep the turn")
	}
}

// Equal cards go down together, only if whoever holds them wants to.
func TestMakaSets(t *testing.T) {
	hand := func(value string) []makaCard {
		return []makaCard{force(1, "r", value), force(2, "b", value), force(3, "y", value), force(4, "g", "9"), force(5, "g", "8")}
	}
	others := func(base int) []makaCard { return []makaCard{force(base, "b", "3"), force(base+1, "b", "4")} }
	at := func(value string, people int) makaState {
		hands := [][]makaCard{hand(value)}
		for i := 1; i < people; i++ {
			hands = append(hands, others(20*i))
		}
		return makaGame(force(99, "r", "5"), "r", hands...)
	}
	for _, c := range []struct {
		name   string
		value  string
		people int
		more   []int
		turn   string
		drawn  int
		dir    int
		color  string
	}{
		{"alone", "2", 4, nil, "b", 0, 1, "r"},
		{"two numbers", "2", 4, []int{2}, "b", 0, 1, "b"},
		{"three, and the last says the colour", "2", 4, []int{2, 3}, "b", 0, 1, "y"},
		{"two draw two", "+2", 4, []int{2}, "c", 4, 1, "b"},
		{"three draw two", "+2", 4, []int{3, 2}, "c", 6, 1, "b"},
		{"two skips", "skip", 4, []int{2}, "d", 0, 1, "b"},
		{"three skips among three", "skip", 3, []int{2, 3}, "a", 0, 1, "y"},
		{"two skips between two", "skip", 2, []int{2}, "a", 0, 1, "b"},
		{"two reverses", "reverse", 4, []int{2}, "b", 0, 1, "b"},
		{"three reverses", "reverse", 4, []int{2, 3}, "d", 0, -1, "y"},
	} {
		n, err := makaDo(t, at(c.value, c.people), "a", map[string]any{"type": "play", "card": 1, "more": c.more})
		if err != nil {
			t.Errorf("%s: %v", c.name, err)
			continue
		}
		if n.up() != c.turn || len(n.Hands["b"]) != 2+c.drawn || n.Dir != c.dir || n.Color != c.color || len(n.Hands["a"]) != 4-len(c.more) || len(n.Pile) != 2+len(c.more) {
			t.Errorf("%s: turn %s, b holds %d, dir %d, colour %s, a holds %d", c.name, n.up(), len(n.Hands["b"]), n.Dir, n.Color, len(n.Hands["a"]))
		}
		if (len(n.Event.Cards) > 0) != (len(c.more) > 0) || n.Event.Card.ID != n.top().ID {
			t.Errorf("%s: what is said of it: %+v", c.name, n.Event)
		}
	}
	for name, move := range map[string]map[string]any{
		"another value":             {"type": "play", "card": 1, "more": []int{4}},
		"the same twice":            {"type": "play", "card": 1, "more": []int{1}},
		"somebody else's":           {"type": "play", "card": 1, "more": []int{20}},
		"the first does not follow": {"type": "play", "card": 2, "more": []int{1}},
	} {
		if _, err := makaDo(t, at("2", 3), "a", move); err != ErrIllegalMove {
			t.Errorf("%s: %v", name, err)
		}
	}
	wild := makaGame(force(99, "r", "5"), "r", []makaCard{force(1, "", "wild"), force(2, "", "wild"), force(3, "b", "1")}, others(20))
	if _, err := makaDo(t, wild, "a", map[string]any{"type": "play", "card": 1, "more": []int{2}, "color": "g"}); err != ErrIllegalMove {
		t.Errorf("wild cards are not of a colour: %v", err)
	}
	// All that is left, at once.
	last := makaGame(force(99, "r", "5"), "r", hand("2")[:3], others(20))
	if n, err := makaDo(t, last, "a", map[string]any{"type": "play", "card": 1, "more": []int{2, 3}}); err != nil || !n.Over || n.Winner != "a" {
		t.Errorf("going out with a set: %v %+v", err, n)
	}
	// Going from four to one in one move, it can be said before.
	said := makaGame(force(99, "r", "5"), "r", hand("2")[:4], others(20))
	said, err := makaDo(t, said, "a", map[string]any{"type": makaCall})
	if err != nil {
		t.Fatalf("saying it before a set: %v", err)
	}
	if said, err = makaDo(t, said, "a", map[string]any{"type": "play", "card": 1, "more": []int{2, 3}}); err != nil || said.Exposed != "" {
		t.Errorf("said, and still exposed: %v %q", err, said.Exposed)
	}
}

func TestMakaCallingAndWinning(t *testing.T) {
	start := makaGame(force(99, "r", "5"), "r",
		[]makaCard{force(1, "r", "1"), force(2, "r", "2")},
		[]makaCard{force(20, "r", "7"), force(21, "b", "7"), force(22, "b", "8")})

	forgot, err := makaDo(t, start, "a", map[string]any{"type": "play", "card": 1})
	if err != nil || forgot.Exposed != "a" {
		t.Fatalf("one card without calling: %v, exposed %q", err, forgot.Exposed)
	}
	caught, err := makaDo(t, forgot, "b", map[string]any{"type": "catch", "player": "a"})
	if err != nil || len(caught.Hands["a"]) != 3 {
		t.Errorf("catch: %v, a holds %d", err, len(caught.Hands["a"]))
	}
	late, _ := makaDo(t, forgot, "b", map[string]any{"type": "play", "card": 20})
	if _, err := makaDo(t, late, "b", map[string]any{"type": "catch", "player": "a"}); err != ErrIllegalMove {
		t.Errorf("catch after the next play: %v", err)
	}

	// The move and the event are named as released apps name them.
	called, err := makaDo(t, start, "a", map[string]any{"type": "uno"})
	if err != nil {
		t.Fatal(err)
	}
	if called.Event.Kind != "uno" {
		t.Errorf("event %q, which released apps do not show", called.Event.Kind)
	}
	called, _ = makaDo(t, called, "a", map[string]any{"type": "play", "card": 1})
	if called.Exposed != "" {
		t.Error("exposed after calling")
	}
	called, _ = makaDo(t, called, "b", map[string]any{"type": "play", "card": 20})
	won, err := makaDo(t, called, "a", map[string]any{"type": "play", "card": 2})
	if err != nil || !won.Over || won.Winner != "a" {
		t.Errorf("last card: %v %+v", err, won)
	}
}

func TestMakaDrawTimeoutLeave(t *testing.T) {
	r := makaRules{}
	s := makaGame(force(99, "r", "5"), "r", []makaCard{force(1, "b", "1"), force(2, "b", "2")},
		[]makaCard{force(20, "b", "7"), force(21, "b", "8")}, []makaCard{force(30, "b", "9"), force(31, "b", "3")})
	n, _ := makaDo(t, s, "a", map[string]any{"type": "draw"})
	if n.up() != "b" || len(n.Hands["a"]) != 3 {
		t.Error("a card that cannot be played should end the turn")
	}
	s.Deck[0] = force(500, "r", "8")
	n, _ = makaDo(t, s, "a", map[string]any{"type": "draw"})
	if n.up() != "a" || !slices.Equal(n.playable("a"), []int{500}) {
		t.Errorf("only the drawn card may be played: up %s, %v", n.up(), n.playable("a"))
	}
	n, _ = makaDo(t, n, "a", map[string]any{"type": "pass"})
	if n.up() != "b" {
		t.Error("pass did not pass")
	}

	raw := mustJSON(t, s)
	for range 7 {
		raw, _ = r.Timeout(raw, t0, seeded(9))
	}
	if n, _ := decode[makaState](raw); indexOf(n.Players, "a") >= 0 || n.Over {
		t.Errorf("a should be out after three idle turns: %v", n.Players)
	}
	raw, _ = r.Leave(raw, "b", t0, seeded(9))
	if st, _ := r.Status(raw); !st.Over || st.Winner != "c" {
		t.Errorf("last one left: %+v", st)
	}
}

// Whole games with random legal moves: nobody gets stuck, no card appears or
// vanishes, and nobody is ever shown another hand.
func TestMakaRandomGames(t *testing.T) {
	r := makaRules{}
	for g := range uint64(150) {
		rnd := seeded(g + 100)
		players := []string{"a", "b", "c", "d"}[:2+g%3]
		raw, err := r.Start(players, t0, rnd)
		if err != nil {
			t.Fatal(err)
		}
		for step := 0; ; step++ {
			s, _ := decode[makaState](raw)
			total := len(s.Deck) + len(s.Pile)
			for _, h := range s.Hands {
				total += len(h)
			}
			if total != 108 {
				t.Fatalf("game %d step %d: %d cards", g, step, total)
			}
			if s.Over {
				break
			}
			if step > 4000 {
				t.Fatalf("game %d never ends", g)
			}
			up := s.up()
			for _, p := range players {
				view, _ := r.View(raw, p)
				v := view.(makaView)
				if len(v.Hand) != len(s.Hands[p]) || (p != up && len(v.Playable) > 0) {
					t.Fatalf("game %d: view of %s", g, p)
				}
			}
			view, _ := r.View(raw, up)
			v := view.(makaView)
			mv := map[string]any{"type": "draw"}
			if len(v.Playable) > 0 {
				mv = map[string]any{"type": "play", "card": v.Playable[rnd.IntN(len(v.Playable))], "color": "rygb"[rnd.IntN(4):][:1]}
			} else if v.CanPass {
				mv = map[string]any{"type": "pass"}
			}
			if raw, err = r.Move(raw, up, mustJSON(t, mv), t0, rnd); err != nil {
				t.Fatalf("game %d step %d %v: %v", g, step, mv, err)
			}
		}
	}
}

func TestSpectatorSeesNoHand(t *testing.T) {
	raw, _ := makaRules{}.Start([]string{"a", "b"}, t0, seeded(2))
	view, _ := makaRules{}.View(raw, "someone")
	if v := view.(makaView); len(v.Hand) != 0 || v.CanDraw || v.CanCall {
		t.Errorf("spectator view: %+v", v)
	}
	s, _ := decode[makaState](raw)
	seen, _ := makaRules{}.View(raw, "a")
	text := string(mustJSON(t, seen))
	for _, c := range s.Hands["b"] {
		if strings.Contains(text, fmt.Sprintf(`"id":%d,`, c.ID)) {
			t.Errorf("card %d of b is in a's view", c.ID)
		}
	}
}

// The apps people already have send and read these. An id they do not know
// makes the card of a table, and a story that shows one, fail to draw: adding
// one here says every app out there knows it.
func TestReleasedAppsKnowEveryGame(t *testing.T) {
	if want := []string{"uno", "chess", "checkers", "connect4"}; !slices.Equal(Released, want) {
		t.Errorf("released: %v", Released)
	}
	for _, id := range Released {
		if r, err := Get(id); err != nil || r.ID() != id {
			t.Errorf("%s: %v", id, err)
		}
	}
	if _, err := Get("poker"); !errors.Is(err, ErrUnknownGame) {
		t.Errorf("a game nobody wrote: %v", err)
	}
}
