package auth

import (
	"context"
	"crypto/subtle"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrCredentialConflict   = errors.New("credential_unavailable")
	ErrVerificationInvalid  = errors.New("verification_invalid")
	ErrVerificationExpired  = errors.New("verification_expired")
	ErrVerificationAttempts = errors.New("verification_attempts_exceeded")
)

// SessionRow is the slice of the sessions table the auth service needs.
// Revoked rows are still returned so the service can spot a replay.
type SessionRow struct {
	ID        uuid.UUID
	UserID    uuid.UUID
	DeviceID  uuid.UUID
	FamilyID  uuid.UUID
	ExpiresAt time.Time
	Revoked   bool
}

// Repository owns SQL access for this module. Queries live next to each
// other so a reviewer can see "all auth SQL" in one file.
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// UserByPhoneHash returns the user by hashed phone, or pgx.ErrNoRows.
func (r *Repository) UserByPhoneHash(ctx context.Context, hash []byte) (*User, error) {
	const q = `
		SELECT id, username, display_name, created_at, email, email_verified_at, pending_email, username_pending
		FROM users
		WHERE phone_hash = $1
	`
	row := r.db.QueryRow(ctx, q, hash)
	var u User
	if err := row.Scan(&u.ID, &u.Username, &u.DisplayName, &u.CreatedAt, &u.Email, &u.EmailVerifiedAt, &u.PendingEmail, &u.UsernamePending); err != nil {
		return nil, err
	}
	return &u, nil
}

// EmailTaken reports whether an account other than the one of this phone has
// the address.
func (r *Repository) EmailTaken(ctx context.Context, email string, phoneHash []byte) (bool, error) {
	var taken bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM users
			WHERE LOWER(email) = LOWER($1) AND phone_hash IS DISTINCT FROM $2
		)
	`, email, phoneHash).Scan(&taken)
	return taken, err
}

// CreateUser inserts a fresh user, returning the populated row. The name is
// not one that they chose, and stays marked so until they do.
func (r *Repository) CreateUser(ctx context.Context, phoneHash []byte, username, displayName, email string) (*User, error) {
	id := uuid.New()
	const q = `
		INSERT INTO users (id, phone_hash, username, display_name, email, username_pending)
		VALUES ($1, $2, $3, $4, NULLIF($5, ''), TRUE)
		RETURNING id, username, display_name, created_at, email, email_verified_at, pending_email, username_pending
	`
	row := r.db.QueryRow(ctx, q, id, phoneHash, username, displayName, email)
	var u User
	if err := row.Scan(&u.ID, &u.Username, &u.DisplayName, &u.CreatedAt, &u.Email, &u.EmailVerifiedAt, &u.PendingEmail, &u.UsernamePending); err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *Repository) UserByID(ctx context.Context, id uuid.UUID) (*User, error) {
	row := r.db.QueryRow(ctx, `
		SELECT id, username, display_name, created_at, email, email_verified_at, pending_email, username_pending
		FROM users WHERE id = $1
	`, id)
	var u User
	if err := row.Scan(&u.ID, &u.Username, &u.DisplayName, &u.CreatedAt, &u.Email, &u.EmailVerifiedAt, &u.PendingEmail, &u.UsernamePending); err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *Repository) PhoneHashByUser(ctx context.Context, id uuid.UUID) ([]byte, error) {
	var hash []byte
	err := r.db.QueryRow(ctx, `SELECT phone_hash FROM users WHERE id = $1`, id).Scan(&hash)
	return hash, err
}

func (r *Repository) ClearEmail(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx, `UPDATE users SET email = NULL, pending_email = NULL, email_verified_at = NULL, updated_at = NOW() WHERE id = $1`, id)
	return err
}

func (r *Repository) SetEmailChallenge(ctx context.Context, userID uuid.UUID, email string, codeHash []byte, expiresAt time.Time) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var owned bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2)`, email, userID).Scan(&owned); err != nil {
		return err
	}
	if owned {
		return ErrCredentialConflict
	}
	var currentEmail *string
	var verifiedAt *time.Time
	if err := tx.QueryRow(ctx, `SELECT email, email_verified_at FROM users WHERE id = $1 FOR UPDATE`, userID).Scan(&currentEmail, &verifiedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrCredentialConflict
		}
		return err
	}
	if currentEmail == nil || verifiedAt == nil {
		if _, err := tx.Exec(ctx, `UPDATE users SET email = $2, email_verified_at = NULL, pending_email = NULL, updated_at = NOW() WHERE id = $1`, userID, email); err != nil {
			return err
		}
	} else if !strings.EqualFold(*currentEmail, email) {
		if _, err := tx.Exec(ctx, `UPDATE users SET pending_email = $2, updated_at = NOW() WHERE id = $1`, userID, email); err != nil {
			return err
		}
	}
	if _, err := tx.Exec(ctx, `UPDATE email_verifications SET consumed_at = NOW() WHERE user_id = $1 AND consumed_at IS NULL`, userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO email_verifications (user_id, email, code_hash, expires_at) VALUES ($1, $2, $3, $4)`, userID, email, codeHash, expiresAt); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *Repository) VerifyEmail(ctx context.Context, userID uuid.UUID, codeHash []byte, now time.Time) (*User, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var id uuid.UUID
	var email string
	var stored []byte
	var expiresAt time.Time
	var attempts int
	err = tx.QueryRow(ctx, `
		SELECT id, email, code_hash, expires_at, attempts
		FROM email_verifications
		WHERE user_id = $1 AND consumed_at IS NULL
		ORDER BY created_at DESC LIMIT 1 FOR UPDATE
	`, userID).Scan(&id, &email, &stored, &expiresAt, &attempts)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrVerificationExpired
	}
	if err != nil {
		return nil, err
	}
	if !now.Before(expiresAt) {
		return nil, ErrVerificationExpired
	}
	if attempts >= 5 {
		return nil, ErrVerificationAttempts
	}
	if len(stored) != len(codeHash) || subtle.ConstantTimeCompare(stored, codeHash) != 1 {
		if _, err := tx.Exec(ctx, `UPDATE email_verifications SET attempts = attempts + 1 WHERE id = $1`, id); err != nil {
			return nil, err
		}
		if err := tx.Commit(ctx); err != nil {
			return nil, err
		}
		return nil, ErrVerificationInvalid
	}
	var u User
	if err := tx.QueryRow(ctx, `
		UPDATE users SET email = $2, pending_email = NULL, email_verified_at = $3, updated_at = NOW()
		WHERE id = $1
		RETURNING id, username, display_name, created_at, email, email_verified_at, pending_email, username_pending
	`, userID, email, now).Scan(&u.ID, &u.Username, &u.DisplayName, &u.CreatedAt, &u.Email, &u.EmailVerifiedAt, &u.PendingEmail, &u.UsernamePending); err != nil {
		if isUniqueViolation(err) {
			return nil, ErrCredentialConflict
		}
		return nil, err
	}
	if _, err := tx.Exec(ctx, `UPDATE email_verifications SET consumed_at = NOW() WHERE id = $1`, id); err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *Repository) CreatePhoneChange(ctx context.Context, userID uuid.UUID, destinationHash, codeHash []byte, expiresAt time.Time) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `
		UPDATE phone_change_challenges
		SET consumed_at = NOW()
		WHERE user_id = $1 AND consumed_at IS NULL
	`, userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO phone_change_challenges (user_id, destination_phone_hash, destination_code_hash, expires_at)
		VALUES ($1, $2, $3, $4)
	`, userID, destinationHash, codeHash, expiresAt); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *Repository) CompletePhoneChange(ctx context.Context, userID uuid.UUID, codeHash []byte, now time.Time) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var id uuid.UUID
	var destinationHash, stored []byte
	var expiresAt time.Time
	var attempts int
	err = tx.QueryRow(ctx, `
		SELECT id, destination_phone_hash, destination_code_hash, expires_at, attempts
		FROM phone_change_challenges
		WHERE user_id = $1 AND consumed_at IS NULL
		ORDER BY created_at DESC LIMIT 1 FOR UPDATE
	`, userID).Scan(&id, &destinationHash, &stored, &expiresAt, &attempts)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrVerificationExpired
	}
	if err != nil {
		return err
	}
	if !now.Before(expiresAt) {
		return ErrVerificationExpired
	}
	if attempts >= 5 {
		return ErrVerificationAttempts
	}
	if len(stored) != len(codeHash) || subtle.ConstantTimeCompare(stored, codeHash) != 1 {
		if _, err := tx.Exec(ctx, `UPDATE phone_change_challenges SET attempts = attempts + 1 WHERE id = $1`, id); err != nil {
			return err
		}
		if err := tx.Commit(ctx); err != nil {
			return err
		}
		return ErrVerificationInvalid
	}
	if _, err := tx.Exec(ctx, `UPDATE users SET phone_hash = $2, updated_at = NOW() WHERE id = $1`, userID, destinationHash); err != nil {
		if isUniqueViolation(err) {
			return ErrCredentialConflict
		}
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE phone_change_challenges SET consumed_at = NOW() WHERE id = $1`, id); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`, userID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

// CreateSession persists a (hashed) session and starts a new refresh-token
// family. Returns (sessionID, familyID) so callers can record both.
//
// Tokens are hashed before storage — the bearer keeps the originals.
func (r *Repository) CreateSession(ctx context.Context, userID, deviceID uuid.UUID, tokenHash, refreshHash []byte) (uuid.UUID, uuid.UUID, error) {
	id := uuid.New()
	family := uuid.New()
	const q = `
		INSERT INTO sessions (id, user_id, device_id, token_hash, refresh_hash, expires_at, family_id, last_used_at)
		VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days', $6, NOW())
	`
	_, err := r.db.Exec(ctx, q, id, userID, deviceID, tokenHash, refreshHash, family)
	if err != nil {
		return uuid.Nil, uuid.Nil, err
	}
	return id, family, nil
}

// SessionByRefreshHash looks up a session by the hashed refresh token,
// *including* revoked rows. The service uses the Revoked flag to spot a
// replay (the only legitimate caller has the live token, not a revoked
// one — anyone presenting a revoked token has stolen it).
func (r *Repository) SessionByRefreshHash(ctx context.Context, refreshHash []byte) (*SessionRow, error) {
	const q = `
		SELECT id, user_id, device_id, family_id, expires_at, revoked_at IS NOT NULL
		FROM sessions
		WHERE refresh_hash = $1
	`
	row := r.db.QueryRow(ctx, q, refreshHash)
	var s SessionRow
	if err := row.Scan(&s.ID, &s.UserID, &s.DeviceID, &s.FamilyID, &s.ExpiresAt, &s.Revoked); err != nil {
		return nil, err
	}
	return &s, nil
}

// RotateSession atomically marks the parent session revoked and inserts a
// new session row with fresh hashes in the same family. Returns the new
// session id. If the parent is already revoked or gone, no rows are
// affected and ErrAlreadyRevoked is returned — the service translates
// that to a "replay detected" path.
func (r *Repository) RotateSession(
	ctx context.Context,
	parent SessionRow,
	tokenHash, refreshHash []byte,
) (uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	ct, err := tx.Exec(ctx, `
		UPDATE sessions
		SET revoked_at = NOW()
		WHERE id = $1 AND revoked_at IS NULL
	`, parent.ID)
	if err != nil {
		return uuid.Nil, err
	}
	if ct.RowsAffected() == 0 {
		return uuid.Nil, ErrAlreadyRevoked
	}

	// A retried refresh can leave a twin (see ReissueSession). This one is in
	// use, so the twin was lost on the way.
	if _, err := tx.Exec(ctx, `
		UPDATE sessions SET revoked_at = NOW()
		WHERE parent_id = (SELECT parent_id FROM sessions WHERE id = $1)
		  AND revoked_at IS NULL
	`, parent.ID); err != nil {
		return uuid.Nil, err
	}

	newID := uuid.New()
	if _, err := tx.Exec(ctx, `
		INSERT INTO sessions
		    (id, user_id, device_id, token_hash, refresh_hash, expires_at, family_id, parent_id, last_used_at)
		VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days', $6, $7, NOW())
	`, newID, parent.UserID, parent.DeviceID, tokenHash, refreshHash, parent.FamilyID, parent.ID); err != nil {
		return uuid.Nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, err
	}
	return newID, nil
}

// ReissueSession gives a second session in exchange for a refresh token that
// was already exchanged, when the first one was never used: no socket was opened
// with it and it was not refreshed in turn. Otherwise, or when the family was
// revoked since, it returns ErrAlreadyRevoked.
//
// The first session stays valid for a minute, because two requests of the same
// device may have crossed and either answer can be the one it kept.
func (r *Repository) ReissueSession(ctx context.Context, exchanged SessionRow, tokenHash, refreshHash []byte) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	// Retries of the same token wait for each other here.
	if _, err := tx.Exec(ctx, `SELECT 1 FROM sessions WHERE id = $1 FOR UPDATE`, exchanged.ID); err != nil {
		return err
	}
	var live, used bool
	if err := tx.QueryRow(ctx, `
		SELECT COALESCE(bool_or(c.revoked_at IS NULL), FALSE),
		       COALESCE(bool_or(c.last_used_at > c.created_at
		           OR EXISTS (SELECT 1 FROM sessions g WHERE g.parent_id = c.id)), FALSE)
		FROM sessions c
		WHERE c.parent_id = $1
	`, exchanged.ID).Scan(&live, &used); err != nil {
		return err
	}
	if !live || used {
		return ErrAlreadyRevoked
	}
	if _, err := tx.Exec(ctx, `
		UPDATE sessions SET revoked_at = NOW()
		WHERE parent_id = $1 AND revoked_at IS NULL AND created_at < NOW() - INTERVAL '1 minute'
	`, exchanged.ID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO sessions
		    (id, user_id, device_id, token_hash, refresh_hash, expires_at, family_id, parent_id, last_used_at)
		VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days', $6, $7, NOW())
	`, uuid.New(), exchanged.UserID, exchanged.DeviceID, tokenHash, refreshHash, exchanged.FamilyID, exchanged.ID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// MarkSessionsUsed records that a device came with the tokens of its session.
// Only the first time: that is all ReissueSession asks.
func (r *Repository) MarkSessionsUsed(ctx context.Context, userID, deviceID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE sessions SET last_used_at = NOW()
		WHERE user_id = $1 AND device_id = $2 AND revoked_at IS NULL AND last_used_at <= created_at
	`, userID, deviceID)
	return err
}

// RevokeFamily marks every live session in a family revoked. Idempotent —
// already-revoked rows are left alone. Used both on logout (single device)
// and on replay detection (all devices in that family).
func (r *Repository) RevokeFamily(ctx context.Context, familyID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE sessions
		SET revoked_at = NOW()
		WHERE family_id = $1 AND revoked_at IS NULL
	`, familyID)
	return err
}

// RegisterDevice returns the id of the caller's device, reusing the row for a
// device that has signed in before.
//
// The comment here used to claim it inserted or updated; it only ever
// inserted, with a fresh uuid every time. Combined with a client that sent
// the constant "mobile" as its name, one handset ended up with 23 rows —
// each publishing its own pre-key bundle, of which only the most recently
// seen is ever handed out.
//
// deviceKey empty means an older client that cannot identify itself. Those
// still get a new row, because the alternative — guessing which existing row
// belongs to them — would hand someone else's device id to whoever asked.
func (r *Repository) RegisterDevice(ctx context.Context, userID uuid.UUID, name, platform, deviceKey string, signalIdentity []byte) (uuid.UUID, error) {
	if deviceKey != "" {
		const upsert = `
			INSERT INTO devices (id, user_id, name, platform, device_key, signal_identity)
			VALUES ($1, $2, $3, $4, $5, $6)
			ON CONFLICT (user_id, device_key) WHERE device_key IS NOT NULL
			DO UPDATE SET name = excluded.name,
			              platform = excluded.platform,
			              last_seen_at = NOW()
			RETURNING id
		`
		var out uuid.UUID
		err := r.db.QueryRow(ctx, upsert,
			uuid.New(), userID, name, platform, deviceKey, signalIdentity).Scan(&out)
		if err != nil {
			return uuid.Nil, err
		}
		return out, nil
	}

	const q = `
		INSERT INTO devices (id, user_id, name, platform, signal_identity)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id
	`
	row := r.db.QueryRow(ctx, q, uuid.New(), userID, name, platform, signalIdentity)
	var out uuid.UUID
	if err := row.Scan(&out); err != nil {
		return uuid.Nil, err
	}
	return out, nil
}

// --- Account PIN (#585) ----------------------------------------------------

// PinRecord is the PIN slice of a user row. Hash is nil when no PIN is set.
type PinRecord struct {
	Hash        *string
	SetAt       *time.Time
	Attempts    int
	LockedUntil *time.Time
}

func (r *Repository) PinRecordByUser(ctx context.Context, id uuid.UUID) (*PinRecord, error) {
	row := r.db.QueryRow(ctx, `
		SELECT pin_hash, pin_set_at, pin_attempts, pin_locked_until
		FROM users WHERE id = $1
	`, id)
	var rec PinRecord
	if err := row.Scan(&rec.Hash, &rec.SetAt, &rec.Attempts, &rec.LockedUntil); err != nil {
		return nil, err
	}
	return &rec, nil
}

// SetPinHash stores a new PIN hash unconditionally and clears any lockout.
func (r *Repository) SetPinHash(ctx context.Context, id uuid.UUID, hash string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE users
		SET pin_hash = $2, pin_set_at = NOW(), pin_attempts = 0, pin_locked_until = NULL, updated_at = NOW()
		WHERE id = $1
	`, id, hash)
	return err
}

// SetPinIfAbsent stores the hash only when no PIN is set yet, so two racing
// "create PIN" requests cannot both succeed. Reports whether it stored.
func (r *Repository) SetPinIfAbsent(ctx context.Context, id uuid.UUID, hash string) (bool, error) {
	ct, err := r.db.Exec(ctx, `
		UPDATE users
		SET pin_hash = $2, pin_set_at = NOW(), pin_attempts = 0, pin_locked_until = NULL, updated_at = NOW()
		WHERE id = $1 AND pin_hash IS NULL
	`, id, hash)
	if err != nil {
		return false, err
	}
	return ct.RowsAffected() == 1, nil
}

func (r *Repository) ClearPin(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE users
		SET pin_hash = NULL, pin_set_at = NULL, pin_attempts = 0, pin_locked_until = NULL, updated_at = NOW()
		WHERE id = $1
	`, id)
	return err
}

// RecordPinFailure bumps the attempt counter and, every fifth failure,
// starts a lockout. Returns the lock deadline when this failure started
// one (nil otherwise) so the caller can answer "locked" instead of "wrong".
func (r *Repository) RecordPinFailure(ctx context.Context, id uuid.UUID, now time.Time) (*time.Time, error) {
	// One atomic increment: concurrent failures cannot lose a count.
	var attempts int
	if err := r.db.QueryRow(ctx, `
		UPDATE users SET pin_attempts = pin_attempts + 1, updated_at = NOW()
		WHERE id = $1
		RETURNING pin_attempts
	`, id).Scan(&attempts); err != nil {
		return nil, err
	}
	if attempts%pinLockoutThreshold != 0 {
		return nil, nil
	}
	until := now.Add(pinLockoutDuration(attempts))
	if _, err := r.db.Exec(ctx, `
		UPDATE users SET pin_locked_until = $2 WHERE id = $1
	`, id, until); err != nil {
		return nil, err
	}
	return &until, nil
}

func (r *Repository) ResetPinAttempts(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE users SET pin_attempts = 0, pin_locked_until = NULL, updated_at = NOW() WHERE id = $1
	`, id)
	return err
}

// UserByVerifiedEmail returns the id of the account whose *verified* email
// matches (case-insensitive), or pgx.ErrNoRows.
func (r *Repository) UserByVerifiedEmail(ctx context.Context, email string) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT id FROM users
		WHERE LOWER(email) = LOWER($1) AND email_verified_at IS NOT NULL
	`, email).Scan(&id)
	return id, err
}

func (r *Repository) CreatePinResetChallenge(ctx context.Context, userID uuid.UUID, email string, codeHash []byte, expiresAt time.Time) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `
		UPDATE pin_reset_challenges SET consumed_at = NOW()
		WHERE user_id = $1 AND consumed_at IS NULL
	`, userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO pin_reset_challenges (user_id, email, code_hash, expires_at)
		VALUES ($1, $2, $3, $4)
	`, userID, email, codeHash, expiresAt); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// ConsumePinResetChallenge mirrors VerifyEmail's challenge handling: at
// most five wrong codes, expiry is closed at the boundary, and a match
// consumes the challenge exactly once.
func (r *Repository) ConsumePinResetChallenge(ctx context.Context, userID uuid.UUID, codeHash []byte, now time.Time) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var id uuid.UUID
	var stored []byte
	var expiresAt time.Time
	var attempts int
	err = tx.QueryRow(ctx, `
		SELECT id, code_hash, expires_at, attempts
		FROM pin_reset_challenges
		WHERE user_id = $1 AND consumed_at IS NULL
		ORDER BY created_at DESC LIMIT 1 FOR UPDATE
	`, userID).Scan(&id, &stored, &expiresAt, &attempts)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrVerificationExpired
	}
	if err != nil {
		return err
	}
	if !now.Before(expiresAt) {
		return ErrVerificationExpired
	}
	if attempts >= 5 {
		return ErrVerificationAttempts
	}
	if len(stored) != len(codeHash) || subtle.ConstantTimeCompare(stored, codeHash) != 1 {
		if _, err := tx.Exec(ctx, `UPDATE pin_reset_challenges SET attempts = attempts + 1 WHERE id = $1`, id); err != nil {
			return err
		}
		if err := tx.Commit(ctx); err != nil {
			return err
		}
		return ErrVerificationInvalid
	}
	if _, err := tx.Exec(ctx, `UPDATE pin_reset_challenges SET consumed_at = NOW() WHERE id = $1`, id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// --- Active sessions (#585) ------------------------------------------------

// ActiveSessionRow is one live session (the current head row of a refresh
// family) joined with its device. TokenHash stays server-side only.
type ActiveSessionRow struct {
	ID         uuid.UUID
	FamilyID   uuid.UUID
	DeviceID   uuid.UUID
	DeviceName string
	Platform   string
	CreatedAt  time.Time
	LastUsedAt time.Time
	ExpiresAt  time.Time
	TokenHash  []byte
}

func (r *Repository) ActiveSessions(ctx context.Context, userID uuid.UUID) ([]ActiveSessionRow, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id, s.family_id, s.device_id, d.name, d.platform,
		       (SELECT MIN(root.created_at) FROM sessions root WHERE root.family_id = s.family_id),
		       s.last_used_at, s.expires_at, s.token_hash
		FROM sessions s
		JOIN devices d ON d.id = s.device_id
		WHERE s.user_id = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()
		ORDER BY s.last_used_at DESC, s.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []ActiveSessionRow
	for rows.Next() {
		var s ActiveSessionRow
		if err := rows.Scan(&s.ID, &s.FamilyID, &s.DeviceID, &s.DeviceName, &s.Platform,
			&s.CreatedAt, &s.LastUsedAt, &s.ExpiresAt, &s.TokenHash); err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

func (r *Repository) HasActiveSession(ctx context.Context, userID uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM sessions
			WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
		)
	`, userID).Scan(&ok)
	return ok, err
}

// HasDeviceSession reports whether this device still holds a live session.
// Read-only EXISTS: HTTP auth calls it on every request, so it must not
// list sessions or write last_used_at.
func (r *Repository) HasDeviceSession(ctx context.Context, userID, deviceID uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM sessions
			WHERE user_id = $1 AND device_id = $2 AND revoked_at IS NULL AND expires_at > NOW()
		)
	`, userID, deviceID).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("has device session: %w", err)
	}
	return ok, nil
}

// RevokeSessionFamily revokes the family of one of the user's own sessions.
// Returns false when no such session belongs to the user.
func (r *Repository) RevokeSessionFamily(ctx context.Context, userID, sessionID uuid.UUID) (bool, error) {
	var familyID uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT family_id FROM sessions WHERE id = $1 AND user_id = $2
	`, sessionID, userID).Scan(&familyID)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	if err := r.RevokeFamily(ctx, familyID); err != nil {
		return false, err
	}
	return true, nil
}

// RevokeOtherFamilies revokes every live family of the user except one.
func (r *Repository) RevokeOtherFamilies(ctx context.Context, userID, exceptFamily uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE sessions SET revoked_at = NOW()
		WHERE user_id = $1 AND revoked_at IS NULL AND family_id <> $2
	`, userID, exceptFamily)
	return err
}

// SessionCreatedAtByTokenHash returns when the caller's session FAMILY
// began (the root row's created_at), not the head row's: refresh rotation
// inserts a fresh row, so a long-lived session that refreshed a minute ago
// is not "fresh" (#585 review point 2). Used to let a session created by
// OTP minutes ago set an account PIN without a second SMS.
func (r *Repository) SessionCreatedAtByTokenHash(ctx context.Context, userID uuid.UUID, tokenHash []byte) (time.Time, bool, error) {
	var createdAt time.Time
	err := r.db.QueryRow(ctx, `
		SELECT (SELECT MIN(created_at) FROM sessions root WHERE root.family_id = s.family_id)
		FROM sessions s
		WHERE s.user_id = $1 AND s.token_hash = $2 AND s.revoked_at IS NULL AND s.expires_at > NOW()
		ORDER BY s.created_at DESC LIMIT 1
	`, userID, tokenHash).Scan(&createdAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, false, nil
	}
	if err != nil {
		return time.Time{}, false, err
	}
	return createdAt, true, nil
}

// FamilyStartedAt returns when a refresh-token family began (its root
// row's created_at). Used by the not-me report to tell the "new" session
// from older ones (#585 review point 1).
func (r *Repository) FamilyStartedAt(ctx context.Context, familyID uuid.UUID) (time.Time, error) {
	var startedAt time.Time
	err := r.db.QueryRow(ctx, `
		SELECT MIN(created_at) FROM sessions WHERE family_id = $1
	`, familyID).Scan(&startedAt)
	return startedAt, err
}

// RevokeSessionFamilyIfNewer revokes one of the user's sessions only when
// its family began strictly after `after` (the reporter's own family
// start). Older families are never touched. Returns false when nothing
// was revoked (unknown, someone else's, or not newer).
func (r *Repository) RevokeSessionFamilyIfNewer(ctx context.Context, userID, sessionID uuid.UUID, after time.Time) (bool, error) {
	var familyID uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT family_id FROM sessions WHERE id = $1 AND user_id = $2
	`, sessionID, userID).Scan(&familyID)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	startedAt, err := r.FamilyStartedAt(ctx, familyID)
	if err != nil {
		return false, err
	}
	if !startedAt.After(after) {
		return false, nil
	}
	if err := r.RevokeFamily(ctx, familyID); err != nil {
		return false, err
	}
	return true, nil
}

// RevokeFamiliesNewerThan revokes every live family of the user that began
// strictly after `after`, except the given family. Returns rows revoked.
func (r *Repository) RevokeFamiliesNewerThan(ctx context.Context, userID uuid.UUID, after time.Time, exceptFamily uuid.UUID) (int64, error) {
	ct, err := r.db.Exec(ctx, `
		UPDATE sessions SET revoked_at = NOW()
		WHERE user_id = $1 AND revoked_at IS NULL AND family_id <> $2
		  AND family_id IN (
			SELECT family_id FROM sessions
			GROUP BY family_id
			HAVING MIN(created_at) > $3
		  )
	`, userID, exceptFamily, after)
	if err != nil {
		return 0, err
	}
	return ct.RowsAffected(), nil
}

// LoginBlockedUntil returns when fresh logins are blocked until (zero when
// not blocked). Set by a "that was not me" report (#585 §2).
func (r *Repository) LoginBlockedUntil(ctx context.Context, userID uuid.UUID) (time.Time, error) {
	var until *time.Time
	if err := r.db.QueryRow(ctx, `SELECT login_blocked_until FROM users WHERE id = $1`, userID).Scan(&until); err != nil {
		return time.Time{}, err
	}
	if until == nil {
		return time.Time{}, nil
	}
	return *until, nil
}

func (r *Repository) SetLoginBlockedUntil(ctx context.Context, userID uuid.UUID, until time.Time) error {
	_, err := r.db.Exec(ctx, `UPDATE users SET login_blocked_until = $2 WHERE id = $1`, userID, until)
	return err
}

// RevokeAllSessions revokes every live session of the user (used after an
// email PIN reset: whoever holds an old session loses it).
func (r *Repository) RevokeAllSessions(ctx context.Context, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE sessions SET revoked_at = NOW()
		WHERE user_id = $1 AND revoked_at IS NULL
	`, userID)
	return err
}

// ErrAlreadyRevoked is returned by RotateSession when the parent row was
// already revoked (or removed). The service treats it as a replay signal.
var ErrAlreadyRevoked = errors.New("session_already_revoked")

// IsNoRows is a small helper so callers don't import pgx just to test it.
func IsNoRows(err error) bool { return err != nil && errors.Is(err, pgx.ErrNoRows) }
