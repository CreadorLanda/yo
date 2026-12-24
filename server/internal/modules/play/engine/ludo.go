package engine

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"slices"
	"time"
)

// Ludo for two to four people, four pieces each: a six takes one out, the die
// says how far one goes, and the first to bring them all home wins. The rest
// play on for their places, until one is left. The table throws the die: a
// phone asks for it and is told what fell.
type ludoRules struct{}

const (
	ludoTurn = 20 * time.Second

	// Where a piece is, as steps from where its colour comes out: the base, 51
	// squares of the lap everyone shares, five of its own, and the end.
	ludoBase = -1
	ludoLap  = 50 // the last shared square
	ludoEnd  = 56
	// ludoTrack is the squares of the lap, and ludoQuarter what lies between
	// one colour's way out and the next.
	ludoTrack   = 52
	ludoQuarter = 13
	ludoStar    = 8
	// ludoSixes in a row and the turn is lost.
	ludoSixes = 3
)

type ludoPhase string

const (
	// ludoRoll: whoever is up throws. With one move only it is made at once.
	ludoRoll ludoPhase = "roll"
	// ludoMove: the die has fallen, and more than one piece can go.
	ludoMove ludoPhase = "move"
	ludoOver ludoPhase = "over"
)

type ludoOptions struct {
	// Short: two pieces each.
	Short bool `json:"short"`
	// Blocks: two pieces of a colour on a square let nobody else through.
	Blocks bool `json:"blocks"`
}

type ludoSent struct {
	By    string `json:"by"`
	Piece int    `json:"piece"`
	From  int    `json:"from"`
}

// ludoEvent is what just happened, whole: what fell, which piece went from
// where to where, and whom it sent back to base.
type ludoEvent struct {
	Seq int `json:"seq"`
	// Kind is start, roll, move or left. A roll says the move too when there
	// was only one.
	Kind  string     `json:"kind"`
	By    string     `json:"by,omitempty"`
	Die   int        `json:"die,omitempty"`
	Piece *int       `json:"piece,omitempty"`
	From  int        `json:"from"`
	To    int        `json:"to"`
	Sent  []ludoSent `json:"sent,omitempty"`
	// Again: the same person throws once more.
	Again bool `json:"again,omitempty"`
	// Lost: the third six in a row, which is not played.
	Lost bool `json:"lost,omitempty"`
	// Auto: their time ran out and the table did it for them.
	Auto bool `json:"auto,omitempty"`
}

type ludoState struct {
	// Players in the order they play, and Pieces the squares of each.
	Players []string    `json:"players"`
	Pieces  [][]int     `json:"pieces"`
	Options ludoOptions `json:"options"`
	Phase   ludoPhase   `json:"phase"`
	Up      string      `json:"up"`
	// Die is what fell, while the move is being chosen.
	Die   int `json:"die"`
	Sixes int `json:"sixes"`
	// Out is who has all of them home, in that order. Gone is who left.
	Out  []string `json:"out"`
	Gone []string `json:"gone"`
	// Threw is who has thrown at least once: a game counts once everyone has.
	Threw     []string            `json:"threw,omitempty"`
	Idle      map[string]int      `json:"idle"`
	Ply       int                 `json:"ply"`
	Done      map[string]cardDone `json:"done,omitempty"`
	TurnStart time.Time           `json:"turn_start"`
	Event     ludoEvent           `json:"event"`
	Reason    string              `json:"reason,omitempty"`
}

type ludoSeat struct {
	UserID string `json:"user_id"`
	// Color is which of the four corners is theirs, clockwise from 0.
	Color  int   `json:"color"`
	Pieces []int `json:"pieces"`
	// Place is the order they finished in, from 1. 0 while they play.
	Place int  `json:"place"`
	Gone  bool `json:"gone"`
}

type ludoView struct {
	// Seats in the order they play.
	Seats []ludoSeat `json:"seats"`
	Phase ludoPhase  `json:"phase"`
	Ply   int        `json:"ply"`
	Die   int        `json:"die,omitempty"`
	// What this person may do now.
	CanRoll bool      `json:"can_roll"`
	Movable []int     `json:"movable"`
	Blocks  bool      `json:"blocks"`
	Event   ludoEvent `json:"event"`
	// Standings is first to last, once there is a result.
	Standings []string `json:"standings,omitempty"`
}

type ludoMoveRequest struct {
	Type  string `json:"type"`
	Piece *int   `json:"piece"`
	Ply   *int   `json:"ply"`
}

func (m ludoMoveRequest) what() string {
	if m.Piece == nil {
		return m.Type
	}
	return fmt.Sprintf("%s %d", m.Type, *m.Piece)
}

func (ludoRules) ID() string        { return GameLudo }
func (ludoRules) Seats() (int, int) { return 2, 4 }

func (ludoRules) Options(raw json.RawMessage) (json.RawMessage, error) {
	o := ludoOptions{Blocks: true}
	if err := strict(raw, &o); err != nil {
		return nil, ErrOptions
	}
	return json.Marshal(o)
}

func (r ludoRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	return r.StartWith(players, nil, now, rnd)
}

func (r ludoRules) StartWith(players []string, options json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	lo, hi := r.Seats()
	if len(players) < lo || len(players) > hi || len(slices.Compact(slices.Sorted(slices.Values(players)))) != len(players) {
		return nil, ErrPlayers
	}
	options, err := r.Options(options)
	if err != nil {
		return nil, err
	}
	o, err := decode[ludoOptions](options)
	if err != nil {
		return nil, err
	}
	s := ludoState{
		Players: players, Options: o, Phase: ludoRoll, Up: players[rnd.IntN(len(players))],
		Idle: map[string]int{}, TurnStart: now, Event: ludoEvent{Seq: 1, Kind: "start"},
	}
	n := 4
	if o.Short {
		n = 2
	}
	for range players {
		s.Pieces = append(s.Pieces, slices.Repeat([]int{ludoBase}, n))
	}
	return json.Marshal(s)
}

// ── the board ───────────────────────────────────────────────────────────────

// color is the corner of a seat. Two people sit across from each other.
func (s *ludoState) color(seat int) int {
	if len(s.Players) == 2 {
		return seat * 2
	}
	return seat
}

// square is where on the lap a piece of this seat is, if it is on it.
func (s *ludoState) square(seat, at int) (int, bool) {
	if at < 0 || at > ludoLap {
		return 0, false
	}
	return (s.color(seat)*ludoQuarter + at) % ludoTrack, true
}

// ludoShelter: where each colour comes out, and the star after it. Any number
// of any colour stands there, and nobody is sent back from it.
func ludoShelter(square int) bool {
	q := square % ludoQuarter
	return q == 0 || q == ludoStar
}

// standing is the pieces of the others on a square of the lap.
func (s *ludoState) standing(seat, square int) []ludoSent {
	var out []ludoSent
	for i, pieces := range s.Pieces {
		if i == seat {
			continue
		}
		for n, at := range pieces {
			if sq, ok := s.square(i, at); ok && sq == square {
				out = append(out, ludoSent{By: s.Players[i], Piece: n, From: at})
			}
		}
	}
	return out
}

// goes is where a piece ends with this throw, and whether it can go at all.
func (s *ludoState) goes(seat, at, die int) (int, bool) {
	switch {
	case at == ludoBase:
		return 0, die == 6
	case at+die > ludoEnd:
		return 0, false
	}
	if s.Options.Blocks {
		// Whoever stands together on an open square belongs to one colour.
		for step := at + 1; step <= at+die; step++ {
			if sq, ok := s.square(seat, step); ok && !ludoShelter(sq) && len(s.standing(seat, sq)) > 1 {
				return 0, false
			}
		}
	}
	return at + die, true
}

// choices is the pieces that can go. Those on the same square are one choice.
func (s *ludoState) choices(seat, die int) []int {
	out, from := []int{}, []int{}
	for n, at := range s.Pieces[seat] {
		if _, ok := s.goes(seat, at, die); ok && at != ludoEnd && !slices.Contains(from, at) {
			out, from = append(out, n), append(from, at)
		}
	}
	return out
}

// ── turns ───────────────────────────────────────────────────────────────────

func (s *ludoState) happened(e ludoEvent, now time.Time) {
	s.Ply++
	s.TurnStart = now
	s.tell(e)
}

func (s *ludoState) tell(e ludoEvent) {
	e.Seq = s.Event.Seq + 1
	s.Event = e
}

func (s *ludoState) active(p string) bool {
	return !slices.Contains(s.Out, p) && !slices.Contains(s.Gone, p)
}

func (s *ludoState) remaining() []string {
	return slices.DeleteFunc(slices.Clone(s.Players), func(p string) bool { return !s.active(p) })
}

// pass gives the die to the next person still playing.
func (s *ludoState) pass() {
	s.Phase, s.Die, s.Sixes = ludoRoll, 0, 0
	at := indexOf(s.Players, s.Up)
	for i := 1; i <= len(s.Players); i++ {
		if p := s.Players[(at+i)%len(s.Players)]; s.active(p) {
			s.Up = p
			return
		}
	}
}

// throw rolls for whoever is up. It moves the piece when only one can go, and
// passes the turn when none can.
func (s *ludoState) throw(rnd *rand.Rand, e ludoEvent) ludoEvent {
	seat := indexOf(s.Players, s.Up)
	if !slices.Contains(s.Threw, s.Up) {
		s.Threw = append(s.Threw, s.Up)
	}
	e.Die = rnd.IntN(6) + 1
	if e.Die == 6 {
		if s.Sixes++; s.Sixes == ludoSixes {
			e.Lost = true
			s.pass()
			return e
		}
	} else {
		s.Sixes = 0
	}
	switch can := s.choices(seat, e.Die); len(can) {
	case 0:
		if e.Again = e.Die == 6; !e.Again {
			s.pass()
		}
	case 1:
		return s.advance(can[0], e)
	default:
		s.Phase, s.Die = ludoMove, e.Die
	}
	return e
}

// advance takes a piece as far as the die says, with all that follows from it.
func (s *ludoState) advance(piece int, e ludoEvent) ludoEvent {
	seat := indexOf(s.Players, s.Up)
	from := s.Pieces[seat][piece]
	to, _ := s.goes(seat, from, e.Die)
	s.Pieces[seat][piece] = to
	e.Piece, e.From, e.To = &piece, from, to
	if sq, ok := s.square(seat, to); ok && !ludoShelter(sq) {
		e.Sent = s.standing(seat, sq)
		for _, sent := range e.Sent {
			s.Pieces[indexOf(s.Players, sent.By)][sent.Piece] = ludoBase
		}
	}
	s.Phase, s.Die = ludoRoll, 0
	if !slices.ContainsFunc(s.Pieces[seat], func(at int) bool { return at != ludoEnd }) {
		s.Out = append(s.Out, s.Up)
		if len(s.remaining()) == 1 {
			s.finish(ReasonWin)
			return e
		}
		s.pass()
		return e
	}
	if e.Again = e.Die == 6 || len(e.Sent) > 0 || to == ludoEnd; !e.Again {
		s.pass()
	}
	return e
}

func (s *ludoState) finish(reason string) {
	s.Phase, s.Reason, s.Up, s.Die = ludoOver, reason, "", 0
}

// standings is everyone, first to last: who finished, who was still playing,
// and who left, the first to go last of all.
func (s *ludoState) standings() []string {
	gone := slices.Clone(s.Gone)
	slices.Reverse(gone)
	return slices.Concat(s.Out, s.remaining(), gone)
}

func (ludoRules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[ludoState](raw)
	if err != nil {
		return false
	}
	mv, err := decode[ludoMoveRequest](move)
	if err != nil || mv.Ply == nil {
		return false
	}
	done, ok := s.Done[player]
	return ok && done == cardDone{Ply: *mv.Ply, What: mv.what()}
}

func (ludoRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[ludoState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	mv, err := decode[ludoMoveRequest](move)
	if err != nil {
		return nil, ErrIllegalMove
	}
	seat := indexOf(s.Players, player)
	var e ludoEvent
	switch {
	case s.Phase == ludoOver:
		return nil, ErrOver
	case mv.Ply == nil || *mv.Ply != s.Ply:
		return nil, ErrStale
	case seat < 0 || s.Up != player:
		return nil, ErrNotYourTurn
	case s.Phase == ludoRoll && mv.Type == "roll":
		e = s.throw(rnd, ludoEvent{Kind: "roll", By: player})
	case s.Phase == ludoMove && mv.Type == "move" && mv.Piece != nil && slices.Contains(s.choices(seat, s.Die), *mv.Piece):
		e = s.advance(*mv.Piece, ludoEvent{Kind: "move", By: player, Die: s.Die})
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

// best is the piece the table moves for someone who is late: one that sends
// another back, or gets home, or comes out, or else the one furthest on.
func (s *ludoState) best(seat, die int) int {
	good := func(piece int) int {
		from := s.Pieces[seat][piece]
		to, _ := s.goes(seat, from, die)
		n := to
		if sq, ok := s.square(seat, to); ok && !ludoShelter(sq) {
			n += 1000 * len(s.standing(seat, sq))
		}
		switch {
		case to == ludoEnd:
			n += 500
		case from == ludoBase:
			n += 200
		}
		return n
	}
	return slices.MaxFunc(s.choices(seat, die), func(a, b int) int { return good(a) - good(b) })
}

func (ludoRules) Timeout(raw json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	s, err := decode[ludoState](raw)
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
	e := ludoEvent{Kind: "move", By: p, Die: s.Die, Auto: true}
	if s.Phase == ludoRoll {
		e.Kind = "roll"
		e = s.throw(rnd, e)
	}
	if s.Phase == ludoMove {
		e = s.advance(s.best(seat, s.Die), e)
	}
	s.happened(e, now)
	return json.Marshal(s)
}

func (ludoRules) Leave(raw json.RawMessage, player string, now time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[ludoState](raw)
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
func (s *ludoState) leave(p string, now time.Time) {
	seat := indexOf(s.Players, p)
	s.Pieces[seat] = slices.Repeat([]int{ludoBase}, len(s.Pieces[seat]))
	s.Gone = append(s.Gone, p)
	e := ludoEvent{Kind: "left", By: p}
	if s.Up != p {
		s.tell(e)
	} else {
		s.happened(e, now)
	}
	switch {
	case len(s.remaining()) == 1:
		s.finish(ReasonLeft)
	case s.Up == p:
		s.pass()
	}
}

func (ludoRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[ludoState](raw)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	v := ludoView{Seats: []ludoSeat{}, Phase: s.Phase, Ply: s.Ply, Die: s.Die, Movable: []int{}, Blocks: s.Options.Blocks, Event: s.Event}
	for i, p := range s.Players {
		v.Seats = append(v.Seats, ludoSeat{UserID: p, Color: s.color(i), Pieces: s.Pieces[i], Place: indexOf(s.Out, p) + 1, Gone: slices.Contains(s.Gone, p)})
	}
	switch mine := s.Up == viewer && viewer != ""; {
	case s.Phase == ludoOver:
		v.Standings = s.standings()
	case mine && s.Phase == ludoRoll:
		v.CanRoll = true
	case mine:
		v.Movable = s.choices(indexOf(s.Players, viewer), s.Die)
	}
	return v, nil
}

func (ludoRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[ludoState](raw)
	if err != nil {
		return Status{}, fmt.Errorf("read game: %w", err)
	}
	if s.Phase == ludoOver {
		return Status{Over: true, Winner: s.standings()[0], Reason: s.Reason, Players: s.Players, Played: len(s.Threw) == len(s.Players)}, nil
	}
	return Status{Turn: s.Up, Started: s.TurnStart, Deadline: s.TurnStart.Add(ludoTurn)}, nil
}
