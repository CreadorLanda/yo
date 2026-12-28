package engine

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"slices"
	"time"
)

// Não te irrites, as it is played in Angola: the board of Ludo, three pieces
// each and two dice. It has rules of its own, so it shares with Ludo only the
// shape of the board: where a colour comes out, the stars and the way in.
//
//   - Each die is played by itself, both with one piece or each with another.
//   - A pair throws two dice again, and a single six throws one, without limit.
//   - A piece comes out with a six on one die. The first six of a person takes
//     out two, or one when somebody has ever got to where they come out.
//   - Whoever lands on others sends them back and goes 20 with a piece of their
//     choice. Whoever gets a piece in goes 10. What no piece can go is lost.
//   - Nobody passes a move they can make, and nobody has to take a piece.
type irritesRules struct{}

const (
	irritesTurn   = 20 * time.Second
	irritesPieces = 3
	irritesKill   = 20
	irritesIn     = 10
)

// irritesMove is a move there is to make.
type irritesMove struct {
	Piece int `json:"piece"`
	// N is the die, or the squares of the bonus.
	N    int `json:"n"`
	From int `json:"from"`
	To   int `json:"to"`
	// Also is the second piece that comes out with the first six.
	Also *int `json:"also,omitempty"`
	// Sent is whom it sends back to base.
	Sent []ludoSent `json:"sent,omitempty"`
}

// irritesStep is a move that was made.
type irritesStep struct {
	irritesMove
	Bonus bool `json:"bonus,omitempty"`
}

// irritesEvent is what just happened, whole and in its order.
type irritesEvent struct {
	Seq int `json:"seq"`
	// Kind is start, roll, move or left.
	Kind string `json:"kind"`
	By   string `json:"by,omitempty"`
	// Dice is what fell, in a roll.
	Dice  []int         `json:"dice,omitempty"`
	Steps []irritesStep `json:"steps,omitempty"`
	// Lost is each bonus that no piece could go.
	Lost []int `json:"lost,omitempty"`
	// Again is how many dice the same person throws now.
	Again int `json:"again,omitempty"`
	// Auto: their time ran out and the table did it for them.
	Auto bool `json:"auto,omitempty"`
}

type irritesState struct {
	// Players in the order they play, and Pieces the squares of each.
	Players []string  `json:"players"`
	Pieces  [][]int   `json:"pieces"`
	Phase   ludoPhase `json:"phase"`
	Up      string    `json:"up"`
	// Throw is how many dice are thrown next. Dice is what fell last, and Left
	// what of it is still to be played.
	Throw int   `json:"throw"`
	Dice  []int `json:"dice,omitempty"`
	Left  []int `json:"left,omitempty"`
	// Bonus is played before the dice that are left, the first one first.
	Bonus []int `json:"bonus,omitempty"`
	// Again is how many dice are thrown once this is played.
	Again int `json:"again"`
	// Came is who has already had their first six. Walk: it was a double one,
	// and the second is for a piece that has just come out.
	Came []bool `json:"came"`
	Walk bool   `json:"walk,omitempty"`
	// Reached is who has had a piece of somebody else on the square where they
	// come out, or past it, at any moment.
	Reached []bool `json:"reached"`
	// The rest is as in Ludo.
	Out       []string            `json:"out"`
	Gone      []string            `json:"gone"`
	Threw     []string            `json:"threw,omitempty"`
	Idle      map[string]int      `json:"idle"`
	Ply       int                 `json:"ply"`
	Done      map[string]cardDone `json:"done,omitempty"`
	TurnStart time.Time           `json:"turn_start"`
	Event     irritesEvent        `json:"event"`
	Reason    string              `json:"reason,omitempty"`
}

type irritesView struct {
	// Seats in the order they play.
	Seats []ludoSeat `json:"seats"`
	Phase ludoPhase  `json:"phase"`
	Ply   int        `json:"ply"`
	Throw int        `json:"throw"`
	Dice  []int      `json:"dice"`
	Left  []int      `json:"left"`
	// Bonus is the one being played now, 0 when none is.
	Bonus int `json:"bonus"`
	// What this person may do now.
	CanRoll   bool          `json:"can_roll"`
	Moves     []irritesMove `json:"moves"`
	Event     irritesEvent  `json:"event"`
	Standings []string      `json:"standings,omitempty"`
}

type irritesRequest struct {
	Type  string `json:"type"`
	Piece *int   `json:"piece"`
	N     int    `json:"n"`
	Ply   *int   `json:"ply"`
}

func (m irritesRequest) what() string {
	if m.Piece == nil {
		return m.Type
	}
	return fmt.Sprintf("%s %d %d", m.Type, *m.Piece, m.N)
}

func (irritesRules) ID() string        { return GameIrrites }
func (irritesRules) Seats() (int, int) { return 2, 4 }

func (r irritesRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	lo, hi := r.Seats()
	if len(players) < lo || len(players) > hi || len(slices.Compact(slices.Sorted(slices.Values(players)))) != len(players) {
		return nil, ErrPlayers
	}
	s := irritesState{
		Players: players, Phase: ludoRoll, Up: players[rnd.IntN(len(players))], Throw: 2,
		Came: make([]bool, len(players)), Reached: make([]bool, len(players)),
		Idle: map[string]int{}, TurnStart: now, Event: irritesEvent{Seq: 1, Kind: "start"},
	}
	for range players {
		s.Pieces = append(s.Pieces, slices.Repeat([]int{ludoBase}, irritesPieces))
	}
	return json.Marshal(s)
}

// ── the board ───────────────────────────────────────────────────────────────

func (s *irritesState) color(seat int) int {
	if len(s.Players) == 2 {
		return seat * 2
	}
	return seat
}

// square is where on the lap a piece of this seat is, or -1 when it is not on it.
func (s *irritesState) square(seat, at int) int {
	if at < 0 || at > ludoLap {
		return -1
	}
	return (s.color(seat)*ludoQuarter + at) % ludoTrack
}

// standing is the pieces of the others on a square of the lap.
func (s *irritesState) standing(seat, square int) []ludoSent {
	var out []ludoSent
	for i, pieces := range s.Pieces {
		for n, at := range pieces {
			if i != seat && s.square(i, at) == square {
				out = append(out, ludoSent{By: s.Players[i], Piece: n, From: at})
			}
		}
	}
	return out
}

// goes is what a piece does with this many squares, and whether it can.
func (s *irritesState) goes(seat, piece, n int, bonus bool) (irritesMove, bool) {
	at := s.Pieces[seat][piece]
	m := irritesMove{Piece: piece, N: n, From: at, To: at + n}
	if at == ludoBase {
		if bonus || n != 6 || s.Walk {
			return m, false
		}
		m.To = 0
		if !s.Came[seat] && !s.Reached[seat] {
			for other, from := range s.Pieces[seat] {
				if other != piece && from == ludoBase {
					m.Also = &other
					break
				}
			}
		}
		// One of the others may stand here with one of mine, and no longer when
		// another of mine comes out.
		if slices.Contains(s.Pieces[seat], 0) {
			m.Sent = s.standing(seat, s.square(seat, 0))
		}
		return m, true
	}
	if at == ludoEnd || m.To > ludoEnd {
		return m, false
	}
	if sq := s.square(seat, m.To); sq >= 0 && !ludoShelter(sq) {
		m.Sent = s.standing(seat, sq)
	}
	return m, true
}

// moves is all there is to do now. Pieces on the same square are one choice.
func (s *irritesState) moves(seat int) []irritesMove {
	out := []irritesMove{}
	steps, bonus := s.Left, len(s.Bonus) > 0
	if bonus {
		steps = s.Bonus[:1]
	}
	for i, n := range steps {
		if slices.Contains(steps[:i], n) {
			continue
		}
		for piece := range s.Pieces[seat] {
			m, ok := s.goes(seat, piece, n, bonus)
			if ok && !slices.ContainsFunc(out, func(o irritesMove) bool { return o.N == n && o.From == m.From }) {
				out = append(out, m)
			}
		}
	}
	return out
}

// ── turns ───────────────────────────────────────────────────────────────────

func (s *irritesState) tell(e irritesEvent) {
	e.Seq = s.Event.Seq + 1
	s.Event = e
}

func (s *irritesState) happened(e irritesEvent, now time.Time) {
	s.Ply++
	s.TurnStart = now
	s.tell(e)
}

func (s *irritesState) active(p string) bool {
	return !slices.Contains(s.Out, p) && !slices.Contains(s.Gone, p)
}

func (s *irritesState) remaining() []string {
	return slices.DeleteFunc(slices.Clone(s.Players), func(p string) bool { return !s.active(p) })
}

// clear forgets what was still to be played.
func (s *irritesState) clear() {
	s.Left, s.Bonus, s.Again, s.Walk = nil, nil, 0, false
}

// pass gives both dice to the next person still playing.
func (s *irritesState) pass() {
	s.clear()
	s.Phase, s.Throw = ludoRoll, 2
	at := indexOf(s.Players, s.Up)
	for i := 1; i <= len(s.Players); i++ {
		if p := s.Players[(at+i)%len(s.Players)]; s.active(p) {
			s.Up = p
			return
		}
	}
}

func (s *irritesState) throw(rnd *rand.Rand, e *irritesEvent) {
	dice := make([]int, s.Throw)
	for i := range dice {
		dice[i] = rnd.IntN(6) + 1
	}
	s.fall(dice, e)
}

// fall is what these dice do.
func (s *irritesState) fall(dice []int, e *irritesEvent) {
	if !slices.Contains(s.Threw, s.Up) {
		s.Threw = append(s.Threw, s.Up)
	}
	s.Dice, s.Left, e.Dice = dice, slices.Clone(dice), dice
	switch {
	case len(dice) == 2 && dice[0] == dice[1]:
		s.Again = 2
	case slices.Contains(dice, 6):
		s.Again = 1
	default:
		s.Again = 0
	}
	s.settle(e)
}

// apply makes one move, with what it brings.
func (s *irritesState) apply(seat int, m irritesMove, e *irritesEvent) {
	bonus := len(s.Bonus) > 0
	if bonus {
		s.Bonus = s.Bonus[1:]
	} else {
		i := slices.Index(s.Left, m.N)
		s.Left = slices.Delete(slices.Clone(s.Left), i, i+1)
		s.Walk = false
	}
	s.Pieces[seat][m.Piece] = m.To
	for _, sent := range m.Sent {
		s.Pieces[indexOf(s.Players, sent.By)][sent.Piece] = ludoBase
	}
	if m.From == ludoBase {
		if m.Also != nil {
			s.Pieces[seat][*m.Also] = 0
			s.Walk = slices.Contains(s.Left, 6)
		}
		s.Came[seat] = true
	} else {
		for range m.Sent {
			s.Bonus = append(s.Bonus, irritesKill)
		}
		for i := range s.Players {
			if door := ((s.color(i)-s.color(seat))*ludoQuarter + ludoTrack) % ludoTrack; i != seat && m.From < door && door <= m.To {
				s.Reached[i] = true
			}
		}
	}
	if m.To == ludoEnd {
		s.Bonus = append(s.Bonus, irritesIn)
	}
	e.Steps = append(e.Steps, irritesStep{irritesMove: m, Bonus: bonus})
}

// same tells whether two dice that only one piece can play end in the same in
// either order, so that there is nothing to choose.
func (s *irritesState) same(seat int, moves []irritesMove) bool {
	if len(moves) != 2 || len(s.Left) != 2 || len(s.Bonus) > 0 || moves[0].Piece != moves[1].Piece || moves[0].From == ludoBase {
		return false
	}
	var ends [2]irritesState
	for i, m := range moves {
		c := *s
		c.Came, c.Reached = slices.Clone(s.Came), slices.Clone(s.Reached)
		c.Pieces = make([][]int, len(s.Pieces))
		for n, p := range s.Pieces {
			c.Pieces[n] = slices.Clone(p)
		}
		var e irritesEvent
		c.apply(seat, m, &e)
		next := c.moves(seat)
		if len(m.Sent) > 0 || len(next) != 1 || next[0].Piece != m.Piece {
			return false
		}
		c.apply(seat, next[0], &e)
		ends[i] = c
	}
	return slices.Equal(ends[0].Pieces[seat], ends[1].Pieces[seat])
}

// settle plays all that needs no choice, until somebody has to choose or throw.
func (s *irritesState) settle(e *irritesEvent) {
	seat := indexOf(s.Players, s.Up)
	for {
		if !slices.ContainsFunc(s.Pieces[seat], func(at int) bool { return at != ludoEnd }) {
			s.Out = append(s.Out, s.Up)
			if len(s.remaining()) == 1 {
				s.finish(ReasonWin)
				return
			}
			s.pass()
			return
		}
		moves := s.moves(seat)
		switch {
		case len(moves) == 1 || s.same(seat, moves):
			s.apply(seat, moves[0], e)
		case len(moves) > 1:
			s.Phase = ludoMove
			return
		case len(s.Bonus) > 0:
			e.Lost = append(e.Lost, s.Bonus[0])
			s.Bonus = s.Bonus[1:]
		case s.Again > 0:
			e.Again = s.Again
			s.clear()
			s.Phase, s.Throw = ludoRoll, e.Again
			return
		default:
			s.pass()
			return
		}
	}
}

func (s *irritesState) finish(reason string) {
	s.clear()
	s.Phase, s.Reason, s.Up = ludoOver, reason, ""
}

// standings is everyone, first to last: who finished, who was still playing,
// and who left, the first to go last of all.
func (s *irritesState) standings() []string {
	gone := slices.Clone(s.Gone)
	slices.Reverse(gone)
	return slices.Concat(s.Out, s.remaining(), gone)
}

func (irritesRules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[irritesState](raw)
	if err != nil {
		return false
	}
	mv, err := decode[irritesRequest](move)
	if err != nil || mv.Ply == nil {
		return false
	}
	done, ok := s.Done[player]
	return ok && done == cardDone{Ply: *mv.Ply, What: mv.what()}
}

func (irritesRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[irritesState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	mv, err := decode[irritesRequest](move)
	if err != nil {
		return nil, ErrIllegalMove
	}
	seat := indexOf(s.Players, player)
	e := irritesEvent{Kind: mv.Type, By: player}
	switch {
	case s.Phase == ludoOver:
		return nil, ErrOver
	case mv.Ply == nil || *mv.Ply != s.Ply:
		return nil, ErrStale
	case seat < 0 || s.Up != player:
		return nil, ErrNotYourTurn
	case s.Phase == ludoRoll && mv.Type == "roll":
		s.throw(rnd, &e)
	case s.Phase == ludoMove && mv.Type == "move" && mv.Piece != nil:
		moves := s.moves(seat)
		i := slices.IndexFunc(moves, func(m irritesMove) bool { return m.Piece == *mv.Piece && m.N == mv.N })
		if i < 0 {
			return nil, ErrIllegalMove
		}
		s.apply(seat, moves[i], &e)
		s.settle(&e)
	default:
		return nil, ErrIllegalMove
	}
	s.happened(e, now)
	s.Idle[player] = 0
	if s.Done == nil {
		s.Done = map[string]cardDone{}
	}
	s.Done[player] = cardDone{Ply: *mv.Ply, What: mv.what()}
	return json.Marshal(s)
}

// best is the move the table makes for someone who is late: one that sends
// another back, or gets home, or comes out, or else the one furthest on.
func (s *irritesState) best(seat int) irritesMove {
	good := func(m irritesMove) int {
		n := m.To + 1000*len(m.Sent)
		switch {
		case m.To == ludoEnd:
			n += 500
		case m.From == ludoBase:
			n += 200
		}
		return n
	}
	return slices.MaxFunc(s.moves(seat), func(a, b irritesMove) int { return good(a) - good(b) })
}

func (irritesRules) Timeout(raw json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[irritesState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	if s.Phase == ludoOver {
		return raw, nil
	}
	p := s.Up
	if s.Idle[p]++; s.Idle[p] > maxConsecutiveIdle {
		s.leave(p, now)
		return json.Marshal(s)
	}
	seat := indexOf(s.Players, p)
	e := irritesEvent{Kind: "move", By: p, Auto: true}
	if s.Phase == ludoRoll {
		e.Kind = "roll"
		s.throw(rnd, &e)
	}
	for s.Phase == ludoMove {
		s.apply(seat, s.best(seat), &e)
		s.settle(&e)
	}
	s.happened(e, now)
	return json.Marshal(s)
}

func (irritesRules) Leave(raw json.RawMessage, player string, now time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[irritesState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	if s.Phase == ludoOver || indexOf(s.Players, player) < 0 || !s.active(player) {
		return raw, nil
	}
	s.leave(player, now)
	return json.Marshal(s)
}

// leave takes someone out for good, and their pieces off the board.
func (s *irritesState) leave(p string, now time.Time) {
	seat := indexOf(s.Players, p)
	s.Pieces[seat] = slices.Repeat([]int{ludoBase}, irritesPieces)
	s.Gone = append(s.Gone, p)
	e := irritesEvent{Kind: "left", By: p}
	up := s.Up == p
	if !up {
		s.tell(e)
	} else {
		s.happened(e, now)
	}
	switch {
	case len(s.remaining()) == 1:
		s.finish(ReasonLeft)
	case up:
		s.pass()
	}
}

func (irritesRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[irritesState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	v := irritesView{Seats: []ludoSeat{}, Phase: s.Phase, Ply: s.Ply, Throw: s.Throw, Dice: append([]int{}, s.Dice...), Left: append([]int{}, s.Left...), Moves: []irritesMove{}, Event: s.Event}
	if len(s.Bonus) > 0 {
		v.Bonus = s.Bonus[0]
	}
	for i, p := range s.Players {
		v.Seats = append(v.Seats, ludoSeat{UserID: p, Color: s.color(i), Pieces: s.Pieces[i], Place: indexOf(s.Out, p) + 1, Gone: slices.Contains(s.Gone, p)})
	}
	switch mine := s.Up == viewer && viewer != ""; {
	case s.Phase == ludoOver:
		v.Standings = s.standings()
	case mine && s.Phase == ludoRoll:
		v.CanRoll = true
	case mine:
		v.Moves = s.moves(indexOf(s.Players, viewer))
	}
	return v, nil
}

func (irritesRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[irritesState](raw)
	if err != nil {
		return Status{}, fmt.Errorf("read game: %w", err)
	}
	if s.Phase == ludoOver {
		return Status{Over: true, Winner: s.standings()[0], Reason: s.Reason, Players: s.Players, Played: len(s.Threw) == len(s.Players)}, nil
	}
	return Status{Turn: s.Up, Started: s.TurnStart, Deadline: s.TurnStart.Add(irritesTurn)}, nil
}
