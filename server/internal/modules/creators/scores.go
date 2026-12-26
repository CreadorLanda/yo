package creators

import (
	"context"
	"errors"
	"math"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── boards ──────────────────────────────────────────────────────────────────
//
// A result is what a phone says it is, and a phone can lie. So what is outside
// what the manifest calls possible is refused, the board of a group is seen by
// the group, and the one of everybody has only the people who chose to be on it.

// Result is one that somebody sends.
type Result struct {
	Board  string     `json:"board"`
	Score  float64    `json:"score"`
	ChatID *uuid.UUID `json:"chat_id"`
}

// Kept is what it came to.
type Kept struct {
	Best float64 `json:"best"`
	// Rank is the place in the chat it was played from, or nothing.
	Rank *int `json:"rank"`
	// New is true when it is the best one so far.
	New bool `json:"new"`
}

// Row is somebody on a board.
type Row struct {
	Rank     int       `json:"rank"`
	UserID   uuid.UUID `json:"user_id"`
	Name     string    `json:"name"`
	Username string    `json:"username"`
	Avatar   string    `json:"avatar"`
	Score    float64   `json:"score"`
	Me       bool      `json:"me"`
	At       time.Time `json:"at"`
}

// Table is a board as somebody sees it.
type Table struct {
	Board creations.Board `json:"board"`
	Scope string          `json:"scope"`
	Rows  []Row           `json:"rows"`
	// Me is there even when it is too far down to be listed.
	Me *Row `json:"me"`
	// Shown is who sees this person on the board of everybody: "friends",
	// "everyone" or "nobody", the same as in the games of the tables.
	Shown string `json:"shown"`
}

const boardShown = 100

// boards are the ones of a creation, and whether it may use them.
func (s *Service) boards(ctx context.Context, user uuid.UUID, id string) ([]creations.Board, error) {
	if g, ok := s.houseGame(id); ok {
		return g.Leaderboards, nil
	}
	list, err := s.playable(ctx, user, id)
	if err != nil {
		return nil, err
	}
	var out []creations.Board
	asks := false
	for _, m := range list {
		if !m.Asks("leaderboard") {
			continue
		}
		asks = true
		for _, b := range m.Leaderboards {
			if !slices.ContainsFunc(out, func(o creations.Board) bool { return o.ID == b.ID }) {
				out = append(out, b)
			}
		}
	}
	if !asks {
		return nil, ErrNotAsked
	}
	return out, nil
}

// playable is what this person has of a game: the version that they are testing,
// which may do what is new in it, and the one in the gallery. Whoever tests may have
// either of them on their phone.
func (s *Service) playable(ctx context.Context, user uuid.UUID, id string) ([]*creations.Manifest, error) {
	var out []*creations.Manifest
	if s.On() {
		t, state, err := s.repo.TestOf(ctx, user, id, s.now())
		if err != nil && !errors.Is(err, ErrNotFound) {
			return nil, err
		}
		if state == "in" {
			out = append(out, t.version.Manifest)
		}
	}
	l, err := s.find(ctx, user, id)
	if err == nil {
		v, err := s.repo.Version(ctx, *l.Build)
		if err != nil {
			return nil, err
		}
		return append(out, v.Manifest), nil
	}
	if errors.Is(err, ErrNotFound) && len(out) > 0 {
		err = nil
	}
	return out, err
}

// board finds one by its id, or the only one there is.
func board(list []creations.Board, id string) (creations.Board, error) {
	for _, b := range list {
		if b.ID == id || id == "" && len(list) == 1 {
			return b, nil
		}
	}
	return creations.Board{}, ErrNotFound
}

// AddScore keeps the best result of somebody, in the chat it was played from and
// over all.
func (s *Service) AddScore(ctx context.Context, user uuid.UUID, id string, res Result) (Kept, error) {
	list, err := s.boards(ctx, user, id)
	if err != nil {
		return Kept{}, err
	}
	b, err := board(list, res.Board)
	if err != nil {
		return Kept{}, err
	}
	if math.IsNaN(res.Score) || res.Score < b.Min || res.Score > b.Max {
		return Kept{}, ErrImpossible
	}
	if s.limited(ctx, "scores:"+user.String(), 60, time.Minute) {
		return Kept{}, ErrLimited
	}
	return s.repo.AddScore(ctx, user, id, b, res.Score, res.ChatID, s.now())
}

// Scores is a board: of a chat, for whoever is in it; among the people somebody
// has a chat with; or of everybody who chose to be there.
func (s *Service) Scores(ctx context.Context, user uuid.UUID, id, which, scope string, chat *uuid.UUID) (Table, error) {
	if scope != "chat" && scope != "friends" && scope != "all" || (scope == "chat") != (chat != nil) {
		return Table{}, ErrInvalid
	}
	list, err := s.boards(ctx, user, id)
	if err != nil {
		return Table{}, err
	}
	b, err := board(list, which)
	if err != nil {
		return Table{}, err
	}
	t := Table{Board: b, Scope: scope}
	t.Rows, t.Me, err = s.repo.Scores(ctx, user, id, b, scope, chat)
	if err != nil {
		return Table{}, err
	}
	t.Shown, err = s.repo.ShownTo(ctx, user)
	return t, err
}

// ── what is kept ────────────────────────────────────────────────────────────

const inThisChat = `EXISTS (SELECT 1 FROM chat_participants p JOIN chats h ON h.id = p.chat_id WHERE p.chat_id = $1 AND p.user_id = $2 AND h.status = 'active')`

func (r *Repository) InChat(ctx context.Context, q querier, chat, user uuid.UUID) error {
	var in bool
	if err := q.QueryRow(ctx, `SELECT `+inThisChat, chat, user).Scan(&in); err != nil {
		return missing(err, "in the chat")
	}
	if !in {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) AddScore(ctx context.Context, user uuid.UUID, id string, b creations.Board, score float64, chat *uuid.UUID, now time.Time) (Kept, error) {
	var out Kept
	better := `EXCLUDED.score > s.score`
	if b.Order == "asc" {
		better = `EXCLUDED.score < s.score`
	}
	err := r.in(ctx, func(tx pgx.Tx) error {
		put := func(on string, chat *uuid.UUID) (best float64, fresh bool, err error) {
			tag, err := tx.Exec(ctx, `
				INSERT INTO creation_scores AS s (creation_id, board, user_id, chat_id, score, created_at) VALUES ($1, $2, $3, $4, $5, $6)
				ON CONFLICT `+on+` DO UPDATE SET score = EXCLUDED.score, created_at = EXCLUDED.created_at WHERE `+better, id, b.ID, user, chat, score, now)
			if err != nil {
				return 0, false, missing(err, "keep a score")
			}
			err = tx.QueryRow(ctx, `SELECT score FROM creation_scores WHERE creation_id = $1 AND board = $2 AND user_id = $3 AND chat_id IS NOT DISTINCT FROM $4`, id, b.ID, user, chat).Scan(&best)
			return best, tag.RowsAffected() > 0, missing(err, "best score")
		}
		var err error
		if out.Best, out.New, err = put(`(creation_id, board, user_id) WHERE chat_id IS NULL`, nil); err != nil || chat == nil {
			return err
		}
		if err := r.InChat(ctx, tx, *chat, user); err != nil {
			return err
		}
		if out.Best, out.New, err = put(`(chat_id, creation_id, board, user_id) WHERE chat_id IS NOT NULL`, chat); err != nil {
			return err
		}
		ahead := `o.score > $4`
		if b.Order == "asc" {
			ahead = `o.score < $4`
		}
		var place int
		if err := tx.QueryRow(ctx, `
			SELECT COUNT(*) + 1 FROM creation_scores o JOIN chat_participants p ON p.chat_id = o.chat_id AND p.user_id = o.user_id
			WHERE o.chat_id = $1 AND o.creation_id = $2 AND o.board = $3 AND o.score BETWEEN $5 AND $6 AND `+ahead, *chat, id, b.ID, out.Best, b.Min, b.Max).Scan(&place); err != nil {
			return missing(err, "place on a board")
		}
		out.Rank = &place
		return nil
	})
	return out, err
}

// ShownTo is who sees this person in rankings, which they choose once for all games.
func (r *Repository) ShownTo(ctx context.Context, user uuid.UUID) (shown string, err error) {
	err = r.db.QueryRow(ctx, `SELECT COALESCE((SELECT ranking FROM play_settings WHERE user_id = $1), 'friends')`, user).Scan(&shown)
	return shown, missing(err, "shown in rankings")
}

// Scores has only results that are possible by the board as this person has it: a
// version under test may allow more than the one in the gallery, and a later version
// less than the one before.
func (r *Repository) Scores(ctx context.Context, user uuid.UUID, id string, b creations.Board, scope string, chat *uuid.UUID) (rows []Row, me *Row, err error) {
	order := `DESC`
	if b.Order == "asc" {
		order = `ASC`
	}
	args := []any{user, id, b.ID, boardShown, b.Min, b.Max}
	// Whoever reads is on it, whoever else they are shown to.
	among := `s.chat_id IS NULL AND (s.user_id = $1 OR COALESCE(g.ranking, 'friends') = 'everyone' AND NOT ` + apart("s.user_id", "$1::uuid") + `)`
	switch scope {
	case "friends":
		among = `s.chat_id IS NULL AND (s.user_id = $1 OR COALESCE(g.ranking, 'friends') <> 'nobody' AND ` + friends("s.user_id", "$1::uuid") + ` AND NOT ` + apart("s.user_id", "$1::uuid") + `)`
	case "chat":
		if err := r.InChat(ctx, r.db, *chat, user); err != nil {
			return nil, nil, err
		}
		// Of a group, whoever is in it now. Leaving takes a result off its board.
		among = `s.chat_id = $7 AND EXISTS (SELECT 1 FROM chat_participants p WHERE p.chat_id = s.chat_id AND p.user_id = s.user_id)`
		args = append(args, *chat)
	}
	list, err := r.db.Query(ctx, `
		WITH placed AS (
			SELECT s.user_id, s.score, s.created_at, RANK() OVER (ORDER BY s.score `+order+`)::int AS place
			FROM creation_scores s JOIN users u ON u.id = s.user_id AND u.kind = 'person' LEFT JOIN play_settings g ON g.user_id = s.user_id
			WHERE s.creation_id = $2 AND s.board = $3 AND s.score BETWEEN $5 AND $6 AND `+among+`
		), listed AS (
			SELECT * FROM placed ORDER BY place, created_at, user_id LIMIT $4
		)
		SELECT p.place, p.user_id, `+name("u")+`, `+username("u", "$1::uuid")+`, `+contacts.Avatar("u", "$1::uuid")+`, p.score, p.created_at,
		       EXISTS (SELECT 1 FROM listed l WHERE l.user_id = p.user_id)
		FROM placed p JOIN users u ON u.id = p.user_id
		WHERE p.user_id = $1 OR p.user_id IN (SELECT user_id FROM listed)
		ORDER BY p.place, p.created_at, p.user_id`, args...)
	rows = []Row{}
	_, err = collect(list, err, "board", func(x pgx.Rows) (Row, error) {
		var w Row
		var shown bool
		if err := x.Scan(&w.Rank, &w.UserID, &w.Name, &w.Username, &w.Avatar, &w.Score, &w.At, &shown); err != nil {
			return w, err
		}
		if w.Me = w.UserID == user; w.Me {
			mine := w
			me = &mine
		}
		if shown {
			rows = append(rows, w)
		}
		return w, nil
	})
	return rows, me, err
}

// friends is a SQL condition: the two have an accepted direct chat, which is what
// "somebody I know" means everywhere here (play has the same).
func friends(a, b string) string {
	return `EXISTS (SELECT 1 FROM chats fc
		JOIN chat_participants fa ON fa.chat_id = fc.id AND fa.user_id = ` + a + `
		JOIN chat_participants fb ON fb.chat_id = fc.id AND fb.user_id = ` + b + `
		WHERE fc.type = 'direct' AND NOT fc.is_self AND fc.status = 'active')`
}

// apart is a SQL condition: a block either way, or a no-contact period, keeps
// these two from seeing each other.
func apart(a, b string) string {
	return `(EXISTS (SELECT 1 FROM blocks bl WHERE (bl.blocker_id = ` + a + ` AND bl.blocked_id = ` + b + `) OR (bl.blocker_id = ` + b + ` AND bl.blocked_id = ` + a + `))
		OR EXISTS (SELECT 1 FROM contact_cooldowns cd WHERE cd.user_low = LEAST(` + a + `, ` + b + `) AND cd.user_high = GREATEST(` + a + `, ` + b + `) AND cd.until > NOW()))`
}
