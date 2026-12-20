package groups

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

var (
	// ErrInviteNotFound covers unknown, expired and revoked links alike, and
	// links whose maker is no longer an admin: none of them may say which.
	ErrInviteNotFound   = errors.New("invite_not_found")
	ErrInvalidInviteTTL = errors.New("invalid_invite_expiry")
)

// InviteTTLs are the expiries a link can have, in seconds; 0 is never.
var InviteTTLs = []int{3600, 86400, 7 * 86400, 0}

// newInviteCode is 96 random bits, URL-safe: 16 characters nobody can guess.
func newInviteCode() (string, error) {
	b := make([]byte, 12)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("invite code: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func validInviteTTL(seconds int) bool {
	for _, v := range InviteTTLs {
		if v == seconds {
			return true
		}
	}
	return false
}

// CreateInvite makes a new link. Only admins, who can add people anyway.
func (s *Service) CreateInvite(ctx context.Context, groupID, actor uuid.UUID, ttlSeconds int) (Invite, error) {
	if err := s.requireAdmin(ctx, groupID, actor); err != nil {
		return Invite{}, err
	}
	if !validInviteTTL(ttlSeconds) {
		return Invite{}, ErrInvalidInviteTTL
	}
	code, err := newInviteCode()
	if err != nil {
		return Invite{}, err
	}
	var expires *time.Time
	if ttlSeconds > 0 {
		at := time.Now().UTC().Add(time.Duration(ttlSeconds) * time.Second)
		expires = &at
	}
	return s.repo.CreateInvite(ctx, groupID, actor, code, expires)
}

// Invites lists the links that still work.
func (s *Service) Invites(ctx context.Context, groupID, actor uuid.UUID) ([]Invite, error) {
	if err := s.requireAdmin(ctx, groupID, actor); err != nil {
		return nil, err
	}
	return s.repo.ActiveInvites(ctx, groupID)
}

func (s *Service) RevokeInvite(ctx context.Context, groupID, actor uuid.UUID, code string) error {
	if err := s.requireAdmin(ctx, groupID, actor); err != nil {
		return err
	}
	ok, err := s.repo.RevokeInvite(ctx, groupID, code)
	if err != nil {
		return err
	}
	if !ok {
		return ErrInviteNotFound
	}
	return nil
}

func (s *Service) PreviewInvite(ctx context.Context, code string, viewer uuid.UUID) (InvitePreview, error) {
	return s.repo.PreviewInvite(ctx, code, viewer)
}

// JoinByInvite puts the user in the group the link is for. Joining again is
// not an error: the person is sent to the chat they are already in.
func (s *Service) JoinByInvite(ctx context.Context, code string, userID uuid.UUID) (JoinInviteResponse, error) {
	groupID, joined, err := s.repo.JoinViaInvite(ctx, code, userID)
	if err != nil {
		return JoinInviteResponse{}, err
	}
	if joined {
		// Members refresh, and rotate their sender keys to include the newcomer.
		s.announceMemberChange(ctx, groupID)
	}
	return JoinInviteResponse{GroupID: groupID, Joined: joined}, nil
}
