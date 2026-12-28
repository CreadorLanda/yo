package engine

import (
	"encoding/json"
	"errors"
	"fmt"
	"math/rand/v2"
	"reflect"
	"slices"
	"testing"
	"time"
)

type irritesGame struct {
	t *testing.T
	s irritesState
	e irritesEvent
}

// irritesAt is a game with these pieces, a up and about to throw two dice.
// Everybody has had their first six, and nobody's way out was reached.
func irritesAt(t *testing.T, pieces ...[]int) *irritesGame {
	t.Helper()
	s := irritesState{Idle: map[string]int{}, Phase: ludoRoll, Up: "a", Throw: 2, TurnStart: t0}
	for i, p := range pieces {
		s.Players = append(s.Players, string(rune('a'+i)))
		s.Pieces = append(s.Pieces, p)
		s.Came = append(s.Came, true)
		s.Reached = append(s.Reached, false)
	}
	return &irritesGame{t: t, s: s}
}

// first: a has not had a six yet.
func (g *irritesGame) first() *irritesGame { g.s.Came[0] = false; return g }

// falls is what these dice do.
func (g *irritesGame) falls(dice ...int) *irritesGame {
	g.t.Helper()
	if g.s.Phase != ludoRoll || g.s.Throw != len(dice) {
		g.t.Fatalf("%s throws %d, not %v", g.s.Phase, g.s.Throw, dice)
	}
	g.e = irritesEvent{Kind: "roll", By: g.s.Up}
	g.s.fall(dice, &g.e)
	return g
}

func (g *irritesGame) plays(piece, n int) *irritesGame {
	g.t.Helper()
	seat := indexOf(g.s.Players, g.s.Up)
	for _, m := range g.s.moves(seat) {
		if g.s.Phase == ludoMove && m.Piece == piece && m.N == n {
			g.e = irritesEvent{Kind: "move", By: g.s.Up}
			g.s.apply(seat, m, &g.e)
			g.s.settle(&g.e)
			return g
		}
	}
	g.t.Fatalf("piece %d cannot go %d: %s %+v", piece, n, g.s.Phase, g.s.moves(seat))
	return g
}

func (g *irritesGame) is(what string, pieces ...[]int) *irritesGame {
	g.t.Helper()
	if !reflect.DeepEqual(g.s.Pieces, pieces) {
		g.t.Fatalf("%s: %v, want %v", what, g.s.Pieces, pieces)
	}
	return g
}

func (g *irritesGame) next(up string, throw int) *irritesGame {
	g.t.Helper()
	if g.s.Phase != ludoRoll || g.s.Up != up || g.s.Throw != throw {
		g.t.Fatalf("%s of %s with %d dice, want %s to throw %d", g.s.Phase, g.s.Up, g.s.Throw, up, throw)
	}
	return g
}

func (g *irritesGame) can(want ...string) *irritesGame {
	g.t.Helper()
	got := []string{}
	for _, m := range g.s.moves(indexOf(g.s.Players, g.s.Up)) {
		got = append(got, fmt.Sprintf("%d:%d", m.Piece, m.N))
	}
	if g.s.Phase != ludoMove || !slices.Equal(got, want) {
		g.t.Fatalf("%s %v, want %v", g.s.Phase, got, want)
	}
	return g
}

const far = 45 // a square where a piece of b is in nobody's way

func TestIrritesStart(t *testing.T) {
	for n := 2; n <= 4; n++ {
		raw, err := irritesRules{}.Start([]string{"a", "b", "c", "d"}[:n], t0, rand.New(rand.NewPCG(1, 2)))
		if err != nil {
			t.Fatal(err)
		}
		s, _ := decode[irritesState](raw)
		if len(s.Pieces) != n || !slices.Equal(s.Pieces[0], []int{-1, -1, -1}) || s.Throw != 2 {
			t.Fatalf("%+v", s)
		}
	}
	for _, people := range [][]string{{"a"}, {"a", "a"}, {"a", "b", "c", "d", "e"}} {
		if _, err := (irritesRules{}).Start(people, t0, rand.New(rand.NewPCG(1, 2))); !errors.Is(err, ErrPlayers) {
			t.Fatal(people, err)
		}
	}
}

// Dados: um dado por peça, ou os dois na mesma peça.
func TestIrritesEachDie(t *testing.T) {
	g := irritesAt(t, []int{10, 20, -1}, []int{far, -1, -1}).falls(2, 5).can("0:2", "1:2", "0:5", "1:5")
	g.plays(0, 2).can("0:5", "1:5").plays(1, 5).is("one each", []int{12, 25, -1}, []int{far, -1, -1}).next("b", 2)
	irritesAt(t, []int{10, 20, -1}, []int{far, -1, -1}).falls(2, 5).plays(0, 5).plays(0, 2).is("both the same", []int{17, 20, -1}, []int{far, -1, -1})
	// Só uma peça, e a ordem não muda nada: vai sozinha.
	irritesAt(t, []int{10, -1, -1}, []int{far, -1, -1}).falls(2, 5).is("one piece only", []int{17, -1, -1}, []int{far, -1, -1}).next("b", 2)
	// A ordem muda: com o 2 primeiro mata quem está na 12.
	irritesAt(t, []int{10, -1, -1}, []int{38, -1, -1}).falls(2, 5).can("0:2", "0:5").plays(0, 2).is("killed on the way, and then 20 and 5", []int{37, -1, -1}, []int{-1, -1, -1})
}

func TestIrritesThrowsAgain(t *testing.T) {
	at := func() *irritesGame { return irritesAt(t, []int{1, -1, -1}, []int{far, -1, -1}) }
	at().falls(6, 2).plays(0, 6).is("the two is played by itself", []int{9, -1, -1}, []int{far, -1, -1}).next("a", 1)
	at().falls(3, 3).is("a pair", []int{7, -1, -1}, []int{far, -1, -1}).next("a", 2)
	at().falls(6, 6).plays(0, 6).plays(0, 6).next("a", 2)
	at().falls(4, 5).next("b", 2)
	// Sem nada para jogar, o par repete na mesma.
	irritesAt(t, []int{-1, -1, -1}, []int{far, -1, -1}).falls(3, 3).next("a", 2).falls(1, 2).next("b", 2)
	// Sem limite.
	g := irritesAt(t, []int{-1, -1, -1}, []int{far, -1, -1})
	for range 9 {
		g.falls(2, 2).next("a", 2)
	}
	g = irritesAt(t, []int{1, 1, 1}, []int{far, -1, -1}).falls(6, 1).plays(0, 1).plays(0, 6).next("a", 1)
	g.falls(6).plays(0, 6).next("a", 1).falls(6).plays(0, 6).next("a", 1).falls(4).plays(0, 4).next("b", 2)
}

// Saída: só com 6 num dado, a soma não conta. O primeiro tira duas.
func TestIrritesFirstWayOut(t *testing.T) {
	home := []int{-1, -1, -1}
	b := []int{far, -1, -1}
	irritesAt(t, slices.Clone(home), b).first().falls(5, 1).is("five and one are no six", home, b).next("b", 2)
	irritesAt(t, slices.Clone(home), b).first().falls(6, 3).is("two out, and three", []int{3, 0, -1}, b).next("a", 1)
	irritesAt(t, slices.Clone(home), b).first().falls(6, 6).is("a double six: two out, and one goes six", []int{6, 0, -1}, b).next("a", 2)
	// Depois da primeira, cada 6 tira uma, e um 6-6 pode tirar duas.
	irritesAt(t, slices.Clone(home), b).falls(6, 3).is("one at a time after that", []int{3, -1, -1}, b)
	irritesAt(t, slices.Clone(home), b).falls(6, 6).can("0:6", "1:6").plays(1, 6).is("a double six takes two", []int{0, 0, -1}, b).next("a", 2)
}

func TestIrritesReached(t *testing.T) {
	home := []int{-1, -1, -1}
	// b sai na casa 26 da volta de a. A casa de a é a 26 da volta de b.
	for name, c := range map[string]struct{ from, die int }{"stops there": {24, 2}, "goes past": {24, 3}} {
		g := irritesAt(t, slices.Clone(home), []int{c.from, -1, -1}).first()
		g.s.Up = "b"
		g.falls(c.die, 1)
		if g.s.Phase == ludoMove {
			g.plays(0, c.die)
		}
		if !g.s.Reached[0] {
			t.Fatal(name, "was not seen")
		}
		// Mesmo que já não haja lá ninguém: conta em qualquer altura.
		g.s.Pieces[1][0] = -1
		g.next("a", 2).falls(6, 3).is(name, []int{3, -1, -1}, home)
	}
	g := irritesAt(t, slices.Clone(home), []int{20, -1, -1}).first()
	g.s.Up = "b"
	if g.falls(2, 3); g.s.Reached[0] {
		t.Fatal("it did not get there")
	}
	// Com 6-6, o primeiro tira uma e o segundo fica livre.
	g = irritesAt(t, slices.Clone(home), []int{far, -1, -1}).first()
	g.s.Reached[0] = true
	g.falls(6, 6).can("0:6", "1:6")
}

// Casa de partida: uma de fora convive com uma da casa.
func TestIrritesDoor(t *testing.T) {
	g := irritesAt(t, []int{-1, -1, -1}, []int{26, -1, -1}).falls(6, 5).is("together with the first", []int{5, -1, -1}, []int{26, -1, -1})
	if len(g.s.Bonus) > 0 {
		t.Fatal("bonus")
	}
	g = irritesAt(t, []int{0, -1, -1}, []int{26, -1, -1}).falls(6, 5).plays(1, 6)
	if g.is("another one sends it back", []int{5, 0, -1}, []int{-1, -1, -1}); len(g.e.Steps) != 2 || len(g.e.Steps[0].Sent) != 1 || len(g.e.Lost) > 0 {
		t.Fatalf("and there is no bonus for it: %+v", g.e)
	}
	// Quem chega à casa de outra pessoa não morre nem mata.
	g = irritesAt(t, []int{25, -1, -1}, []int{0, 0, -1})
	g.s.Throw = 1
	g.falls(1).is("somebody else's way out", []int{26, -1, -1}, []int{0, 0, -1})
}

func TestIrritesBonus(t *testing.T) {
	// A casa 12 de a é a 38 de b.
	g := irritesAt(t, []int{10, 30, -1}, []int{38, far, -1}).falls(2, 5).plays(0, 2)
	g.is("dead", []int{12, 30, -1}, []int{-1, far, -1}).can("0:20", "1:20").plays(1, 20).is("20 with the one I choose", []int{12, 50, -1}, []int{-1, far, -1}).can("0:5", "1:5")
	// Matar com o bónus dá outro: da 12 às 32, que é a 6 de b.
	g = irritesAt(t, []int{10, 30, -1}, []int{38, 6, -1}).falls(2, 5).plays(0, 2).plays(0, 20)
	g.is("again", []int{32, 30, -1}, []int{-1, -1, -1}).can("0:20", "1:20")
	// Duas da mesma cor não são barreira, e morrem as duas: um bónus por cada uma.
	g = irritesAt(t, []int{10, 1, -1}, []int{38, 38, -1}).falls(3, 1)
	g.plays(0, 3).is("no barrier", []int{13, 1, -1}, []int{38, 38, -1})
	g = irritesAt(t, []int{10, 1, -1}, []int{38, 38, -1}).falls(2, 1).plays(0, 2).is("both dead", []int{12, 1, -1}, []int{-1, -1, -1})
	g.plays(1, 20).can("0:20", "1:20")
	// Entrar dá 10, e à meta só com o número certo.
	irritesAt(t, []int{54, 3, -1}, []int{far, -1, -1}).falls(2, 3).plays(0, 2).is("in, and ten more", []int{56, 16, -1}, []int{far, -1, -1}).next("b", 2)
	irritesAt(t, []int{54, -1, -1}, []int{far, -1, -1}).falls(3, 4).is("too much", []int{54, -1, -1}, []int{far, -1, -1}).next("b", 2)
	// O que nenhuma peça anda, perde-se, e quem está em casa não sai com ele.
	g = irritesAt(t, []int{54, 50, -1}, []int{far, -1, -1}).falls(2, 1).plays(0, 2).is("lost", []int{56, 51, -1}, []int{far, -1, -1})
	if !slices.Equal(g.e.Lost, []int{10}) {
		t.Fatalf("%+v", g.e)
	}
}

func TestIrritesShelter(t *testing.T) {
	// A estrela na casa 8 de a é a 34 de b.
	irritesAt(t, []int{6, -1, -1}, []int{34, -1, -1}).falls(2, 2).is("a star", []int{10, -1, -1}, []int{34, -1, -1})
	// No corredor não há mais ninguém.
	irritesAt(t, []int{50, -1, -1}, []int{25, -1, -1}).falls(1, 2).is("my own way in", []int{53, -1, -1}, []int{25, -1, -1})
}

// Ninguém passa a jogada que tem, e ninguém é obrigado a matar.
func TestIrritesNoPassing(t *testing.T) {
	g := irritesAt(t, []int{10, 20, -1}, []int{38, -1, -1}).falls(2, 5).plays(1, 2)
	g.plays(0, 5).is("it was not taken", []int{15, 22, -1}, []int{38, -1, -1})
	raw := mustJSON(t, irritesAt(t, []int{10, 20, -1}, []int{38, -1, -1}).falls(2, 5).s)
	for _, mv := range []string{`{"type":"pass","ply":0}`, `{"type":"roll","ply":0}`, `{"type":"move","piece":2,"n":5,"ply":0}`, `{"type":"move","piece":0,"n":7,"ply":0}`, `{"type":"move","piece":0,"ply":0}`} {
		if _, err := (irritesRules{}).Move(raw, "a", json.RawMessage(mv), t0, nil); !errors.Is(err, ErrIllegalMove) {
			t.Fatal(mv, err)
		}
	}
	if _, err := (irritesRules{}).Move(raw, "b", json.RawMessage(`{"type":"move","piece":0,"n":2,"ply":0}`), t0, nil); !errors.Is(err, ErrNotYourTurn) {
		t.Fatal(err)
	}
	if _, err := (irritesRules{}).Move(raw, "a", json.RawMessage(`{"type":"move","piece":0,"n":2,"ply":4}`), t0, nil); !errors.Is(err, ErrStale) {
		t.Fatal(err)
	}
	next, err := irritesRules{}.Move(raw, "a", json.RawMessage(`{"type":"move","piece":0,"n":5,"ply":0}`), t0, nil)
	if err != nil || !(irritesRules{}).Repeated(next, "a", json.RawMessage(`{"type":"move","piece":0,"n":5,"ply":0}`)) || (irritesRules{}).Repeated(next, "a", json.RawMessage(`{"type":"move","piece":0,"n":2,"ply":0}`)) {
		t.Fatal("sent twice", err)
	}
}

// Ganha quem mete as três primeiro, e o resto continua pelos lugares.
func TestIrritesPlaces(t *testing.T) {
	g := irritesAt(t, []int{56, 56, 50}, []int{56, 56, 50}, []int{1, -1, -1})
	g.falls(6, 2).plays(2, 6).next("b", 2)
	if !slices.Equal(g.s.Out, []string{"a"}) || g.s.Phase == ludoOver {
		t.Fatalf("%+v", g.s)
	}
	g.falls(5, 1)
	if st, err := (irritesRules{}).Status(mustJSON(t, g.s)); err != nil || !st.Over || st.Winner != "a" || !slices.Equal(g.s.standings(), []string{"a", "b", "c"}) {
		t.Fatalf("%+v %v", st, err)
	}
}

func TestIrritesLateAndLeaving(t *testing.T) {
	rnd := rand.New(rand.NewPCG(3, 4))
	raw := mustJSON(t, irritesAt(t, []int{10, 20, -1}, []int{9, -1, -1}, []int{1, -1, -1}).falls(2, 5).s)
	raw, err := irritesRules{}.Timeout(raw, t0, rnd)
	s, _ := decode[irritesState](raw)
	if err != nil || !s.Event.Auto || s.Up != "b" || s.Pieces[1][0] != -1 {
		t.Fatalf("the table plays all of it, and takes who it can: %+v %v", s, err)
	}
	for range 40 {
		if s.Phase == ludoOver {
			break
		}
		if raw, err = (irritesRules{}).Timeout(raw, t0, rnd); err != nil {
			t.Fatal(err)
		}
		s, _ = decode[irritesState](raw)
	}
	if s.Phase != ludoOver || s.Reason != ReasonLeft {
		t.Fatalf("nobody is there: %+v", s)
	}
	raw = mustJSON(t, irritesAt(t, []int{10, 20, -1}, []int{38, -1, -1}, []int{1, -1, -1}).falls(2, 5).s)
	raw, _ = irritesRules{}.Leave(raw, "a", t0, rnd)
	if s, _ = decode[irritesState](raw); s.Up != "b" || s.Throw != 2 || len(s.Left) > 0 || !slices.Equal(s.Pieces[0], []int{-1, -1, -1}) {
		t.Fatalf("%+v", s)
	}
}

func TestIrritesView(t *testing.T) {
	raw := mustJSON(t, irritesAt(t, []int{10, 20, -1}, []int{38, -1, -1}).falls(2, 5).s)
	see := func(who string) irritesView {
		v, err := irritesRules{}.View(raw, who)
		if err != nil {
			t.Fatal(err)
		}
		return v.(irritesView)
	}
	if v := see("a"); len(v.Moves) != 4 || v.CanRoll || v.Moves[0].To != 12 || len(v.Moves[0].Sent) != 1 {
		t.Fatalf("%+v", v)
	}
	for _, who := range []string{"b", "z", ""} {
		if v := see(who); len(v.Moves) > 0 || v.CanRoll {
			t.Fatalf("%q may play for a: %+v", who, v)
		}
	}
}

// Jogos inteiros ao acaso: acabam, e nada sai do sítio pelo caminho.
func TestIrritesWholeGames(t *testing.T) {
	long := 0
	for seed := range uint64(150) {
		rnd := rand.New(rand.NewPCG(seed, 9))
		people := []string{"a", "b", "c", "d"}[:2+seed%3]
		raw, err := irritesRules{}.Start(people, t0, rnd)
		if err != nil {
			t.Fatal(err)
		}
		n := 0
		for ; ; n++ {
			if n > 5000 {
				t.Fatal("it never ends", seed)
			}
			before, _ := decode[irritesState](raw)
			st, _ := irritesRules{}.Status(raw)
			if st.Over {
				if len(irritesView1(t, raw).Standings) != len(people) || st.Winner != before.Out[0] {
					t.Fatalf("%+v", st)
				}
				break
			}
			v, _ := irritesRules{}.View(raw, st.Turn)
			view := v.(irritesView)
			mv := map[string]any{"type": "roll", "ply": view.Ply}
			if !view.CanRoll {
				if len(view.Moves) < 2 {
					t.Fatalf("nothing to choose: %+v", view)
				}
				m := view.Moves[rnd.IntN(len(view.Moves))]
				mv = map[string]any{"type": "move", "piece": m.Piece, "n": m.N, "ply": view.Ply}
			}
			if raw, err = (irritesRules{}).Move(raw, st.Turn, mustJSON(t, mv), t0.Add(time.Duration(n)*time.Second), rnd); err != nil {
				t.Fatal(err, mv)
			}
			after, _ := decode[irritesState](raw)
			// Os passos contam tudo o que mudou no tabuleiro.
			seat := indexOf(people, st.Turn)
			for _, step := range after.Event.Steps {
				if before.Pieces[seat][step.Piece] != step.From || step.To > ludoEnd || (step.From >= 0 && step.To != step.From+step.N) {
					t.Fatalf("seed %d: %+v on %v", seed, step, before.Pieces)
				}
				before.Pieces[seat][step.Piece] = step.To
				if step.Also != nil {
					before.Pieces[seat][*step.Also] = 0
				}
				for _, sent := range step.Sent {
					at := &before.Pieces[indexOf(people, sent.By)][sent.Piece]
					if *at != sent.From {
						t.Fatalf("%+v", sent)
					}
					*at = -1
				}
			}
			if !reflect.DeepEqual(before.Pieces, after.Pieces) {
				t.Fatalf("seed %d: the steps say %v, the board %v: %+v", seed, before.Pieces, after.Pieces, after.Event)
			}
		}
		long += n
	}
	t.Logf("%d requests a game", long/150)
}

func irritesView1(t *testing.T, raw json.RawMessage) irritesView {
	t.Helper()
	v, err := irritesRules{}.View(raw, "")
	if err != nil {
		t.Fatal(err)
	}
	return v.(irritesView)
}
