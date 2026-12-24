package engine

import (
	"encoding/json"
	"errors"
	"math/rand/v2"
	"slices"
	"strings"
	"testing"
	"time"
)

var four = []string{"a", "b", "c", "d"}

type suecaTable struct {
	t   *testing.T
	raw json.RawMessage
	now time.Time
	rnd *rand.Rand
}

func sueca(t *testing.T, seed uint64, options string) *suecaTable {
	t.Helper()
	g := &suecaTable{t: t, now: time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC), rnd: rand.New(rand.NewPCG(seed, 7))}
	var asked json.RawMessage
	if options != "" {
		asked = json.RawMessage(options)
	}
	var err error
	if g.raw, err = (suecaRules{}).StartWith(four, asked, g.now, g.rnd); err != nil {
		t.Fatal(err)
	}
	return g
}

func (g *suecaTable) state() suecaState {
	g.t.Helper()
	s, err := decode[suecaState](g.raw)
	if err != nil {
		g.t.Fatal(err)
	}
	return s
}

func (g *suecaTable) set(change func(*suecaState)) {
	s := g.state()
	change(&s)
	g.raw, _ = json.Marshal(s)
}

func (g *suecaTable) view(who string) suecaView {
	g.t.Helper()
	v, err := (suecaRules{}).View(g.raw, who)
	if err != nil {
		g.t.Fatal(err)
	}
	return v.(suecaView)
}

func (g *suecaTable) try(who string, move any) error {
	raw, _ := json.Marshal(move)
	g.now = g.now.Add(time.Second)
	next, err := (suecaRules{}).Move(g.raw, who, raw, g.now, g.rnd)
	if err == nil {
		g.raw = next
	}
	return err
}

func (g *suecaTable) play(who string, c card) {
	g.t.Helper()
	if err := g.try(who, map[string]any{"type": "play", "card": c.ID, "ply": g.state().Ply}); err != nil {
		g.t.Fatalf("%s plays %s: %v", who, c, err)
	}
}

func (g *suecaTable) do(next json.RawMessage, err error) {
	g.t.Helper()
	if err != nil {
		g.t.Fatal(err)
	}
	g.raw = next
}

func (g *suecaTable) timeout() { g.t.Helper(); g.do((suecaRules{}).Timeout(g.raw, g.now, g.rnd)) }
func (g *suecaTable) leave(p string) {
	g.t.Helper()
	g.do((suecaRules{}).Leave(g.raw, p, g.now, g.rnd))
}
func (g *suecaTable) status() Status {
	g.t.Helper()
	st, err := (suecaRules{}).Status(g.raw)
	if err != nil {
		g.t.Fatal(err)
	}
	return st
}

// anyCard plays a legal card at random for whoever is up.
func (g *suecaTable) anyCard() {
	g.t.Helper()
	up := g.state().Up
	v := g.view(up)
	id := v.Playable[g.rnd.IntN(len(v.Playable))]
	g.play(up, v.Hand[slices.IndexFunc(v.Hand, func(c card) bool { return c.ID == id })])
}

// c reads "As", "7h", "Kd".
func c(name string) card {
	for _, k := range frenchDeck() {
		if k.String() == name {
			return k
		}
	}
	panic(name)
}

func cards(names string) []card {
	out := []card{}
	for _, n := range strings.Fields(names) {
		out = append(out, c(n))
	}
	return out
}

func TestSuecaDeck(t *testing.T) {
	deck := suecaDeck()
	sum := 0
	for _, k := range deck {
		sum += suecaPoints(k)
	}
	if len(deck) != 40 || sum != 120 {
		t.Fatalf("%d cards worth %d", len(deck), sum)
	}
	for _, k := range deck {
		if k.Rank >= 8 && k.Rank <= 10 {
			t.Errorf("%s is not in the deck", k)
		}
	}
	order := cards("Ah 7h Kh Jh Qh 6h 5h 4h 3h 2h")
	for i := 1; i < len(order); i++ {
		if suecaWorth(order[i-1]) <= suecaWorth(order[i]) {
			t.Errorf("%s should beat %s", order[i-1], order[i])
		}
	}
}

func TestSuecaDeal(t *testing.T) {
	dealers := map[string]bool{}
	for seed := range uint64(40) {
		g := sueca(t, seed, "")
		s := g.state()
		seen := map[int]bool{}
		for _, p := range four {
			if len(s.Hands[p]) != 10 {
				t.Fatalf("%s has %d cards", p, len(s.Hands[p]))
			}
			for _, k := range s.Hands[p] {
				seen[k.ID] = true
			}
		}
		if len(seen) != 40 {
			t.Fatalf("%d different cards", len(seen))
		}
		dealer := indexOf(four, s.Dealer)
		if !slices.Contains(s.Hands[s.Dealer], s.TrumpCard) {
			t.Error("the trump card is the dealer's")
		}
		if s.Up != four[(dealer+1)%4] {
			t.Errorf("%s dealt and %s opens", s.Dealer, s.Up)
		}
		dealers[s.Dealer] = true
	}
	if len(dealers) != 4 {
		t.Errorf("who deals first is not left to chance: %v", dealers)
	}
	for _, people := range [][]string{{"a", "b"}, {"a", "b", "c"}, {"a", "b", "c", "c"}, {"a", "b", "c", "d", "e"}} {
		if _, err := (suecaRules{}).Start(people, time.Now(), rand.New(rand.NewPCG(1, 1))); !errors.Is(err, ErrPlayers) {
			t.Errorf("%v: %v", people, err)
		}
	}
}

// rigged is a hand in the middle of being played: what each still holds.
func rigged(t *testing.T, trump, up string, hands map[string]string) *suecaTable {
	t.Helper()
	g := sueca(t, 1, "")
	g.set(func(s *suecaState) {
		s.Trump, s.Up, s.Trick = trump, up, []played{}
		for _, p := range four {
			s.Hands[p] = cards(hands[p])
		}
	})
	return g
}

func TestSuecaFollowsSuit(t *testing.T) {
	g := rigged(t, "s", "a", map[string]string{"a": "Kh 2c 3c", "b": "2h 7h As", "c": "Ac 5s 3d", "d": "Ad 7d 4c"})
	g.play("a", c("Kh"))
	ply := g.state().Ply
	for _, wrong := range []string{"As", "Kh", "Ac"} {
		if err := g.try("b", map[string]any{"type": "play", "card": c(wrong).ID, "ply": ply}); !errors.Is(err, ErrIllegalMove) {
			t.Errorf("b plays %s: %v", wrong, err)
		}
	}
	if got := g.view("b").Playable; !slices.Equal(got, cardIDs(cards("2h 7h"))) {
		t.Errorf("b may play %v", got)
	}
	g.play("b", c("7h"))
	if got := g.view("c").Playable; len(got) != 3 {
		t.Errorf("c has no hearts and may play anything, not %v", got)
	}
	g.play("c", c("5s"))
	g.play("d", c("Ad"))
	s := g.state()
	// The five of trumps takes the seven, and the ace of another suit takes nothing.
	if s.Last.Winner != "c" || s.Up != "c" || s.Points != [2]int{4 + 10 + 11, 0} || s.Tricks != [2]int{1, 0} {
		t.Errorf("c trumped it: %+v points %v tricks %v up %s", s.Last, s.Points, s.Tricks, s.Up)
	}
}

func TestSuecaTrick(t *testing.T) {
	for _, tc := range []struct{ trick, trump, by string }{
		{"Kh 7h Ah 2h", "s", "c"},
		{"Kh 7h Qh 2h", "s", "b"},
		{"Qh Jh 6h 2h", "s", "b"},
		{"2h Ad Ac 3d", "s", "a"},
		{"Ah 2s 3s 7h", "s", "c"},
		{"2s As 7h Ah", "s", "b"},
	} {
		trick := []played{}
		for i, k := range cards(tc.trick) {
			trick = append(trick, played{By: four[i], Card: k})
		}
		if got := suecaTaker(trick, tc.trump); got != tc.by {
			t.Errorf("%s with %s for trumps: %s took it", tc.trick, tc.trump, got)
		}
	}
}

func TestSuecaScore(t *testing.T) {
	for _, tc := range []struct {
		points, tricks [2]int
		pair, games    int
	}{
		{[2]int{61, 59}, [2]int{5, 5}, 0, 1},
		{[2]int{30, 90}, [2]int{2, 8}, 1, 1},
		{[2]int{91, 29}, [2]int{7, 3}, 0, 2},
		{[2]int{0, 120}, [2]int{1, 9}, 1, 2},
		{[2]int{120, 0}, [2]int{10, 0}, 0, 4},
		{[2]int{60, 60}, [2]int{4, 6}, -1, 0},
	} {
		if pair, games := suecaScore(tc.points, tc.tricks); pair != tc.pair || games != tc.games {
			t.Errorf("%v in %v tricks: %d games to pair %d", tc.points, tc.tricks, games, pair)
		}
	}
}

func TestSuecaTieAddsOne(t *testing.T) {
	last := map[string]string{"a": "2h", "b": "3h", "c": "4h", "d": "5h"}
	g := rigged(t, "s", "a", last)
	g.set(func(s *suecaState) { s.Points, s.Tricks = [2]int{60, 60}, [2]int{4, 5} })
	for _, p := range four {
		g.play(p, g.state().Hands[p][0])
	}
	v := g.view("a")
	if v.Phase != suecaCount || v.Games != [2]int{0, 0} || v.Result == nil || v.Result.Pair != -1 {
		t.Fatalf("60 to 60: %+v", v)
	}
	dealer := g.state().Dealer
	if err := g.try("b", map[string]any{"type": "next", "ply": v.Ply}); err != nil {
		t.Fatal(err)
	}
	s := g.state()
	if s.Stake != 2 || s.Phase != suecaPlay || s.Dealer != four[(indexOf(four, dealer)+1)%4] {
		t.Fatalf("the hand after it is worth %d, dealt by %s after %s", s.Stake, s.Dealer, dealer)
	}
	// Won by one: one, and the one the tie left.
	g.set(func(s *suecaState) {
		s.Trump, s.Up, s.Trick, s.Points, s.Tricks = "s", "a", []played{}, [2]int{61, 59}, [2]int{4, 5}
		for _, p := range four {
			s.Hands[p] = cards(last[p])
		}
	})
	for _, p := range four {
		g.play(p, g.state().Hands[p][0])
	}
	if v := g.view("a"); v.Games != [2]int{2, 0} || v.Result.Games != 2 || g.state().Stake != 1 {
		t.Errorf("61 after a tie: %+v, stake %d", v.Result, g.state().Stake)
	}
}

func TestSuecaThousandsOfCards(t *testing.T) {
	shown, over := 0, 0
	for seed := range uint64(50) {
		g := sueca(t, seed, `{"short": true}`)
		for step := 0; !g.status().Over; step++ {
			if step > 2000 {
				t.Fatal("a match with no end")
			}
			s := g.state()
			if s.Phase == suecaCount {
				if sum := s.Result.Points[0] + s.Result.Points[1]; sum != 120 {
					t.Fatalf("seed %d: a hand of %d points", seed, sum)
				}
				if s.Result.Tricks[0]+s.Result.Tricks[1] != 10 {
					t.Fatalf("seed %d: %v tricks", seed, s.Result.Tricks)
				}
				if s.Result.Shown != nil {
					shown++
				}
				g.timeout()
				continue
			}
			seen := map[int]bool{}
			for _, p := range four {
				for _, k := range s.Hands[p] {
					seen[k.ID] = true
				}
			}
			if len(seen)+len(s.Trick)+4*(s.Tricks[0]+s.Tricks[1]) != 40 {
				t.Fatalf("seed %d: cards lost", seed)
			}
			g.anyCard()
		}
		over++
		st, s := g.status(), g.state()
		pair := 0
		if s.Games[1] > s.Games[0] {
			pair = 1
		}
		if s.Games[pair] < 2 || !slices.Equal(st.Winners, []string{four[pair], four[pair+2]}) || st.Reason != ReasonWin {
			t.Fatalf("seed %d ended %v with %+v", seed, s.Games, st)
		}
	}
	if shown == 0 || over != 50 {
		t.Errorf("%d hands shown before their end, %d matches", shown, over)
	}
}

// Whoever leads and cannot lose another trick shows their cards, and the rest
// is theirs: it is what playing them would have given.
func TestSuecaShowsUnbeatable(t *testing.T) {
	g := rigged(t, "s", "d", map[string]string{"a": "As 7s Ah", "b": "Kh 2d 3d", "c": "Kd Qd 4c", "d": "2c 5h 6d"})
	g.set(func(s *suecaState) { s.Points, s.Tricks = [2]int{40, 48 - 7 - 11 - 21 + 21}, [2]int{3, 4} })
	total := func(s suecaState) int { return s.Points[0] + s.Points[1] }
	before := total(g.state())
	// d leads and a takes it with a trump: from there a holds only cards nobody can beat.
	g.play("d", c("2c"))
	if g.state().Phase != suecaPlay {
		t.Fatal("shown too early")
	}
	g.play("a", c("7s"))
	g.play("b", c("2d"))
	g.play("c", c("4c"))
	s := g.state()
	left := suecaPoints(c("7s")) + 11 + 11 + 4 + 4 + 2
	if s.Phase != suecaCount || s.Result == nil || s.Result.Shown == nil || s.Result.Shown.By != "a" || len(s.Result.Shown.Cards) != 2 {
		t.Fatalf("a cannot be beaten: %+v", s)
	}
	if s.Result.Points[0]+s.Result.Points[1] != before+left || s.Result.Tricks != [2]int{6, 4} {
		t.Errorf("the rest is a's: %v in %v", s.Result.Points, s.Result.Tricks)
	}
	// Not while somebody could still trump it, the partner included.
	for _, holder := range []string{"b", "c", "d"} {
		hands := map[string]string{"a": "Ah Ac", "b": "2d 3d", "c": "4d 5d", "d": "6d Jd"}
		hands[holder] = "2s 3s"
		g := rigged(t, "s", "a", hands)
		if s := g.state(); suecaUnbeatable(&s) {
			t.Errorf("%s has trumps", holder)
		}
	}
	// Nor for the last card, which is quicker played than shown.
	g = rigged(t, "s", "a", map[string]string{"a": "As", "b": "2d", "c": "4d", "d": "6d"})
	if s := g.state(); suecaUnbeatable(&s) {
		t.Error("one card is just played")
	}
}

func TestSuecaMatch(t *testing.T) {
	win := func(g *suecaTable, points, tricks [2]int) {
		g.set(func(s *suecaState) {
			s.Trump, s.Up, s.Trick, s.Points, s.Tricks = "s", "a", []played{}, points, tricks
			for i, p := range four {
				s.Hands[p] = cards([]string{"5h", "2h", "3h", "4h"}[i])
			}
		})
		for _, p := range four {
			g.play(p, g.state().Hands[p][0])
		}
	}
	for _, tc := range []struct {
		options string
		hands   int
	}{{"", 4}, {`{"short":true}`, 2}} {
		g := sueca(t, 3, tc.options)
		for i := 1; ; i++ {
			win(g, [2]int{70, 50}, [2]int{5, 4})
			if g.status().Over {
				if i != tc.hands {
					t.Errorf("%q: over after %d hands", tc.options, i)
				}
				break
			}
			g.timeout()
		}
		v := g.view("b")
		if v.Phase != suecaOver || !slices.Equal(g.status().Winners, []string{"a", "c"}) || v.Games != [2]int{tc.hands, 0} || len(v.Played) != tc.hands {
			t.Errorf("%q: %+v", tc.options, v)
		}
	}
	// All ten tricks end a match on their own.
	g := sueca(t, 3, "")
	win(g, [2]int{120, 0}, [2]int{9, 0})
	if !g.status().Over || g.state().Games != [2]int{4, 0} {
		t.Errorf("all the tricks: %v", g.state().Games)
	}
	for _, bad := range []string{`{"short":3}`, `{"hand":6}`, `[]`} {
		if _, err := (suecaRules{}).Options(json.RawMessage(bad)); !errors.Is(err, ErrOptions) {
			t.Errorf("%s: %v", bad, err)
		}
	}
	if o, err := (suecaRules{}).Options(nil); err != nil || string(o) != `{"short":false,"points":true}` {
		t.Errorf("the usual options: %s %v", o, err)
	}
}

func TestSuecaMoves(t *testing.T) {
	g := sueca(t, 5, "")
	up := g.state().Up
	other := four[(indexOf(four, up)+1)%4]
	mine, theirs := g.state().Hands[up], g.state().Hands[other]
	move := map[string]any{"type": "play", "card": mine[0].ID, "ply": 0}
	for name, tc := range map[string]struct {
		who  string
		move any
		want error
	}{
		"out of turn":        {other, map[string]any{"type": "play", "card": theirs[0].ID, "ply": 0}, ErrNotYourTurn},
		"not theirs":         {up, map[string]any{"type": "play", "card": theirs[0].ID, "ply": 0}, ErrIllegalMove},
		"a move of Burro":    {up, map[string]any{"type": "draw", "ply": 0}, ErrIllegalMove},
		"for no turn":        {up, map[string]any{"type": "play", "card": mine[0].ID}, ErrStale},
		"for a later turn":   {up, map[string]any{"type": "play", "card": mine[0].ID, "ply": 4}, ErrStale},
		"next while playing": {up, map[string]any{"type": "next", "ply": 0}, ErrIllegalMove},
		"someone watching":   {"z", map[string]any{"type": "play", "card": mine[0].ID, "ply": 0}, ErrNotYourTurn},
		"nonsense":           {up, "x", ErrIllegalMove},
	} {
		if err := g.try(tc.who, tc.move); !errors.Is(err, tc.want) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if err := g.try(up, move); err != nil {
		t.Fatal(err)
	}
	raw, _ := json.Marshal(move)
	if !(suecaRules{}).Repeated(g.raw, up, raw) {
		t.Error("the same move again is known")
	}
	raw, _ = json.Marshal(map[string]any{"type": "play", "card": mine[1].ID, "ply": 0})
	if (suecaRules{}).Repeated(g.raw, up, raw) {
		t.Error("another card is another move")
	}
}

func TestSuecaViewKeepsSecrets(t *testing.T) {
	g := sueca(t, 9, `{"points":false}`)
	for range 9 {
		g.anyCard()
	}
	s := g.state()
	for _, who := range []string{"a", "b", "c", "d", "", "z"} {
		v := g.view(who)
		raw, _ := json.Marshal(v)
		for _, p := range four {
			if p == who {
				continue
			}
			for _, k := range s.Hands[p] {
				// The trump card was shown to everyone as it was dealt.
				if text, _ := json.Marshal(k); k != s.TrumpCard && strings.Contains(string(raw), string(text)) {
					t.Errorf("%q sees %s, which %s holds", who, k, p)
				}
			}
		}
		if v.Points != nil {
			t.Errorf("%q sees the points of a hand that hides them", who)
		}
		if who == "z" || who == "" {
			if len(v.Hand) != 0 || len(v.Playable) != 0 {
				t.Errorf("%q only watches: %+v", who, v)
			}
		}
	}
	if v := sueca(t, 9, "").view("a"); v.Points == nil {
		t.Error("the points are in sight unless asked otherwise")
	}
}

func TestSuecaLate(t *testing.T) {
	g := rigged(t, "s", "a", map[string]string{"a": "Ah 3h 2s", "b": "7h Kh 2d", "c": "6c Ad 2h", "d": "3c 3d 3s"})
	st := g.status()
	if st.Turn != "a" || st.Deadline.Sub(st.Started) != suecaTurn {
		t.Fatalf("a has %v", st.Deadline.Sub(st.Started))
	}
	g.timeout()
	// The least it can cost: a card worth nothing, and not a trump.
	if s := g.state(); s.Trick[0].Card != c("3h") || !s.Event.Auto || s.Up != "b" {
		t.Fatalf("a was late: %+v", s.Trick)
	}
	g.timeout()
	if s := g.state(); s.Trick[1].Card != c("Kh") {
		t.Errorf("b follows with what is worth least, not %s", s.Trick[1].Card)
	}
	// Three in a row and the table stops waiting for them, until they say they are back.
	g = sueca(t, 11, "")
	for g.state().Away["a"] == false {
		if g.state().Up == "a" {
			g.timeout()
		} else {
			g.anyCard()
		}
		if g.state().Phase != suecaPlay {
			t.Fatal("the hand ended first")
		}
	}
	for g.state().Up != "a" {
		g.anyCard()
	}
	if st := g.status(); st.Deadline.Sub(st.Started) != suecaAway {
		t.Errorf("the table waits %v for someone who is away", st.Deadline.Sub(st.Started))
	}
	if v := g.view("a"); !v.CanBack || !v.Seats[0].Away {
		t.Errorf("a may come back: %+v", v)
	}
	if err := g.try("a", map[string]any{"type": "back", "ply": 0}); err != nil {
		t.Fatal(err)
	}
	if st, v := g.status(), g.view("a"); v.CanBack || v.Seats[0].Away || st.Deadline.Sub(st.Started) != suecaTurn {
		t.Errorf("a is back: %+v", v)
	}
}

func TestSuecaSomeoneLeaves(t *testing.T) {
	g := sueca(t, 13, "")
	for range 6 {
		g.anyCard()
	}
	hand := g.state().Hands["b"]
	g.leave("b")
	if s := g.state(); s.Phase != suecaPlay || len(s.Hands["b"]) != len(hand) {
		t.Fatalf("the hand goes on with b's cards: %+v", s)
	}
	// Back before the end: the same cards.
	g.do((suecaRules{}).Back(g.raw, "b", g.now))
	if v := g.view("b"); v.Seats[1].Away || len(v.Hand) != len(hand) {
		t.Fatalf("b is back: %+v", v)
	}
	g.leave("b")
	g.set(func(s *suecaState) { s.Games = [2]int{1, 2} })
	for step := 0; g.state().Phase == suecaPlay; step++ {
		if g.state().Up == "b" {
			g.timeout()
		} else {
			g.anyCard()
		}
	}
	if g.status().Over {
		t.Skip("the hand ended the match")
	}
	// The hand is counted, and then the table waits for four.
	if st := g.status(); st.Paused || st.Deadline.IsZero() {
		t.Fatalf("the result is seen first: %+v", st)
	}
	games := g.state().Games
	g.timeout()
	if st := g.status(); !st.Paused || st.Over || st.Turn != "" {
		t.Fatalf("one is missing: %+v", st)
	}
	if err := g.try("a", map[string]any{"type": "next", "ply": g.state().Ply}); !errors.Is(err, ErrIllegalMove) {
		t.Errorf("nobody deals for three: %v", err)
	}
	if _, err := (suecaRules{}).Resume(g.raw, []string{"d", "a", "c"}, g.now, g.rnd); !errors.Is(err, ErrPlayers) {
		t.Errorf("three go on: %v", err)
	}
	// Someone else takes the seat, with the games of the pair.
	g.do((suecaRules{}).Resume(g.raw, []string{"e", "d", "f", "a", "c"}, g.now, g.rnd))
	s := g.state()
	if !slices.Equal(s.Players, []string{"a", "e", "c", "d"}) || s.Games != games || s.Phase != suecaPlay || len(s.Hands["e"]) != 10 || len(s.Hands) != 4 || len(s.Away) != 0 {
		t.Fatalf("e sits where b was: %+v", s)
	}
}

func TestSuecaNobodyLeft(t *testing.T) {
	g := sueca(t, 17, "")
	for _, p := range four {
		g.leave(p)
	}
	for step := 0; !g.status().Paused; step++ {
		if step > 100 {
			t.Fatal("it never stops")
		}
		g.timeout()
	}
}

// Someone the table plays for who moves on to the next hand is here.
func TestSuecaNextIsBeingHere(t *testing.T) {
	g := sueca(t, 3, "")
	g.leave("b")
	for g.state().Phase == suecaPlay {
		if g.state().Away[g.state().Up] {
			g.timeout()
		} else {
			g.anyCard()
		}
	}
	if err := g.try("b", map[string]any{"type": "next", "ply": g.state().Ply}); err != nil {
		t.Fatal(err)
	}
	if s := g.state(); s.Phase != suecaPlay || s.Away["b"] {
		t.Errorf("b asked for the next hand: %s, away %v", s.Phase, s.Away)
	}
}
