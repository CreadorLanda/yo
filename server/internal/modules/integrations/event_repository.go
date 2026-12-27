package integrations

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// eventRow is one thing someone is told of.
type eventRow struct {
	UserID         uuid.UUID
	Toolkit        string
	Event          string
	Target         string
	TargetName     string
	SubscriptionID string
}

// subscriberRow is an event with the account it is about.
type subscriberRow struct {
	eventRow
	AccountID    string
	AccountLabel string
	AccountRef   string
}

// Events is everything someone is told of, per toolkit.
func (r *Repository) Events(ctx context.Context, userID uuid.UUID) (map[string][]eventRow, error) {
	rows, err := r.db.Query(ctx, `
		SELECT toolkit, event, target, target_name, subscription_id
		FROM integration_events WHERE user_id = $1 ORDER BY created_at, target
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("list events: %w", err)
	}
	defer rows.Close()
	out := map[string][]eventRow{}
	for rows.Next() {
		e := eventRow{UserID: userID}
		if err := rows.Scan(&e.Toolkit, &e.Event, &e.Target, &e.TargetName, &e.SubscriptionID); err != nil {
			return nil, fmt.Errorf("list events: %w", err)
		}
		out[e.Toolkit] = append(out[e.Toolkit], e)
	}
	return out, rows.Err()
}

func (r *Repository) SaveEvent(ctx context.Context, e eventRow) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO integration_events (user_id, toolkit, event, target, target_name, subscription_id)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (user_id, toolkit, event, target) DO UPDATE
		SET target_name = EXCLUDED.target_name, subscription_id = EXCLUDED.subscription_id
	`, e.UserID, e.Toolkit, e.Event, e.Target, e.TargetName, e.SubscriptionID)
	if err != nil {
		return fmt.Errorf("save event: %w", err)
	}
	return nil
}

// DeleteEvent returns the subscription behind the event, and whether nothing
// else uses it. An event that was off is neither.
func (r *Repository) DeleteEvent(ctx context.Context, userID uuid.UUID, toolkit, event, target string) (id string, last bool, err error) {
	err = r.db.QueryRow(ctx, `
		WITH gone AS (
			DELETE FROM integration_events
			WHERE user_id = $1 AND toolkit = $2 AND event = $3 AND target = $4
			RETURNING subscription_id
		)
		SELECT g.subscription_id, NOT EXISTS (
			SELECT 1 FROM integration_events e
			WHERE e.subscription_id = g.subscription_id
			  AND (e.user_id, e.toolkit, e.event, e.target) <> ($1, $2, $3, $4)
		) FROM gone g
	`, userID, toolkit, event, target).Scan(&id, &last)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", false, nil
	}
	if err != nil {
		return "", false, fmt.Errorf("delete event: %w", err)
	}
	return id, last, nil
}

// Subscribers is who a subscription is for, while their account is active.
func (r *Repository) Subscribers(ctx context.Context, subscriptionID string) ([]subscriberRow, error) {
	rows, err := r.db.Query(ctx, `
		SELECT e.user_id, e.toolkit, e.event, e.target, e.target_name, e.subscription_id,
		       c.provider_account_id, c.account_label, c.account_ref
		FROM integration_events e
		JOIN integration_connections c ON c.user_id = e.user_id AND c.toolkit = e.toolkit
		WHERE e.subscription_id = $1 AND c.status = 'active'
	`, subscriptionID)
	if err != nil {
		return nil, fmt.Errorf("list subscribers: %w", err)
	}
	defer rows.Close()
	var out []subscriberRow
	for rows.Next() {
		var s subscriberRow
		if err := rows.Scan(&s.UserID, &s.Toolkit, &s.Event, &s.Target, &s.TargetName, &s.SubscriptionID,
			&s.AccountID, &s.AccountLabel, &s.AccountRef); err != nil {
			return nil, fmt.Errorf("list subscribers: %w", err)
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// HasAccount says whether an account at the provider is one of ours, and in use.
func (r *Repository) HasAccount(ctx context.Context, accountID string) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM integration_connections WHERE provider_account_id = $1 AND status = 'active')
	`, accountID).Scan(&ok)
	return ok, err
}

// Expire marks an account whose access ended. ok is false when it is not one of
// ours, or was marked before.
func (r *Repository) Expire(ctx context.Context, accountID string) (userID uuid.UUID, toolkit string, ok bool, err error) {
	err = r.db.QueryRow(ctx, `
		UPDATE integration_connections SET status = 'expired'
		WHERE provider_account_id = $1 AND status = 'active'
		RETURNING user_id, toolkit
	`, accountID).Scan(&userID, &toolkit)
	if errors.Is(err, pgx.ErrNoRows) {
		return uuid.Nil, "", false, nil
	}
	if err != nil {
		return uuid.Nil, "", false, fmt.Errorf("expire connection: %w", err)
	}
	return userID, toolkit, true, nil
}
