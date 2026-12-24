// Package engine holds the rules of the games people play at a table.
//
// Pure: no database, no clock of its own, no network. The server keeps the
// state, asks the engine what a move does to it, and sends each person only
// what they may see. A client never decides anything; it draws the view and
// offers the moves the view lists.
package engine

import (
	"encoding/json"
	"errors"
	"math/rand/v2"
	"time"
)

var (
	// ErrNotYourTurn is a move by someone who is not up.
	ErrNotYourTurn = errors.New("not_your_turn")
	// ErrIllegalMove is a move the rules do not allow.
	ErrIllegalMove = errors.New("illegal_move")
	// ErrOver is a move in a game that has ended.
	ErrOver = errors.New("game_over")
	// ErrPlayers is starting with too few or too many people.
	ErrPlayers = errors.New("wrong_player_count")
	// ErrStale is a move for a turn that has passed.
	ErrStale = errors.New("stale_move")
	// ErrOptions is options a game does not have.
	ErrOptions = errors.New("bad_options")
	// ErrUnknownGame is a game id this server does not know.
	ErrUnknownGame = errors.New("unknown_game")
)

// Why a game ended.
const (
	ReasonWin        = "win"
	ReasonCheckmate  = "checkmate"
	ReasonStalemate  = "stalemate"
	ReasonTime       = "time"
	ReasonResign     = "resign"
	ReasonLeft       = "left"
	ReasonAgreed     = "agreed"
	ReasonRepetition = "repetition"
	ReasonFiftyMoves = "fifty_moves"
	ReasonMaterial   = "material"
	ReasonBoardFull  = "board_full"
	ReasonNoMoves    = "no_moves"
	ReasonNoProgress = "no_progress"
	// ReasonNoCard: whoever is up has no card to play and none can be found.
	ReasonNoCard       = "no_card"
	maxConsecutiveIdle = 2
)

// Status is what the table needs to know about a game without reading it.
type Status struct {
	// Turn is who has to move, empty when the game is over.
	Turn string
	// Deadline is when that person's time runs out.
	Deadline time.Time
	// Started is when that person's time began, so a client can draw how much
	// of it is gone.
	Started time.Time
	Over    bool
	// Winner is empty on a draw.
	Winner string
	// Winners is everyone who won, in a game that pairs win.
	Winners []string
	Reason  string
	// Paused: the match goes on once there are enough people again.
	Paused bool
	// Players is everyone who was dealt in, whoever left since included. Filled
	// once the game is over.
	Players []string
	// Played: it went on long enough for the result to mean something.
	Played bool
}

// Rules is one game. State is opaque JSON, so the table stores every game the
// same way.
type Rules interface {
	ID() string
	Seats() (min, max int)
	Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error)
	Move(state json.RawMessage, player string, move json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error)
	// Timeout is what happens when whoever is up runs out of time.
	Timeout(state json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error)
	// Leave takes a player out for good.
	Leave(state json.RawMessage, player string, now time.Time, rnd *rand.Rand) (json.RawMessage, error)
	// View is what this person may see. A spectator sees what is on the table.
	View(state json.RawMessage, viewer string) (any, error)
	Status(state json.RawMessage) (Status, error)
}

// Configurable is a game with options. A table keeps them from one game to the
// next.
type Configurable interface {
	Rules
	// Options reads what was asked for and returns all of them. Nothing asked
	// for is the usual game.
	Options(asked json.RawMessage) (json.RawMessage, error)
	StartWith(players []string, options json.RawMessage, now time.Time, rnd *rand.Rand) (json.RawMessage, error)
}

// Lasting is a game that outlives someone leaving it: the table plays for them,
// and their seat may be taken by another between hands.
type Lasting interface {
	Rules
	// Back is someone who had left taking their place again.
	Back(state json.RawMessage, player string, now time.Time) (json.RawMessage, error)
	// Resume goes on with a paused match with whoever is here now. ErrPlayers
	// when they are too few.
	Resume(state json.RawMessage, people []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error)
	// Seated is who plays, in the order they sit.
	Seated(state json.RawMessage) ([]string, error)
}

// Once is a game that knows a move it has already played, so a request that
// was sent twice counts once.
type Once interface {
	Repeated(state json.RawMessage, player string, move json.RawMessage) bool
}

// Game ids. They are stored and sent, so they never change. Maka's is the one
// it was released with: the apps people have know no other, and nobody sees it.
const (
	GameMaka     = "uno"
	GameChess    = "chess"
	GameCheckers = "checkers"
	GameConnect4 = "connect4"
	GameBurro    = "burro"
	GameSueca    = "sueca"
	GameLudo     = "ludo"
)

var all = []Rules{makaRules{}, burroRules{}, suecaRules{}, ludoRules{}, chessRules{}, checkersRules{}, connect4Rules{}}

// Released is the games every app people have can draw. One that does not know
// a game fails to show its table, so a new one is held back until the update
// has reached people (play.WithoutNewGames), and then goes in here.
var Released = []string{GameMaka, GameChess, GameCheckers, GameConnect4}

// All lists the games in the order the app shows them.
func All() []Rules { return all }

// Get finds a game by id.
func Get(id string) (Rules, error) {
	for _, r := range all {
		if r.ID() == id {
			return r, nil
		}
	}
	return nil, ErrUnknownGame
}

// decode reads a state or a move.
func decode[T any](raw json.RawMessage) (T, error) {
	var v T
	err := json.Unmarshal(raw, &v)
	return v, err
}

// moveKind is the part every move shares.
type moveKind struct {
	Type string `json:"type"`
	// Ply is the turn the move was made for. Older apps do not say it.
	Ply *int `json:"ply"`
}

func indexOf(list []string, v string) int {
	for i, s := range list {
		if s == v {
			return i
		}
	}
	return -1
}

// duel is what two-player board games share: who plays which side, whose turn
// it is, how long each has left, and how it ended.
type duel struct {
	// Players[0] moves first.
	Players [2]string `json:"players"`
	Turn    int       `json:"turn"`
	// BankMs is what each player has left, not counting the turn in progress.
	BankMs    [2]int64  `json:"bank_ms"`
	TurnStart time.Time `json:"turn_start"`
	// PerTurn games refill the bank on every move.
	PerTurnMs int64 `json:"per_turn_ms,omitempty"`
	// DrawBy is who is offering a draw, -1 when nobody is.
	DrawBy int    `json:"draw_by"`
	Over   bool   `json:"over"`
	Winner int    `json:"winner"` // -1 on a draw
	Reason string `json:"reason,omitempty"`
	Plies  int    `json:"plies"`
	// Done is the last move each side made.
	Done [2]cardDone `json:"done"`
}

func newDuel(players []string, bank time.Duration, perTurn bool, now time.Time, rnd *rand.Rand) (duel, error) {
	if len(players) != 2 || players[0] == players[1] {
		return duel{}, ErrPlayers
	}
	d := duel{Players: [2]string{players[0], players[1]}, TurnStart: now, DrawBy: -1, Winner: -1}
	// Who starts is drawn, not given to whoever opened the table.
	if rnd.IntN(2) == 1 {
		d.Players[0], d.Players[1] = d.Players[1], d.Players[0]
	}
	d.BankMs = [2]int64{bank.Milliseconds(), bank.Milliseconds()}
	if perTurn {
		d.PerTurnMs = bank.Milliseconds()
	}
	return d, nil
}

func (d *duel) side(player string) int {
	for i, p := range d.Players {
		if p == player {
			return i
		}
	}
	return -1
}

func (d *duel) finish(winner int, reason string) {
	d.Over, d.Winner, d.Reason, d.DrawBy = true, winner, reason, -1
}

// spend charges the turn to whoever just moved and passes it on.
func (d *duel) spend(now time.Time) {
	used := max(now.Sub(d.TurnStart).Milliseconds(), 0)
	d.BankMs[d.Turn] = max(d.BankMs[d.Turn]-used, 0)
	if d.PerTurnMs > 0 {
		d.BankMs[d.Turn] = d.PerTurnMs
	}
	d.Turn = 1 - d.Turn
	d.TurnStart = now
	d.Plies++
}

// repeated reports whether this side made this very move for that turn. A move
// that does not say its turn cannot be told from another.
func (d *duel) repeated(player string, ply *int, what string) bool {
	side := d.side(player)
	return side >= 0 && ply != nil && d.Done[side] == cardDone{Ply: *ply, What: what}
}

// late reports whether a move was made for a turn that has gone by.
func (d *duel) late(ply *int) bool { return ply != nil && *ply != d.Plies }

// common handles the moves that are not about the board. done says the move
// was one of them.
func (d *duel) common(side int, kind string) (done bool, err error) {
	switch kind {
	case "resign":
		d.finish(1-side, ReasonResign)
		return true, nil
	case "draw_offer":
		// Offering what the other person already offered is accepting it.
		if d.DrawBy == 1-side {
			d.finish(-1, ReasonAgreed)
		} else {
			d.DrawBy = side
		}
		return true, nil
	case "draw_accept":
		if d.DrawBy != 1-side {
			return true, ErrIllegalMove
		}
		d.finish(-1, ReasonAgreed)
		return true, nil
	case "draw_decline":
		if d.DrawBy != 1-side {
			return true, ErrIllegalMove
		}
		d.DrawBy = -1
		return true, nil
	}
	return false, nil
}

func (d *duel) leave(player string) {
	if side := d.side(player); side >= 0 && !d.Over {
		d.finish(1-side, ReasonLeft)
	}
}

func (d *duel) status() Status {
	if d.Over {
		s := Status{Over: true, Reason: d.Reason, Players: d.Players[:], Played: d.Plies >= 2}
		if d.Winner >= 0 {
			s.Winner = d.Players[d.Winner]
		}
		return s
	}
	return Status{
		Turn:     d.Players[d.Turn],
		Started:  d.TurnStart,
		Deadline: d.TurnStart.Add(time.Duration(d.BankMs[d.Turn]) * time.Millisecond),
	}
}

// duelView is the shared part of what both players see.
type duelView struct {
	Players [2]string `json:"players"`
	BankMs  [2]int64  `json:"bank_ms"`
	// Side is the viewer's, -1 for a spectator.
	Side   int `json:"side"`
	DrawBy int `json:"draw_by"`
	Plies  int `json:"plies"`
}

func (d *duel) view(viewer string) duelView {
	return duelView{Players: d.Players, BankMs: d.BankMs, Side: d.side(viewer), DrawBy: d.DrawBy, Plies: d.Plies}
}
