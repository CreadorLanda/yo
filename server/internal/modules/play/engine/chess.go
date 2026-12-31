package engine

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"slices"
	"strconv"
	"strings"
	"time"
)

const chessBank = 10 * time.Minute

type chessRules struct{}

// chessPos is a position. Squares count from a8 (0) to h1 (63), the order a
// board is drawn in for white. White pieces are capitals.
type chessPos struct {
	Board  [64]byte
	White  bool
	Castle [4]bool // K Q k q
	EP     int     // the square a pawn may capture onto, -1 when none
	Half   int     // half moves since a capture or a pawn move
}

type chessMove struct {
	From, To int
	Promo    byte // lower case, 0 when not a promotion
}

type chessState struct {
	duel
	Board  string `json:"board"`
	Castle string `json:"castle"`
	EP     int    `json:"ep"`
	Half   int    `json:"half"`
	// Seen counts each position, for the draw by repetition.
	Seen map[string]int `json:"seen"`
	Last []int          `json:"last,omitempty"`
	// Moves in short algebraic notation.
	Moves []string `json:"moves"`
	// Taken is every captured piece, in order.
	Taken string `json:"taken"`
	Check bool   `json:"check"`
}

type chessView struct {
	duelView
	Board string `json:"board"`
	Last  []int  `json:"last"`
	Check bool   `json:"check"`
	// Legal maps a square to those its piece may go to.
	Legal map[string][]int `json:"legal"`
	Moves []string         `json:"moves"`
	Taken string           `json:"taken"`
}

const chessStart = "rnbqkbnrpppppppp" + "................" + "................" + "PPPPPPPPRNBQKBNR"

func (chessRules) ID() string        { return GameChess }
func (chessRules) Seats() (int, int) { return 2, 2 }

func (chessRules) Start(players []string, now time.Time, rnd *rand.Rand) (json.RawMessage, error) {
	d, err := newDuel(players, chessBank, false, now, rnd)
	if err != nil {
		return nil, err
	}
	return json.Marshal(newChess(d))
}

func newChess(d duel) *chessState {
	s := &chessState{duel: d, Board: chessStart, Castle: "KQkq", EP: -1, Seen: map[string]int{}, Moves: []string{}}
	p := s.pos()
	s.Seen[p.key()] = 1
	return s
}

func (s *chessState) pos() chessPos {
	p := chessPos{White: s.Turn == 0, EP: s.EP, Half: s.Half}
	copy(p.Board[:], s.Board)
	for i, c := range []string{"K", "Q", "k", "q"} {
		p.Castle[i] = strings.Contains(s.Castle, c)
	}
	return p
}

func (s *chessState) setPos(p *chessPos) {
	s.Board, s.EP, s.Half, s.Castle = string(p.Board[:]), p.EP, p.Half, p.castleString()
}

func (p *chessPos) castleString() string {
	out := ""
	for i, c := range []string{"K", "Q", "k", "q"} {
		if p.Castle[i] {
			out += c
		}
	}
	return out
}

// key names a position for the repetition rule. En passant counts only when
// it could be played, as the rule says.
func (p *chessPos) key() string {
	side := "b"
	if p.White {
		side = "w"
	}
	ep := "-"
	if p.EP >= 0 && slices.ContainsFunc(p.legal(), func(m chessMove) bool {
		return m.To == p.EP && lower(p.Board[m.From]) == 'p'
	}) {
		ep = strconv.Itoa(p.EP)
	}
	return string(p.Board[:]) + side + p.castleString() + ep
}

func lower(c byte) byte {
	if c >= 'A' && c <= 'Z' {
		return c + 'a' - 'A'
	}
	return c
}

func isWhite(c byte) bool { return c >= 'A' && c <= 'Z' }

func (p *chessPos) own(sq int) bool {
	c := p.Board[sq]
	return c != '.' && isWhite(c) == p.White
}

var (
	knightSteps = [8][2]int{{-2, -1}, {-2, 1}, {-1, -2}, {-1, 2}, {1, -2}, {1, 2}, {2, -1}, {2, 1}}
	straights   = [4][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}}
	kingSteps   = [8][2]int{{-1, -1}, {-1, 0}, {-1, 1}, {0, -1}, {0, 1}, {1, -1}, {1, 0}, {1, 1}}
)

// attacked reports whether a side attacks a square.
func (p *chessPos) attacked(sq int, byWhite bool) bool {
	r, c := sq/8, sq%8
	at := func(r, c int) byte {
		if !onBoard(r, c) {
			return 0
		}
		return p.Board[r*8+c]
	}
	is := func(piece, kind byte) bool {
		return piece != 0 && piece != '.' && isWhite(piece) == byWhite && lower(piece) == kind
	}
	// A white pawn attacks up the board, so it stands one row below.
	pawnRow := r - 1
	if byWhite {
		pawnRow = r + 1
	}
	if is(at(pawnRow, c-1), 'p') || is(at(pawnRow, c+1), 'p') {
		return true
	}
	for _, d := range knightSteps {
		if is(at(r+d[0], c+d[1]), 'n') {
			return true
		}
	}
	for _, d := range kingSteps {
		if is(at(r+d[0], c+d[1]), 'k') {
			return true
		}
	}
	ray := func(dirs [4][2]int, kind byte) bool {
		for _, d := range dirs {
			for i := 1; ; i++ {
				piece := at(r+d[0]*i, c+d[1]*i)
				if piece == '.' {
					continue
				}
				if is(piece, kind) || is(piece, 'q') {
					return true
				}
				break
			}
		}
		return false
	}
	return ray(diagonals, 'b') || ray(straights, 'r')
}

func (p *chessPos) king(white bool) int {
	k := byte('k')
	if white {
		k = 'K'
	}
	return slices.Index(p.Board[:], k)
}

func (p *chessPos) inCheck(white bool) bool { return p.attacked(p.king(white), !white) }

// legal lists every move that does not leave the mover's king attacked.
func (p *chessPos) legal() []chessMove {
	var out []chessMove
	for _, m := range p.pseudo() {
		next := *p
		next.apply(m)
		if !next.inCheck(p.White) {
			out = append(out, m)
		}
	}
	return out
}

func (p *chessPos) pseudo() []chessMove {
	out := make([]chessMove, 0, 48)
	for sq := range 64 {
		if !p.own(sq) {
			continue
		}
		r, c := sq/8, sq%8
		step := func(dirs [][2]int, far bool) {
			for _, d := range dirs {
				for nr, nc := r+d[0], c+d[1]; onBoard(nr, nc); nr, nc = nr+d[0], nc+d[1] {
					to := nr*8 + nc
					if p.own(to) {
						break
					}
					out = append(out, chessMove{From: sq, To: to})
					if !far || p.Board[to] != '.' {
						break
					}
				}
			}
		}
		switch lower(p.Board[sq]) {
		case 'p':
			out = p.pawnMoves(out, sq)
		case 'n':
			step(knightSteps[:], false)
		case 'b':
			step(diagonals[:], true)
		case 'r':
			step(straights[:], true)
		case 'q':
			step(kingSteps[:], true)
		case 'k':
			step(kingSteps[:], false)
			out = p.castles(out, sq)
		}
	}
	return out
}

func (p *chessPos) pawnMoves(out []chessMove, sq int) []chessMove {
	dir, startRow, lastRow := 1, 1, 7
	if p.White {
		dir, startRow, lastRow = -1, 6, 0
	}
	r, c := sq/8, sq%8
	add := func(to int) {
		if to/8 != lastRow {
			out = append(out, chessMove{From: sq, To: to})
			return
		}
		for _, promo := range []byte("qrbn") {
			out = append(out, chessMove{From: sq, To: to, Promo: promo})
		}
	}
	if onBoard(r+dir, c) && p.Board[(r+dir)*8+c] == '.' {
		add((r+dir)*8 + c)
		if r == startRow && p.Board[(r+2*dir)*8+c] == '.' {
			add((r+2*dir)*8 + c)
		}
	}
	for _, dc := range [2]int{-1, 1} {
		if !onBoard(r+dir, c+dc) {
			continue
		}
		to := (r+dir)*8 + c + dc
		if (p.Board[to] != '.' && !p.own(to)) || to == p.EP {
			add(to)
		}
	}
	return out
}

// castles adds castling: king and rook unmoved, nothing between them, and the
// king neither in check nor crossing an attacked square.
func (p *chessPos) castles(out []chessMove, sq int) []chessMove {
	row, short, long := 0, 2, 3
	if p.White {
		row, short, long = 7, 0, 1
	}
	home := row*8 + 4
	if sq != home || (!p.Castle[short] && !p.Castle[long]) || p.attacked(home, !p.White) {
		return out
	}
	empty := func(sqs ...int) bool {
		return !slices.ContainsFunc(sqs, func(s int) bool { return p.Board[s] != '.' })
	}
	if p.Castle[short] && empty(home+1, home+2) && !p.attacked(home+1, !p.White) {
		out = append(out, chessMove{From: home, To: home + 2})
	}
	if p.Castle[long] && empty(home-1, home-2, home-3) && !p.attacked(home-1, !p.White) {
		out = append(out, chessMove{From: home, To: home - 2})
	}
	return out
}

// apply plays a move without asking whether it is legal, and returns the
// piece it captured, 0 when none.
func (p *chessPos) apply(m chessMove) byte {
	piece := p.Board[m.From]
	captured := p.Board[m.To]
	pawn := lower(piece) == 'p'
	if pawn && m.To == p.EP {
		victim := m.To + 8
		if !p.White {
			victim = m.To - 8
		}
		captured = p.Board[victim]
		p.Board[victim] = '.'
	}
	p.Board[m.From] = '.'
	p.Board[m.To] = piece
	if m.Promo != 0 {
		p.Board[m.To] = m.Promo
		if p.White {
			p.Board[m.To] = m.Promo - ('a' - 'A')
		}
	}
	if lower(piece) == 'k' && abs(m.To-m.From) == 2 {
		rookFrom, rookTo := m.From+3, m.From+1
		if m.To < m.From {
			rookFrom, rookTo = m.From-4, m.From-1
		}
		p.Board[rookTo], p.Board[rookFrom] = p.Board[rookFrom], '.'
	}
	// A right is lost when the king or that rook moves, or the rook is taken.
	for _, sq := range [2]int{m.From, m.To} {
		switch sq {
		case 60:
			p.Castle[0], p.Castle[1] = false, false
		case 4:
			p.Castle[2], p.Castle[3] = false, false
		case 63:
			p.Castle[0] = false
		case 56:
			p.Castle[1] = false
		case 7:
			p.Castle[2] = false
		case 0:
			p.Castle[3] = false
		}
	}
	p.EP = -1
	if pawn && abs(m.To-m.From) == 16 {
		p.EP = (m.From + m.To) / 2
	}
	if pawn || captured != '.' {
		p.Half = 0
	} else {
		p.Half++
	}
	p.White = !p.White
	if captured == '.' {
		return 0
	}
	return captured
}

func abs(n int) int {
	if n < 0 {
		return -n
	}
	return n
}

// bareMaterial is a position nobody can win: king against king, alone or with
// one minor piece, or bishops that all stand on one colour.
func (p *chessPos) bareMaterial() bool {
	knights, light, dark := 0, 0, 0
	for sq, c := range p.Board {
		switch lower(c) {
		case '.', 'k':
		case 'n':
			knights++
		case 'b':
			if darkSquare(sq) {
				dark++
			} else {
				light++
			}
		default:
			return false
		}
	}
	return knights+light+dark <= 1 || (knights == 0 && (light == 0 || dark == 0))
}

func squareName(sq int) string { return string([]byte{byte('a' + sq%8), byte('8' - sq/8)}) }

// san is the move in short algebraic notation, without the check mark.
func (p *chessPos) san(m chessMove, legal []chessMove) string {
	piece := lower(p.Board[m.From])
	takes := p.Board[m.To] != '.' || (piece == 'p' && m.To == p.EP)
	if piece == 'k' && abs(m.To-m.From) == 2 {
		if m.To > m.From {
			return "O-O"
		}
		return "O-O-O"
	}
	out := ""
	if piece == 'p' {
		if takes {
			out = squareName(m.From)[:1]
		}
	} else {
		out = strings.ToUpper(string(piece))
		// Which one, when another of the same kind could go there too.
		clash, sameCol, sameRow := false, false, false
		for _, o := range legal {
			if o.To == m.To && o.From != m.From && p.Board[o.From] == p.Board[m.From] {
				clash = true
				sameCol = sameCol || o.From%8 == m.From%8
				sameRow = sameRow || o.From/8 == m.From/8
			}
		}
		name := squareName(m.From)
		switch {
		case clash && !sameCol:
			out += name[:1]
		case clash && !sameRow:
			out += name[1:]
		case clash:
			out += name
		}
	}
	if takes {
		out += "x"
	}
	out += squareName(m.To)
	if m.Promo != 0 {
		out += "=" + strings.ToUpper(string(m.Promo))
	}
	return out
}

type chessRequest struct {
	moveKind
	From  *int   `json:"from"`
	To    *int   `json:"to"`
	Promo string `json:"promo"`
}

func (m chessRequest) what() string {
	if m.From == nil || m.To == nil {
		return m.Type
	}
	return fmt.Sprintf("%s %d %d %s", m.Type, *m.From, *m.To, m.Promo)
}

func (chessRules) Repeated(raw json.RawMessage, player string, move json.RawMessage) bool {
	s, err := decode[chessState](raw)
	if err != nil {
		return false
	}
	m, err := decode[chessRequest](move)
	return err == nil && s.repeated(player, m.Ply, m.what())
}

func (chessRules) Move(raw json.RawMessage, player string, move json.RawMessage, now time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[chessState](raw)
	if err != nil {
		return nil, err
	}
	m, err := decode[chessRequest](move)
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
	if m.Type != "move" || m.From == nil || m.To == nil {
		return nil, ErrIllegalMove
	}
	want := chessMove{From: *m.From, To: *m.To}
	if m.Promo != "" {
		want.Promo = m.Promo[0]
	}
	s.Done[side] = cardDone{Ply: s.Plies, What: m.what()}
	if err := s.play(want, now); err != nil {
		return nil, err
	}
	return json.Marshal(s)
}

// play is the move of whose turn it is, and what comes of it.
func (s *chessState) play(want chessMove, now time.Time) error {
	side := s.Turn
	p := s.pos()
	legal := p.legal()
	if !slices.Contains(legal, want) {
		return ErrIllegalMove
	}
	name := p.san(want, legal)
	if captured := p.apply(want); captured != 0 {
		s.Taken += string(captured)
	}
	s.setPos(&p)
	s.Last = []int{want.From, want.To}
	if s.DrawBy == 1-side {
		s.DrawBy = -1 // playing on is declining
	}
	s.spend(now)
	s.Check = p.inCheck(p.White)
	key := p.key()
	s.Seen[key]++
	switch replies := p.legal(); {
	case len(replies) == 0 && s.Check:
		name += "#"
		s.finish(side, ReasonCheckmate)
	case len(replies) == 0:
		s.finish(-1, ReasonStalemate)
	case p.bareMaterial():
		s.finish(-1, ReasonMaterial)
	case s.Seen[key] >= 3:
		s.finish(-1, ReasonRepetition)
	case p.Half >= 100:
		s.finish(-1, ReasonFiftyMoves)
	}
	if s.Check && !s.Over {
		name += "+"
	}
	s.Moves = append(s.Moves, name)
	return nil
}

// ChessFrom is the game these moves make from the start, each written like "e2e4"
// or "e7e8q". players[0] is white.
func ChessFrom(players [2]string, moves []string, now time.Time) (json.RawMessage, error) {
	s := newChess(duel{Players: players, TurnStart: now, DrawBy: -1, Winner: -1, BankMs: [2]int64{chessBank.Milliseconds(), chessBank.Milliseconds()}})
	for _, m := range moves {
		if s.Over {
			return nil, ErrOver
		}
		want, ok := readUCI(m)
		if !ok {
			return nil, ErrIllegalMove
		}
		if err := s.play(want, now); err != nil {
			return nil, err
		}
	}
	return json.Marshal(s)
}

// ChessKey names the position of a game, however it was reached: the pieces, whose
// turn it is, and what may still be castled or taken on the way.
func ChessKey(raw json.RawMessage) (string, error) {
	s, err := decode[chessState](raw)
	if err != nil {
		return "", err
	}
	p := s.pos()
	return p.key(), nil
}

// readUCI is a move as chess programs write it.
func readUCI(m string) (chessMove, bool) {
	square := func(s string) int {
		if s[0] < 'a' || s[0] > 'h' || s[1] < '1' || s[1] > '8' {
			return -1
		}
		return int(s[0]-'a') + 8*int('8'-s[1])
	}
	if len(m) != 4 && len(m) != 5 {
		return chessMove{}, false
	}
	out := chessMove{From: square(m[:2]), To: square(m[2:4])}
	if len(m) == 5 {
		out.Promo = m[4]
	}
	return out, out.From >= 0 && out.To >= 0
}

func (chessRules) Timeout(raw json.RawMessage, _ time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[chessState](raw)
	if err != nil {
		return nil, err
	}
	if !s.Over {
		s.finish(1-s.Turn, ReasonTime)
	}
	return json.Marshal(s)
}

func (chessRules) Leave(raw json.RawMessage, player string, _ time.Time, _ *rand.Rand) (json.RawMessage, error) {
	s, err := decode[chessState](raw)
	if err != nil {
		return nil, err
	}
	s.leave(player)
	return json.Marshal(s)
}

func (chessRules) View(raw json.RawMessage, viewer string) (any, error) {
	s, err := decode[chessState](raw)
	if err != nil {
		return nil, err
	}
	v := chessView{
		duelView: s.view(viewer), Board: s.Board, Last: s.Last, Check: s.Check,
		Legal: map[string][]int{}, Moves: s.Moves, Taken: s.Taken,
	}
	if v.Last == nil {
		v.Last = []int{}
	}
	if !s.Over && v.Side == s.Turn {
		p := s.pos()
		for _, m := range p.legal() {
			from := strconv.Itoa(m.From)
			// The four promotions are one square to tap; the client asks which.
			if !slices.Contains(v.Legal[from], m.To) {
				v.Legal[from] = append(v.Legal[from], m.To)
			}
		}
	}
	return v, nil
}

func (chessRules) Status(raw json.RawMessage) (Status, error) {
	s, err := decode[chessState](raw)
	if err != nil {
		return Status{}, err
	}
	return s.status(), nil
}
