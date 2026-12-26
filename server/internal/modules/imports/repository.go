package imports

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// store is what the service needs, so its rules can be tested without a database.
type store interface {
	List(ctx context.Context, userID uuid.UUID) ([]Row, error)
	// Put creates the import, or updates it when it is already this person's.
	// ErrNotFound when the id belongs to someone else, ErrTooMany at the limit.
	Put(ctx context.Context, userID, id uuid.UUID, meta []byte, complete bool, limit int) error
	Part(ctx context.Context, userID, id uuid.UUID, seq int) ([]byte, error)
	PutPart(ctx context.Context, userID, id uuid.UUID, seq int, data []byte, maxBytes int64) error
	AddFiles(ctx context.Context, userID, id uuid.UUID, media []uuid.UUID, maxBytes int64) error
	Delete(ctx context.Context, userID, id uuid.UUID) error
}

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) List(ctx context.Context, userID uuid.UUID) ([]Row, error) {
	rows, err := r.db.Query(ctx, `
		SELECT i.id, i.meta, p.n, f.n, p.bytes + f.bytes + octet_length(i.meta),
		       i.complete, i.created_at, i.updated_at
		  FROM chat_imports i
		  CROSS JOIN LATERAL (
		       SELECT COUNT(*)::int AS n, COALESCE(SUM(octet_length(data)), 0)::bigint AS bytes
		         FROM chat_import_parts WHERE import_id = i.id) p
		  CROSS JOIN LATERAL (
		       SELECT COUNT(*)::int AS n, COALESCE(SUM(m.size_bytes), 0)::bigint AS bytes
		         FROM chat_import_files x JOIN media_objects m ON m.id = x.media_id
		        WHERE x.import_id = i.id) f
		 WHERE i.user_id = $1
		 ORDER BY i.created_at, i.id`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Row
	for rows.Next() {
		var x Row
		if err := rows.Scan(&x.ID, &x.Meta, &x.Parts, &x.Files, &x.Bytes, &x.Complete, &x.CreatedAt, &x.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

// inTurn runs fn alone among this person's writes: two phones sending at once
// would each see room for what only fits once.
func (r *Repository) inTurn(ctx context.Context, userID uuid.UUID, fn func(tx pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended('chat_imports:' || $1::text, 0))`, userID); err != nil {
			return fmt.Errorf("lock: %w", err)
		}
		return fn(tx)
	})
}

func (r *Repository) Put(ctx context.Context, userID, id uuid.UUID, meta []byte, complete bool, limit int) error {
	return r.inTurn(ctx, userID, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `
			UPDATE chat_imports SET meta = $3, complete = $4, updated_at = NOW()
			 WHERE id = $1 AND user_id = $2`, id, userID, meta, complete)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 1 {
			return nil
		}
		var n int
		if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM chat_imports WHERE user_id = $1`, userID).Scan(&n); err != nil {
			return err
		}
		if n >= limit {
			return ErrTooMany
		}
		tag, err = tx.Exec(ctx, `
			INSERT INTO chat_imports (id, user_id, meta, complete) VALUES ($1, $2, $3, $4)
			ON CONFLICT (id) DO NOTHING`, id, userID, meta, complete)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		return nil
	})
}

// own checks the import is this person's, inside tx.
func own(ctx context.Context, tx pgx.Tx, userID, id uuid.UUID) error {
	var one int
	err := tx.QueryRow(ctx, `SELECT 1 FROM chat_imports WHERE id = $1 AND user_id = $2`, id, userID).Scan(&one)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

// used is the room this person's imports take, inside tx.
func used(ctx context.Context, tx pgx.Tx, userID uuid.UUID) (int64, error) {
	var n int64
	err := tx.QueryRow(ctx, `
		SELECT COALESCE((SELECT SUM(octet_length(p.data)) FROM chat_import_parts p
		                   JOIN chat_imports i ON i.id = p.import_id WHERE i.user_id = $1), 0)::bigint
		     + COALESCE((SELECT SUM(m.size_bytes) FROM chat_import_files f
		                   JOIN chat_imports i ON i.id = f.import_id
		                   JOIN media_objects m ON m.id = f.media_id WHERE i.user_id = $1), 0)::bigint`, userID).Scan(&n)
	return n, err
}

func (r *Repository) Part(ctx context.Context, userID, id uuid.UUID, seq int) ([]byte, error) {
	var data []byte
	err := r.db.QueryRow(ctx, `
		SELECT p.data FROM chat_import_parts p JOIN chat_imports i ON i.id = p.import_id
		 WHERE p.import_id = $1 AND p.seq = $2 AND i.user_id = $3`, id, seq, userID).Scan(&data)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	return data, err
}

func (r *Repository) PutPart(ctx context.Context, userID, id uuid.UUID, seq int, data []byte, maxBytes int64) error {
	return r.inTurn(ctx, userID, func(tx pgx.Tx) error {
		if err := own(ctx, tx, userID, id); err != nil {
			return err
		}
		// The same part again takes the place of the first, so it is not
		// counted twice.
		var have int64
		if err := tx.QueryRow(ctx, `
			SELECT COALESCE(SUM(octet_length(data)), 0)::bigint FROM chat_import_parts
			 WHERE import_id = $1 AND seq = $2`, id, seq).Scan(&have); err != nil {
			return err
		}
		n, err := used(ctx, tx, userID)
		if err != nil {
			return err
		}
		if n-have+int64(len(data)) > maxBytes {
			return ErrFull
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO chat_import_parts (import_id, seq, data) VALUES ($1, $2, $3)
			ON CONFLICT (import_id, seq) DO UPDATE SET data = EXCLUDED.data`, id, seq, data); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE chat_imports SET updated_at = NOW() WHERE id = $1`, id)
		return err
	})
}

func (r *Repository) AddFiles(ctx context.Context, userID, id uuid.UUID, media []uuid.UUID, maxBytes int64) error {
	ids := texts(media)
	return r.inTurn(ctx, userID, func(tx pgx.Tx) error {
		if err := own(ctx, tx, userID, id); err != nil {
			return err
		}
		// Only this person's uploads, and only ones that are still there.
		var found int
		var fresh int64
		if err := tx.QueryRow(ctx, `
			SELECT COUNT(*)::int,
			       COALESCE(SUM(m.size_bytes) FILTER (WHERE NOT EXISTS (
			           SELECT 1 FROM chat_import_files f WHERE f.media_id = m.id)), 0)::bigint
			  FROM media_objects m
			 WHERE m.id = ANY($1::uuid[]) AND m.owner_id = $2 AND m.purged_at IS NULL`, ids, userID).Scan(&found, &fresh); err != nil {
			return err
		}
		if found != len(media) {
			return ErrNotFound
		}
		n, err := used(ctx, tx, userID)
		if err != nil {
			return err
		}
		if n+fresh > maxBytes {
			return ErrFull
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO chat_import_files (import_id, media_id)
			SELECT $1, unnest($2::uuid[]) ON CONFLICT DO NOTHING`, id, ids); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `
			UPDATE media_objects SET keep_forever = TRUE, expires_at = NULL, expected_recipients = 0
			 WHERE id = ANY($1::uuid[])`, ids)
		return err
	})
}

// Delete takes the import and its parts at once, and hands its files to the
// sweeper, which removes them on its next pass.
func (r *Repository) Delete(ctx context.Context, userID, id uuid.UUID) error {
	return r.inTurn(ctx, userID, func(tx pgx.Tx) error {
		if err := own(ctx, tx, userID, id); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			UPDATE media_objects m SET keep_forever = FALSE, expires_at = NOW()
			  FROM chat_import_files f
			 WHERE f.import_id = $1 AND f.media_id = m.id AND m.owner_id = $2
			   AND NOT EXISTS (SELECT 1 FROM chat_import_files o
			                    WHERE o.media_id = m.id AND o.import_id <> $1)`, id, userID); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `DELETE FROM chat_imports WHERE id = $1`, id)
		return err
	})
}

func texts(ids []uuid.UUID) []string {
	out := make([]string, len(ids))
	for i, id := range ids {
		out[i] = id.String()
	}
	return out
}
