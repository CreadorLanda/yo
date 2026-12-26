package events

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/eventtime"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// late is how long after its start an event is still worth announcing. Past
// it, a server that was down says nothing rather than something untrue.
const late = 10 * time.Minute

// ClaimDue takes the events whose moment has come and sets each to its next
// one, in one step: a crash after this loses a reminder, and never repeats it.
func (r *Repository) ClaimDue(ctx context.Context, now time.Time, limit int) ([]due, int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, 0, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	type row struct {
		due
		fireAt time.Time
		gone   bool
		s      eventtime.Schedule
	}
	rows, err := tx.Query(ctx, `
		SELECT e.message_id, m.chat_id, COALESCE(c.title, ''), e.fire_at, e.fire_kind,
		       (m.deleted_at IS NOT NULL OR COALESCE(m.expires_at <= $1, FALSE)),
		       e.starts_at, e.ends_at, e.time_zone, e.repeat, e.reminder_minutes
		FROM message_events e
		JOIN messages m ON m.id = e.message_id
		JOIN chats c ON c.id = m.chat_id
		WHERE e.fire_at <= $1
		ORDER BY e.fire_at
		LIMIT $2
		FOR UPDATE OF e SKIP LOCKED
	`, now, limit)
	if err != nil {
		return nil, 0, err
	}
	claimed, err := pgx.CollectRows(rows, func(cr pgx.CollectableRow) (row, error) {
		var x row
		err := cr.Scan(&x.messageID, &x.chatID, &x.chatTitle, &x.fireAt, &x.kind, &x.gone,
			&x.s.StartsAt, &x.s.EndsAt, &x.s.TimeZone, &x.s.Repeat, &x.s.ReminderMinutes)
		return x, err
	})
	if err != nil {
		return nil, 0, err
	}

	var out []due
	for _, x := range claimed {
		var next *time.Time
		var nextKind *string
		if at, kind, ok := x.s.NextFire(now); ok && !x.gone {
			k := string(kind)
			next, nextKind = &at, &k
		}
		if _, err := tx.Exec(ctx, `UPDATE message_events SET fire_at = $2, fire_kind = $3 WHERE message_id = $1`,
			x.messageID, next, nextKind); err != nil {
			return nil, 0, err
		}
		if x.gone || !x.settle(x.fireAt, x.s, now) {
			continue
		}
		people, err := tx.Query(ctx, `
			SELECT a.user_id FROM message_event_rsvps a
			JOIN chat_participants cp ON cp.user_id = a.user_id AND cp.chat_id = $2
			WHERE a.message_id = $1 AND a.answer IN ('going', 'maybe')
			  AND NOT EXISTS (SELECT 1 FROM message_hides h WHERE h.message_id = $1 AND h.user_id = a.user_id)
		`, x.messageID, x.chatID)
		if err != nil {
			return nil, 0, err
		}
		if x.people, err = pgx.CollectRows(people, pgx.RowTo[uuid.UUID]); err != nil {
			return nil, 0, err
		}
		if len(x.people) > 0 {
			out = append(out, x.due)
		}
	}
	return out, len(claimed), tx.Commit(ctx)
}

// settle decides what is still true to say by the time it is said, or false
// for nothing.
func (d *due) settle(fireAt time.Time, s eventtime.Schedule, now time.Time) bool {
	start := fireAt
	if d.kind == eventtime.FireReminder && s.ReminderMinutes != nil {
		start = fireAt.Add(time.Duration(*s.ReminderMinutes) * time.Minute)
	}
	if left := start.Sub(now); left > 0 {
		// Rounded up: with 9 min 50 s left, it is in 10 minutes.
		d.minutes = int((left + time.Minute - 1) / time.Minute)
		return true
	}
	d.kind = eventtime.FireStart
	return now.Sub(start) <= late
}

// Feed is the person's calendar link id, or false when they have none.
func (r *Repository) Feed(ctx context.Context, userID uuid.UUID) (id uuid.UUID, createdAt time.Time, ok bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT id, created_at FROM calendar_feeds WHERE user_id = $1`, userID).Scan(&id, &createdAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return id, createdAt, false, nil
	}
	return id, createdAt, err == nil, err
}

// NewFeed gives the person a new link, and ends the one they had.
func (r *Repository) NewFeed(ctx context.Context, userID uuid.UUID) (id uuid.UUID, createdAt time.Time, err error) {
	id = uuid.New()
	err = r.db.QueryRow(ctx, `
		INSERT INTO calendar_feeds (user_id, id) VALUES ($1, $2)
		ON CONFLICT (user_id) DO UPDATE SET id = EXCLUDED.id, created_at = NOW()
		RETURNING created_at
	`, userID, id).Scan(&createdAt)
	return id, createdAt, err
}

func (r *Repository) DeleteFeed(ctx context.Context, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `DELETE FROM calendar_feeds WHERE user_id = $1`, userID)
	return err
}

func (r *Repository) FeedOwner(ctx context.Context, id uuid.UUID) (uuid.UUID, error) {
	var user uuid.UUID
	err := r.db.QueryRow(ctx, `SELECT user_id FROM calendar_feeds WHERE id = $1`, id).Scan(&user)
	if errors.Is(err, pgx.ErrNoRows) {
		return user, ErrNoFeed
	}
	return user, err
}

// Entries are the events the person said yes or maybe to, that are not over
// since before `since`.
func (r *Repository) Entries(ctx context.Context, userID uuid.UUID, since time.Time, limit int) ([]entry, error) {
	rows, err := r.db.Query(ctx, `
		SELECT e.message_id, m.chat_id, a.answer = 'maybe', a.updated_at,
		       e.starts_at, e.ends_at, e.time_zone, e.repeat, e.reminder_minutes
		FROM message_event_rsvps a
		JOIN message_events e ON e.message_id = a.message_id
		JOIN messages m ON m.id = a.message_id
		JOIN chat_participants cp ON cp.chat_id = m.chat_id AND cp.user_id = a.user_id
		WHERE a.user_id = $1 AND a.answer IN ('going', 'maybe')
		  AND m.deleted_at IS NULL AND (m.expires_at IS NULL OR m.expires_at > NOW())
		  AND (e.ends_at > $2 OR e.repeat <> 'none')
		  AND NOT EXISTS (SELECT 1 FROM message_hides h WHERE h.message_id = m.id AND h.user_id = $1)
		ORDER BY e.starts_at DESC
		LIMIT $3
	`, userID, since, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(cr pgx.CollectableRow) (entry, error) {
		var e entry
		s := &e.schedule
		err := cr.Scan(&e.messageID, &e.chatID, &e.maybe, &e.updatedAt,
			&s.StartsAt, &s.EndsAt, &s.TimeZone, &s.Repeat, &s.ReminderMinutes)
		return e, err
	})
}
