package engine

import (
	"encoding/json"
	"errors"
	"math/rand/v2"
	"slices"
	"testing"
	"time"
)

// lifeAt is a game where a is up, on this square, with a job.
func lifeAt(t *testing.T, at int, change func(*lifeState)) json.RawMessage {
	t.Helper()
	raw, err := lifeRules{}.Start([]string{"a", "b", "c"}, t0, seeded(1))
	if err != nil {
		t.Fatal(err)
	}
	s, _ := decode[lifeState](raw)
	s.Turn, s.Ask, s.Options = 0, "", nil
	*s.Cars["a"] = lifeCar{At: at, Money: 100, Career: "taxi", Salary: 60}
	if change != nil {
		change(&s)
	}
	return mustJSON(t, s)
}

func lifeDo(t *testing.T, raw json.RawMessage, player string, move map[string]any, seed uint64) (lifeState, json.RawMessage, error) {
	t.Helper()
	out, err := lifeRules{}.Move(raw, player, mustJSON(t, move), t0.Add(time.Second), seeded(seed))
	if err != nil {
		return lifeState{}, raw, err
	}
	s, err := decode[lifeState](out)
	if err != nil {
		t.Fatal(err)
	}
	return s, out, nil
}

func lifeFind(kind string) int {
	return slices.IndexFunc(lifeRoad, func(q lifeSquare) bool { return q.Kind == kind })
}

func noteOf(s lifeState, kind string) (lifeNote, bool) {
	i := slices.IndexFunc(s.Event.Notes, func(n lifeNote) bool { return n.Kind == kind })
	if i < 0 {
		return lifeNote{}, false
	}
	return s.Event.Notes[i], true
}

var spinMove = map[string]any{"type": "spin"}

func pickMove(id string) map[string]any { return map[string]any{"type": "choose", "option": id} }

func TestLifeRoadLeadsToTheEnd(t *testing.T) {
	reached := map[int]bool{}
	var walk func(at, steps int)
	walk = func(at, steps int) {
		if steps > len(lifeRoad) {
			t.Fatal("the road goes round")
		}
		reached[at] = true
		q := lifeRoad[at]
		if len(q.To) == 0 && q.Kind != "end" {
			t.Errorf("square %d (%s) leads nowhere", at, q.Kind)
		}
		if fork := q.Kind == "start" || q.Kind == "fork"; fork != (len(q.To) == 2) {
			t.Errorf("square %d (%s) has %d ways on", at, q.Kind, len(q.To))
		}
		for _, to := range q.To {
			walk(to, steps+1)
		}
	}
	walk(0, 0)
	if len(reached) != len(lifeRoad) {
		t.Errorf("%d of %d squares can be reached", len(reached), len(lifeRoad))
	}
	places := map[[2]float64]bool{}
	for i, q := range lifeRoad {
		if places[[2]float64{q.X, q.Y}] {
			t.Errorf("square %d lies on another", i)
		}
		places[[2]float64{q.X, q.Y}] = true
	}
}

func TestLifeBeginsWithAChoice(t *testing.T) {
	r := lifeRules{}
	raw, _ := r.Start([]string{"a", "b"}, t0, seeded(4))
	st, _ := r.Status(raw)
	up := st.Turn
	other := map[string]string{"a": "b", "b": "a"}[up]
	for _, c := range []struct {
		who  string
		move map[string]any
		want error
	}{
		{other, pickMove("work"), ErrNotYourTurn},
		{"someone", spinMove, ErrNotYourTurn},
		{up, spinMove, ErrIllegalMove},
		{up, pickMove("villa"), ErrIllegalMove},
		{up, map[string]any{"type": "win"}, ErrIllegalMove},
	} {
		if _, _, err := lifeDo(t, raw, c.who, c.move, 1); !errors.Is(err, c.want) {
			t.Errorf("%s %v: %v, want %v", c.who, c.move, err, c.want)
		}
	}

	// Studying is paid for with loans, and leads to a better career later.
	s, _, err := lifeDo(t, raw, up, pickMove("study"), 1)
	if err != nil {
		t.Fatal(err)
	}
	if car := s.Cars[up]; !car.Degree || car.Debt != 50 || car.Money != 0 || car.Career != "" || s.Ask != "" || s.up() != up {
		t.Errorf("after study: %+v ask %q", car, s.Ask)
	}

	// Work means a job at once, and then the first spin.
	s, raw, _ = lifeDo(t, raw, up, pickMove("work"), 1)
	if s.Ask != "career" || len(s.Options) != 2 {
		t.Fatalf("after work: %q %v", s.Ask, s.Options)
	}
	job := s.Options[1]
	s, raw, _ = lifeDo(t, raw, up, pickMove(job.ID), 1)
	if car := s.Cars[up]; car.Salary != job.N || car.Career != job.ID || s.up() != up {
		t.Errorf("after the job: %+v", car)
	}
	s, _, err = lifeDo(t, raw, up, spinMove, 1)
	if err != nil || s.Event.Path[1] != lifeLanes["work"] || s.up() != other {
		t.Errorf("first spin: %v %+v", err, s.Event)
	}
}

func TestLifeWheelIsFair(t *testing.T) {
	seen := map[int]int{}
	raw := lifeAt(t, lifeFind("house"), nil)
	for seed := range uint64(1000) {
		s, _, err := lifeDo(t, raw, "a", spinMove, seed)
		if err != nil {
			t.Fatal(err)
		}
		if len(s.Event.Path) != s.Event.Roll+1 {
			t.Fatalf("rolled %d and drove %v", s.Event.Roll, s.Event.Path)
		}
		seen[s.Event.Roll]++
	}
	for n := 1; n <= lifeSpin; n++ {
		if seen[n] < 60 || seen[n] > 140 {
			t.Errorf("%d came up %d times in 1000", n, seen[n])
		}
	}
	if len(seen) != lifeSpin {
		t.Errorf("numbers: %v", seen)
	}
}

func TestLifeForksGoWhereChosen(t *testing.T) {
	fork := lifeFind("fork")
	for _, lane := range []string{"family", "career"} {
		raw := lifeAt(t, fork, func(s *lifeState) { s.Ask, s.Options = "lane", []lifeCard{{"family", 0}, {"career", 0}} })
		s, _, err := lifeDo(t, raw, "a", pickMove(lane), 3)
		if err != nil || s.up() != "b" {
			t.Fatalf("%s: %v, up %s", lane, err, s.up())
		}
		s.Turn, s.Ask, s.Options = 0, "", nil
		s, _, _ = lifeDo(t, mustJSON(t, s), "a", spinMove, 3)
		if s.Event.Path[1] != lifeLanes[lane] {
			t.Errorf("%s: drove %v", lane, s.Event.Path)
		}
		// However high the spin, nobody drives past the house.
		if at := s.Event.Path[len(s.Event.Path)-1]; at > lifeFind("house") {
			t.Errorf("%s: drove past the house to %d", lane, at)
		}
	}
}

func TestLifePayday(t *testing.T) {
	s := lifeState{}
	car := &lifeCar{Money: 10, Salary: 60, Debt: 100, Married: true, House: "rent"}
	s.payday(car)
	if want := 10 + 60 - 10 + lifePartner - lifeRent; car.Money != want || car.Debt != 100 {
		t.Errorf("got %+v, want %d", car, want)
	}

	// The square before a pay day, and past it: it pays on the way.
	pay := lifeFind("house") + 1
	for seed := range uint64(40) {
		s, _, _ := lifeDo(t, lifeAt(t, pay-1, nil), "a", spinMove, seed)
		if n, ok := noteOf(s, "pay"); !ok || n.N != 60 {
			t.Fatalf("rolled %d over a pay day: %v", s.Event.Roll, s.Event.Notes)
		}
	}
}

func TestLifeLoans(t *testing.T) {
	s := lifeState{}
	car := &lifeCar{Money: 20}
	s.gain(car, -75)
	if car.Money != 45 || car.Debt != 100 {
		t.Errorf("20 - 75: %+v", car)
	}
	raw := lifeAt(t, 14, func(s *lifeState) { s.Cars["a"].Debt = 50 })
	n, raw, err := lifeDo(t, raw, "a", map[string]any{"type": "repay"}, 1)
	if err != nil || n.Cars["a"].Debt != 0 || n.Cars["a"].Money != 50 || n.up() != "a" {
		t.Errorf("repay: %v %+v", err, n.Cars["a"])
	}
	if _, _, err := lifeDo(t, raw, "a", map[string]any{"type": "repay"}, 1); !errors.Is(err, ErrIllegalMove) {
		t.Errorf("repaid what is not owed: %v", err)
	}
	poor := lifeAt(t, 14, func(s *lifeState) { s.Cars["a"].Debt, s.Cars["a"].Money = 50, 49 })
	if _, _, err := lifeDo(t, poor, "a", map[string]any{"type": "repay"}, 1); !errors.Is(err, ErrIllegalMove) {
		t.Errorf("repaid with money that is not there: %v", err)
	}
}

func TestLifeRetiresAndCounts(t *testing.T) {
	end := lifeFind("end")
	s, raw, err := lifeDo(t, lifeAt(t, end-1, nil), "a", spinMove, 2)
	if err != nil || s.Cars["a"].Retired != 1 || s.Cars["a"].Money != 100+lifeBonus[0] || s.Over {
		t.Fatalf("a retires: %v %+v", err, s.Cars["a"])
	}
	// Whoever is there is skipped until everyone is.
	s.Turn, s.Ask, s.Options = 2, "", nil
	*s.Cars["b"] = lifeCar{At: end - 1, Career: "law", Salary: 105, Money: 90}
	*s.Cars["c"] = lifeCar{At: end - 1, Career: "music", Salary: 45, Money: 30, Debt: 50, Married: true, Kids: 2, House: "flat"}
	s, raw, err = lifeDo(t, mustJSON(t, s), "c", spinMove, 2)
	if err != nil || s.up() != "b" {
		t.Fatalf("after c: %v up %s", err, s.up())
	}
	s, raw, err = lifeDo(t, raw, "b", spinMove, 2)
	if err != nil || !s.Over || s.Reason != ReasonWin {
		t.Fatalf("the end: %v %+v", err, s)
	}
	c := s.Cars["c"]
	if c.Sale < 90 || c.Sale > 180 {
		t.Errorf("a flat of 100 sold for %d", c.Sale)
	}
	if want := 30 + lifeBonus[1] + c.Sale + 3*lifePerson - 50; c.Total != want {
		t.Errorf("c has %d, want %d", c.Total, want)
	}
	if s.Cars["a"].Total != 150 || s.Cars["b"].Total != 100 || s.Winner != "c" {
		t.Errorf("a %d, b %d, winner %s", s.Cars["a"].Total, s.Cars["b"].Total, s.Winner)
	}
	if _, _, err := lifeDo(t, raw, "b", spinMove, 2); !errors.Is(err, ErrOver) {
		t.Errorf("a move after the end: %v", err)
	}

	even := lifeState{Players: []string{"a", "b"}, Cars: map[string]*lifeCar{"a": {Money: 80, Retired: 2}, "b": {Money: 80, Retired: 1}}}
	even.count(seeded(1))
	if even.Winner != "b" {
		t.Errorf("even money goes to whoever came first, not %s", even.Winner)
	}
}

func TestLifeClockPlaysSafe(t *testing.T) {
	r := lifeRules{}
	for ask, want := range map[string]string{"path": "work", "marry": "no", "lane": "career", "house": "rent"} {
		if got := (&lifeState{Ask: ask}).safest(); got != want {
			t.Errorf("%s: %s", ask, got)
		}
	}
	if got := (&lifeState{Ask: "career", Options: []lifeCard{{"music", 45}, {"taxi", 60}, {"market", 50}}}).safest(); got != "taxi" {
		t.Errorf("career: %s", got)
	}

	// Nobody touches the phone: each turn is played whole, and the one who is
	// away for a third is out.
	raw, _ := r.Start([]string{"a", "b"}, t0, seeded(5))
	first, _ := r.Status(raw)
	raw, _ = r.Timeout(raw, t0, seeded(5))
	s, _ := decode[lifeState](raw)
	if car := s.Cars[first.Turn]; car.At == 0 || car.Career == "" || !s.Event.Auto || s.up() == first.Turn {
		t.Errorf("after the first timeout: %+v", car)
	}
	for range 4 {
		raw, _ = r.Timeout(raw, t0, seeded(5))
	}
	if st, _ := r.Status(raw); !st.Over || st.Winner == first.Turn || st.Reason != ReasonTime {
		t.Errorf("after five: %+v", st)
	}
}

func TestLifeGoesOnWithoutWhoLeaves(t *testing.T) {
	r := lifeRules{}
	for _, who := range []string{"a", "b", "c"} {
		for turn := range 3 {
			raw := lifeAt(t, 14, func(s *lifeState) { s.Turn = turn })
			before := []string{"a", "b", "c"}[turn]
			raw, _ = r.Leave(raw, who, t0, seeded(1))
			want := before
			if who == before {
				want = []string{"a", "b", "c"}[(turn+1)%3]
			}
			st, _ := r.Status(raw)
			if st.Over || st.Turn != want {
				t.Errorf("%s left on %s's turn: %+v, want %s", who, before, st, want)
			}
		}
	}
	// The only one still driving leaves: the others are counted.
	raw := lifeAt(t, 14, func(s *lifeState) { s.Cars["b"].Retired, s.Cars["c"].Retired, s.Cars["c"].Money = 1, 2, 500 })
	raw, _ = r.Leave(raw, "a", t0, seeded(1))
	if st, _ := r.Status(raw); !st.Over || st.Winner != "c" || st.Reason != ReasonWin {
		t.Errorf("all retired: %+v", st)
	}
	raw, _ = r.Leave(lifeAt(t, 14, nil), "b", t0, seeded(1))
	raw, _ = r.Leave(raw, "a", t0, seeded(1))
	if st, _ := r.Status(raw); !st.Over || st.Winner != "c" || st.Reason != ReasonLeft {
		t.Errorf("last one left: %+v", st)
	}
}

// Whole games with random choices, for every number of players: they end, the
// books balance, and only whoever is up is offered anything.
func TestLifeRandomGames(t *testing.T) {
	r := lifeRules{}
	wins, turns := map[bool]int{}, 0
	for g := range uint64(120) {
		rnd := seeded(g + 1)
		players := []string{"a", "b", "c", "d", "e", "f"}[:2+g%5]
		raw, err := r.Start(players, t0, rnd)
		if err != nil {
			t.Fatal(err)
		}
		for step := 0; ; step++ {
			s, _ := decode[lifeState](raw)
			for _, p := range players {
				if car := s.Cars[p]; car.Money < 0 || car.Debt < 0 || car.Debt%lifeLoan != 0 || car.Kids > lifeKids {
					t.Fatalf("game %d: %+v", g, car)
				}
			}
			if s.Over {
				wins[s.Cars[s.Winner].Degree]++
				turns += s.Turns / len(players)
				for _, p := range players {
					if s.Cars[p].Total > s.Cars[s.Winner].Total {
						t.Fatalf("game %d: %s had more than the winner", g, p)
					}
				}
				break
			}
			if step > 1000 {
				t.Fatalf("game %d never ends", g)
			}
			for _, p := range append(slices.Clone(players), "watching") {
				if step%6 != 0 {
					break
				}
				view, _ := r.View(raw, p)
				if v := view.(lifeView); p != s.up() && (len(v.Options) > 0 || v.CanSpin || v.CanRepay) {
					t.Fatalf("game %d: %s is offered a move", g, p)
				}
			}
			mv := spinMove
			if s.Ask != "" {
				mv = pickMove(s.Options[rnd.IntN(len(s.Options))].ID)
			}
			if raw, err = r.Move(raw, s.up(), mustJSON(t, mv), t0, rnd); err != nil {
				t.Fatalf("game %d step %d %v: %v", g, step, mv, err)
			}
		}
	}
	t.Logf("won with a degree %d, without %d; %d turns each", wins[true], wins[false], turns/120)
	// Neither way to begin is the only sensible one.
	if wins[true] < 36 || wins[false] < 36 {
		t.Errorf("one way to begin nearly always wins: %v", wins)
	}
}

func TestLifePlayers(t *testing.T) {
	r := lifeRules{}
	for _, players := range [][]string{{"a"}, {"a", "a"}, {"a", "b", "c", "d", "e", "f", "g"}} {
		if _, err := r.Start(players, t0, seeded(1)); !errors.Is(err, ErrPlayers) {
			t.Errorf("%v: %v", players, err)
		}
	}
}

// The ranking counts everyone who set off, whoever left since included, and
// only once each of them had a turn.
func TestLifeResultForTheRanking(t *testing.T) {
	now, rnd := time.Unix(1000, 0), rand.New(rand.NewPCG(4, 2))
	r := lifeRules{}
	ends := func(turns int) Status {
		raw, err := r.Start([]string{"a", "b", "c"}, now, rnd)
		if err != nil {
			t.Fatal(err)
		}
		for range turns {
			if raw, err = r.Timeout(raw, now, rnd); err != nil {
				t.Fatal(err)
			}
		}
		for _, p := range []string{"b", "c"} {
			if raw, err = r.Leave(raw, p, now, rnd); err != nil {
				t.Fatal(err)
			}
		}
		st, err := r.Status(raw)
		if err != nil {
			t.Fatal(err)
		}
		return st
	}
	if st := ends(0); !st.Over || st.Winner != "a" || st.Played || len(st.Players) != 3 {
		t.Errorf("nobody had a turn: %+v", st)
	}
	if st := ends(3); !st.Over || st.Winner != "a" || !st.Played || len(st.Players) != 3 {
		t.Errorf("everyone had one: %+v", st)
	}
}
