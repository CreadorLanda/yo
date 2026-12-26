package keys

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// PhoneKeys are the identities of someone's devices, the last used first, for
// what the server closes and only they open.
func (r *Repository) PhoneKeys(ctx context.Context, userID uuid.UUID) ([][]byte, error) {
	rows, err := r.db.Query(ctx, `
		SELECT ik.public_key FROM identity_keys ik JOIN devices d ON d.id = ik.device_id
		WHERE ik.user_id = $1
		GROUP BY ik.public_key ORDER BY MAX(d.last_seen_at) DESC LIMIT 5
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("list phone keys: %w", err)
	}
	keys, err := pgx.CollectRows(rows, pgx.RowTo[[]byte])
	if err != nil {
		return nil, fmt.Errorf("list phone keys: %w", err)
	}
	return keys, nil
}
