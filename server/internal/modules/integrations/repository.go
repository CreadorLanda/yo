package integrations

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

const connectionColumns = `user_id, toolkit, provider, provider_account_id, status, account_label, account_ref, connected_at, last_used_at`

func scanConnection(row pgx.Row) (connectionRow, error) {
	var c connectionRow
	err := row.Scan(&c.UserID, &c.Toolkit, &c.Provider, &c.ProviderAccountID, &c.Status, &c.AccountLabel, &c.AccountRef, &c.ConnectedAt, &c.LastUsedAt)
	return c, err
}

func (r *Repository) Get(ctx context.Context, userID uuid.UUID, toolkit string) (connectionRow, error) {
	c, err := scanConnection(r.db.QueryRow(ctx,
		`SELECT `+connectionColumns+` FROM integration_connections WHERE user_id = $1 AND toolkit = $2`, userID, toolkit))
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ErrNotConnected
	}
	return c, err
}

func (r *Repository) ListByUser(ctx context.Context, userID uuid.UUID) ([]connectionRow, error) {
	rows, err := r.db.Query(ctx,
		`SELECT `+connectionColumns+` FROM integration_connections WHERE user_id = $1`, userID)
	if err != nil {
		return nil, fmt.Errorf("list connections: %w", err)
	}
	defer rows.Close()
	var out []connectionRow
	for rows.Next() {
		c, err := scanConnection(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// SavePending starts (or restarts) a link. One that is not active is replaced:
// the person may open the consent screen more than once, or link again what
// expired. connected_at stays, and says that it was once.
func (r *Repository) SavePending(ctx context.Context, userID uuid.UUID, toolkit, provider, accountID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO integration_connections (user_id, toolkit, provider, provider_account_id)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id, toolkit) DO UPDATE
		SET provider = EXCLUDED.provider, provider_account_id = EXCLUDED.provider_account_id,
		    status = 'pending', account_label = '', account_ref = '', created_at = now()
		WHERE integration_connections.status <> 'active'
	`, userID, toolkit, provider, accountID)
	return err
}

func (r *Repository) Activate(ctx context.Context, userID uuid.UUID, toolkit, label, ref string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE integration_connections SET status = 'active', account_label = $3, account_ref = $4, connected_at = now()
		WHERE user_id = $1 AND toolkit = $2
	`, userID, toolkit, label, ref)
	return err
}

func (r *Repository) Delete(ctx context.Context, userID uuid.UUID, toolkit string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM integration_connections WHERE user_id = $1 AND toolkit = $2`, userID, toolkit)
	return err
}

func (r *Repository) Touch(ctx context.Context, userID uuid.UUID, toolkit string) error {
	_, err := r.db.Exec(ctx,
		`UPDATE integration_connections SET last_used_at = now() WHERE user_id = $1 AND toolkit = $2`, userID, toolkit)
	return err
}

// Bots allowed to use each of a person's connections.
func (r *Repository) Grants(ctx context.Context, userID uuid.UUID) (map[string][]BotRef, error) {
	rows, err := r.db.Query(ctx, `
		SELECT g.toolkit, u.id, COALESCE(u.username, ''), COALESCE(u.display_name, '')
		FROM integration_grants g JOIN users u ON u.id = g.bot_id
		WHERE g.user_id = $1 ORDER BY g.created_at
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("list grants: %w", err)
	}
	defer rows.Close()
	out := map[string][]BotRef{}
	for rows.Next() {
		var toolkit string
		var b BotRef
		if err := rows.Scan(&toolkit, &b.ID, &b.Username, &b.DisplayName); err != nil {
			return nil, err
		}
		out[toolkit] = append(out[toolkit], b)
	}
	return out, rows.Err()
}

func (r *Repository) Granted(ctx context.Context, userID uuid.UUID, toolkit string, botID uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM integration_grants WHERE user_id = $1 AND toolkit = $2 AND bot_id = $3)
	`, userID, toolkit, botID).Scan(&ok)
	return ok, err
}

func (r *Repository) SetGrant(ctx context.Context, userID uuid.UUID, toolkit string, botID uuid.UUID, allowed bool) error {
	if !allowed {
		_, err := r.db.Exec(ctx,
			`DELETE FROM integration_grants WHERE user_id = $1 AND toolkit = $2 AND bot_id = $3`, userID, toolkit, botID)
		return err
	}
	_, err := r.db.Exec(ctx, `
		INSERT INTO integration_grants (user_id, toolkit, bot_id) VALUES ($1, $2, $3)
		ON CONFLICT DO NOTHING
	`, userID, toolkit, botID)
	return err
}

// VerifiedBot resolves a bot by id or username, and says whether it is
// verified. Only verified bots can be granted an account.
func (r *Repository) VerifiedBot(ctx context.Context, ref string) (uuid.UUID, bool, error) {
	var id uuid.UUID
	var verified bool
	q := `SELECT b.user_id, b.verified FROM bots b JOIN users u ON u.id = b.user_id WHERE `
	var err error
	if parsed, perr := uuid.Parse(ref); perr == nil {
		err = r.db.QueryRow(ctx, q+`b.user_id = $1`, parsed).Scan(&id, &verified)
	} else {
		err = r.db.QueryRow(ctx, q+`lower(u.username) = lower($1)`, ref).Scan(&id, &verified)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return uuid.Nil, false, ErrBotNotFound
	}
	return id, verified, err
}
