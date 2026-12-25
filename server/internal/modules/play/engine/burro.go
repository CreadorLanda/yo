package engine

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"slices"
	"time"
)

// Burro, as it is played in Angola: fifty-two cards, six each. Whoever leads
// a trick picks the suit with their card, the others must follow it, and
// someone who cannot draws until they can, or takes the cards on the table when
// there is none to be drawn. The highest card takes the trick and leads the next
// one. People go out as their hands empty; the last one holding cards is the
// Burro. No card does anything special.
//
// Play goes round to the right, so Players[i+1] sits to the right of
// Players[i].
type burroRules struct{}

const (
	burroHand    = 6
	burroHandMin = 3
	// Six people with eight cards each still leave a stock to draw from.
	burroHandMax = 8
	burroTurn    = 25 * time.Second
)

func (burroRules) ID() string        { return GameBurro }
func (burroRules) Seats() (int, int) { return 2, 6 }

// burroPhase is where a game is. Every state of the table is one of these:
//
//	lead    whoever is up opens a trick with any card             → follow, over
//	follow  whoever is up follows the suit, drawing if they must  → follow, lead, give, over
//	give    whoever is up took the trick with their last card
//	        ("dê mão") and says which neighbour leads             → lead
//	over    one person is left with cards
//
// Somebody leaving can move any of the first three to lead, follow or over.
type burroPhase string

const (
	burroLead   burroPhase = "lead"
	burroFollow burroPhase = "follow"
	burroGive   burroPhase = "give"
	burroOver   burroPhase = "over"
)

// burroMoves is what whoever is up may do in each phase.
var burroMoves = map[burroPhase][]string{
	burroLead:   {"play"},
	burroFollow: {"play", "draw"},
	burroGive:   {"give"},
}

type burroState struct {
	Players []string          `json:"players"`
	Hands   map[string][]card `json:"hands"`
	// Stock is drawn from the front. Discard is the cards of past tricks.
	Stock   []card `json:"stock"`
	Discard []card `json:"discard"`
	// Spent: somebody has had to take the table, and past tricks are not drawn
	// again. Were they always to come back, many games would never end.
	Spent bool       `json:"spent,omitempty"`
	Trick []played   `json:"trick"`
	Last  *takenBy   `json:"last,omitempty"`
	Suit  string     `json:"suit,omitempty"`
	Phase burroPhase `json:"phase"`
	Up    string     `json:"up"`
	// Out is who ran out of cards, in that order. Gone is who left with cards.
	Out  []string `json:"out"`
	Gone []string `json:"gone"`
	// Absent is everyone who left, those who were already out included.
	Absent map[string]bool `json:"absent,omitempty"`
	Idle   map[string]int  `json:"idle"`
	// Ply counts the turns taken. A move says which one it is for, so one that
	// comes twice, or too late, is known for what it is.
	Ply       int                 `json:"ply"`
	Done      map[string]cardDone `json:"done,omitempty"`
	TurnStart time.Time           `json:"turn_start"`
	Event     burroEvent          `json:"event"`
	Over      bool                `json:"over"`
	Burro     string              `json:"burro,omitempty"`
	Winner    string              `json:"winner,omitempty"`
	Reason    string              `json:"reason,omitempty"`
}

// burroEvent is what just happened, for everyone: it never says what was drawn.
type burroEvent struct {
	Seq int `json:"seq"`
	// Kind is deal, play, draw, take, give or left. Take is a draw that found
	// nothing, and ended with the cards of the trick.
	Kind   string `json:"kind"`
	By     string `json:"by,omitempty"`
	Target string `json:"target,omitempty"`
	Card   *card  `json:"card,omitempty"`
	// Count is how many cards were drawn, also on the way to a card played late
	// or to taking the table. Those of the table are not in it.
	Count int `json:"count,omitempty"`
	// Shuffled: the cards of past tricks went back to the stock.
	Shuffled bool `json:"shuffled,omitempty"`
	// Auto: their time ran out and the table did it for them.
	Auto bool `json:"auto,omitempty"`
}

type burroSeat struct {
	UserID string `json:"user_id"`
	Cards  int    `json:"cards"`
	// Place is the order they went out in, from 1. 0 while they play.
	Place int `json:"place"`
	// Gone: left with cards in hand.
	Gone bool `json:"gone"`
}

type burroView struct {
	// Players in playing order: each sits to the right of the one before.
	Seats []burroSeat `json:"seats"`
	Hand  []card      `json:"hand"`
	Phase burroPhase  `json:"phase"`
	Ply   int         `json:"ply"`
	// Suit is the one to follow, empty before a trick is opened.
	Suit      string   `json:"suit"`
	Trick     []played `json:"trick"`
	LastTrick *takenBy `json:"last_trick,omitempty"`
	Stock     int      `json:"stock"`
	Discard   int      `json:"discard"`
	// What this person may do now.
	Playable []int `json:"playable"`
	CanDraw  bool  `json:"can_draw"`
	// MustTake: there is nothing to draw, so drawing is taking the table. A
	// stock with none of the suit is not said to be one.
	MustTake bool `json:"must_take"`
	CanGive  bool `json:"can_give"`
	// Left and Right are who may be given the lead, while it is being given.
	Left  string     `json:"left,omitempty"`
	Right string     `json:"right,omitempty"`
	Event burroEvent `json:"event"`
	// Standings is first to last, once there is a result.
	Standings []string `json:"standings,omitempty"`
	Burro     string   `json:"burro,omitempty"`
}

type burroOptions struct {
	Hand int `json:"hand"`
}

// Options reads what a table chose, and fills in what it did not.
func (burroRules) Options(raw json.RawMessage) (json.RawMessage, error) {
	o := burroOptions{Hand: burroHand}
	if err := strict(raw, &o); err != nil || o.Hand < burroHandMin || o.Hand > burroHandMax {
		return nil, ErrOptions
	}
	return json.Marshal(o)
}

func (r burroRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	return r.StartWith(players, nil, now, rnd)
}

func (r burroRules) StartWith(players []string, options json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	lo, hi := r.Seats()
	if len(players) < lo || len(players) > hi || len(slices.Compact(slices.Sorted(slices.Values(players)))) != len(players) {
		return nil, ErrPlayers
	}
	options, err := r.Options(options)
	if err != nil {
		return nil, err
	}
	o, err := decode[burroOptions](options)
	if err != nil {
		return nil, err
	}
	deck := frenchDeck()
	shuffle(deck, rnd)
	s := burroState{
		Players: players, Hands: map[string][]card{}, Discard: []card{}, Trick: []played{}, Phase: burroLead,
		Up: players[rnd.IntN(len(players))], Idle: map[string]int{}, TurnStart: now, Event: burroEvent{Seq: 1, Kind: "deal"},
	}
	for _, p := range players {
		s.Hands[p], deck = slices.Clone(deck[:o.Hand]), deck[o.Hand:]
	}
	s.Stock = slices.Clone(deck)
	return json.Marshal(s)
}

func (r burroRules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[burroState](raw)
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

func (r burroRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[burroState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	mv, err := decode[cardMove](move)
	if err != nil {
		return nil, ErrIllegalMove
	}
	switch {
	case s.Over:
		return nil, ErrOver
	case mv.Ply == nil || *mv.Ply != s.Ply:
		return nil, ErrStale
	case s.Up != player:
		return nil, ErrNotYourTurn
	case !slices.Contains(burroMoves[s.Phase], mv.Type):
		return nil, ErrIllegalMove
	}
	event := burroEvent{Kind: mv.Type, By: player}
	switch mv.Type {
	case "play":
		c, rest, ok := take(s.Hands[player], mv.Card)
		if !ok || (s.Suit != "" && c.Suit != s.Suit) {
			return nil, ErrIllegalMove
		}
		s.Hands[player] = rest
		event.Card = &c
		s.happened(event, now)
		s.lay(player, c)
	case "draw":
		if len(ofSuit(s.Hands[player], s.Suit)) > 0 {
			return nil, ErrIllegalMove
		}
		var found bool
		if event.Count, event.Shuffled, found = s.draw(player, rnd); found {
			s.happened(event, now)
		} else {
			s.take(player, event, now)
		}
	case "give":
		to := map[string]string{"right": s.next(player, 1), "left": s.next(player, -1)}[mv.To]
		if to == "" {
			return nil, ErrIllegalMove
		}
		event.Target = to
		s.happened(event, now)
		s.lead(to)
	}
	s.Idle[player] = 0
	if s.Done == nil {
		s.Done = map[string]cardDone{}
	}
	s.Done[player] = cardDone{Ply: *mv.Ply, What: mv.what()}
	return json.Marshal(s)
}

// happened counts a turn and says what it was.
func (s *burroState) happened(e burroEvent, now time.Time) {
	s.Ply++
	s.TurnStart = now
	s.tell(e)
}

func (s *burroState) tell(e burroEvent) {
	e.Seq = s.Event.Seq + 1
	s.Event = e
}

func (s *burroState) active(p string) bool {
	return !slices.Contains(s.Out, p) && !slices.Contains(s.Gone, p)
}

func (s *burroState) remaining() []string {
	return slices.DeleteFunc(slices.Clone(s.Players), func(p string) bool { return !s.active(p) })
}

// next is the nearest person still playing to the right of someone (step 1),
// or to their left (step -1). Whoever is out, or left, is passed over.
func (s *burroState) next(from string, step int) string {
	n := len(s.Players)
	at := indexOf(s.Players, from)
	for i := 1; i < n; i++ {
		if p := s.Players[((at+step*i)%n+n)%n]; s.active(p) {
			return p
		}
	}
	return ""
}

func (s *burroState) lead(p string) {
	s.Phase, s.Up = burroLead, p
}

// lay puts a card that left a hand on the table.
func (s *burroState) lay(p string, c card) {
	if len(s.Trick) == 0 {
		s.Suit = c.Suit
	}
	s.Trick = append(s.Trick, played{By: p, Card: c})
	if len(s.Hands[p]) == 0 {
		s.Out = append(s.Out, p)
	}
	if left := s.remaining(); len(left) == 1 {
		s.Burro = left[0]
		s.finish(ReasonWin)
		return
	}
	s.follow(p)
}

// follow passes the turn on within a trick, and closes the trick when
// everyone has played.
func (s *burroState) follow(from string) {
	s.Phase = burroFollow
	at := indexOf(s.Players, from)
	for i := 1; i < len(s.Players); i++ {
		p := s.Players[(at+i)%len(s.Players)]
		if s.active(p) && !slices.ContainsFunc(s.Trick, func(t played) bool { return t.By == p }) {
			s.Up = p
			return
		}
	}
	s.close("")
}

// close ends a trick. Its cards are out of play, or in the hand of whoever had
// to take them; either way the highest one says who leads the next.
func (s *burroState) close(taker string) {
	best := s.Trick[0]
	for _, t := range s.Trick {
		if t.Card.Rank > best.Card.Rank {
			best = t
		}
		if taker == "" {
			s.Discard = append(s.Discard, t.Card)
		} else {
			s.Hands[taker] = append(s.Hands[taker], t.Card)
		}
	}
	s.Last = &takenBy{Cards: s.Trick, Winner: best.By, Seq: s.Event.Seq, Taker: taker}
	s.Trick, s.Suit = []played{}, ""
	switch {
	case s.active(best.By):
		s.lead(best.By)
	case slices.Contains(s.Out, best.By) && !s.Absent[best.By]:
		s.Phase, s.Up = burroGive, best.By
	default:
		// They are not at the table to say.
		s.lead(s.next(best.By, 1))
	}
}

// take gives the cards on the table to someone who has drawn all there was and
// still cannot follow: the others hold the rest of the suit. The trick ends there.
func (s *burroState) take(p string, event burroEvent, now time.Time) {
	event.Kind = "take"
	s.happened(event, now)
	s.Spent = true
	s.close(p)
}

// draw takes cards until one follows. The cards of past tricks go back to the
// stock when it runs out, until it is spent; the trick on the table never does.
func (s *burroState) draw(p string, rnd *rand.Rand) (count int, shuffled, found bool) {
	for {
		if len(s.Stock) == 0 {
			if s.dry() {
				return count, shuffled, false
			}
			s.Stock, s.Discard, shuffled = s.Discard, []card{}, true
			shuffle(s.Stock, rnd)
		}
		c := s.Stock[0]
		s.Stock = s.Stock[1:]
		s.Hands[p] = append(s.Hands[p], c)
		count++
		if c.Suit == s.Suit {
			return count, shuffled, true
		}
	}
}

// dry: there is no card to be drawn, and none to come back.
func (s *burroState) dry() bool {
	return len(s.Stock) == 0 && (s.Spent || len(s.Discard) == 0)
}

func (s *burroState) finish(reason string) {
	s.Over, s.Phase, s.Reason, s.Up = true, burroOver, reason, ""
	s.Winner = s.standings()[0]
}

// standings is everyone, first to last: who went out, in order, then who still
// has cards, then who left, the first to go last of all.
func (s *burroState) standings() []string {
	gone := slices.Clone(s.Gone)
	slices.Reverse(gone)
	return slices.Concat(s.Out, s.remaining(), gone)
}

// lowest is the card the table plays for someone who is late: the one that
// costs them the least.
func lowest(cards []card) card {
	return slices.MinFunc(cards, func(a, b card) int { return (a.Rank-b.Rank)*100 + a.ID - b.ID })
}

func (burroRules) Timeout(raw json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[burroState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	if s.Over {
		return raw, nil
	}
	p := s.Up
	s.Idle[p]++
	if s.Idle[p] > maxConsecutiveIdle {
		s.leave(p, now)
		return json.Marshal(s)
	}
	event := burroEvent{Kind: "play", By: p, Auto: true}
	if s.Phase == burroGive {
		event.Kind, event.Target = "give", s.next(p, 1)
		s.happened(event, now)
		s.lead(event.Target)
		return json.Marshal(s)
	}
	fits := ofSuit(s.Hands[p], s.Suit)
	if len(fits) == 0 {
		var found bool
		if event.Count, event.Shuffled, found = s.draw(p, rnd); !found {
			s.take(p, event, now)
			return json.Marshal(s)
		}
		fits = ofSuit(s.Hands[p], s.Suit)
	}
	c, rest, _ := take(s.Hands[p], lowest(fits).ID)
	s.Hands[p] = rest
	event.Card = &c
	s.happened(event, now)
	s.lay(p, c)
	return json.Marshal(s)
}

func (burroRules) Leave(raw json.RawMessage, player string, now time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[burroState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	if s.Over || indexOf(s.Players, player) < 0 || s.Absent[player] {
		return raw, nil
	}
	s.leave(player, now)
	return json.Marshal(s)
}

// leave takes someone out for good. A place already won stays theirs; cards
// still in hand go with those of past tricks, and come back as those do.
func (s *burroState) leave(p string, now time.Time) {
	if s.Absent == nil {
		s.Absent = map[string]bool{}
	}
	s.Absent[p] = true
	up := s.Up == p
	event := burroEvent{Kind: "left", By: p}
	if up {
		s.happened(event, now)
	} else {
		s.tell(event)
	}
	if slices.Contains(s.Out, p) {
		if up {
			s.lead(s.next(p, 1))
		}
		return
	}
	s.Discard = append(s.Discard, s.Hands[p]...)
	s.Hands[p] = []card{}
	s.Gone = append(s.Gone, p)
	switch {
	case len(s.remaining()) == 1:
		// The last one is left alone, not with the cards: no Burro.
		s.finish(ReasonLeft)
	case !up:
	case s.Phase == burroLead:
		s.lead(s.next(p, 1))
	default:
		s.follow(p)
	}
}

func (burroRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[burroState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	v := burroView{
		Seats: []burroSeat{}, Hand: s.Hands[viewer], Phase: s.Phase, Ply: s.Ply, Suit: s.Suit, Trick: s.Trick,
		LastTrick: s.Last, Stock: len(s.Stock), Discard: len(s.Discard), Playable: []int{}, Event: s.Event, Burro: s.Burro,
	}
	if v.Hand == nil {
		v.Hand = []card{}
	}
	for _, p := range s.Players {
		v.Seats = append(v.Seats, burroSeat{
			UserID: p, Cards: len(s.Hands[p]), Place: indexOf(s.Out, p) + 1, Gone: slices.Contains(s.Gone, p),
		})
	}
	mine := s.Up == viewer && viewer != ""
	switch s.Phase {
	case burroLead, burroFollow:
		if mine {
			v.Playable = cardIDs(ofSuit(v.Hand, s.Suit))
			v.CanDraw = len(v.Playable) == 0
			v.MustTake = v.CanDraw && s.dry()
		}
	case burroGive:
		v.CanGive = mine
		v.Left, v.Right = s.next(s.Up, -1), s.next(s.Up, 1)
	case burroOver:
		v.Standings = s.standings()
	}
	return v, nil
}

func (burroRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[burroState](raw)
	if err != nil {
		return Status{}, fmt.Errorf("read game: %w", err)
	}
	if s.Over {
		// Everyone had a turn.
		return Status{Over: true, Winner: s.Winner, Reason: s.Reason, Players: s.Players, Played: s.Ply >= len(s.Players)}, nil
	}
	return Status{Turn: s.Up, Started: s.TurnStart, Deadline: s.TurnStart.Add(burroTurn)}, nil
}

// strict reads options over their defaults, and refuses any it does not know.
func strict(raw json.RawMessage, into any) error {
	if len(raw) == 0 {
		return nil
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	return d.Decode(into)
}
