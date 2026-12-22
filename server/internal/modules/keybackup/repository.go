package keybackup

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
	Get(ctx context.Context, userID uuid.UUID) (Row, error)
	Put(ctx context.Context, userID uuid.UUID, r Row) error
	SetBlob(ctx context.Context, userID uuid.UUID, blob []byte) error
	// Attempt runs fn on the row locked for update. keep=false deletes the
	// row. What fn changed is saved even when fn returns an error.
	Attempt(ctx context.Context, userID uuid.UUID, fn func(r *Row) (keep bool, err error)) error
	Delete(ctx context.Context, userID uuid.UUID) error
}

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const selectRow = `
	SELECT salt, kdf, auth_hash, server_nonce, write_hash, blob, failures, locked_until, updated_at
	  FROM key_backups WHERE user_id = $1`

func scan(row pgx.Row) (Row, error) {
	var r Row
	err := row.Scan(&r.Salt, &r.KDF, &r.AuthHash, &r.ServerNonce, &r.WriteHash, &r.Blob, &r.Failures, &r.LockedUntil, &r.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Row{}, ErrNotFound
	}
	return r, err
}

func (r *Repository) Get(ctx context.Context, userID uuid.UUID) (Row, error) {
	return scan(r.db.QueryRow(ctx, selectRow, userID))
}

func (r *Repository) Put(ctx context.Context, userID uuid.UUID, row Row) error {
	const q = `
		INSERT INTO key_backups (user_id, salt, kdf, auth_hash, server_nonce, write_hash, blob, failures, locked_until)
		VALUES ($1, $2, $3, $4, $5, $6, NULL, 0, NULL)
		ON CONFLICT (user_id) DO UPDATE SET
		    salt = EXCLUDED.salt, kdf = EXCLUDED.kdf, auth_hash = EXCLUDED.auth_hash,
		    server_nonce = EXCLUDED.server_nonce, write_hash = EXCLUDED.write_hash,
		    blob = NULL, failures = 0, locked_until = NULL, updated_at = NOW()`
	_, err := r.db.Exec(ctx, q, userID, row.Salt, row.KDF, row.AuthHash, row.ServerNonce, row.WriteHash)
	return err
}

func (r *Repository) SetBlob(ctx context.Context, userID uuid.UUID, blob []byte) error {
	tag, err := r.db.Exec(ctx, `UPDATE key_backups SET blob = $2, updated_at = NOW() WHERE user_id = $1`, userID, blob)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) Attempt(ctx context.Context, userID uuid.UUID, fn func(*Row) (bool, error)) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	row, err := scan(tx.QueryRow(ctx, selectRow+` FOR UPDATE`, userID))
	if err != nil {
		return err
	}
	keep, verdict := fn(&row)
	if keep {
		_, err = tx.Exec(ctx, `UPDATE key_backups SET failures = $2, locked_until = $3 WHERE user_id = $1`,
			userID, row.Failures, row.LockedUntil)
	} else {
		_, err = tx.Exec(ctx, `DELETE FROM key_backups WHERE user_id = $1`, userID)
	}
	if err != nil {
		return fmt.Errorf("save attempt: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit: %w", err)
	}
	return verdict
}

func (r *Repository) Delete(ctx context.Context, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `DELETE FROM key_backups WHERE user_id = $1`, userID)
	return err
}
