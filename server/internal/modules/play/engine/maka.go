package engine

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"slices"
	"time"
)

const (
	makaHand = 7
	makaTurn = 25 * time.Second
	// makaCall is saying it with one card left, as a move and as an event. Sent,
	// so it keeps the name it was released with, like the game's id.
	makaCall = GameMaka
)

type makaRules struct{}

// makaCard is one physical card. The id tells two equal cards apart, so a
// client can animate the one that was played.
type makaCard struct {
	ID int `json:"id"`
	// Color is r, y, g or b; empty for a wild card.
	Color string `json:"color,omitempty"`
	// Value is 0-9, skip, reverse, +2, wild or +4.
	Value string `json:"value"`
}

func (c makaCard) wild() bool { return c.Value == "wild" || c.Value == "+4" }

type makaState struct {
	Players []string `json:"players"`
	// Dealt is who started, in the order they sat: Players loses whoever leaves.
	Dealt []string `json:"dealt,omitempty"`
	// Hands is keyed by player. Never leaves the server whole.
	Hands map[string][]makaCard `json:"hands"`
	Deck  []makaCard            `json:"deck"`
	Pile  []makaCard            `json:"pile"`
	// Color is the one to follow, which a wild card sets.
	Color string `json:"color"`
	Turn  int    `json:"turn"`
	Dir   int    `json:"dir"`
	// Drew is the card just drawn by whoever is up. They may play it or pass.
	Drew *int `json:"drew,omitempty"`
	// Called is who said "one" and still holds it.
	Called map[string]bool `json:"called"`
	// Exposed went down to one card without saying it. Anyone may catch them
	// until the next player acts.
	Exposed string         `json:"exposed,omitempty"`
	Idle    map[string]int `json:"idle"`
	// Done is the last move each player made on their own turn, by the event
	// they had seen last.
	Done map[string]cardDone `json:"done,omitempty"`
	// Since is the event that brought the turn to whoever is up. It stays when
	// a card of theirs gives them the turn again.
	Since     int       `json:"since,omitempty"`
	TurnStart time.Time `json:"turn_start"`
	Over      bool      `json:"over"`
	Winner    string    `json:"winner,omitempty"`
	Reason    string    `json:"reason,omitempty"`
	// Event is the last thing that happened, for the clients to show.
	Event makaEvent `json:"event"`
}

type makaEvent struct {
	Seq    int       `json:"seq"`
	Kind   string    `json:"kind"` // deal, play, draw, pass, makaCall, catch, left
	By     string    `json:"by,omitempty"`
	Target string    `json:"target,omitempty"`
	Count  int       `json:"count,omitempty"`
	Card   *makaCard `json:"card,omitempty"`
	// Cards is all of them when equal ones went down together, Card the last.
	Cards []makaCard `json:"cards,omitempty"`
	Auto  bool       `json:"auto,omitempty"`
}

type makaSeat struct {
	UserID string `json:"user_id"`
	Cards  int    `json:"cards"`
	Called bool   `json:"called"`
}

type makaView struct {
	Seats []makaSeat `json:"seats"`
	Hand  []makaCard `json:"hand"`
	// Playable is the ids in hand that may go down now.
	Playable []int `json:"playable"`
	// Sets: cards of one value may go down together. An app asks before it
	// offers it.
	Sets    bool `json:"sets"`
	CanDraw bool `json:"can_draw"`
	CanPass bool `json:"can_pass"`
	// CanCall: saying "one" would count now.
	CanCall  bool      `json:"can_call"`
	Exposed  string    `json:"exposed"`
	Top      makaCard  `json:"top"`
	Color    string    `json:"color"`
	Dir      int       `json:"dir"`
	DeckSize int       `json:"deck_size"`
	Drew     *int      `json:"drew,omitempty"`
	Event    makaEvent `json:"event"`
}

func (makaRules) ID() string        { return GameMaka }
func (makaRules) Seats() (int, int) { return 2, 4 }

// makaDeck is the 108 cards: one zero and two of everything else per colour,
// four of each wild.
func makaDeck() []makaCard {
	deck := make([]makaCard, 0, 108)
	add := func(color, value string) {
		deck = append(deck, makaCard{ID: len(deck) + 1, Color: color, Value: value})
	}
	for _, color := range []string{"r", "y", "g", "b"} {
		add(color, "0")
		for _, v := range []string{"1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "+2"} {
			add(color, v)
			add(color, v)
		}
	}
	for range 4 {
		add("", "wild")
		add("", "+4")
	}
	return deck
}

func (makaRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	if len(players) < 2 || len(players) > 4 {
		return nil, ErrPlayers
	}
	s := makaState{
		Players: slices.Clone(players), Dealt: slices.Clone(players), Hands: map[string][]makaCard{}, Dir: 1,
		Called: map[string]bool{}, Idle: map[string]int{}, TurnStart: now,
		Deck: makaDeck(), Event: makaEvent{Seq: 1, Kind: "deal"},
	}
	rnd.Shuffle(len(s.Deck), func(i, j int) { s.Deck[i], s.Deck[j] = s.Deck[j], s.Deck[i] })
	for _, p := range s.Players {
		if _, dup := s.Hands[p]; dup {
			return nil, ErrPlayers
		}
		s.Hands[p] = slices.Clone(s.Deck[:makaHand])
		s.Deck = s.Deck[makaHand:]
	}
	// The first card up is a number, so nobody is hit before they play.
	i := slices.IndexFunc(s.Deck, func(c makaCard) bool { return len(c.Value) == 1 })
	s.Pile = []makaCard{s.Deck[i]}
	s.Color = s.Deck[i].Color
	s.Deck = slices.Delete(s.Deck, i, i+1)
	s.Turn = rnd.IntN(len(s.Players))
	return json.Marshal(s)
}

func (s *makaState) top() makaCard { return s.Pile[len(s.Pile)-1] }
func (s *makaState) up() string    { return s.Players[s.Turn] }

func (s *makaState) event(kind, by string) *makaEvent {
	s.Event = makaEvent{Seq: s.Event.Seq + 1, Kind: kind, By: by}
	return &s.Event
}

// playable is what a hand may put down. A +4 only when nothing in the hand
// follows the colour, as the printed rules say.
func (s *makaState) playable(player string) []int {
	out := []int{}
	hand := s.Hands[player]
	follows := slices.ContainsFunc(hand, func(c makaCard) bool { return c.Color == s.Color })
	for _, c := range hand {
		if s.Drew != nil && c.ID != *s.Drew {
			continue
		}
		if c.Value == "wild" || (c.Value == "+4" && !follows) ||
			(!c.wild() && (c.Color == s.Color || c.Value == s.top().Value)) {
			out = append(out, c.ID)
		}
	}
	return out
}

// draw moves n cards from the deck to a hand. When the deck runs out, the pile
// under the top card is shuffled back in. It can draw fewer than n when every
// card is in someone's hand.
func (s *makaState) draw(player string, n int, rnd *rand.Rand) []makaCard {
	var got []makaCard
	for range n {
		if len(s.Deck) == 0 {
			s.Deck = slices.Clone(s.Pile[:len(s.Pile)-1])
			s.Pile = []makaCard{s.top()}
			rnd.Shuffle(len(s.Deck), func(i, j int) { s.Deck[i], s.Deck[j] = s.Deck[j], s.Deck[i] })
		}
		if len(s.Deck) == 0 {
			break
		}
		got = append(got, s.Deck[0])
		s.Deck = s.Deck[1:]
	}
	s.Hands[player] = append(s.Hands[player], got...)
	if len(got) > 0 {
		delete(s.Called, player)
		if s.Exposed == player {
			s.Exposed = ""
		}
	}
	return got
}

// seatAfter is the seat n places on in the direction of play.
func (s *makaState) seatAfter(n int) int {
	l := len(s.Players)
	return ((s.Turn+n*s.Dir)%l + l) % l
}

func (s *makaState) advance(n int, now time.Time) {
	before := s.Turn
	s.Turn = s.seatAfter(n)
	if s.Turn != before {
		s.Since = s.Event.Seq
	}
	s.Drew = nil
	s.TurnStart = now
}

// late: a move for a turn that is over, or one made on top of another that
// never got here.
func (s *makaState) late(ply *int) bool {
	return ply != nil && (*ply < s.Since || *ply > s.Event.Seq)
}

type makaRequest struct {
	moveKind
	Card int `json:"card"`
	// More goes down on top of Card, in this order: equal to it, of any colour.
	More   []int  `json:"more"`
	Color  string `json:"color"`
	Player string `json:"player"`
}

func (m makaRequest) what() string {
	said := fmt.Sprint(m.Type, " ", m.Card, " ", m.Color)
	if len(m.More) > 0 {
		said += fmt.Sprint(" ", m.More)
	}
	return said
}

// Repeated: saying it and catching someone twice changes nothing, so only the
// moves of a turn are remembered.
func (makaRules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[makaState](raw)
	if err != nil {
		return false
	}
	m, err := decode[makaRequest](move)
	if err != nil || m.Ply == nil {
		return false
	}
	done, ok := s.Done[player]
	return ok && done == cardDone{Ply: *m.Ply, What: m.what()}
}

func (makaRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[makaState](raw)
	if err != nil {
		return nil, err
	}
	m, err := decode[makaRequest](move)
	if err != nil {
		return nil, ErrIllegalMove
	}
	if s.Over {
		return nil, ErrOver
	}
	if indexOf(s.Players, player) < 0 {
		return nil, ErrNotYourTurn
	}

	// Saying "one" and catching someone are not turns: anyone, any time.
	switch m.Type {
	case makaCall:
		if !s.canCall(player) {
			return nil, ErrIllegalMove
		}
		s.Called[player] = true
		if s.Exposed == player {
			s.Exposed = ""
		}
		s.event(makaCall, player)
		return json.Marshal(s)
	case "catch":
		if s.Exposed == "" || s.Exposed == player || m.Player != s.Exposed {
			return nil, ErrIllegalMove
		}
		target := s.Exposed
		got := s.draw(target, 2, rnd)
		s.Exposed = ""
		ev := s.event("catch", player)
		ev.Target, ev.Count = target, len(got)
		return json.Marshal(s)
	}

	if s.up() != player {
		return nil, ErrNotYourTurn
	}
	if s.late(m.Ply) {
		return nil, ErrStale
	}
	switch m.Type {
	case "play":
		err = s.play(player, append([]int{m.Card}, m.More...), m.Color, now, rnd)
	case "draw":
		err = s.drawOne(player, now, rnd)
	case "pass":
		if s.Drew == nil {
			return nil, ErrIllegalMove
		}
		s.moved(player)
		s.event("pass", player)
		s.advance(1, now)
	default:
		err = ErrIllegalMove
	}
	if err != nil {
		return nil, err
	}
	s.Idle[player] = 0
	if m.Ply != nil {
		if s.Done == nil {
			s.Done = map[string]cardDone{}
		}
		s.Done[player] = cardDone{Ply: *m.Ply, What: m.what()}
	}
	return json.Marshal(s)
}

// moved closes the window for catching the previous player: the next one acted.
func (s *makaState) moved(player string) {
	if s.Exposed != player {
		s.Exposed = ""
	}
}

// canCall: with one card left, or when one move can leave one.
func (s *makaState) canCall(player string) bool {
	if s.Called[player] {
		return false
	}
	hand := s.Hands[player]
	if len(hand) == 1 {
		return true
	}
	if s.up() != player || len(hand) < 2 {
		return false
	}
	may := s.playable(player)
	return slices.ContainsFunc(hand, func(c makaCard) bool {
		if !slices.Contains(may, c.ID) {
			return false
		}
		equal := 1
		for _, o := range hand {
			if o.ID != c.ID && o.Value == c.Value && !c.wild() {
				equal++
			}
		}
		return len(hand)-equal <= 1
	})
}

// play puts down a card, or several of one value: the first has to follow, the
// last says the colour, and what they do adds up.
func (s *makaState) play(player string, ids []int, color string, now time.Time, rnd *rand.Rand) error {
	if !slices.Contains(s.playable(player), ids[0]) {
		return ErrIllegalMove
	}
	hand := slices.Clone(s.Hands[player])
	var cards []makaCard
	for _, id := range ids {
		i := slices.IndexFunc(hand, func(c makaCard) bool { return c.ID == id })
		if i < 0 || (len(cards) > 0 && (hand[i].wild() || hand[i].Value != cards[0].Value)) {
			return ErrIllegalMove
		}
		cards = append(cards, hand[i])
		hand = slices.Delete(hand, i, i+1)
	}
	card, many := cards[len(cards)-1], len(cards)
	if card.wild() {
		if indexOf([]string{"r", "y", "g", "b"}, color) < 0 {
			return ErrIllegalMove
		}
		s.Color = color
	} else {
		s.Color = card.Color
	}
	s.moved(player)
	s.Hands[player] = hand
	s.Pile = append(s.Pile, cards...)
	ev := s.event("play", player)
	ev.Card = &card
	if many > 1 {
		ev.Cards = cards
	}

	left := len(hand)
	if left == 0 {
		s.Over, s.Winner, s.Reason, s.Drew = true, player, ReasonWin, nil
		return nil
	}
	if left == 1 && !s.Called[player] {
		s.Exposed = player
	}
	if left > 1 {
		delete(s.Called, player)
	}

	skip := 1
	switch card.Value {
	case "skip":
		// One person for each, and at the most everybody else.
		skip = 1 + min(many, len(s.Players)-1)
		ev.Target = s.Players[s.seatAfter(1)]
	case "reverse":
		if many%2 == 1 {
			s.Dir = -s.Dir
		}
		// With two people, turning around gives the turn back.
		if len(s.Players) == 2 {
			skip = 2
			ev.Target = s.Players[s.seatAfter(1)]
		}
	case "+2", "+4":
		n := 2 * many
		if card.Value == "+4" {
			n = 4
		}
		ev.Target = s.Players[s.seatAfter(1)]
		ev.Count = len(s.draw(ev.Target, n, rnd))
		skip = 2
	}
	s.advance(skip, now)
	return nil
}

// drawOne takes a card. One that can be played may be, at once; otherwise the
// turn passes by itself.
func (s *makaState) drawOne(player string, now time.Time, rnd *rand.Rand) error {
	if s.Drew != nil {
		return ErrIllegalMove
	}
	s.moved(player)
	got := s.draw(player, 1, rnd)
	ev := s.event("draw", player)
	ev.Count = len(got)
	if len(got) == 1 {
		s.Drew = &got[0].ID
		if len(s.playable(player)) > 0 {
			return nil
		}
	}
	s.advance(1, now)
	return nil
}

// Timeout draws and passes for whoever is up. Someone away for several turns
// in a row is taken out, so the others can go on.
func (r makaRules) Timeout(raw json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[makaState](raw)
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
		if s.Over {
			s.Reason = ReasonTime
		}
		return json.Marshal(s)
	}
	s.moved(player)
	kind, count := "pass", 0
	if s.Drew == nil {
		kind, count = "draw", len(s.draw(player, 1, rnd))
	}
	ev := s.event(kind, player)
	ev.Count, ev.Auto = count, true
	s.advance(1, now)
	return json.Marshal(s)
}

func (makaRules) Leave(raw json.RawMessage, player string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[makaState](raw)
	if err != nil {
		return nil, err
	}
	if !s.Over {
		s.remove(player, now, rnd)
	}
	return json.Marshal(s)
}

// remove takes a player out: their cards go under the deck, and the last one
// left wins.
func (s *makaState) remove(player string, now time.Time, rnd *rand.Rand) {
	i := indexOf(s.Players, player)
	if i < 0 {
		return
	}
	wasUp := i == s.Turn
	s.Deck = append(s.Deck, s.Hands[player]...)
	rnd.Shuffle(len(s.Deck), func(a, b int) { s.Deck[a], s.Deck[b] = s.Deck[b], s.Deck[a] })
	delete(s.Hands, player)
	delete(s.Called, player)
	delete(s.Idle, player)
	if s.Exposed == player {
		s.Exposed = ""
	}
	s.event("left", player)
	next := s.up()
	if wasUp {
		next = s.Players[s.seatAfter(1)]
	}
	s.Players = slices.Delete(s.Players, i, i+1)
	if len(s.Players) == 1 {
		s.Over, s.Winner, s.Reason, s.Drew = true, s.Players[0], ReasonLeft, nil
		s.Turn = 0
		return
	}
	s.Turn = indexOf(s.Players, next)
	if wasUp {
		s.Drew = nil
		s.TurnStart = now
		s.Since = s.Event.Seq
	}
}

func (makaRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[makaState](raw)
	if err != nil {
		return nil, err
	}
	v := makaView{
		Seats: make([]makaSeat, 0, len(s.Players)), Hand: []makaCard{}, Playable: []int{}, Sets: true,
		Exposed: s.Exposed, Top: s.top(), Color: s.Color, Dir: s.Dir,
		DeckSize: len(s.Deck), Event: s.Event,
	}
	for _, p := range s.Players {
		v.Seats = append(v.Seats, makaSeat{UserID: p, Cards: len(s.Hands[p]), Called: s.Called[p]})
	}
	hand, playing := s.Hands[viewer]
	if !playing {
		return v, nil
	}
	v.Hand = hand
	if s.Over {
		return v, nil
	}
	v.CanCall = s.canCall(viewer)
	if s.up() == viewer {
		v.Playable = s.playable(viewer)
		v.Drew = s.Drew
		v.CanDraw = s.Drew == nil
		v.CanPass = s.Drew != nil
	}
	return v, nil
}

func (makaRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[makaState](raw)
	if err != nil {
		return Status{}, err
	}
	if s.Over {
		dealt := s.Dealt
		if len(dealt) == 0 {
			// Dealt by a server from before the ranking.
			dealt = s.Players
		}
		// The deal is the first event; after it, one for each of them.
		return Status{Over: true, Winner: s.Winner, Reason: s.Reason, Players: dealt, Played: s.Event.Seq > len(dealt)}, nil
	}
	return Status{Turn: s.up(), Started: s.TurnStart, Deadline: s.TurnStart.Add(makaTurn)}, nil
}
