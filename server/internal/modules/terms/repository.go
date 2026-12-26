package terms

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository stores acceptances.
type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Accept records the first time an account accepted a version. Hearing it again
// changes nothing: the time that matters is the first one.
func (r *Repository) Accept(ctx context.Context, userID uuid.UUID, version string) error {
	if _, err := r.db.Exec(ctx, `
		INSERT INTO terms_acceptances (user_id, version) VALUES ($1, $2::date)
		ON CONFLICT DO NOTHING
	`, userID, version); err != nil {
		return fmt.Errorf("accept terms: %w", err)
	}
	return nil
}
