package auth

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

// Sentinel errors translated to HTTP status by the controller.
var (
	ErrInvalidCode                     = errors.New("invalid_code")
	ErrCodeExpired                     = errors.New("code_expired")
	ErrRateLimited                     = errors.New("rate_limited")
	ErrInvalidRefresh                  = errors.New("invalid_refresh")
	ErrNotImplemented                  = errors.New("not_implemented")
	ErrReauthentication                = errors.New("reauthentication_required")
	ErrInvalidCredential               = errors.New("invalid_credential")
	ErrVerificationDeliveryUnavailable = errors.New("verification_delivery_unavailable")
	ErrInvalidPin                      = errors.New("invalid_pin")
	ErrPinLocked                       = errors.New("pin_locked")
	ErrPinAlreadySet                   = errors.New("pin_already_set")
	ErrNoPinSet                        = errors.New("no_pin_set")
	ErrPinPendingExpired               = errors.New("pin_pending_expired")
	ErrSessionNotFound                 = errors.New("session_not_found")
	ErrLoginBlocked                    = errors.New("login_blocked")
)

const (
	otpTTL               = 5 * time.Minute
	maxOTPVerifyAttempts = 5
)

const consumeOTPScript = `
local stored = redis.call("GET", KEYS[1])
if not stored then return 0 end
if stored ~= ARGV[1] then return -1 end
redis.call("DEL", KEYS[1])
return 1
`

const peekOTPScript = `
local stored = redis.call("GET", KEYS[1])
if not stored then return 0 end
if stored ~= ARGV[1] then return -1 end
return 1
`

const consumeReauthScript = `
local stored = redis.call("GET", KEYS[1])
if not stored then return 0 end
if stored == ARGV[1] then
  redis.call("DEL", KEYS[1], KEYS[2])
  return 1
end
local attempts = redis.call("INCR", KEYS[2])
redis.call("EXPIRE", KEYS[2], ARGV[2])
if attempts >= tonumber(ARGV[3]) then
  redis.call("DEL", KEYS[1], KEYS[2])
  return -2
end
return -1
`

const issueReauthScript = `
redis.call("SET", KEYS[1], ARGV[1], "EX", ARGV[2])
redis.call("DEL", KEYS[2])
return 1
`

// Service holds the business logic for auth. Controllers stay thin.
type Service struct {
	repo          *Repository
	rdb           *redis.Client
	smsPerHour    int64
	cfg           config.JWTConfig
	emailSender   EmailSender
	phoneSender   PhoneSender
	notifier      CredentialNotifier
	activity      activityfeed.Recorder
	sockets       SocketCloser
	allowDevCodes func() bool
}

// SocketCloser closes the live connections of devices that no longer hold a
// session (the realtime hub). Optional.
type SocketCloser interface {
	KeepOnly(userID uuid.UUID, devices map[uuid.UUID]bool) int
}

func NewService(repo *Repository, rdb *redis.Client, cfg config.JWTConfig) *Service {
	return &Service{repo: repo, rdb: rdb, cfg: cfg}
}

func (s *Service) WithEmailSender(sender EmailSender) *Service {
	s.emailSender = sender
	return s
}

func (s *Service) WithPhoneSender(sender PhoneSender) *Service {
	s.phoneSender = sender
	return s
}

// WithSocketCloser closes a revoked session's WebSocket at once (#590).
func (s *Service) WithSocketCloser(c SocketCloser) *Service {
	s.sockets = c
	return s
}

func (s *Service) WithCredentialNotifier(notifier CredentialNotifier) *Service {
	s.notifier = notifier
	return s
}

// WithActivity keeps security notices in the activity tab, which sends their
// push. A push that was swiped away is otherwise the only trace of a sign-in.
func (s *Service) WithActivity(a activityfeed.Recorder) *Service {
	s.activity = a
	return s
}

// codesInAnswers: nothing has to be delivered, the answer has the code.
func (s *Service) codesInAnswers() bool { return s.allowDevCodes != nil && s.allowDevCodes() }

func (s *Service) WithDevVerificationCodes(allow func() bool) *Service {
	s.allowDevCodes = allow
	return s
}

// Start issues a 6-digit OTP for the phone, stores only its HMAC digest in
// Redis with a 5 minute TTL, and hands delivery to the configured sender.
// Production responses contain metadata only; dev may return the code.
func (s *Service) Start(ctx context.Context, phone string) (code string, err error) {
	// per-phone rate limit
	rlKey := "rl:auth:start:" + sha256Hex(phone)
	if err := s.takeBucket(ctx, rlKey, 5, time.Minute); err != nil {
		return "", err
	}
	// Five a minute is three hundred an hour: enough to harass one person.
	if err := s.takeWindow(ctx, "rl:auth:start-hour:"+sha256Hex(phone), 10, time.Hour); err != nil {
		return "", err
	}
	if err := s.takeSMSBudget(ctx, phone); err != nil {
		return "", err
	}
	code = randomDigits(6)
	// Never keep the OTP itself in Redis. A read-only Redis compromise must
	// not immediately become an account takeover.
	if err := s.rdb.Set(ctx, otpKey(phone), otpDigest(phone, code, s.cfg.OTPPepper), otpTTL).Err(); err != nil {
		return "", fmt.Errorf("store otp: %w", err)
	}
	_ = s.rdb.Del(ctx, otpVerifyAttemptsKey(phone), emailTakenKey(phone)).Err()
	if err := s.deliverPhoneCode(ctx, phone, code); err != nil {
		return "", err
	}
	return code, nil
}

// maxEmailsTaken is how many addresses of other people one code goes past.
const maxEmailsTaken = 3

func emailTakenKey(phone string) string { return "auth:otp:taken:" + sha256Hex(phone) }

// VerifyResult is the outcome of an OTP exchange. When PinRequired is set,
// no tokens were issued: the caller must complete the login through
// POST /auth/pin/verify with PinPendingToken.
type VerifyResult struct {
	Tokens          *Tokens
	User            *User
	EmailCode       string
	EmailSent       bool
	PinRequired     bool
	PinPendingToken string
}

// Verify exchanges (phone, code) for a fresh access + refresh token pair,
// creating the user lazily on first login. When the account has a PIN, the
// OTP alone is not enough: Verify stops before issuing any session tokens
// and returns a short-lived pending token for the PIN step instead.
func (s *Service) Verify(ctx context.Context, in VerifyRequest) (*VerifyResult, error) {
	email := normalizeEmail(in.Email)
	if email != "" {
		if !validEmail(email) {
			return nil, ErrInvalidCredential
		}
		if s.emailSender == nil && !s.codesInAnswers() {
			return nil, ErrVerificationDeliveryUnavailable
		}
	}
	if err := s.takeBucket(ctx, otpVerifyAttemptsKey(in.Phone), maxOTPVerifyAttempts, time.Minute); err != nil {
		return nil, err
	}
	phoneHash := sha256Bytes(in.Phone)
	if email != "" {
		// An address that is somebody else's is said while the code is still
		// good, so that they go on without another text (#813). Only to whoever
		// has the right code: to anyone else it would tell who has an account.
		if err := s.otpScript(ctx, peekOTPScript, in); err != nil {
			return nil, err
		}
		taken, err := s.repo.EmailTaken(ctx, email, phoneHash)
		if err != nil {
			return nil, fmt.Errorf("look for email: %w", err)
		}
		if taken {
			// A few, for whoever has more than one address. Not a way to ask who
			// has an account with the code of one's own phone.
			if err := s.takeBucket(ctx, emailTakenKey(in.Phone), maxEmailsTaken-1, otpTTL); err != nil {
				_ = s.rdb.Del(ctx, otpKey(in.Phone)).Err()
			}
			return nil, ErrCredentialConflict
		}
	}
	if err := s.otpScript(ctx, consumeOTPScript, in); err != nil {
		return nil, err
	}

	user, err := s.repo.UserByPhoneHash(ctx, phoneHash)
	if IsNoRows(err) {
		user, err = s.repo.CreateUser(ctx, phoneHash, placeholderUsername(), "", email)
	}
	if err != nil {
		if isUniqueViolation(err) {
			return nil, ErrCredentialConflict
		}
		return nil, fmt.Errorf("load/create user: %w", err)
	}
	// A "that was not me" report blocks fresh logins for 24h (#585 §2).
	// Existing sessions keep working; only new logins stop here.
	if blockedUntil, err := s.repo.LoginBlockedUntil(ctx, user.ID); err != nil {
		return nil, fmt.Errorf("check login block: %w", err)
	} else if blockedUntil.After(time.Now().UTC()) {
		return nil, ErrLoginBlocked
	}

	// Two-step login (#585): with a PIN set, SMS possession alone must not
	// yield tokens (that is the SIM-swap hole this closes). Park the login
	// behind an opaque 5-minute pending token; the device is only
	// registered once the PIN checks out in VerifyPINLogin. The email
	// challenge is deliberately NOT started here: whoever holds only the
	// SMS code must not be able to overwrite pending_email before the PIN.
	pinRec, err := s.repo.PinRecordByUser(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("load pin: %w", err)
	}
	if pinRec.Hash != nil {
		pendingToken, err := s.issuePinPending(ctx, user.ID, in.Device, in.Platform, in.DeviceKey, email)
		if err != nil {
			return nil, err
		}
		return &VerifyResult{
			PinRequired:     true,
			PinPendingToken: pendingToken,
		}, nil
	}

	emailCode, emailSent := "", false
	if email != "" {
		emailCode, emailSent, err = s.emailAtSignIn(ctx, user.ID, email)
		if err != nil {
			return nil, err
		}
		user, err = s.repo.UserByID(ctx, user.ID)
		if err != nil {
			return nil, err
		}
	}

	hadActiveSession, err := s.repo.HasActiveSession(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("check active sessions: %w", err)
	}

	// Signal identity is supplied by the device on first registration; for now
	// the skeleton inserts an empty placeholder so the row exists.
	deviceID, err := s.repo.RegisterDevice(ctx, user.ID, in.Device, in.Platform, in.DeviceKey, []byte{})
	if err != nil {
		return nil, fmt.Errorf("register device: %w", err)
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
		s.notifyNewLogin(ctx, user.ID, in.Device)
	}
	return &VerifyResult{Tokens: tokens, User: user, EmailCode: emailCode, EmailSent: emailSent}, nil
}

// otpScript runs one of the scripts that look at the code of a phone.
func (s *Service) otpScript(ctx context.Context, script string, in VerifyRequest) error {
	result, err := s.rdb.Eval(ctx, script, []string{otpKey(in.Phone)}, otpDigest(in.Phone, in.Code, s.cfg.OTPPepper)).Int()
	if err != nil {
		return fmt.Errorf("verify otp: %w", err)
	}
	switch result {
	case 1:
		return nil
	case 0:
		return ErrCodeExpired
	default:
		return ErrInvalidCode
	}
}

func (s *Service) StartReauth(ctx context.Context, userID uuid.UUID, phone string) (string, error) {
	phone = normalizePhone(phone)
	if err := s.takeBucket(ctx, "rl:auth:reauth:"+userID.String(), 5, time.Minute); err != nil {
		return "", err
	}
	hash, err := s.repo.PhoneHashByUser(ctx, userID)
	if err != nil || !hmac.Equal(hash, sha256Bytes(phone)) {
		return "", ErrReauthentication
	}
	code := randomDigits(6)
	if _, err := s.rdb.Eval(ctx, issueReauthScript,
		[]string{reauthKey(userID), reauthAttemptsKey(userID)},
		otpDigest(userID.String(), code, s.cfg.OTPPepper), int(otpTTL/time.Second)).Int(); err != nil {
		return "", fmt.Errorf("store reauth code: %w", err)
	}
	if err := s.deliverPhoneCode(ctx, phone, code); err != nil {
		return "", err
	}
	return code, nil
}

func (s *Service) StartEmailVerification(ctx context.Context, userID uuid.UUID, in EmailVerificationRequest) (string, error) {
	email := normalizeEmail(in.Email)
	if !validEmail(email) {
		return "", ErrInvalidCredential
	}
	if err := s.consumeReauth(ctx, userID, in.ReauthCode); err != nil {
		return "", err
	}
	return s.startEmailVerification(ctx, userID, email)
}

func (s *Service) startEmailVerification(ctx context.Context, userID uuid.UUID, email string) (string, error) {
	code := randomDigits(6)
	if err := s.repo.SetEmailChallenge(ctx, userID, email, []byte(otpDigest("email", code, s.cfg.OTPPepper)), time.Now().UTC().Add(10*time.Minute)); err != nil {
		if errors.Is(err, ErrCredentialConflict) {
			return "", ErrCredentialConflict
		}
		return "", err
	}
	if s.emailSender != nil {
		if err := s.emailSender.Send(ctx, email, code); err != nil {
			return "", fmt.Errorf("%w: send email verification: %v", ErrVerificationDeliveryUnavailable, err)
		}
	} else if !s.codesInAnswers() {
		return "", ErrVerificationDeliveryUnavailable
	}
	return code, nil
}

// emailAtSignIn starts the verification of the address given with the phone. A
// code that could not be sent does not undo the sign-in: the one of the phone is
// spent by now, and the address can be confirmed later in Settings.
func (s *Service) emailAtSignIn(ctx context.Context, userID uuid.UUID, email string) (code string, sent bool, err error) {
	code, err = s.startEmailVerification(ctx, userID, email)
	if errors.Is(err, ErrVerificationDeliveryUnavailable) {
		log.Warn().Err(err).Msg("sign-in went on without the email code")
		return "", false, nil
	}
	return code, err == nil, err
}

func (s *Service) VerifyEmail(ctx context.Context, userID uuid.UUID, code string) (*User, error) {
	user, err := s.repo.VerifyEmail(ctx, userID, []byte(otpDigest("email", code, s.cfg.OTPPepper)), time.Now().UTC())
	if err == nil {
		s.notifyCredentialChange(ctx, userID, "email_verified")
	}
	return user, err
}

func (s *Service) RemoveEmail(ctx context.Context, userID uuid.UUID, code string) error {
	if err := s.consumeReauth(ctx, userID, code); err != nil {
		return err
	}
	if err := s.repo.ClearEmail(ctx, userID); err != nil {
		return err
	}
	s.notifyCredentialChange(ctx, userID, "email_removed")
	return nil
}

func (s *Service) StartPhoneChange(ctx context.Context, userID uuid.UUID, in PhoneChangeStartRequest) (string, error) {
	phone := normalizePhone(in.Phone)
	if existing, err := s.repo.UserByPhoneHash(ctx, sha256Bytes(phone)); err == nil && existing != nil {
		return "", ErrCredentialConflict
	} else if err != nil && !IsNoRows(err) {
		return "", err
	}
	if err := s.consumeReauth(ctx, userID, in.ReauthCode); err != nil {
		return "", err
	}
	code := randomDigits(6)
	if err := s.repo.CreatePhoneChange(ctx, userID, sha256Bytes(phone), []byte(otpDigest("phone-change", code, s.cfg.OTPPepper)), time.Now().UTC().Add(10*time.Minute)); err != nil {
		return "", err
	}
	if err := s.deliverPhoneCode(ctx, phone, code); err != nil {
		return "", err
	}
	return code, nil
}

func normalizeEmail(email string) string { return strings.ToLower(strings.TrimSpace(email)) }
func normalizePhone(phone string) string { return strings.TrimSpace(phone) }
func validEmail(email string) bool {
	return strings.Contains(email, "@") && !strings.ContainsAny(email, " \t\r\n") && len(email) <= 254
}
func reauthKey(userID uuid.UUID) string         { return "reauth:" + userID.String() }
func reauthAttemptsKey(userID uuid.UUID) string { return "rl:auth:reauth:attempts:" + userID.String() }

func (s *Service) ConfirmPhoneChange(ctx context.Context, userID uuid.UUID, code string) error {
	if err := s.repo.CompletePhoneChange(ctx, userID, []byte(otpDigest("phone-change", code, s.cfg.OTPPepper)), time.Now().UTC()); err != nil {
		return err
	}
	s.notifyCredentialChange(ctx, userID, "phone_changed")
	return nil
}

func (s *Service) deliverPhoneCode(ctx context.Context, phone, code string) error {
	if s.phoneSender != nil {
		if err := s.phoneSender.Send(ctx, phone, code); err != nil {
			return fmt.Errorf("%w: send phone verification: %v", ErrVerificationDeliveryUnavailable, err)
		}
		return nil
	}
	if !s.codesInAnswers() {
		return ErrVerificationDeliveryUnavailable
	}
	return nil
}

// closeStaleSockets drops the user's connections whose device no longer holds
// a live session. Every revocation path ends here, directly or through
// notifyCredentialChange.
func (s *Service) closeStaleSockets(ctx context.Context, userID uuid.UUID) {
	if s.sockets == nil {
		return
	}
	rows, err := s.repo.ActiveSessions(ctx, userID)
	if err != nil {
		return
	}
	live := make(map[uuid.UUID]bool, len(rows))
	for _, r := range rows {
		live[r.DeviceID] = true
	}
	s.sockets.KeepOnly(userID, live)
}

// DeviceSessionActive reports whether the device still holds a live session.
// Read-only: HTTP middleware calls this on every authenticated request.
// A positive result is never cached, so revocation is immediate.
func (s *Service) DeviceSessionActive(ctx context.Context, userID, deviceID uuid.UUID) (bool, error) {
	ok, err := s.repo.HasDeviceSession(ctx, userID, deviceID)
	if err != nil {
		return false, fmt.Errorf("device session: %w", err)
	}
	return ok, nil
}

// DeviceHasSession says whether a device still holds a live session: what the
// realtime socket asks when a device connects (#590). A successful check also
// marks the session used, which is how retryRefresh tells a lost answer from
// a stolen refresh token. HTTP auth uses DeviceSessionActive instead, so a
// read stays a read.
func (s *Service) DeviceHasSession(ctx context.Context, userID, deviceID uuid.UUID) (bool, error) {
	ok, err := s.DeviceSessionActive(ctx, userID, deviceID)
	if err != nil || !ok {
		return ok, err
	}
	// The device is here with its tokens: see retryRefresh.
	if err := s.repo.MarkSessionsUsed(ctx, userID, deviceID); err != nil {
		log.Warn().Err(err).Msg("mark session used failed")
	}
	return true, nil
}

func (s *Service) notifyCredentialChange(ctx context.Context, userID uuid.UUID, change string) {
	s.closeStaleSockets(ctx, userID)
	s.tellSecurity(ctx, activityfeed.Item{
		UserID: userID, Kind: activityfeed.CredentialChanged, Detail: change,
		Push: &activityfeed.Push{
			Title: "ZwoSocial", Body: "Your account credentials changed",
			Data: map[string]string{"type": "credential_changed", "change": change},
		},
	})
}

// tellSecurity sends a security notice, and keeps it in the activity tab.
func (s *Service) tellSecurity(ctx context.Context, it activityfeed.Item) {
	it.Push.Category = "security"
	if s.activity != nil {
		s.activity.Record(ctx, it)
		return
	}
	if s.notifier != nil {
		_ = s.notifier.NotifyUser(ctx, it.UserID, it.Push.Category, it.Push.Title, it.Push.Body, it.Push.Data)
	}
}

// notifyNewLogin warns existing sessions that a new login completed
// (#585 section 2: "Novo início de sessão ... Foi você?"). The credential
// notifier fans out per user, not per device, so the just-created session
// may also receive it; excluding it needs a per-device notify API that does
// not exist yet. Callers only invoke this when another live session already
// existed, so a first login stays silent.
func (s *Service) notifyNewLogin(ctx context.Context, userID uuid.UUID, device string) {
	body := "Novo início de sessão. Foi você?"
	if device != "" {
		body = fmt.Sprintf("Novo início de sessão em %s. Foi você?", device)
	}
	s.tellSecurity(ctx, activityfeed.Item{
		UserID: userID, Kind: activityfeed.NewLogin, Preview: device,
		Push: &activityfeed.Push{
			Title: "Novo início de sessão", Body: body,
			Data: map[string]string{"type": "new_login", "change": "new_login", "device": device},
		},
	})
}

func (s *Service) consumeReauth(ctx context.Context, userID uuid.UUID, code string) error {
	if code == "" {
		return ErrReauthentication
	}
	result, err := s.rdb.Eval(
		ctx,
		consumeReauthScript,
		[]string{reauthKey(userID), reauthAttemptsKey(userID)},
		otpDigest(userID.String(), code, s.cfg.OTPPepper),
		int(otpTTL/time.Second),
		maxOTPVerifyAttempts,
	).Int()
	if err != nil {
		return err
	}
	if result == -2 {
		return ErrRateLimited
	}
	if result != 1 {
		return ErrReauthentication
	}
	return nil
}

// Refresh rotates an existing refresh token into a new pair, advancing a
// session family by one. Replay detection is the centrepiece here:
//
//   - happy path: present a live refresh token. The old session row is
//     marked revoked and a new row joins the same family with fresh
//     hashes. The new tokens go back to the caller.
//   - reuse: present a *revoked* refresh token. See retryRefresh: the
//     device asking again for an answer it never got, or a thief, and
//     then we kill the entire family — both the attacker and the
//     legitimate device are forced to re-auth, but the user finds out
//     their account was touched (their next refresh fails) and the thief
//     can't pivot.
//   - unknown / expired / wrong-type: ErrInvalidRefresh.
func (s *Service) Refresh(ctx context.Context, refresh string) (*Tokens, error) {
	claims, err := tokens.Parse([]byte(s.cfg.Secret), refresh)
	if err != nil || claims.Type != tokens.TypeRefresh {
		return nil, ErrInvalidRefresh
	}

	session, err := s.repo.SessionByRefreshHash(ctx, sha256Bytes(refresh))
	if IsNoRows(err) {
		return nil, ErrInvalidRefresh
	}
	if err != nil {
		return nil, fmt.Errorf("lookup session: %w", err)
	}
	if session.Revoked {
		return s.retryRefresh(ctx, *session)
	}
	if session.ExpiresAt.Before(time.Now()) {
		return nil, ErrInvalidRefresh
	}

	out, err := s.issueTokens(session.UserID, session.DeviceID)
	if err != nil {
		return nil, err
	}
	if _, err := s.repo.RotateSession(ctx, *session,
		sha256Bytes(out.AccessToken), sha256Bytes(out.RefreshToken)); err != nil {
		if errors.Is(err, ErrAlreadyRevoked) {
			// Lost the race against another request with the same token.
			return s.retryRefresh(ctx, *session)
		}
		return nil, fmt.Errorf("rotate session: %w", err)
	}
	return out, nil
}

// retryRefresh answers a refresh token that was already exchanged.
//
// It is either a thief's copy or the device itself, asking again because the
// first answer never arrived: a phone that closes the app or loses the network
// at that moment keeps the old token, and refusing it signed the person out
// with nothing on screen to say so. The two are told apart by the session the
// token was exchanged for. Never used, nobody received it, so it is handed out
// again. Used once, the device moved on and this copy is somebody else's: the
// whole family goes, and both sides have to sign in.
//
// A thief who gets in first is still found out: the device's own next refresh
// then presents a token whose session was replaced, and that burns the family.
func (s *Service) retryRefresh(ctx context.Context, session SessionRow) (*Tokens, error) {
	if session.ExpiresAt.Before(time.Now()) {
		return nil, ErrInvalidRefresh
	}
	out, err := s.issueTokens(session.UserID, session.DeviceID)
	if err != nil {
		return nil, err
	}
	err = s.repo.ReissueSession(ctx, session, sha256Bytes(out.AccessToken), sha256Bytes(out.RefreshToken))
	if errors.Is(err, ErrAlreadyRevoked) {
		log.Warn().Str("user", session.UserID.String()).Str("device", session.DeviceID.String()).
			Msg("refresh token reused: session family revoked")
		_ = s.repo.RevokeFamily(ctx, session.FamilyID)
		s.closeStaleSockets(ctx, session.UserID)
		return nil, ErrInvalidRefresh
	}
	if err != nil {
		return nil, fmt.Errorf("reissue session: %w", err)
	}
	return out, nil
}

// Logout revokes the family the presented refresh token belongs to. It's
// idempotent and information-free — an unknown token returns success so
// a caller without state can always "log out" safely.
func (s *Service) Logout(ctx context.Context, refresh string) error {
	if refresh == "" {
		return nil
	}
	session, err := s.repo.SessionByRefreshHash(ctx, sha256Bytes(refresh))
	if IsNoRows(err) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("lookup session: %w", err)
	}
	if err := s.repo.RevokeFamily(ctx, session.FamilyID); err != nil {
		return fmt.Errorf("revoke family: %w", err)
	}
	s.closeStaleSockets(ctx, session.UserID)
	return nil
}

func (s *Service) issueTokens(userID, deviceID uuid.UUID) (*Tokens, error) {
	now := time.Now()
	access, err := tokens.Sign([]byte(s.cfg.Secret), tokens.Claims{
		UserID:   userID,
		DeviceID: deviceID,
		Type:     tokens.TypeAccess,
		IssuedAt: now,
		Expires:  now.Add(s.cfg.AccessTokenTTL),
	})
	if err != nil {
		return nil, err
	}
	refresh, err := tokens.Sign([]byte(s.cfg.Secret), tokens.Claims{
		UserID:   userID,
		DeviceID: deviceID,
		Type:     tokens.TypeRefresh,
		IssuedAt: now,
		Expires:  now.Add(s.cfg.RefreshTokenTTL),
	})
	if err != nil {
		return nil, err
	}
	return &Tokens{
		AccessToken:  access,
		RefreshToken: refresh,
		ExpiresAt:    now.Add(s.cfg.AccessTokenTTL),
	}, nil
}

// takeBucket implements a tiny fixed-window rate limit on Redis. Returns
// ErrRateLimited when the bucket is empty for the current window.
func (s *Service) takeBucket(ctx context.Context, key string, max int64, window time.Duration) error {
	pipe := s.rdb.TxPipeline()
	incr := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, window)
	if _, err := pipe.Exec(ctx); err != nil {
		return fmt.Errorf("rate-limit: %w", err)
	}
	if incr.Val() > max {
		return ErrRateLimited
	}
	return nil
}

// takeWindow is takeBucket with a window that actually rolls: the key carries
// the window number, so the count restarts on the boundary instead of being
// kept alive by the traffic it is counting.
func (s *Service) takeWindow(ctx context.Context, key string, max int64, window time.Duration) error {
	bucket := time.Now().Unix() / int64(window.Seconds())
	return s.takeBucket(ctx, key+":"+strconv.FormatInt(bucket, 10), max, window)
}

// takeSMSBudget spends one code from the global hourly wallet: one account's
// worth of SMS across every number, so a script walking a list of numbers
// cannot pass the per-number limits and run up the bill.
//
// Two things keep an empty wallet from locking everyone out. It raises an
// alert at 80% and when it trips (once per hour each), so someone can react
// before sign-ins stop. And a number that already has an account may draw on
// a reserve of a fifth of the budget, so existing users can still sign in
// while a flood of new numbers has used the rest.
func (s *Service) takeSMSBudget(ctx context.Context, phone string) error {
	if s.smsPerHour <= 0 {
		return nil
	}
	window := int64(time.Hour.Seconds())
	bucket := strconv.FormatInt(time.Now().Unix()/window, 10)
	key := "rl:auth:sms-global:" + bucket
	pipe := s.rdb.TxPipeline()
	incr := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, time.Hour)
	if _, err := pipe.Exec(ctx); err != nil {
		return fmt.Errorf("rate-limit: %w", err)
	}
	used := incr.Val()
	if used*5 >= s.smsPerHour*4 && used <= s.smsPerHour {
		s.alertOnce(ctx, "rl:auth:sms-alert-80:"+bucket, "sms budget at 80%", used)
	}
	if used <= s.smsPerHour {
		return nil
	}
	s.alertOnce(ctx, "rl:auth:sms-alert-trip:"+bucket, "sms budget exhausted: refusing codes to new numbers until the hour rolls", used)
	if s.repo != nil {
		if _, err := s.repo.UserByPhoneHash(ctx, sha256Bytes(phone)); err == nil {
			reserve := s.smsPerHour / 5
			if reserve < 1 {
				reserve = 1
			}
			return s.takeBucket(ctx, "rl:auth:sms-reserve:"+bucket, reserve, time.Hour)
		}
	}
	return ErrRateLimited
}

// alertOnce logs at error level the first time per hour it is called for key,
// which is what the log shipper and uptime alerts watch for.
func (s *Service) alertOnce(ctx context.Context, key, msg string, used int64) {
	if ok, err := s.rdb.SetNX(ctx, key, 1, time.Hour).Result(); err == nil && ok {
		slog.Error(msg, "used", used, "per_hour", s.smsPerHour)
	}
}

// WithSMSBudget caps how many codes the server sends per hour, in total.
// Zero means no cap.
func (s *Service) WithSMSBudget(perHour int64) *Service {
	s.smsPerHour = perHour
	return s
}

func otpKey(phone string) string               { return "otp:" + sha256Hex(phone) }
func otpVerifyAttemptsKey(phone string) string { return "rl:auth:verify:" + sha256Hex(phone) }
func otpDigest(phone, code string, pepper string) string {
	mac := hmac.New(sha256.New, []byte(pepper))
	_, _ = mac.Write([]byte(phone + ":" + code))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// placeholderUsername is the name of an account until its owner chooses one. It
// is made by chance and has the shape of any other, so that it can be looked up.
func placeholderUsername() string {
	const letters = "abcdefghijklmnopqrstuvwxyz234567"
	buf := make([]byte, 12)
	_, _ = rand.Read(buf)
	for i, b := range buf {
		buf[i] = letters[int(b)%len(letters)]
	}
	return "u" + string(buf)
}

func sha256Bytes(s string) []byte { h := sha256.Sum256([]byte(s)); return h[:] }
func sha256Hex(s string) string {
	b := sha256Bytes(s)
	return base64.RawURLEncoding.EncodeToString(b)
}

func randomDigits(n int) string {
	const digits = "0123456789"
	buf := make([]byte, n)
	_, _ = rand.Read(buf)
	for i, b := range buf {
		buf[i] = digits[int(b)%len(digits)]
	}
	return string(buf)
}
