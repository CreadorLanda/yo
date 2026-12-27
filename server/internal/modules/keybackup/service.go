package keybackup

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
)

var (
	ErrNotConfigured = errors.New("keybackup: not configured")
	ErrNotFound      = errors.New("keybackup: no backup")
	ErrInvalid       = errors.New("keybackup: invalid request")
	ErrBadToken      = errors.New("keybackup: bad write token")
	// ErrWiped: that was the last attempt, and the backup is gone.
	ErrWiped = errors.New("keybackup: wiped after too many attempts")
	// ErrPinRequired / ErrInvalidPin / ErrPinLocked are the account PIN
	// refusals for destroying or replacing a backup.
	ErrPinRequired = errors.New("pin_required")
	ErrInvalidPin  = errors.New("invalid_pin")
	ErrPinLocked   = errors.New("pin_locked")
)

// MaxBlobBytes bounds the sealed keys: sessions and group keys for thousands
// of chats are well under this.
const MaxBlobBytes = 4 << 20

var kdfShape = regexp.MustCompile(`^[a-z0-9:]{1,64}$`)

type Service struct {
	repo   store
	secret []byte
	now    func() time.Time
}

// NewService takes KEY_BACKUP_SECRET; empty leaves backups off.
func NewService(repo store, secret string) *Service {
	return &Service{repo: repo, secret: []byte(secret), now: time.Now}
}

func (s *Service) ready() error {
	if len(s.secret) == 0 {
		return ErrNotConfigured
	}
	return nil
}

func (s *Service) mac(label string, parts ...[]byte) []byte {
	h := hmac.New(sha256.New, s.secret)
	h.Write([]byte("zwo-key-backup-v1/" + label))
	for _, p := range parts {
		h.Write(p)
	}
	return h.Sum(nil)
}

// serverKey is the share handed out after a right PIN. Computed, never stored.
func (s *Service) serverKey(userID uuid.UUID, nonce []byte) []byte {
	return s.mac("share", userID[:], nonce)
}

func (s *Service) authHash(userID uuid.UUID, authKey []byte) []byte {
	return s.mac("auth", userID[:], authKey)
}

func writeHash(token []byte) []byte {
	h := sha256.Sum256(token)
	return h[:]
}

func decode(v string) ([]byte, error) {
	v = strings.TrimRight(v, "=")
	if b, err := base64.RawURLEncoding.DecodeString(v); err == nil {
		return b, nil
	}
	return base64.RawStdEncoding.DecodeString(v)
}

func encode(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

func (s *Service) Status(ctx context.Context, userID uuid.UUID) (Status, error) {
	if err := s.ready(); err != nil {
		return Status{}, err
	}
	r, err := s.repo.Get(ctx, userID)
	if errors.Is(err, ErrNotFound) {
		return Status{Exists: false, AttemptsLeft: MaxAttempts}, nil
	}
	if err != nil {
		return Status{}, fmt.Errorf("get backup: %w", err)
	}
	st := Status{
		Exists:       true,
		HasBlob:      len(r.Blob) > 0,
		Salt:         encode(r.Salt),
		KDF:          r.KDF,
		AttemptsLeft: attemptsLeft(r.Failures),
		UpdatedAt:    &r.UpdatedAt,
	}
	if r.LockedUntil != nil && r.LockedUntil.After(s.now()) {
		st.LockedUntil = r.LockedUntil
	}
	return st, nil
}

func (s *Service) Setup(ctx context.Context, userID uuid.UUID, in SetupRequest) (SetupResponse, error) {
	if err := s.ready(); err != nil {
		return SetupResponse{}, err
	}
	salt, err1 := decode(in.Salt)
	authKey, err2 := decode(in.AuthKey)
	token, err3 := decode(in.WriteToken)
	if err1 != nil || err2 != nil || err3 != nil ||
		len(salt) < 16 || len(salt) > 64 || len(authKey) != 32 || len(token) != 32 ||
		!kdfShape.MatchString(in.KDF) {
		return SetupResponse{}, ErrInvalid
	}
	nonce := make([]byte, 32)
	if _, err := rand.Read(nonce); err != nil {
		return SetupResponse{}, fmt.Errorf("nonce: %w", err)
	}
	row := Row{
		Salt:        salt,
		KDF:         in.KDF,
		AuthHash:    s.authHash(userID, authKey),
		ServerNonce: nonce,
		WriteHash:   writeHash(token),
	}
	if err := s.repo.Put(ctx, userID, row); err != nil {
		return SetupResponse{}, fmt.Errorf("put backup: %w", err)
	}
	return SetupResponse{ServerKey: encode(s.serverKey(userID, nonce))}, nil
}

func (s *Service) PutBlob(ctx context.Context, userID uuid.UUID, in BlobRequest) error {
	if err := s.ready(); err != nil {
		return err
	}
	token, err1 := decode(in.WriteToken)
	blob, err2 := decode(in.Blob)
	if err1 != nil || err2 != nil || len(blob) == 0 || len(blob) > MaxBlobBytes {
		return ErrInvalid
	}
	r, err := s.repo.Get(ctx, userID)
	if err != nil {
		return err
	}
	if subtle.ConstantTimeCompare(writeHash(token), r.WriteHash) != 1 {
		return ErrBadToken
	}
	return s.repo.SetBlob(ctx, userID, blob)
}

// Unlock tries a PIN. A wrong one counts, starts the next wait, and the last
// one deletes the backup. While a wait runs nothing is checked.
func (s *Service) Unlock(ctx context.Context, userID uuid.UUID, in UnlockRequest) (UnlockResponse, error) {
	if err := s.ready(); err != nil {
		return UnlockResponse{}, err
	}
	authKey, err := decode(in.AuthKey)
	if err != nil || len(authKey) != 32 {
		return UnlockResponse{}, ErrInvalid
	}
	var out UnlockResponse
	err = s.repo.Attempt(ctx, userID, func(r *Row) (bool, error) {
		now := s.now()
		if r.LockedUntil != nil && r.LockedUntil.After(now) {
			return true, &AttemptError{Locked: true, AttemptsLeft: attemptsLeft(r.Failures), LockedUntil: r.LockedUntil}
		}
		if subtle.ConstantTimeCompare(s.authHash(userID, authKey), r.AuthHash) == 1 {
			r.Failures = 0
			r.LockedUntil = nil
			out = UnlockResponse{ServerKey: encode(s.serverKey(userID, r.ServerNonce)), Blob: encode(r.Blob)}
			return true, nil
		}
		r.Failures++
		if r.Failures >= MaxAttempts {
			return false, ErrWiped
		}
		r.LockedUntil = nil
		if w := waitAfter(r.Failures); w > 0 {
			until := now.Add(w)
			r.LockedUntil = &until
		}
		return true, &AttemptError{AttemptsLeft: attemptsLeft(r.Failures), LockedUntil: r.LockedUntil}
	})
	if err != nil {
		return UnlockResponse{}, err
	}
	if out.Blob == "" {
		// The PIN was right but nothing was ever stored under it.
		return UnlockResponse{}, ErrNotFound
	}
	return out, nil
}

func (s *Service) Delete(ctx context.Context, userID uuid.UUID) error {
	if err := s.ready(); err != nil {
		return err
	}
	return s.repo.Delete(ctx, userID)
}
