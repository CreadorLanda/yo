// Package adminaudit is the record of what the team changes from the admin
// panel. More than one module changes things for the team, and each writes its
// line in the same transaction as the change, so that neither is there without
// the other.
package adminaudit

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
)

// Record is one change.
type Record struct {
	// Actor is uuid.Nil for a change that the server made by itself.
	Actor uuid.UUID
	// ActorUsername is kept beside the account, and still reads when that is gone.
	ActorUsername string
	Action        string
	// TargetType is one of the words that the table knows: "user", "channel",
	// "bot", "creator" or "creation".
	TargetType  string
	TargetID    uuid.UUID
	TargetLabel string
	Detail      map[string]any
}

// Execer is a transaction, or a pool.
type Execer interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// Write adds a line to the record.
func Write(ctx context.Context, db Execer, r Record) error {
	if r.Detail == nil {
		r.Detail = map[string]any{}
	}
	detail, err := json.Marshal(r.Detail)
	if err != nil {
		return fmt.Errorf("admin audit detail: %w", err)
	}
	var actor any
	if r.Actor != uuid.Nil {
		actor = r.Actor
	}
	if _, err = db.Exec(ctx, `
		INSERT INTO admin_audit (actor_id, actor_username, action, target_type, target_id, target_label, detail)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		actor, r.ActorUsername, r.Action, r.TargetType, r.TargetID, r.TargetLabel,
		// As text: in the pool's exec mode a []byte goes as bytea, which a
		// jsonb column refuses.
		string(detail)); err != nil {
		return fmt.Errorf("admin write audit: %w", err)
	}
	return nil
}
