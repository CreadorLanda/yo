package auth

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
	"golang.org/x/crypto/argon2"
)

// Account PIN (#585, sections 1-2). The PIN is a second factor required
// after the SMS OTP on a new device, and to confirm sensitive actions
// (session revocation) when it is set. Only a peppered Argon2id hash is
// stored; the PIN itself never touches the database, Redis, or a response.
//
// TODO(#585 section 3): the 7-day waiting recovery flows (forgot PIN with
// no verified email, "I lost my number") are NOT implemented. Without a
// verified email the email reset below simply has no code to send, and the
// account stays recoverable only from an already-signed-in session or by
// SMS re-authentication. Do not fake a wait here without the full
// cancellable state machine from the issue.

const (
	pinPendingTTL       = 5 * time.Minute
	pinLockoutThreshold = 5
	pinMinLen           = 6
	pinMaxLen           = 12
)

const (
	argon2Time    = 3
	argon2Memory  = 19 * 1024 // KiB (~19 MiB)
	argon2Threads = 2
	argon2KeyLen  = 32
	argon2SaltLen = 16
)

// validAccountPIN reports whether pin is 6-12 ASCII digits. The client pad
// only produces digits; the server still enforces it so a direct API caller
// cannot store a weaker secret shape.
func validAccountPIN(pin string) bool {
	if len(pin) < pinMinLen || len(pin) > pinMaxLen {
		return false
	}
	for _, r := range pin {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

// pinLockoutDuration grows with every lockout cycle: 15m, 30m, 1h, 2h, ...
// capped at 24h. attempts is the counter value that just hit a multiple of
// pinLockoutThreshold.
func pinLockoutDuration(attempts int) time.Duration {
	cycle := attempts / pinLockoutThreshold
	shift := cycle - 1
	if shift < 0 {
		shift = 0
	}
	d := 15 * time.Minute
	for i := 0; i < shift; i++ {
		d *= 2
		if d >= 24*time.Hour {
			return 24 * time.Hour
		}
	}
	if d > 24*time.Hour {
		return 24 * time.Hour
	}
	return d
}

// pepperedPIN pre-hashes the PIN with HMAC-SHA256 under the server pepper
// (cfg.OTPPepper, the only pepper this server has). A database leak alone
// then does not permit offline grinding: the attacker also needs the pepper.
func pepperedPIN(pin, pepper string) []byte {
	mac := hmac.New(sha256.New, []byte(pepper))
	_, _ = mac.Write([]byte(pin))
	return mac.Sum(nil)
}

// hashAccountPIN returns an Argon2id verifier in a self-describing format:
//
//	argon2id$<memoryKiB>$<iterations>$<parallelism>$<b64 salt>$<b64 hash>
func hashAccountPIN(pin, pepper string) (string, error) {
	salt := make([]byte, argon2SaltLen)
	if _, err := rand.Read(salt); err != nil {
		return "", fmt.Errorf("pin salt: %w", err)
	}
	hash := argon2.IDKey(pepperedPIN(pin, pepper), salt, argon2Time, argon2Memory, argon2Threads, argon2KeyLen)
	enc := base64.RawURLEncoding.EncodeToString
	return strings.Join([]string{
		"argon2id",
		strconv.Itoa(argon2Memory),
		strconv.Itoa(argon2Time),
		strconv.Itoa(argon2Threads),
		enc(salt),
		enc(hash),
	}, "$"), nil
}

// pinMatches recomputes the verifier for pin and compares in constant time.
// Any malformed stored value simply does not match.
func pinMatches(stored, pin, pepper string) bool {
	parts := strings.Split(stored, "$")
	if len(parts) != 6 || parts[0] != "argon2id" {
		return false
	}
	memory, err1 := strconv.ParseUint(parts[1], 10, 32)
	iterations, err2 := strconv.ParseUint(parts[2], 10, 32)
	threads, err3 := strconv.ParseUint(parts[3], 10, 32)
	salt, err4 := base64.RawURLEncoding.DecodeString(parts[4])
	want, err5 := base64.RawURLEncoding.DecodeString(parts[5])
	if err1 != nil || err2 != nil || err3 != nil || err4 != nil || err5 != nil || len(want) == 0 {
		return false
	}
	got := argon2.IDKey(pepperedPIN(pin, pepper), salt, uint32(iterations), uint32(memory), uint8(threads), uint32(len(want)))
	return subtle.ConstantTimeCompare(got, want) == 1
}

// verifyAccountPin checks pin against the stored hash, recording failures
// (and lockouts) and clearing the counter on success. Errors: ErrNoPinSet,
// ErrPinLocked, ErrInvalidPin.
func (s *Service) verifyAccountPin(ctx context.Context, userID uuid.UUID, pin string) error {
	if !validAccountPIN(pin) {
		return ErrInvalidPin
	}
	rec, err := s.repo.PinRecordByUser(ctx, userID)
	if err != nil {
		return fmt.Errorf("load pin: %w", err)
	}
	if rec.Hash == nil {
		return ErrNoPinSet
	}
	now := time.Now().UTC()
	if rec.LockedUntil != nil && now.Before(*rec.LockedUntil) {
		return ErrPinLocked
	}
	if !pinMatches(*rec.Hash, pin, s.cfg.OTPPepper) {
		lockedUntil, err := s.repo.RecordPinFailure(ctx, userID, now)
		if err != nil {
			return fmt.Errorf("record pin failure: %w", err)
		}
		if lockedUntil != nil {
			return ErrPinLocked
		}
		return ErrInvalidPin
	}
	if rec.Attempts > 0 || rec.LockedUntil != nil {
		if err := s.repo.ResetPinAttempts(ctx, userID); err != nil {
			return fmt.Errorf("reset pin attempts: %w", err)
		}
	}
	return nil
}

func (s *Service) pinStatus(ctx context.Context, userID uuid.UUID) (*PinStatusResponse, error) {
	rec, err := s.repo.PinRecordByUser(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("load pin: %w", err)
	}
	return &PinStatusResponse{PinSet: rec.Hash != nil, PinSetAt: rec.SetAt}, nil
}

// PinStatus is the authed GET /auth/pin/status handler's service call.
func (s *Service) PinStatus(ctx context.Context, userID uuid.UUID) (*PinStatusResponse, error) {
	return s.pinStatus(ctx, userID)
}

// SetPIN creates the account PIN for the first time. It requires a fresh
// SMS re-authentication code (POST /auth/reauth/start first), because the
// caller proves possession of the account number, not of a PIN that does
// not exist yet.
func (s *Service) SetPIN(ctx context.Context, userID uuid.UUID, accessToken string, in PinSetRequest) (*PinStatusResponse, error) {
	if !validAccountPIN(in.PIN) {
		return nil, ErrInvalidCredential
	}
	status, err := s.pinStatus(ctx, userID)
	if err != nil {
		return nil, err
	}
	if status.PinSet {
		return nil, ErrPinAlreadySet
	}
	// A session created by OTP moments ago has already proven the number:
	// no second SMS at registration (#585 review answer 1). Older sessions
	// still need a fresh SMS re-auth code.
	fresh := false
	if accessToken != "" {
		if createdAt, found, err := s.repo.SessionCreatedAtByTokenHash(ctx, userID, sha256Bytes(accessToken)); err == nil && found && time.Since(createdAt) < 10*time.Minute {
			fresh = true
		}
	}
	if !fresh {
		if err := s.consumeReauth(ctx, userID, in.ReauthCode); err != nil {
			return nil, err
		}
	}
	hash, err := hashAccountPIN(in.PIN, s.cfg.OTPPepper)
	if err != nil {
		return nil, err
	}
	stored, err := s.repo.SetPinIfAbsent(ctx, userID, hash)
	if err != nil {
		return nil, fmt.Errorf("store pin: %w", err)
	}
	if !stored {
		return nil, ErrPinAlreadySet
	}
	s.notifyCredentialChange(ctx, userID, "pin_set")
	return s.pinStatus(ctx, userID)
}

// ChangePIN replaces the account PIN after proving the current one.
func (s *Service) ChangePIN(ctx context.Context, userID uuid.UUID, in PinChangeRequest) (*PinStatusResponse, error) {
	if !validAccountPIN(in.NewPIN) {
		return nil, ErrInvalidCredential
	}
	if err := s.verifyAccountPin(ctx, userID, in.CurrentPIN); err != nil {
		return nil, err
	}
	hash, err := hashAccountPIN(in.NewPIN, s.cfg.OTPPepper)
	if err != nil {
		return nil, err
	}
	if err := s.repo.SetPinHash(ctx, userID, hash); err != nil {
		return nil, fmt.Errorf("store pin: %w", err)
	}
	s.notifyCredentialChange(ctx, userID, "pin_changed")
	return s.pinStatus(ctx, userID)
}

// RemovePIN deletes the account PIN. It requires the current PIN plus a
// fresh SMS re-authentication code, so a stolen unlocked phone alone cannot
// silently drop the second factor.
func (s *Service) RemovePIN(ctx context.Context, userID uuid.UUID, in PinRemoveRequest) (*PinStatusResponse, error) {
	if err := s.verifyAccountPin(ctx, userID, in.CurrentPIN); err != nil {
		return nil, err
	}
	if err := s.consumeReauth(ctx, userID, in.ReauthCode); err != nil {
		return nil, err
	}
	if err := s.repo.ClearPin(ctx, userID); err != nil {
		return nil, fmt.Errorf("clear pin: %w", err)
	}
	s.notifyCredentialChange(ctx, userID, "pin_removed")
	return s.pinStatus(ctx, userID)
}

// --- PIN-gated login -------------------------------------------------------

type pinPending struct {
	UserID    uuid.UUID `json:"user_id"`
	Device    string    `json:"device"`
	Platform  string    `json:"platform"`
	DeviceKey string    `json:"device_key,omitempty"`
	// Email requested at /auth/verify, carried so the verification challenge
	// starts only after the PIN checks (#585 review point 1).
	Email string `json:"email,omitempty"`
}

func pinPendingKey(token string) string { return "pin-pending:" + sha256Hex(token) }

// issuePinPending mints the short-lived opaque token handed back when
// /auth/verify stops at the PIN step. Only its hash is stored, with a
// 5-minute TTL, mirroring how OTPs are kept in Redis.
func (s *Service) issuePinPending(ctx context.Context, userID uuid.UUID, device, platform, deviceKey, email string) (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("pin pending token: %w", err)
	}
	token := base64.RawURLEncoding.EncodeToString(buf)
	raw, err := json.Marshal(pinPending{UserID: userID, Device: device, Platform: platform, DeviceKey: deviceKey, Email: email})
	if err != nil {
		return "", fmt.Errorf("pin pending payload: %w", err)
	}
	if err := s.rdb.Set(ctx, pinPendingKey(token), raw, pinPendingTTL).Err(); err != nil {
		return "", fmt.Errorf("store pin pending token: %w", err)
	}
	return token, nil
}

func (s *Service) loadPinPending(ctx context.Context, token string) (*pinPending, error) {
	raw, err := s.rdb.Get(ctx, pinPendingKey(token)).Bytes()
	if errors.Is(err, redis.Nil) {
		return nil, ErrPinPendingExpired
	}
	if err != nil {
		return nil, fmt.Errorf("load pin pending token: %w", err)
	}
	var p pinPending
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, ErrPinPendingExpired
	}
	return &p, nil
}

// VerifyPINLogin completes a PIN-gated login: it checks the PIN, then runs
// exactly the device-register + session-create tail of Verify. A wrong PIN
// leaves the pending token alive so the user can retry (until the account
// lockout or the 5-minute TTL ends it); success consumes it.
func (s *Service) VerifyPINLogin(ctx context.Context, in PinVerifyRequest) (*VerifyResult, error) {
	pending, err := s.loadPinPending(ctx, in.PinPendingToken)
	if err != nil {
		return nil, err
	}
	if err := s.verifyAccountPin(ctx, pending.UserID, in.PIN); err != nil {
		return nil, err
	}
	// Consume atomically: two concurrent correct-PIN requests must not both
	// mint sessions from one pending token.
	if _, err := s.rdb.GetDel(ctx, pinPendingKey(in.PinPendingToken)).Bytes(); err != nil {
		return nil, ErrPinPendingExpired
	}
	if blockedUntil, err := s.repo.LoginBlockedUntil(ctx, pending.UserID); err != nil {
		return nil, fmt.Errorf("check login block: %w", err)
	} else if blockedUntil.After(time.Now().UTC()) {
		return nil, ErrLoginBlocked
	}

	hadActiveSession, err := s.repo.HasActiveSession(ctx, pending.UserID)
	if err != nil {
		return nil, fmt.Errorf("check active sessions: %w", err)
	}
	deviceID, err := s.repo.RegisterDevice(ctx, pending.UserID, pending.Device, pending.Platform, pending.DeviceKey, []byte{})
	if err != nil {
		return nil, fmt.Errorf("register device: %w", err)
	}
	user, err := s.repo.UserByID(ctx, pending.UserID)
	if err != nil {
		return nil, fmt.Errorf("load user: %w", err)
	}
	// Email challenge starts only now, after the PIN (#585 review point 1).
	emailCode, emailSent := "", false
	if pending.Email != "" {
		emailCode, emailSent, err = s.emailAtSignIn(ctx, user.ID, pending.Email)
		if err != nil {
			return nil, err
		}
		user, err = s.repo.UserByID(ctx, user.ID)
		if err != nil {
			return nil, fmt.Errorf("load user: %w", err)
		}
	}
	tokens, err := s.issueTokens(user.ID, deviceID)
	if err != nil {
		return nil, err
	}
	if _, _, err := s.repo.CreateSession(ctx, user.ID, deviceID,
		sha256Bytes(tokens.AccessToken), sha256Bytes(tokens.RefreshToken)); err != nil {
		return nil, fmt.Errorf("persist session: %w", err)
	}
	if hadActiveSession {
		s.notifyNewLogin(ctx, user.ID, pending.Device)
	}
	return &VerifyResult{Tokens: tokens, User: user, EmailCode: emailCode, EmailSent: emailSent}, nil
}

// --- Email-based PIN reset (verified email only) ---------------------------

func pinResetDigest(userID uuid.UUID, code, pepper string) string {
	return otpDigest("pin-reset:"+userID.String(), code, pepper)
}

func pinResetTriesKey(email string) string { return "rl:auth:pin-reset-try:" + sha256Hex(email) }

// RequestPinResetByEmail issues a one-time code to the account's verified
// email. The response is deliberately uniform: an unknown or unverified
// address returns the same success with no code sent (and no dev_code), so
// this endpoint cannot be used to enumerate accounts. The returned code is
// only ever exposed in dev mode by the controller.
func (s *Service) RequestPinResetByEmail(ctx context.Context, email string) (string, error) {
	email = normalizeEmail(email)
	if !validEmail(email) {
		return "", ErrInvalidCredential
	}
	if err := s.takeBucket(ctx, "rl:auth:pin-reset:"+sha256Hex(email), 5, time.Hour); err != nil {
		return "", err
	}
	// A new code, new tries.
	_ = s.rdb.Del(ctx, pinResetTriesKey(email)).Err()
	userID, err := s.repo.UserByVerifiedEmail(ctx, email)
	if IsNoRows(err) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("lookup verified email: %w", err)
	}
	code := randomDigits(6)
	if err := s.repo.CreatePinResetChallenge(ctx, userID, email,
		[]byte(pinResetDigest(userID, code, s.cfg.OTPPepper)), time.Now().UTC().Add(10*time.Minute)); err != nil {
		return "", fmt.Errorf("store pin reset challenge: %w", err)
	}
	if s.emailSender != nil {
		if err := s.emailSender.Send(ctx, email, code); err != nil {
			return "", fmt.Errorf("%w: send pin reset code: %v", ErrVerificationDeliveryUnavailable, err)
		}
	} else if !s.codesInAnswers() {
		return "", ErrVerificationDeliveryUnavailable
	}
	return code, nil
}

// ResetPinByEmail consumes a reset code and installs a new PIN. Every old
// session is revoked: whoever held a signed-in device no longer has it,
// because the legitimate owner just proved they lost the PIN.
func (s *Service) ResetPinByEmail(ctx context.Context, in ResetPinRequest) error {
	email := normalizeEmail(in.Email)
	if !validEmail(email) || !validAccountPIN(in.PIN) {
		return ErrInvalidCredential
	}
	// Counted before looking, so that too many is said of any address too.
	if err := s.takeBucket(ctx, pinResetTriesKey(email), 5, 10*time.Minute); err != nil {
		return ErrVerificationAttempts
	}
	userID, err := s.repo.UserByVerifiedEmail(ctx, email)
	if IsNoRows(err) {
		// Same failure as a wrong code: no enumeration.
		return ErrVerificationInvalid
	}
	if err != nil {
		return fmt.Errorf("lookup verified email: %w", err)
	}
	if err := s.repo.ConsumePinResetChallenge(ctx, userID,
		[]byte(pinResetDigest(userID, in.Code, s.cfg.OTPPepper)), time.Now().UTC()); err != nil {
		if errors.Is(err, ErrVerificationExpired) {
			return ErrVerificationInvalid
		}
		return err
	}
	hash, err := hashAccountPIN(in.PIN, s.cfg.OTPPepper)
	if err != nil {
		return err
	}
	if err := s.repo.SetPinHash(ctx, userID, hash); err != nil {
		return fmt.Errorf("store pin: %w", err)
	}
	if err := s.repo.RevokeAllSessions(ctx, userID); err != nil {
		return fmt.Errorf("revoke sessions after pin reset: %w", err)
	}
	s.notifyCredentialChange(ctx, userID, "pin_reset")
	return nil
}
