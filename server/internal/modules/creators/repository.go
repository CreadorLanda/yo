package creators

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

// Repository is every table of this module. Its methods are in the file of what
// they are for.
type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// querier is a pool or a transaction.
type querier interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// in runs fn in a transaction. Whatever locks more than one thing takes them in
// this order, so that two never wait for each other: the creator, the creation,
// its versions, the number of the list of what is off.
func (r *Repository) in(ctx context.Context, fn func(tx pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, r.db, fn)
}

// texts is a list of ids as an argument. The pool sends statements unprepared, so
// the driver never learns that the array holds uuids.
func texts(ids []uuid.UUID) []string {
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		out = append(out, id.String())
	}
	return out
}

// asJSON is a value for a jsonb column, as text: as bytes the column refuses it.
func asJSON(v any) (string, error) {
	b, err := json.Marshal(v)
	if err != nil {
		return "", fmt.Errorf("write json: %w", err)
	}
	return string(b), nil
}

// missing turns "no rows" into what is said when something is not there.
func missing(err error, what string) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("%s: %w", what, err)
	}
	return nil
}

// broke says whether a statement was refused by a constraint with this name.
func broke(err error, constraint string) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && pg.ConstraintName == constraint
}

// chosen is a SQL condition: the user in alias picked their username. An account
// has one from its first moment, and until then it is not a name to show anybody.
func chosen(alias string) string { return `(` + alias + `.username ~ '^[a-z0-9_]{3,20}$')` }

// name is SQL for what the user in alias is called.
func name(alias string) string {
	return `COALESCE(NULLIF(` + alias + `.display_name, ''), CASE WHEN ` + chosen(alias) + ` THEN ` + alias + `.username END, '')`
}

// username is SQL for the username of the user in alias as viewer may see it.
// Somebody who does not show it to people they do not know does not show it here.
func username(alias, viewer string) string {
	return `CASE WHEN ` + chosen(alias) + ` AND (` + alias + `.username_public OR ` + alias + `.id = ` + viewer + ` OR ` + contacts.SharesActiveChat(alias+`.id`, viewer) + `)
		THEN ` + alias + `.username ELSE '' END`
}

func collect[T any](rows pgx.Rows, err error, what string, scan func(pgx.Rows) (T, error)) ([]T, error) {
	if err != nil {
		return nil, fmt.Errorf("%s: %w", what, err)
	}
	defer rows.Close()
	out := []T{}
	for rows.Next() {
		v, err := scan(rows)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", what, err)
		}
		out = append(out, v)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("%s: %w", what, err)
	}
	return out, nil
}
