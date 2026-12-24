package engine

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"slices"
	"time"
)

// Sueca, as it is played in Angola and in Portugal: four people in two pairs,
// each across from their partner, forty cards, ten each. Following suit is
// compulsory, so the table takes no card that does not; there is nothing to
// catch anyone at. A match is won by the first pair to four games.
const (
	suecaTurn = 30 * time.Second
	// suecaAway is how long the table waits for someone who is not there. Long
	// enough for the others to see the card.
	suecaAway = 1200 * time.Millisecond
	// suecaPause is how long the count of a hand stays before the next one.
	suecaPause = 15 * time.Second
	suecaGames = 4
	suecaShort = 2
)

type suecaPhase string

const (
	suecaPlay suecaPhase = "play"
	// suecaCount: a hand has ended and its count is in sight.
	suecaCount suecaPhase = "count"
	// suecaWait: someone is missing. The match stands until there are four.
	suecaWait suecaPhase = "wait"
	suecaOver suecaPhase = "over"
)

type suecaRules struct{}

func (suecaRules) ID() string        { return GameSueca }
func (suecaRules) Seats() (int, int) { return 4, 4 }

// suecaOrder is the ranks from the weakest to the strongest. The seven is the
// manilha.
var suecaOrder = []int{2, 3, 4, 5, 6, queen, jack, king, 7, ace}

func suecaWorth(c card) int { return slices.Index(suecaOrder, c.Rank) }

// suecaPoints is what a card counts for whoever takes it. The deck has 120.
func suecaPoints(c card) int {
	return map[int]int{ace: 11, 7: 10, king: 4, jack: 3, queen: 2}[c.Rank]
}

// suecaDeck is the forty cards: no eights, nines or tens.
func suecaDeck() []card {
	return slices.DeleteFunc(frenchDeck(), func(c card) bool { return suecaWorth(c) < 0 })
}

// suecaBeats says whether a card takes the trick from the one holding it.
func suecaBeats(c, best card, trump string) bool {
	if c.Suit == best.Suit {
		return suecaWorth(c) > suecaWorth(best)
	}
	return c.Suit == trump
}

func suecaTaker(trick []played, trump string) string {
	best := trick[0]
	for _, t := range trick[1:] {
		if suecaBeats(t.Card, best.Card, trump) {
			best = t
		}
	}
	return best.By
}

// suecaScore is who won a hand and how many games it is worth, before what a
// tie left behind. Nobody wins at 60 to 60: the pair is -1.
func suecaScore(points, tricks [2]int) (pair, games int) {
	if points[0] == points[1] {
		return -1, 0
	}
	if points[1] > points[0] {
		pair = 1
	}
	switch {
	case tricks[pair] == 10:
		return pair, 4
	case points[pair] > 90:
		return pair, 2
	}
	return pair, 1
}

type suecaOptions struct {
	// Short: the match is to two games.
	Short bool `json:"short"`
	// Points: the count is in sight while the hand is played.
	Points bool `json:"points"`
}

type suecaEvent struct {
	Seq  int    `json:"seq"`
	Kind string `json:"kind"`
	By   string `json:"by,omitempty"`
	Card *card  `json:"card,omitempty"`
	// Auto: the table played, not the person.
	Auto bool `json:"auto,omitempty"`
}

// suecaShown is a hand that ended early: whoever led had only cards that
// nobody could beat.
type suecaShown struct {
	By    string `json:"by"`
	Cards []card `json:"cards"`
}

// suecaHand is how a hand ended.
type suecaHand struct {
	Points [2]int `json:"points"`
	Tricks [2]int `json:"tricks"`
	// Pair is who won it, -1 for nobody, and Games what it gave them.
	Pair  int         `json:"pair"`
	Games int         `json:"games"`
	Shown *suecaShown `json:"shown,omitempty"`
}

type suecaState struct {
	// Players in playing order: each sits to the right of the one before.
	// Whoever is two seats on is their partner, so a pair is a seat's parity.
	Players   []string          `json:"players"`
	Options   suecaOptions      `json:"options"`
	Hands     map[string][]card `json:"hands"`
	Phase     suecaPhase        `json:"phase"`
	Dealer    string            `json:"dealer"`
	Up        string            `json:"up"`
	Trump     string            `json:"trump"`
	TrumpCard card              `json:"trump_card"`
	Trick     []played          `json:"trick"`
	Last      *takenBy          `json:"last,omitempty"`
	Points    [2]int            `json:"points"`
	Tricks    [2]int            `json:"tricks"`
	Games     [2]int            `json:"games"`
	// Stake is 1, and one more for each tie since the last hand somebody won.
	Stake  int            `json:"stake"`
	Result *suecaHand     `json:"result,omitempty"`
	Played []suecaHand    `json:"played"`
	Idle   map[string]int `json:"idle"`
	// Away is whom the table plays for.
	Away      map[string]bool     `json:"away"`
	Ply       int                 `json:"ply"`
	TurnStart time.Time           `json:"turn_start"`
	Event     suecaEvent          `json:"event"`
	Done      map[string]cardDone `json:"done,omitempty"`
}

type suecaSeat struct {
	UserID string `json:"user_id"`
	Cards  int    `json:"cards"`
	Away   bool   `json:"away"`
}

type suecaView struct {
	Seats     []suecaSeat `json:"seats"`
	Hand      []card      `json:"hand"`
	Phase     suecaPhase  `json:"phase"`
	Ply       int         `json:"ply"`
	Dealer    string      `json:"dealer"`
	Trump     string      `json:"trump"`
	TrumpCard card        `json:"trump_card"`
	Trick     []played    `json:"trick"`
	LastTrick *takenBy    `json:"last_trick,omitempty"`
	// What this person may do now.
	Playable []int `json:"playable"`
	CanNext  bool  `json:"can_next"`
	// CanBack: the table is playing for them, and they may take their cards.
	CanBack bool `json:"can_back"`
	// Points of the hand by pair, absent while the table hides them.
	Points *[2]int `json:"points,omitempty"`
	Tricks [2]int  `json:"tricks"`
	Games  [2]int  `json:"games"`
	Target int     `json:"target"`
	Stake  int     `json:"stake"`
	// Result is the hand that has just ended, and Played all of them.
	Result *suecaHand  `json:"result,omitempty"`
	Played []suecaHand `json:"played"`
	Event  suecaEvent  `json:"event"`
}

func (suecaRules) Options(raw json.RawMessage) (json.RawMessage, error) {
	o := suecaOptions{Points: true}
	if err := strict(raw, &o); err != nil {
		return nil, ErrOptions
	}
	return json.Marshal(o)
}

func (r suecaRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	return r.StartWith(players, nil, now, rnd)
}

func (r suecaRules) StartWith(players []string, options json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	if len(slices.Compact(slices.Sorted(slices.Values(players)))) != 4 || len(players) != 4 {
		return nil, ErrPlayers
	}
	options, err := r.Options(options)
	if err != nil {
		return nil, err
	}
	o, err := decode[suecaOptions](options)
	if err != nil {
		return nil, err
	}
	s := suecaState{Players: players, Options: o, Stake: 1, Played: []suecaHand{}}
	s.deal(rnd.IntN(4), now, rnd)
	return json.Marshal(s)
}

// deal gives a new hand. The last card is the dealer's own and turns up as
// trumps; whoever sits to their right opens.
func (s *suecaState) deal(dealer int, now time.Time, rnd *rand.Rand) {
	deck := suecaDeck()
	shuffle(deck, rnd)
	s.Dealer, s.Up = s.Players[dealer], s.Players[(dealer+1)%4]
	s.TrumpCard = deck[39]
	s.Trump = s.TrumpCard.Suit
	s.Hands = map[string][]card{}
	for i := range 4 {
		s.Hands[s.Players[(dealer+1+i)%4]] = slices.Clone(deck[i*10 : i*10+10])
	}
	s.Phase, s.Trick, s.Last, s.Result = suecaPlay, []played{}, nil, nil
	s.Points, s.Tricks = [2]int{}, [2]int{}
	s.Idle, s.Away = map[string]int{}, map[string]bool{}
	s.happened(suecaEvent{Kind: "deal", By: s.Dealer}, now)
}

// happened counts a turn and says what it was.
func (s *suecaState) happened(e suecaEvent, now time.Time) {
	if s.Event.Seq > 0 {
		s.Ply++
	}
	s.TurnStart = now
	s.tell(e)
}

func (s *suecaState) tell(e suecaEvent) {
	e.Seq = s.Event.Seq + 1
	s.Event = e
}

func (s *suecaState) target() int {
	if s.Options.Short {
		return suecaShort
	}
	return suecaGames
}

// playable is the cards of someone's hand they may put down now.
func (s *suecaState) playable(p string) []card {
	if len(s.Trick) > 0 {
		if follows := ofSuit(s.Hands[p], s.Trick[0].Card.Suit); len(follows) > 0 {
			return follows
		}
	}
	return s.Hands[p]
}

func (r suecaRules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[suecaState](raw)
	if err != nil {
		return false
	}
	mv, err := decode[cardMove](move)
	if err != nil || mv.Ply == nil {
		return false
	}
	done, ok := s.Done[player]
	return ok && done == cardDone{Ply: *mv.Ply, What: mv.what()}
}

func (r suecaRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	mv, err := decode[cardMove](move)
	if err != nil {
		return nil, ErrIllegalMove
	}
	if mv.Type == "back" {
		return r.Back(raw, player, now)
	}
	seat := indexOf(s.Players, player)
	switch {
	case s.Phase == suecaOver:
		return nil, ErrOver
	case mv.Ply == nil || *mv.Ply != s.Ply:
		return nil, ErrStale
	case seat < 0 || (s.Phase == suecaPlay && s.Up != player):
		return nil, ErrNotYourTurn
	case s.Phase == suecaCount && mv.Type == "next":
		// Asking for the next hand is being here for it.
		s.Idle[player] = 0
		delete(s.Away, player)
		s.next(now, rnd)
	case s.Phase == suecaPlay && mv.Type == "play":
		c, _, ok := take(s.playable(player), mv.Card)
		if !ok {
			return nil, ErrIllegalMove
		}
		s.Idle[player] = 0
		delete(s.Away, player)
		s.lay(player, c, false, now)
	default:
		return nil, ErrIllegalMove
	}
	if s.Done == nil {
		s.Done = map[string]cardDone{}
	}
	s.Done[player] = cardDone{Ply: *mv.Ply, What: mv.what()}
	return json.Marshal(s)
}

// lay puts a card on the table and passes the turn, closing the trick with the
// fourth.
func (s *suecaState) lay(p string, c card, auto bool, now time.Time) {
	_, s.Hands[p], _ = take(s.Hands[p], c.ID)
	s.Trick = append(s.Trick, played{By: p, Card: c})
	s.happened(suecaEvent{Kind: "play", By: p, Card: &c, Auto: auto}, now)
	if len(s.Trick) < 4 {
		s.Up = s.Players[(indexOf(s.Players, p)+1)%4]
		return
	}
	s.Up = suecaTaker(s.Trick, s.Trump)
	pair := indexOf(s.Players, s.Up) % 2
	for _, t := range s.Trick {
		s.Points[pair] += suecaPoints(t.Card)
	}
	s.Tricks[pair]++
	s.Last = &takenBy{Cards: s.Trick, Winner: s.Up, Seq: s.Event.Seq}
	s.Trick = []played{}
	switch {
	case len(s.Hands[s.Up]) == 0:
		s.count(nil)
	case suecaUnbeatable(s):
		shown := &suecaShown{By: s.Up, Cards: s.Hands[s.Up]}
		s.Tricks[pair] += len(s.Hands[s.Up])
		for p, hand := range s.Hands {
			for _, c := range hand {
				s.Points[pair] += suecaPoints(c)
			}
			s.Hands[p] = []card{}
		}
		s.count(shown)
	}
}

// suecaUnbeatable: whoever leads takes every trick left, whatever anyone does,
// their partner included. Two cards at least: the last one is just played.
func suecaUnbeatable(s *suecaState) bool {
	mine := s.Hands[s.Up]
	if len(s.Trick) > 0 || len(mine) < 2 {
		return false
	}
	for p, hand := range s.Hands {
		if p == s.Up {
			continue
		}
		for _, theirs := range hand {
			if slices.ContainsFunc(mine, func(c card) bool { return suecaBeats(theirs, c, s.Trump) }) {
				return false
			}
		}
	}
	return true
}

// count ends a hand, and the match with it when a pair has enough games.
func (s *suecaState) count(shown *suecaShown) {
	pair, games := suecaScore(s.Points, s.Tricks)
	if pair < 0 {
		s.Stake++
	} else {
		games += s.Stake - 1
		s.Games[pair] += games
		s.Stake = 1
	}
	hand := suecaHand{Points: s.Points, Tricks: s.Tricks, Pair: pair, Games: games, Shown: shown}
	s.Result = &hand
	s.Played = append(s.Played, suecaHand{Points: s.Points, Tricks: s.Tricks, Pair: pair, Games: games})
	s.Phase, s.Up = suecaCount, ""
	if pair >= 0 && s.Games[pair] >= s.target() {
		s.Phase = suecaOver
	}
}

// next deals again, the dealer being whoever is to the right of the last one,
// unless someone is missing.
func (s *suecaState) next(now time.Time, rnd *rand.Rand) {
	if len(s.Away) > 0 {
		s.Phase = suecaWait
		s.happened(suecaEvent{Kind: "wait"}, now)
		return
	}
	s.deal((indexOf(s.Players, s.Dealer)+1)%4, now, rnd)
}

// suecaLeast is the card the table plays for someone: the one that gives the
// least away.
func suecaLeast(cards []card, trump string) card {
	cost := func(c card) int {
		n := suecaPoints(c)*10 + suecaWorth(c)
		if c.Suit == trump {
			n += 1000
		}
		return n
	}
	return slices.MinFunc(cards, func(a, b card) int { return (cost(a)-cost(b))*100 + a.ID - b.ID })
}

func (suecaRules) Timeout(raw json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	switch s.Phase {
	case suecaCount:
		s.next(now, rnd)
	case suecaPlay:
		p := s.Up
		if s.Idle[p]++; s.Idle[p] > maxConsecutiveIdle {
			s.Away[p] = true
		}
		s.lay(p, suecaLeast(s.playable(p), s.Trump), true, now)
	default:
		return raw, nil
	}
	return json.Marshal(s)
}

// Leave hands someone's cards to the table until the hand ends, or until they
// come back for them.
func (suecaRules) Leave(raw json.RawMessage, player string, now time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	if s.Phase == suecaOver || indexOf(s.Players, player) < 0 || s.Away[player] {
		return raw, nil
	}
	s.Away[player] = true
	if s.Up == player {
		s.TurnStart = now
	}
	s.tell(suecaEvent{Kind: "left", By: player})
	return json.Marshal(s)
}

// Back is someone taking their cards again.
func (suecaRules) Back(raw json.RawMessage, player string, now time.Time) (json.RawMessage, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	if s.Phase == suecaOver || !s.Away[player] {
		return raw, nil
	}
	delete(s.Away, player)
	s.Idle[player] = 0
	if s.Up == player {
		s.TurnStart = now
	}
	s.tell(suecaEvent{Kind: "back", By: player})
	return json.Marshal(s)
}

// Resume goes on with a match that waited, once there are four again. Whoever
// is still here keeps their seat; the empty ones go to the others in order,
// with the games their pair has.
func (suecaRules) Resume(raw json.RawMessage, people []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	if s.Phase != suecaWait {
		return nil, ErrIllegalMove
	}
	here := func(p string) bool { return !s.Away[p] && slices.Contains(people, p) }
	others := slices.DeleteFunc(slices.Clone(people), func(p string) bool { return s.Away[p] || slices.Contains(s.Players, p) })
	dealer := (indexOf(s.Players, s.Dealer) + 1) % 4
	for i, p := range s.Players {
		if here(p) {
			continue
		}
		if len(others) == 0 {
			return nil, ErrPlayers
		}
		s.Players[i], others = others[0], others[1:]
	}
	s.Done = nil
	s.deal(dealer, now, rnd)
	return json.Marshal(s)
}

func (suecaRules) Seated(raw json.RawMessage) ([]string, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	return s.Players, nil
}

func (suecaRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	v := suecaView{
		Seats: []suecaSeat{}, Hand: s.Hands[viewer], Phase: s.Phase, Ply: s.Ply, Dealer: s.Dealer,
		Trump: s.Trump, TrumpCard: s.TrumpCard, Trick: s.Trick, LastTrick: s.Last, Playable: []int{},
		Tricks: s.Tricks, Games: s.Games, Target: s.target(), Stake: s.Stake, Result: s.Result, Played: s.Played, Event: s.Event,
	}
	if v.Hand == nil {
		v.Hand = []card{}
	}
	for _, p := range s.Players {
		v.Seats = append(v.Seats, suecaSeat{UserID: p, Cards: len(s.Hands[p]), Away: s.Away[p]})
	}
	if s.Options.Points || s.Phase != suecaPlay {
		v.Points = &s.Points
	}
	if indexOf(s.Players, viewer) >= 0 {
		v.CanBack = s.Away[viewer] && s.Phase != suecaOver
		v.CanNext = s.Phase == suecaCount
		if s.Phase == suecaPlay && s.Up == viewer {
			v.Playable = cardIDs(s.playable(viewer))
		}
	}
	return v, nil
}

func (suecaRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[suecaState](raw)
	if err != nil {
		return Status{}, fmt.Errorf("read game: %w", err)
	}
	switch s.Phase {
	case suecaOver:
		pair := s.Result.Pair
		return Status{Over: true, Winner: s.Players[pair], Winners: []string{s.Players[pair], s.Players[pair+2]}, Reason: ReasonWin, Players: s.Players, Played: true}, nil
	case suecaWait:
		return Status{Paused: true}, nil
	case suecaCount:
		return Status{Started: s.TurnStart, Deadline: s.TurnStart.Add(suecaPause)}, nil
	}
	wait := suecaTurn
	if s.Away[s.Up] {
		wait = suecaAway
	}
	return Status{Turn: s.Up, Started: s.TurnStart, Deadline: s.TurnStart.Add(wait)}, nil
}
