package engine

import (
	"encoding/json"
	"math/rand/v2"
	"slices"
	"time"
)

// A road from childhood to old age, driven by car: study or work, a career, a
// family, a house, and whoever has made the most of it at the end wins. The
// road, the cards and the texts are our own. Money is counted in zimbos, the
// shells that were money in the old Kongo, and is only ever the game's.
const (
	lifeTurn    = 30 * time.Second
	lifeCash    = 100
	lifeStudy   = 150
	lifeLoan    = 50
	lifeRaise   = 15
	lifeGift    = 30
	lifeParty   = 50
	lifeSingle  = 60
	lifePartner = 20 // on every pay day
	lifePerson  = 40 // for each passenger, at the end
	lifeKids    = 4  // what fits in the back of the car
	lifeRent    = 10
	// lifeSpin is the highest number on the wheel.
	lifeSpin = 10
)

// lifeBonus is for getting to the end first, second and third.
var lifeBonus = []int{50, 30, 10}

type lifeRules struct{}

// lifeSquare is one place on the road. X and Y are in squares, so a client can
// draw whatever road the server has.
type lifeSquare struct {
	Kind string  `json:"kind"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	// To is where the road goes on: two places at a fork, none at the end.
	To []int `json:"to,omitempty"`
}

var lifeRoad, lifeLanes = buildLifeRoad()

// buildLifeRoad lays the road: back and forth over eight columns, with two
// stretches where it splits in two and joins again. The second value is where
// each choice at a fork leads.
func buildLifeRoad() ([]lifeSquare, map[string]int) {
	var road []lifeSquare
	lanes := map[string]int{}
	add := func(x, dx, y float64, kinds ...string) (first, last int) {
		first = len(road)
		for i, k := range kinds {
			road = append(road, lifeSquare{Kind: k, X: x + dx*float64(i), Y: y})
		}
		last = len(road) - 1
		for i := first; i < last; i++ {
			road[i].To = []int{i + 1}
		}
		return first, last
	}
	join := func(from int, to ...int) { road[from].To = append(road[from].To, to...) }

	start, _ := add(0, 1, 0.5, "start")
	study, studied := add(1, 1, 0, "event", "gift", "event", "event", "gift", "event")
	work, worked := add(1, 1, 1, "event", "pay", "event", "raise", "pay", "event")
	degree, _ := add(7, 1, 0.5, "degree")
	join(start, study, work)
	join(studied, degree)
	join(worked, degree)
	young, grown := add(7, -1, 2, "pay", "event", "raise", "marry", "event", "pay", "baby", "event")
	join(degree, young)
	fork, _ := add(0, 1, 3.5, "fork")
	join(grown, fork)
	family, raised := add(1, 1, 3, "baby", "event", "pay", "twins", "event", "baby")
	career, climbed := add(1, 1, 4, "raise", "event", "pay", "raise", "event", "raise")
	house, _ := add(7, 1, 3.5, "house")
	join(fork, family, career)
	join(raised, house)
	join(climbed, house)
	settled, older := add(7, -1, 5, "pay", "event", "raise", "event", "baby", "pay", "tax", "event")
	join(house, settled)
	late, _ := add(0, 1, 6, "event", "pay", "gift", "event", "event", "pay", "event", "end")
	join(older, late)

	lanes["study"], lanes["work"], lanes["family"], lanes["career"] = study, work, family, career
	return road, lanes
}

// lifeCard is something with a name the client translates, and an amount: the
// pay of a career, the price of a house, what an event gives or takes.
type lifeCard struct {
	ID string `json:"id"`
	N  int    `json:"n"`
}

var (
	lifeJobs    = []lifeCard{{"market", 50}, {"fishing", 50}, {"music", 45}, {"bakery", 55}, {"taxi", 60}, {"workshop", 65}}
	lifeDegrees = []lifeCard{{"teaching", 80}, {"architecture", 95}, {"software", 100}, {"law", 105}, {"engineering", 110}, {"medicine", 120}}
	lifeHouses  = []lifeCard{{"flat", 100}, {"yard", 160}, {"villa", 240}}
	lifeEvents  = []lifeCard{
		{"radio", 40}, {"dance", 30}, {"mangoes", 20}, {"wallet", 15}, {"app", 50}, {"aunt", 60}, {"goal", 25}, {"recipe", 35},
		{"screen", -20}, {"generator", -30}, {"rain", -35}, {"tyre", -15}, {"birthday", -25}, {"dentist", -20}, {"laptop", -40}, {"beach", -45},
	}
)

type lifeCar struct {
	// Side is which car it is, the same for the whole game.
	Side int `json:"side"`
	At   int `json:"at"`
	// Via is the first square of the lane chosen at a fork, until it is taken.
	Via     int    `json:"via,omitempty"`
	Money   int    `json:"money"`
	Debt    int    `json:"debt"`
	Degree  bool   `json:"degree"`
	Career  string `json:"career"`
	Salary  int    `json:"salary"`
	Married bool   `json:"married"`
	Kids    int    `json:"kids"`
	House   string `json:"house"` // "rent" for one who rents
	// Retired is the order of arrival, from 1.
	Retired int `json:"retired,omitempty"`
	// Set once everybody is there.
	Sale  int `json:"sale,omitempty"`
	Total int `json:"total,omitempty"`
}

// lifeNote is one thing that happened in a turn.
type lifeNote struct {
	Kind string `json:"kind"`
	ID   string `json:"id,omitempty"`
	N    int    `json:"n,omitempty"`
}

type lifeEvent struct {
	Seq  int    `json:"seq"`
	Kind string `json:"kind"` // start, turn, repay, left
	By   string `json:"by,omitempty"`
	Roll int    `json:"roll,omitempty"`
	// Path is the squares driven over, the one it began on first.
	Path  []int      `json:"path,omitempty"`
	Notes []lifeNote `json:"notes,omitempty"`
	Auto  bool       `json:"auto,omitempty"`
}

type lifeState struct {
	Players []string `json:"players"`
	// Dealt is everyone who set off, whoever left since included.
	Dealt []string            `json:"dealt"`
	Cars  map[string]*lifeCar `json:"cars"`
	Turn  int                 `json:"turn"`
	// Turns counts them, so that playing twice in a row is still two turns.
	Turns int `json:"turns"`
	// Ask is what whoever is up has to choose before anything else: path,
	// career, marry, lane or house. Empty is time to spin.
	Ask       string         `json:"ask,omitempty"`
	Options   []lifeCard     `json:"options,omitempty"`
	LastEvent string         `json:"last_event,omitempty"`
	Arrived   int            `json:"arrived"`
	Idle      map[string]int `json:"idle"`
	TurnStart time.Time      `json:"turn_start"`
	Over      bool           `json:"over"`
	Winner    string         `json:"winner,omitempty"`
	Reason    string         `json:"reason,omitempty"`
	Event     lifeEvent      `json:"event"`
}

type lifeCarView struct {
	UserID string `json:"user_id"`
	lifeCar
}

type lifeView struct {
	Players []string      `json:"players"`
	Road    []lifeSquare  `json:"road"`
	Cars    []lifeCarView `json:"cars"`
	// Ask is for everyone to see, Options only for who has to choose.
	Ask      string     `json:"ask"`
	Options  []lifeCard `json:"options"`
	CanSpin  bool       `json:"can_spin"`
	CanRepay bool       `json:"can_repay"`
	Event    lifeEvent  `json:"event"`
}

func (lifeRules) ID() string        { return GameLife }
func (lifeRules) Seats() (int, int) { return 2, 6 }

func (lifeRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	if len(players) < 2 || len(players) > 6 {
		return nil, ErrPlayers
	}
	s := lifeState{
		Players: slices.Clone(players), Dealt: slices.Clone(players), Cars: map[string]*lifeCar{}, Idle: map[string]int{},
		Event: lifeEvent{Seq: 1, Kind: "start"},
	}
	for i, p := range players {
		if s.Cars[p] != nil {
			return nil, ErrPlayers
		}
		s.Cars[p] = &lifeCar{Side: i, Money: lifeCash}
	}
	s.Turn = rnd.IntN(len(players))
	s.begin(now)
	return json.Marshal(s)
}

func (s *lifeState) up() string { return s.Players[s.Turn] }

func (s *lifeState) event(kind, by string) {
	s.Event = lifeEvent{Seq: s.Event.Seq + 1, Kind: kind, By: by}
}

func (s *lifeState) note(kind, id string, n int) {
	s.Event.Notes = append(s.Event.Notes, lifeNote{Kind: kind, ID: id, N: n})
}

// begin opens the turn of whoever is up. The first thing anyone does is choose
// how to begin.
func (s *lifeState) begin(now time.Time) {
	s.TurnStart, s.Ask, s.Options = now, "", nil
	if car := s.Cars[s.up()]; car.At == 0 && car.Via == 0 {
		s.Ask, s.Options = "path", []lifeCard{{"study", -lifeStudy}, {"work", 0}}
	}
}

// next gives the turn to the next one still on the road, or ends the game when
// nobody is.
func (s *lifeState) next(now time.Time, rnd *rand.Rand) {
	s.Turns++
	for i := 1; i <= len(s.Players); i++ {
		at := (s.Turn + i) % len(s.Players)
		if s.Cars[s.Players[at]].Retired == 0 {
			s.Turn = at
			s.begin(now)
			return
		}
	}
	s.count(rnd)
}

// count sells the houses, adds everything up and names the winner. Even money
// goes to whoever got there first, so there is always one.
func (s *lifeState) count(rnd *rand.Rand) {
	s.Over, s.Reason, s.Ask, s.Options = true, ReasonWin, "", nil
	for _, p := range s.Players {
		car := s.Cars[p]
		if i := slices.IndexFunc(lifeHouses, func(h lifeCard) bool { return h.ID == car.House }); i >= 0 {
			// From a little under what it cost to nearly twice as much.
			car.Sale = lifeHouses[i].N * (8 + 1 + rnd.IntN(lifeSpin)) / 10
		}
		people := car.Kids
		if car.Married {
			people++
		}
		car.Total = car.Money + car.Sale + people*lifePerson - car.Debt
		best := s.Cars[s.Winner]
		if best == nil || car.Total > best.Total || (car.Total == best.Total && car.Retired < best.Retired) {
			s.Winner = p
		}
	}
}

// gain moves money. What is not there is borrowed from the bank.
func (s *lifeState) gain(car *lifeCar, n int) {
	car.Money += n
	borrowed := 0
	for car.Money < 0 {
		car.Money += lifeLoan
		car.Debt += lifeLoan
		borrowed += lifeLoan
	}
	if borrowed > 0 {
		s.note("loan", "", borrowed)
	}
}

// payday is the salary and the partner's share, less the rent and the bank's
// tenth of what is owed.
func (s *lifeState) payday(car *lifeCar) {
	n := car.Salary - car.Debt/10
	if car.Married {
		n += lifePartner
	}
	if car.House == "rent" {
		n -= lifeRent
	}
	s.note("pay", "", n)
	s.gain(car, n)
}

// stops: where a car ends its turn however much is left of the spin.
func (car *lifeCar) stops() bool {
	switch lifeRoad[car.At].Kind {
	case "degree":
		return car.Career == ""
	case "marry", "fork", "house", "end":
		return true
	}
	return false
}

func (s *lifeState) spin(now time.Time, rnd *rand.Rand) {
	player := s.up()
	car := s.Cars[player]
	s.Event.Roll = 1 + rnd.IntN(lifeSpin)
	s.Event.Path = []int{car.At}
	for range s.Event.Roll {
		if car.Via != 0 {
			car.At, car.Via = car.Via, 0
		} else {
			car.At = lifeRoad[car.At].To[0]
		}
		s.Event.Path = append(s.Event.Path, car.At)
		// A pay day counts on the way past too.
		if lifeRoad[car.At].Kind == "pay" {
			s.payday(car)
		}
		if car.stops() {
			break
		}
	}
	s.land(player, car, rnd)
	if s.Ask == "" {
		s.next(now, rnd)
	} else {
		s.TurnStart = now
	}
}

// land is what the square a car ends on does.
func (s *lifeState) land(player string, car *lifeCar, rnd *rand.Rand) {
	switch lifeRoad[car.At].Kind {
	case "event":
		s.draw(car, rnd)
	case "gift":
		s.note("gift", "", lifeGift)
		s.gain(car, lifeGift)
	case "raise":
		// Someone still studying has no salary to raise.
		if car.Career != "" {
			car.Salary += lifeRaise
			s.note("raise", "", lifeRaise)
		}
	case "baby":
		s.born(car, 1)
	case "twins":
		s.born(car, 2)
	case "tax":
		n := car.Money / 10
		s.note("tax", "", -n)
		s.gain(car, -n)
	case "degree":
		if car.Career != "" {
			s.draw(car, rnd)
			return
		}
		s.Ask, s.Options = "career", twoOf(lifeDegrees, rnd)
	case "marry":
		s.Ask, s.Options = "marry", []lifeCard{{"yes", -lifeParty}, {"no", lifeSingle}}
	case "fork":
		s.Ask, s.Options = "lane", []lifeCard{{"family", 0}, {"career", 0}}
	case "house":
		s.Ask = "house"
		for _, h := range twoOf(lifeHouses, rnd) {
			s.Options = append(s.Options, lifeCard{h.ID, -h.N})
		}
		s.Options = append(s.Options, lifeCard{"rent", -lifeRent})
	case "end":
		s.Arrived++
		car.Retired = s.Arrived
		bonus := 0
		if s.Arrived <= len(lifeBonus) {
			bonus = lifeBonus[s.Arrived-1]
		}
		s.note("retired", "", bonus)
		s.gain(car, bonus)
	}
}

func (s *lifeState) draw(car *lifeCar, rnd *rand.Rand) {
	e := lifeEvents[rnd.IntN(len(lifeEvents))]
	for e.ID == s.LastEvent {
		e = lifeEvents[rnd.IntN(len(lifeEvents))]
	}
	s.LastEvent = e.ID
	s.note("event", e.ID, e.N)
	s.gain(car, e.N)
}

// born puts children in the car. When it is full the family sends a present.
func (s *lifeState) born(car *lifeCar, n int) {
	n = min(n, lifeKids-car.Kids)
	if n == 0 {
		s.note("gift", "", lifeGift)
		s.gain(car, lifeGift)
		return
	}
	car.Kids += n
	s.note("baby", "", n)
}

// twoOf draws two different cards, in the order they are listed.
func twoOf(from []lifeCard, rnd *rand.Rand) []lifeCard {
	at := rnd.Perm(len(from))[:2]
	slices.Sort(at)
	return []lifeCard{from[at[0]], from[at[1]]}
}

func (s *lifeState) choose(id string, now time.Time, rnd *rand.Rand) error {
	i := slices.IndexFunc(s.Options, func(o lifeCard) bool { return o.ID == id })
	if s.Ask == "" || i < 0 {
		return ErrIllegalMove
	}
	car, pick, ask := s.Cars[s.up()], s.Options[i], s.Ask
	s.Ask, s.Options = "", nil
	switch ask {
	case "path":
		car.Via = lifeLanes[id]
		s.note("path", id, pick.N)
		if id == "study" {
			car.Degree = true
			s.gain(car, pick.N)
		} else {
			s.Ask, s.Options = "career", twoOf(lifeJobs, rnd)
		}
	case "career":
		car.Career, car.Salary = id, pick.N
		s.note("career", id, pick.N)
	case "marry":
		car.Married = id == "yes"
		s.note("marry", id, pick.N)
		s.gain(car, pick.N)
	case "lane":
		car.Via = lifeLanes[id]
		s.note("lane", id, 0)
	case "house":
		car.House = id
		s.note("house", id, pick.N)
		if id != "rent" {
			s.gain(car, pick.N)
		}
	}
	// At the start one still drives after choosing. Anywhere else choosing is
	// how the turn ends.
	if car.At == 0 {
		s.TurnStart = now
	} else {
		s.next(now, rnd)
	}
	return nil
}

// safest is what the clock chooses for someone: nothing that costs money, and
// of two careers the one that pays more.
func (s *lifeState) safest() string {
	switch s.Ask {
	case "path":
		return "work"
	case "marry":
		return "no"
	case "lane":
		return "career"
	case "house":
		return "rent"
	}
	best := s.Options[0]
	for _, o := range s.Options {
		if o.N > best.N {
			best = o
		}
	}
	return best.ID
}

func (lifeRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[lifeState](raw)
	if err != nil {
		return nil, err
	}
	m, err := decode[struct {
		moveKind
		Option string `json:"option"`
	}](move)
	if err != nil {
		return nil, ErrIllegalMove
	}
	if s.Over {
		return nil, ErrOver
	}
	if s.up() != player {
		return nil, ErrNotYourTurn
	}
	s.Idle[player] = 0
	switch m.Type {
	case "spin":
		if s.Ask != "" {
			return nil, ErrIllegalMove
		}
		s.event("turn", player)
		s.spin(now, rnd)
	case "choose":
		s.event("turn", player)
		if err := s.choose(m.Option, now, rnd); err != nil {
			return nil, err
		}
	case "repay":
		if !s.canRepay() {
			return nil, ErrIllegalMove
		}
		car := s.Cars[player]
		car.Money -= lifeLoan
		car.Debt -= lifeLoan
		s.event("repay", player)
		s.note("repay", "", -lifeLoan)
	default:
		return nil, ErrIllegalMove
	}
	return json.Marshal(s)
}

func (s *lifeState) canRepay() bool {
	car := s.Cars[s.up()]
	return s.Ask == "" && car.Debt > 0 && car.Money >= lifeLoan
}

// Timeout plays the whole turn: it spins, and takes the safest way out of
// every choice. Someone away for several turns in a row is taken out.
func (lifeRules) Timeout(raw json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[lifeState](raw)
	if err != nil {
		return nil, err
	}
	if s.Over {
		return raw, nil
	}
	player := s.up()
	s.Idle[player]++
	if s.Idle[player] > maxConsecutiveIdle {
		s.remove(player, now, rnd)
		if s.Over && s.Reason == ReasonLeft {
			s.Reason = ReasonTime
		}
		return json.Marshal(s)
	}
	s.event("turn", player)
	s.Event.Auto = true
	for turn := s.Turns; s.Turns == turn; {
		if s.Ask == "" {
			s.spin(now, rnd)
		} else if err := s.choose(s.safest(), now, rnd); err != nil {
			return nil, err
		}
	}
	return json.Marshal(s)
}

func (lifeRules) Leave(raw json.RawMessage, player string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[lifeState](raw)
	if err != nil {
		return nil, err
	}
	if !s.Over {
		s.remove(player, now, rnd)
	}
	return json.Marshal(s)
}

// remove takes a car off the road. The last one left wins.
func (s *lifeState) remove(player string, now time.Time, rnd *rand.Rand) {
	i := indexOf(s.Players, player)
	if i < 0 {
		return
	}
	wasUp := i == s.Turn
	s.event("left", player)
	delete(s.Cars, player)
	delete(s.Idle, player)
	s.Players = slices.Delete(s.Players, i, i+1)
	if i <= s.Turn {
		s.Turn--
	}
	if len(s.Players) == 1 {
		s.Over, s.Winner, s.Reason = true, s.Players[0], ReasonLeft
		s.Turn, s.Ask, s.Options = 0, "", nil
		return
	}
	if wasUp {
		s.Turn = (s.Turn + len(s.Players)) % len(s.Players)
		s.next(now, rnd)
	}
}

func (lifeRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[lifeState](raw)
	if err != nil {
		return nil, err
	}
	v := lifeView{Players: s.Players, Road: lifeRoad, Ask: s.Ask, Options: []lifeCard{}, Event: s.Event}
	for _, p := range s.Players {
		v.Cars = append(v.Cars, lifeCarView{UserID: p, lifeCar: *s.Cars[p]})
	}
	if !s.Over && s.up() == viewer {
		if s.Ask != "" {
			v.Options = s.Options
		}
		v.CanSpin = s.Ask == ""
		v.CanRepay = s.canRepay()
	}
	return v, nil
}

func (lifeRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[lifeState](raw)
	if err != nil {
		return Status{}, err
	}
	if s.Over {
		// Everyone had a turn, or it is not a result.
		return Status{Over: true, Winner: s.Winner, Reason: s.Reason, Players: s.Dealt, Played: s.Turns >= len(s.Dealt)}, nil
	}
	return Status{Turn: s.up(), Started: s.TurnStart, Deadline: s.TurnStart.Add(lifeTurn)}, nil
}
