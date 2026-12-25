package engine

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"strings"
	"time"
)

const (
	c4Cols = 7
	c4Rows = 6
	c4Turn = 30 * time.Second
)

type connect4Rules struct{}

type connect4State struct {
	duel
	// Board is 42 cells from the top left, '.', '0' or '1'.
	Board string `json:"board"`
	Last  int    `json:"last"`
	Line  []int  `json:"line,omitempty"`
}

type connect4View struct {
	duelView
	Board string `json:"board"`
	Last  int    `json:"last"`
	Line  []int  `json:"line,omitempty"`
	// Columns the viewer may drop into now.
	Legal []int `json:"legal"`
}

func (connect4Rules) ID() string        { return GameConnect4 }
func (connect4Rules) Seats() (int, int) { return 2, 2 }

func (connect4Rules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	d, err := newDuel(players, c4Turn, true, now, rnd)
	if err != nil {
		return nil, err
	}
	return json.Marshal(connect4State{duel: d, Board: strings.Repeat(".", c4Cols*c4Rows), Last: -1})
}

type connect4Request struct {
	moveKind
	Col *int `json:"col"`
}

func (m connect4Request) what() string {
	if m.Col == nil {
		return m.Type
	}
	return fmt.Sprint(m.Type, *m.Col)
}

func (connect4Rules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[connect4State](raw)
	if err != nil {
		return false
	}
	m, err := decode[connect4Request](move)
	return err == nil && s.repeated(player, m.Ply, m.what())
}

func (connect4Rules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[connect4State](raw)
	if err != nil {
		return nil, err
	}
	m, err := decode[connect4Request](move)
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
	if m.Type == "resign" {
		s.finish(1-side, ReasonResign)
		return json.Marshal(s)
	}
	if s.late(m.Ply) {
		return nil, ErrStale
	}
	if side != s.Turn {
		return nil, ErrNotYourTurn
	}
	if m.Type != "drop" || m.Col == nil || *m.Col < 0 || *m.Col >= c4Cols {
		return nil, ErrIllegalMove
	}
	cell := c4Landing(s.Board, *m.Col)
	if cell < 0 {
		return nil, ErrIllegalMove
	}
	b := []byte(s.Board)
	b[cell] = byte('0' + side)
	s.Board, s.Last = string(b), cell
	s.Done[side] = cardDone{Ply: s.Plies, What: m.what()}
	s.spend(now)
	if line := c4Line(s.Board, cell); line != nil {
		s.Line = line
		s.finish(side, ReasonWin)
	} else if !strings.Contains(s.Board, ".") {
		s.finish(-1, ReasonBoardFull)
	}
	return json.Marshal(s)
}

// c4Landing is the lowest free cell of a column, -1 when it is full.
func c4Landing(board string, col int) int {
	for row := c4Rows - 1; row >= 0; row-- {
		if board[row*c4Cols+col] == '.' {
			return row*c4Cols + col
		}
	}
	return -1
}

// c4Line is the four or more in a row through a cell, nil when there is none.
func c4Line(board string, cell int) []int {
	mark := board[cell]
	r0, c0 := cell/c4Cols, cell%c4Cols
	for _, d := range [4][2]int{{0, 1}, {1, 0}, {1, 1}, {1, -1}} {
		line := []int{cell}
		for _, sign := range [2]int{1, -1} {
			r, c := r0+d[0]*sign, c0+d[1]*sign
			for r >= 0 && r < c4Rows && c >= 0 && c < c4Cols && board[r*c4Cols+c] == mark {
				line = append(line, r*c4Cols+c)
				r, c = r+d[0]*sign, c+d[1]*sign
			}
		}
		if len(line) >= 4 {
			return line
		}
	}
	return nil
}

func (connect4Rules) Timeout(raw json.RawMessage, _ time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[connect4State](raw)
	if err != nil {
		return nil, err
	}
	if !s.Over {
		s.finish(1-s.Turn, ReasonTime)
	}
	return json.Marshal(s)
}

func (connect4Rules) Leave(raw json.RawMessage, player string, _ time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[connect4State](raw)
	if err != nil {
		return nil, err
	}
	s.leave(player)
	return json.Marshal(s)
}

func (connect4Rules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[connect4State](raw)
	if err != nil {
		return nil, err
	}
	v := connect4View{duelView: s.view(viewer), Board: s.Board, Last: s.Last, Line: s.Line, Legal: []int{}}
	if !s.Over && v.Side == s.Turn {
		for c := range c4Cols {
			if c4Landing(s.Board, c) >= 0 {
				v.Legal = append(v.Legal, c)
			}
		}
	}
	return v, nil
}

func (connect4Rules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[connect4State](raw)
	if err != nil {
		return Status{}, err
	}
	return s.status(), nil
}
