package engine

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"
	"time"
)

// Draughts on 64 squares with the international federation's rules, the ones
// played in Brazil and close to how it is played in Portuguese-speaking
// Africa: men move forward and capture both ways, kings fly, capturing is
// compulsory and the line that takes the most pieces must be the one played.

const (
	checkersBank = 8 * time.Minute
	// Forty moves with neither a capture nor a man moving is a draw.
	checkersQuiet = 40
)

type checkersRules struct{}

type checkersState struct {
	duel
	// Board is 64 cells from a8, row by row: '.', 'w', 'W', 'b', 'B'.
	// Capitals are kings. White moves first, up the board.
	Board string `json:"board"`
	// LastPath is the squares of the last move, in order.
	LastPath []int `json:"last_path,omitempty"`
	// LastTaken is where the pieces it captured stood.
	LastTaken []int `json:"last_taken,omitempty"`
	Quiet     int   `json:"quiet"`
}

type checkersMove struct {
	Path  []int `json:"path"`
	Taken []int `json:"taken,omitempty"`
}

type checkersView struct {
	duelView
	Board     string         `json:"board"`
	LastPath  []int          `json:"last_path"`
	LastTaken []int          `json:"last_taken"`
	Legal     []checkersMove `json:"legal"`
}

func (checkersRules) ID() string        { return GameCheckers }
func (checkersRules) Seats() (int, int) { return 2, 2 }

func (checkersRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	d, err := newDuel(players, checkersBank, false, now, rnd)
	if err != nil {
		return nil, err
	}
	b := []byte(strings.Repeat(".", 64))
	for sq := range 64 {
		if !darkSquare(sq) {
			continue
		}
		switch row := sq / 8; {
		case row < 3:
			b[sq] = 'b'
		case row > 4:
			b[sq] = 'w'
		}
	}
	return json.Marshal(checkersState{duel: d, Board: string(b)})
}

// a1 is dark, and only dark squares are played on.
func darkSquare(sq int) bool { return (sq/8+sq%8)%2 == 1 }

func checkersSide(piece byte) int {
	switch piece {
	case 'w', 'W':
		return 0
	case 'b', 'B':
		return 1
	}
	return -1
}

var diagonals = [4][2]int{{-1, -1}, {-1, 1}, {1, -1}, {1, 1}}

func onBoard(r, c int) bool { return r >= 0 && r < 8 && c >= 0 && c < 8 }

// checkersLegal lists the moves of a side: only captures when there is one,
// and only those that take the most.
func checkersLegal(board string, side int) []checkersMove {
	b := []byte(board)
	var captures, quiet []checkersMove
	most := 0
	for sq := range 64 {
		if checkersSide(b[sq]) != side {
			continue
		}
		for _, m := range capturesFrom(b, sq, side) {
			most = max(most, len(m.Taken))
			captures = append(captures, m)
		}
		if most == 0 {
			quiet = append(quiet, quietFrom(b, sq, side)...)
		}
	}
	if most == 0 {
		return quiet
	}
	return slices.DeleteFunc(captures, func(m checkersMove) bool { return len(m.Taken) < most })
}

func quietFrom(b []byte, sq, side int) []checkersMove {
	king := b[sq] == 'W' || b[sq] == 'B'
	var out []checkersMove
	for _, d := range diagonals {
		forward := (side == 0 && d[0] < 0) || (side == 1 && d[0] > 0)
		if !king && !forward {
			continue
		}
		for r, c := sq/8+d[0], sq%8+d[1]; onBoard(r, c) && b[r*8+c] == '.'; r, c = r+d[0], c+d[1] {
			out = append(out, checkersMove{Path: []int{sq, r*8 + c}})
			if !king {
				break
			}
		}
	}
	return out
}

// capturesFrom walks every capturing line of one piece. A piece taken stays on
// the board until the move ends and cannot be jumped twice, which is the rule
// that decides some positions; it is marked 'x' meanwhile.
func capturesFrom(board []byte, from, side int) []checkersMove {
	b := slices.Clone(board)
	king := b[from] == 'W' || b[from] == 'B'
	b[from] = '.'
	var out []checkersMove
	var walk func(sq int, path, taken []int)
	walk = func(sq int, path, taken []int) {
		extended := false
		for _, d := range diagonals {
			r, c := sq/8+d[0], sq%8+d[1]
			if king {
				for onBoard(r, c) && b[r*8+c] == '.' {
					r, c = r+d[0], c+d[1]
				}
			}
			if !onBoard(r, c) || checkersSide(b[r*8+c]) != 1-side {
				continue
			}
			victim := r*8 + c
			piece := b[victim]
			for lr, lc := r+d[0], c+d[1]; onBoard(lr, lc) && b[lr*8+lc] == '.'; lr, lc = lr+d[0], lc+d[1] {
				extended = true
				b[victim] = 'x'
				walk(lr*8+lc, append(slices.Clone(path), lr*8+lc), append(slices.Clone(taken), victim))
				b[victim] = piece
				if !king {
					break
				}
			}
		}
		if !extended && len(taken) > 0 {
			out = append(out, checkersMove{Path: path, Taken: taken})
		}
	}
	walk(from, []int{from}, nil)
	return out
}

type checkersRequest struct {
	moveKind
	Path []int `json:"path"`
}

func (m checkersRequest) what() string { return fmt.Sprint(m.Type, m.Path) }

func (checkersRules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[checkersState](raw)
	if err != nil {
		return false
	}
	m, err := decode[checkersRequest](move)
	return err == nil && s.repeated(player, m.Ply, m.what())
}

func (checkersRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[checkersState](raw)
	if err != nil {
		return nil, err
	}
	m, err := decode[checkersRequest](move)
	if err != nil {
		return nil, ErrIllegalMove
	}
	side := s.side(player)
	if s.Over {
		return nil, ErrOver
	}
	if side < 0 {
		return nil, ErrNotYourTurn
	}
	if done, err := s.common(side, m.Type); done {
		if err != nil {
			return nil, err
		}
		return json.Marshal(s)
	}
	if s.late(m.Ply) {
		return nil, ErrStale
	}
	if side != s.Turn {
		return nil, ErrNotYourTurn
	}
	if m.Type != "move" {
		return nil, ErrIllegalMove
	}
	i := slices.IndexFunc(checkersLegal(s.Board, side), func(l checkersMove) bool { return slices.Equal(l.Path, m.Path) })
	if i < 0 {
		return nil, ErrIllegalMove
	}
	chosen := checkersLegal(s.Board, side)[i]

	b := []byte(s.Board)
	from, to := chosen.Path[0], chosen.Path[len(chosen.Path)-1]
	piece := b[from]
	b[from] = '.'
	for _, t := range chosen.Taken {
		b[t] = '.'
	}
	man := piece == 'w' || piece == 'b'
	// Crowned only when the move ends on the last row, not when it passes it.
	if man && ((side == 0 && to/8 == 0) || (side == 1 && to/8 == 7)) {
		piece -= 'a' - 'A'
	}
	b[to] = piece
	s.Board, s.LastPath, s.LastTaken = string(b), chosen.Path, chosen.Taken
	if man || len(chosen.Taken) > 0 {
		s.Quiet = 0
	} else {
		s.Quiet++
	}
	if s.DrawBy == 1-side {
		s.DrawBy = -1 // playing on is declining
	}
	s.Done[side] = cardDone{Ply: s.Plies, What: m.what()}
	s.spend(now)
	switch {
	case !hasPieces(s.Board, s.Turn):
		s.finish(side, ReasonWin)
	case len(checkersLegal(s.Board, s.Turn)) == 0:
		s.finish(side, ReasonNoMoves)
	case s.Quiet >= checkersQuiet:
		s.finish(-1, ReasonNoProgress)
	}
	return json.Marshal(s)
}

func hasPieces(board string, side int) bool {
	for i := range len(board) {
		if checkersSide(board[i]) == side {
			return true
		}
	}
	return false
}

func (checkersRules) Timeout(raw json.RawMessage, _ time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[checkersState](raw)
	if err != nil {
		return nil, err
	}
	if !s.Over {
		s.finish(1-s.Turn, ReasonTime)
	}
	return json.Marshal(s)
}

func (checkersRules) Leave(raw json.RawMessage, player string, _ time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[checkersState](raw)
	if err != nil {
		return nil, err
	}
	s.leave(player)
	return json.Marshal(s)
}

func (checkersRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[checkersState](raw)
	if err != nil {
		return nil, err
	}
	v := checkersView{duelView: s.view(viewer), Board: s.Board, LastPath: s.LastPath, LastTaken: s.LastTaken, Legal: []checkersMove{}}
	if v.LastPath == nil {
		v.LastPath = []int{}
	}
	if v.LastTaken == nil {
		v.LastTaken = []int{}
	}
	if !s.Over && v.Side == s.Turn {
		v.Legal = checkersLegal(s.Board, s.Turn)
	}
	return v, nil
}

func (checkersRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[checkersState](raw)
	if err != nil {
		return Status{}, err
	}
	return s.status(), nil
}
