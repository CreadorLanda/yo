package shared

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Add writes an entry with the next number of its chat. Whoever takes a number
// holds it until the entry is in, so nobody ever reads one before those that come
// before it.
func (r *Repository) Add(ctx context.Context, chat, sender uuid.UUID, body string) (Entry, error) {
	e := Entry{SenderID: sender, Body: body}
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `
			INSERT INTO chat_shared_last AS l (chat_id, seq) VALUES ($1, 1)
			ON CONFLICT (chat_id) DO UPDATE SET seq = l.seq + 1 RETURNING seq`, chat).Scan(&e.Seq); err != nil {
			return err
		}
		if err := tx.QueryRow(ctx, `
			INSERT INTO chat_shared (chat_id, seq, sender_id, body, created_at) VALUES ($1, $2, $3, $4, clock_timestamp()) RETURNING created_at`,
			chat, e.Seq, sender, body).Scan(&e.CreatedAt); err != nil {
			return err
		}
		if e.Seq%pruneEvery != 0 {
			return nil
		}
		_, err := tx.Exec(ctx, `
			DELETE FROM chat_shared d USING (
				SELECT seq, ROW_NUMBER() OVER last AS place, SUM(OCTET_LENGTH(body)) OVER last AS bytes
				FROM chat_shared WHERE chat_id = $1 WINDOW last AS (ORDER BY seq DESC)
			) k WHERE d.chat_id = $1 AND d.seq = k.seq AND (k.place > $2 OR k.bytes > $3)`, chat, keptEntries, keptBytes)
		return err
	})
	if err != nil {
		return Entry{}, fmt.Errorf("add a shared entry: %w", err)
	}
	e.CreatedAt = e.CreatedAt.UTC()
	return e, nil
}

// seen is what somebody may read: of a group that does not show newcomers what
// was before them, what came after they did, as with its messages.
const seen = `
	FROM chat_shared s JOIN chat_participants p ON p.chat_id = s.chat_id AND p.user_id = $2
	WHERE s.chat_id = $1 AND (p.history_from IS NULL OR s.created_at >= p.history_from)`

// After reads what came after a number, for somebody who is in the chat.
func (r *Repository) After(ctx context.Context, chat, user uuid.UUID, after int64, limit int) (Part, error) {
	out := Part{Entries: []Entry{}}
	// One look at both, or a page could end before a first that a new entry pushed on.
	err := pgx.BeginTxFunc(ctx, r.db, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		var in bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2)`, chat, user).Scan(&in); err != nil {
			return err
		}
		if !in {
			return ErrNotFound
		}
		// When there is nothing for them in a chat where something was shared, it is the
		// number after the last one: 0 would say that they miss nothing.
		if err := tx.QueryRow(ctx, `SELECT COALESCE(MIN(s.seq), (SELECT seq + 1 FROM chat_shared_last WHERE chat_id = $1), 0)`+seen, chat, user).Scan(&out.First); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `SELECT s.seq, s.sender_id, s.body, s.created_at`+seen+` AND s.seq > $3 ORDER BY s.seq LIMIT $4`, chat, user, after, limit)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var e Entry
			if err := rows.Scan(&e.Seq, &e.SenderID, &e.Body, &e.CreatedAt); err != nil {
				return err
			}
			e.CreatedAt = e.CreatedAt.UTC()
			out.Entries = append(out.Entries, e)
		}
		return rows.Err()
	})
	if errors.Is(err, ErrNotFound) {
		return Part{}, ErrNotFound
	}
	if err != nil {
		return Part{}, fmt.Errorf("read shared entries: %w", err)
	}
	return out, nil
}
