package admin

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

var (
	ErrNotStaff            = errors.New("not_staff")
	ErrForbidden           = errors.New("forbidden")
	ErrNotFound            = errors.New("not_found")
	ErrInvalidVerification = errors.New("invalid_verification")
	ErrInvalidRole         = errors.New("invalid_role")
	ErrLastOwner           = errors.New("last_owner")
	ErrOwnRole             = errors.New("own_role")
)

const (
	defaultLimit = 25
	maxLimit     = 100
)

type Service struct {
	store Store
	now   func() time.Time
	// activity tells a bot's owner about a decision (#327); nil in tests.
	activity activityfeed.Recorder
}

func NewService(store Store) *Service {
	return &Service{store: store, now: time.Now}
}

// Me returns the team member behind id, or ErrNotStaff.
func (s *Service) Me(ctx context.Context, id uuid.UUID) (Me, error) {
	return s.store.Member(ctx, id)
}

func (s *Service) Stats(ctx context.Context) (Stats, error) {
	return s.store.Stats(ctx, s.now().UTC())
}

func clampPage(limit, offset int) (int, int) {
	if limit <= 0 {
		limit = defaultLimit
	}
	if limit > maxLimit {
		limit = maxLimit
	}
	if offset < 0 {
		offset = 0
	}
	return limit, offset
}

func (s *Service) normalize(q ListQuery) (ListQuery, error) {
	if q.Verification != "" && !q.Verification.valid() {
		return q, ErrInvalidVerification
	}
	q.Limit, q.Offset = clampPage(q.Limit, q.Offset)
	return q, nil
}

func (s *Service) Users(ctx context.Context, q ListQuery) (Page[UserRow], error) {
	q, err := s.normalize(q)
	if err != nil {
		return Page[UserRow]{}, err
	}
	return s.store.ListUsers(ctx, q)
}

func (s *Service) Channels(ctx context.Context, q ListQuery) (Page[ChannelRow], error) {
	q, err := s.normalize(q)
	if err != nil {
		return Page[ChannelRow]{}, err
	}
	return s.store.ListChannels(ctx, q)
}

func (s *Service) Bots(ctx context.Context, q ListQuery) (Page[BotRow], error) {
	q, err := s.normalize(q)
	if err != nil {
		return Page[BotRow]{}, err
	}
	return s.store.ListBots(ctx, q)
}

func (s *Service) Audit(ctx context.Context, limit, offset int) (Page[AuditEntry], error) {
	limit, offset = clampPage(limit, offset)
	return s.store.ListAudit(ctx, limit, offset)
}

// SetVerification changes the badge of a person, channel or bot. Admins may
// grant any badge but the official one, which only an owner grants or takes
// away: it is what tells people a message comes from ZwoSocial.
func (s *Service) SetVerification(ctx context.Context, actor Me, t TargetType, id uuid.UUID, req SetVerificationRequest) error {
	if !actor.Role.AtLeast(RoleAdmin) {
		return ErrForbidden
	}
	if !req.Verification.valid() {
		return ErrInvalidVerification
	}
	label, current, err := s.store.Target(ctx, t, id)
	if err != nil {
		return err
	}
	if (req.Verification == VerificationOfficial || current == VerificationOfficial) && !actor.Role.AtLeast(RoleOwner) {
		return ErrForbidden
	}
	detail := map[string]any{"from": string(current), "to": string(req.Verification)}
	if req.Note != "" {
		detail["note"] = req.Note
	}
	return s.store.ApplyVerification(ctx, t, id, req.Verification, AuditRecord{
		ActorID: actor.ID, ActorUsername: actor.Username, Action: ActionSetVerification,
		TargetLabel: label, Detail: detail,
	})
}

// SetStaffRole puts a person on the team, changes their role or takes them
// off it. Only owners do this, never to themselves (another owner must), and
// the team always keeps at least one owner.
func (s *Service) SetStaffRole(ctx context.Context, actor Me, id uuid.UUID, role Role) error {
	if !actor.Role.AtLeast(RoleOwner) {
		return ErrForbidden
	}
	if !role.valid() {
		return ErrInvalidRole
	}
	if id == actor.ID {
		return ErrOwnRole
	}
	username, current, err := s.store.UserRole(ctx, id)
	if err != nil {
		return err
	}
	return s.store.ApplyStaffRole(ctx, id, role, AuditRecord{
		ActorID: actor.ID, ActorUsername: actor.Username, Action: ActionSetStaffRole,
		TargetLabel: "@" + username,
		Detail:      map[string]any{"from": string(current), "to": string(role)},
	})
}
