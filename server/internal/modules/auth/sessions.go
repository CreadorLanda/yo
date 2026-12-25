package auth

import (
	"context"
	"crypto/subtle"
	"fmt"
	"sort"
	"time"

	"github.com/google/uuid"
)

// Active-session management (#585 section 2).
//
// A "session" here is one refresh-token family: refresh rotation replaces
// the head row but keeps the family, so listing live head rows lists each
// signed-in device exactly once. Revoking a session revokes its whole
// family, so the device can no longer refresh. Access JWTs are checked
// against the live sessions table on every authenticated HTTP request and
// on the WebSocket handshake, so a revoked device loses API and realtime
// access immediately. Refresh is dead immediately as well.

// currentSessionRow picks the caller's own live session: an exact match on
// the presented access token's hash when available, else the caller's most
// recent live session on this device.
func currentSessionRow(rows []ActiveSessionRow, deviceID uuid.UUID, accessToken string) *ActiveSessionRow {
	if accessToken != "" {
		want := sha256Bytes(accessToken)
		for i := range rows {
			if len(rows[i].TokenHash) == len(want) && subtle.ConstantTimeCompare(rows[i].TokenHash, want) == 1 {
				return &rows[i]
			}
		}
	}
	var best *ActiveSessionRow
	for i := range rows {
		if rows[i].DeviceID != deviceID {
			continue
		}
		if best == nil || rows[i].CreatedAt.After(best.CreatedAt) {
			best = &rows[i]
		}
	}
	return best
}

// RequirePinWhenSet is requirePinWhenSet for other modules that must not
// import this package: destroying a key backup is as sensitive as ending
// sessions, and follows the same rule.
func (s *Service) RequirePinWhenSet(ctx context.Context, userID uuid.UUID, pin string) error {
	return s.requirePinWhenSet(ctx, userID, pin)
}

// requirePinWhenSet enforces the account PIN for session revocation when
// one is configured (issue: a person holding an unlocked phone must not be
// able to expel the owner from their other devices). With no PIN set the
// header is ignored. A wrong PIN counts towards the PIN lockout.
func (s *Service) requirePinWhenSet(ctx context.Context, userID uuid.UUID, pin string) error {
	rec, err := s.repo.PinRecordByUser(ctx, userID)
	if err != nil {
		return fmt.Errorf("load pin: %w", err)
	}
	if rec.Hash == nil {
		return nil
	}
	return s.verifyAccountPin(ctx, userID, pin)
}

// ListSessions returns the user's live sessions, current one first.
func (s *Service) ListSessions(ctx context.Context, userID, deviceID uuid.UUID, accessToken string) ([]SessionView, error) {
	rows, err := s.repo.ActiveSessions(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("list sessions: %w", err)
	}
	current := currentSessionRow(rows, deviceID, accessToken)
	views := make([]SessionView, 0, len(rows))
	// One line per family: a retried refresh can leave two live rows for a while.
	shown := make(map[uuid.UUID]bool, len(rows))
	if current != nil {
		shown[current.FamilyID] = true
	}
	for i := range rows {
		isCurrent := current != nil && rows[i].ID == current.ID
		if shown[rows[i].FamilyID] && !isCurrent {
			continue
		}
		shown[rows[i].FamilyID] = true
		views = append(views, SessionView{
			ID:         rows[i].ID,
			DeviceID:   rows[i].DeviceID,
			DeviceName: rows[i].DeviceName,
			Platform:   rows[i].Platform,
			CreatedAt:  rows[i].CreatedAt,
			LastUsedAt: rows[i].LastUsedAt,
			ExpiresAt:  rows[i].ExpiresAt,
			Current:    isCurrent,
		})
	}
	sort.SliceStable(views, func(i, j int) bool {
		if views[i].Current != views[j].Current {
			return views[i].Current
		}
		return views[i].LastUsedAt.After(views[j].LastUsedAt)
	})
	return views, nil
}

// RevokeSession terminates one of the user's sessions by id (as returned by
// ListSessions). Another user's session id is indistinguishable from a
// nonexistent one.
func (s *Service) RevokeSession(ctx context.Context, userID, sessionID uuid.UUID, pin string) error {
	if err := s.requirePinWhenSet(ctx, userID, pin); err != nil {
		return err
	}
	revoked, err := s.repo.RevokeSessionFamily(ctx, userID, sessionID)
	if err != nil {
		return fmt.Errorf("revoke session: %w", err)
	}
	if !revoked {
		return ErrSessionNotFound
	}
	s.notifyCredentialChange(ctx, userID, "session_revoked")
	return nil
}

// RevokeOtherSessions terminates every session except the caller's.
func (s *Service) RevokeOtherSessions(ctx context.Context, userID, deviceID uuid.UUID, accessToken, pin string) error {
	if err := s.requirePinWhenSet(ctx, userID, pin); err != nil {
		return err
	}
	rows, err := s.repo.ActiveSessions(ctx, userID)
	if err != nil {
		return fmt.Errorf("list sessions: %w", err)
	}
	current := currentSessionRow(rows, deviceID, accessToken)
	if current == nil {
		return ErrSessionNotFound
	}
	if err := s.repo.RevokeOtherFamilies(ctx, userID, current.FamilyID); err != nil {
		return fmt.Errorf("revoke other sessions: %w", err)
	}
	s.notifyCredentialChange(ctx, userID, "sessions_revoked")
	return nil
}

// ReportNotMe handles "that was not me" for a new-login notice: revoke the
// named session (or every other NEWER session) and block fresh logins for
// 24 hours. (#585 §2, hardened per review point 1)
//
// Guards, because this endpoint is as powerful as ending sessions:
//   - when an account PIN is set it must be presented (X-Account-Pin),
//     exactly like DELETE /auth/sessions — an unlocked phone or a
//     SIM-swapped session must not be able to expel the owner;
//   - only families that began AFTER the reporter's own family can be
//     revoked (the "new" sign-in), never older ones — a hijacked new
//     session cannot kick out the owner's older devices;
//   - the 24h login block is set only when something was actually
//     revoked, so a bogus report cannot lock the owner out for a day.
func (s *Service) ReportNotMe(ctx context.Context, userID, deviceID uuid.UUID, accessToken, pin string, in NotMeRequest) error {
	if err := s.requirePinWhenSet(ctx, userID, pin); err != nil {
		return err
	}
	rows, err := s.repo.ActiveSessions(ctx, userID)
	if err != nil {
		return fmt.Errorf("list sessions: %w", err)
	}
	current := currentSessionRow(rows, deviceID, accessToken)
	if current == nil {
		return ErrSessionNotFound
	}
	reporterStart, err := s.repo.FamilyStartedAt(ctx, current.FamilyID)
	if err != nil {
		return fmt.Errorf("reporter family start: %w", err)
	}

	revoked := false
	if in.SessionID != nil {
		ok, err := s.repo.RevokeSessionFamilyIfNewer(ctx, userID, *in.SessionID, reporterStart)
		if err != nil {
			return fmt.Errorf("revoke reported session: %w", err)
		}
		if !ok {
			return ErrSessionNotFound
		}
		revoked = true
	} else if in.RevokeOthers {
		n, err := s.repo.RevokeFamiliesNewerThan(ctx, userID, reporterStart, current.FamilyID)
		if err != nil {
			return fmt.Errorf("revoke newer sessions: %w", err)
		}
		if n == 0 {
			return ErrSessionNotFound
		}
		revoked = true
	}
	if !revoked {
		return ErrSessionNotFound
	}
	if err := s.repo.SetLoginBlockedUntil(ctx, userID, time.Now().UTC().Add(24*time.Hour)); err != nil {
		return fmt.Errorf("block logins: %w", err)
	}
	s.notifyCredentialChange(ctx, userID, "new_login_rejected")
	return nil
}
