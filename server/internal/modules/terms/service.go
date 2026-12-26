package terms

import (
	"context"

	"github.com/google/uuid"
)

type store interface {
	Accept(ctx context.Context, userID uuid.UUID, version string) error
}

// Service checks the version before it is recorded.
type Service struct{ repo store }

func NewService(repo store) *Service { return &Service{repo: repo} }

// Accept records that userID accepted a published version.
//
// Only a published one: the record is worth something because it says which text
// was on the screen, and a free-form version would say nothing.
func (s *Service) Accept(ctx context.Context, userID uuid.UUID, version string) error {
	if !published(version) {
		return ErrUnknownVersion
	}
	return s.repo.Accept(ctx, userID, version)
}
