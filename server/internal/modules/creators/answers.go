package creators

import (
	"context"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/adminaudit"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── what a creator says back ────────────────────────────────────────────────
//
// The team refuses, switches off and closes accounts, and can be wrong. This is how
// its creator says so, also when the account is closed: it is the only thing of
// creators' that a closed account still opens.

const (
	leastSaid = 10
	// mostWaiting is how many wait for the team at a time, and mostSaid how many
	// somebody writes in a day.
	mostWaiting = 3
	mostSaid    = 5
	saidShown   = 50
)

// Say is what somebody writes to the team.
type Say struct {
	Creation string     `json:"creation"`
	Build    *uuid.UUID `json:"build"`
	Text     string     `json:"text"`
}

// Said is something that a creator wrote, with what the team answered.
type Said struct {
	ID        uuid.UUID  `json:"id"`
	Creation  string     `json:"creation,omitempty"`
	Build     *uuid.UUID `json:"build,omitempty"`
	Name      string     `json:"name,omitempty"`
	Release   string     `json:"release,omitempty"`
	Text      string     `json:"text"`
	Answer    string     `json:"answer,omitempty"`
	CreatedAt time.Time  `json:"created_at"`
	ClosedAt  *time.Time `json:"closed_at"`
}

// SaidBack is one as the team reads it.
type SaidBack struct {
	Said
	Kind creations.Kind `json:"kind,omitempty"`
	// Off is true while what it is about is off: that version, or all of it.
	Off bool `json:"off"`
	// Item is how the gallery shows it, or null when it is not there.
	Item    *Item    `json:"item"`
	Creator Reviewee `json:"creator"`
}

// Say writes to the team. The account may be closed.
func (s *Service) Say(ctx context.Context, user uuid.UUID, say Say) error {
	text, err := short(say.Text, maxNote, true)
	if err != nil || utf8.RuneCountInString(text) < leastSaid || say.Creation == "" && say.Build != nil {
		return ErrInvalid
	}
	say.Text = text
	c, err := s.creatorOf(ctx, user)
	if err != nil {
		return err
	}
	return s.repo.AddSaid(ctx, c.ID, say, s.now())
}

// SaidBy is what somebody wrote to the team, the newest first.
func (s *Service) SaidBy(ctx context.Context, user uuid.UUID) ([]Said, error) {
	c, err := s.creatorOf(ctx, user)
	if err != nil {
		return nil, err
	}
	return s.repo.SaidBy(ctx, c.ID)
}

// creatorOf is the creator that an account is, closed or not.
func (s *Service) creatorOf(ctx context.Context, user uuid.UUID) (Creator, error) {
	c, _, err := s.Me(ctx, user)
	if err != nil {
		return Creator{}, err
	}
	if c == nil {
		return Creator{}, ErrNotCreator
	}
	return *c, nil
}

// SaidBack is what the team has to answer, the oldest first, or what it answered, the
// last one first.
func (s *Service) SaidBack(ctx context.Context, open bool, part Slice) (Counted[SaidBack], error) {
	part = part.within()
	list, total, err := s.repo.SaidBack(ctx, open, part)
	if err != nil {
		return Counted[SaidBack]{}, err
	}
	out := Counted[SaidBack]{Items: make([]SaidBack, len(list)), Total: total, Next: goesOn(list, part.Limit, func(b saidBack) moment {
		if b.ClosedAt != nil {
			return moment{*b.ClosedAt, b.ID.String()}
		}
		return moment{b.CreatedAt, b.ID.String()}
	})}
	for i, b := range list {
		b.Creator = b.by.reviewee()
		if b.of.Card != nil && b.of.Build != nil && b.of.OffAt == nil {
			it := s.item(b.of, b.by.maker())
			b.Item = &it
		}
		out.Items[i] = b.SaidBack
	}
	return out, nil
}

// AnswerSaid answers one. Its creator hears of it and reads the answer.
func (s *Service) AnswerSaid(ctx context.Context, m Member, id uuid.UUID, note string) error {
	note, err := s.serious(m, note)
	if err != nil {
		return err
	}
	c, creation, err := s.repo.AnswerSaid(ctx, m, id, note, s.now())
	if err != nil {
		return err
	}
	s.notify(ctx, c, noticeAnswered, creation, note)
	return nil
}

// ── what is kept ────────────────────────────────────────────────────────────

func (r *Repository) AddSaid(ctx context.Context, creator uuid.UUID, say Say, now time.Time) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		// Held by the creator, so that many at once are counted one after the other.
		var one, waiting, today int
		if err := tx.QueryRow(ctx, `SELECT 1 FROM creators WHERE id = $1 FOR UPDATE`, creator).Scan(&one); err != nil {
			return missing(err, "creator who writes")
		}
		if say.Creation != "" {
			if err := tx.QueryRow(ctx, `SELECT 1 FROM creations WHERE id = $1 AND creator_id = $2`, say.Creation, creator).Scan(&one); err != nil {
				return missing(err, "what it is about")
			}
		}
		if say.Build != nil {
			if err := tx.QueryRow(ctx, `SELECT 1 FROM creation_versions WHERE build = $1 AND creation_id = $2 AND creator_id = $3 AND channel <> 'dev'`, *say.Build, say.Creation, creator).Scan(&one); err != nil {
				return missing(err, "version it is about")
			}
		}
		if err := tx.QueryRow(ctx, `
			SELECT COUNT(*) FILTER (WHERE closed_at IS NULL), COUNT(*) FILTER (WHERE created_at > $2) FROM creator_answers WHERE creator_id = $1`,
			creator, now.Add(-24*time.Hour)).Scan(&waiting, &today); err != nil {
			return missing(err, "count what was said")
		}
		switch {
		case waiting >= mostWaiting:
			return ErrTooMany
		case today >= mostSaid:
			return ErrLimited
		}
		_, err := tx.Exec(ctx, `INSERT INTO creator_answers (creator_id, creation_id, build, text, created_at) VALUES ($1, NULLIF($2, ''), $3, $4, $5)`,
			creator, say.Creation, say.Build, say.Text, now)
		return missing(err, "write to the team")
	})
}

const saidColumns = `a.id, COALESCE(a.creation_id, ''), a.build, COALESCE(n.name, ''), COALESCE(v.release, ''), a.text, a.answer, a.created_at, a.closed_at`
const saidFrom = ` FROM creator_answers a LEFT JOIN creations n ON n.id = a.creation_id LEFT JOIN creation_versions v ON v.build = a.build `

func (a *Said) columns() []any {
	return []any{&a.ID, &a.Creation, &a.Build, &a.Name, &a.Release, &a.Text, &a.Answer, &a.CreatedAt, &a.ClosedAt}
}

func (r *Repository) SaidBy(ctx context.Context, creator uuid.UUID) ([]Said, error) {
	rows, err := r.db.Query(ctx, `SELECT `+saidColumns+saidFrom+`WHERE a.creator_id = $1 ORDER BY a.created_at DESC, a.id DESC LIMIT $2`, creator, saidShown)
	return collect(rows, err, "what was said", func(rows pgx.Rows) (a Said, err error) { return a, rows.Scan(a.columns()...) })
}

// saidBack is one with what it is about.
type saidBack struct {
	SaidBack
	of creation
	by Creator
}

func (r *Repository) SaidBack(ctx context.Context, open bool, part Slice) (list []saidBack, total int, err error) {
	where, after, order := `a.closed_at IS NOT NULL`, ` AND (a.closed_at, a.id) < ($3, $4::text::uuid)`, `a.closed_at DESC, a.id DESC`
	if open {
		where, after, order = `a.closed_at IS NULL`, ` AND (a.created_at, a.id) > ($3, $4::text::uuid)`, `a.created_at, a.id`
	}
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM creator_answers a WHERE `+where).Scan(&total); err != nil {
		return nil, 0, missing(err, "count what was said")
	}
	args := []any{part.Limit, part.Offset}
	if part.After != nil {
		where, args = where+after, append(args, part.After.at, part.After.id)
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+saidColumns+`, n.off_at IS NOT NULL OR COALESCE(v.state = 'off', FALSE), `+creatorColumns+`
		`+saidFrom+`JOIN creators c ON c.id = a.creator_id JOIN users u ON u.id = c.user_id
		WHERE `+where+` ORDER BY `+order+` LIMIT $1 OFFSET $2`, args...)
	list, err = collect(rows, err, "what was said back", func(rows pgx.Rows) (b saidBack, err error) {
		b.by, err = scanCreator(ahead{rows, append(b.columns(), &b.Off)})
		return b, err
	})
	if err != nil {
		return nil, 0, err
	}
	// What they are about, once each.
	ids := make([]string, 0, len(list))
	for _, b := range list {
		ids = append(ids, b.Creation)
	}
	rows, err = r.db.Query(ctx, `SELECT `+creationColumns+` FROM creations n WHERE n.id = ANY($1::text[])`, ids)
	about, err := collect(rows, err, "what it is about", func(rows pgx.Rows) (creation, error) { return scanCreation(rows) })
	if err != nil {
		return nil, 0, err
	}
	for i := range list {
		for _, c := range about {
			if c.ID == list[i].Creation {
				list[i].of, list[i].Kind = c, c.Kind
			}
		}
	}
	return list, total, nil
}

func (r *Repository) AnswerSaid(ctx context.Context, m Member, id uuid.UUID, note string, now time.Time) (c Creator, creation string, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		var by uuid.UUID
		if err := tx.QueryRow(ctx, `SELECT creator_id, COALESCE(creation_id, '') FROM creator_answers WHERE id = $1`, id).Scan(&by, &creation); err != nil {
			return missing(err, "what was said")
		}
		// The creator is held first, as everywhere, and two answers at once are one.
		if c, err = r.holdCreator(ctx, tx, m, by); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `UPDATE creator_answers SET answer = $2, closed_by = $3, closed_at = $4 WHERE id = $1 AND closed_at IS NULL`, id, note, m.ID, now)
		if err != nil {
			return missing(err, "answer a creator")
		}
		if tag.RowsAffected() == 0 {
			return ErrState
		}
		return adminaudit.Write(ctx, tx, m.record("creator_answered", "creator", c.ID, "@"+c.Handle, map[string]any{"answer": id, "creation": creation, "note": note}))
	})
	return c, creation, err
}
