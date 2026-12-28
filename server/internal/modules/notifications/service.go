package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
)

const pushQueueKey = "q:push.send"

// maxPauseSeconds is the longest pause: 30 days.
const maxPauseSeconds = 30 * 24 * 60 * 60

var (
	ErrNotFound     = errors.New("device_not_found")
	ErrInvalidToken = errors.New("invalid_token")
	ErrInvalidPlat  = errors.New("invalid_platform")
	ErrInvalidPause = errors.New("invalid_pause")
)

type Service struct {
	repo *Repository
	rdb  *redis.Client
	// voip is whether this server can send VoIP pushes at all: see WithVoip.
	voip bool
}

func NewService(repo *Repository, rdb *redis.Client) *Service {
	return &Service{repo: repo, rdb: rdb}
}

// WithVoip says whether the server holds the key that rings iPhones through
// CallKit. Without it a PushKit token is of no use, and saying that an iPhone
// "rings through CallKit" would keep an open app quiet for a ring that never
// comes (#810).
func (s *Service) WithVoip(able bool) *Service {
	s.voip = able
	return s
}

func (s *Service) RegisterDevice(ctx context.Context, userID, jwtDeviceID uuid.UUID, req RegisterDeviceRequest) (Device, error) {
	token := strings.TrimSpace(req.Token)
	if len(token) < 8 {
		return Device{}, ErrInvalidToken
	}
	plat := req.Platform
	if plat == "" {
		plat = PlatformUnknown
	}
	switch plat {
	case PlatformIOS, PlatformAndroid, PlatformWeb, PlatformUnknown:
	default:
		return Device{}, ErrInvalidPlat
	}
	deviceID := jwtDeviceID
	if req.DeviceID != "" {
		if parsed, err := uuid.Parse(req.DeviceID); err == nil {
			deviceID = parsed
		}
	}
	return s.repo.UpsertDevice(ctx, userID, deviceID, plat, token, cleanLocale(req.Locale))
}

// cleanLocale keeps a short language tag ("pt", "pt-BR", "en") and drops
// anything else, so the column never holds what a client made up.
func cleanLocale(raw string) string {
	raw = strings.TrimSpace(raw)
	if len(raw) < 2 || len(raw) > 16 {
		return ""
	}
	for _, r := range raw {
		if !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r == '-' || r == '_') {
			return ""
		}
	}
	return raw
}

// UserLocale is the language the person's app last said it is in, "" when
// unknown. A failure reads as unknown: a push in English beats no push.
func (s *Service) UserLocale(ctx context.Context, userID uuid.UUID) string {
	locale, err := s.repo.UserLocale(ctx, userID)
	if err != nil {
		return ""
	}
	return locale
}

// SetVoipToken stores the PushKit token of the calling device.
func (s *Service) SetVoipToken(ctx context.Context, userID, deviceID uuid.UUID, token string) error {
	token = strings.TrimSpace(token)
	// A PushKit token is 32 bytes, written as hex.
	if len(token) < 32 || len(token) > 200 {
		return ErrInvalidToken
	}
	return s.repo.SetVoipToken(ctx, userID, deviceID, token)
}

// HasVoipDevice says whether this person has an iPhone that rings through
// CallKit, so the other ways of ringing it can stand down. Not while paused:
// nothing rings through CallKit then, and an open app has to ring by itself.
// Nor on a server without Apple's key, for the same reason.
func (s *Service) HasVoipDevice(ctx context.Context, userID uuid.UUID) bool {
	if !s.voip {
		return false
	}
	if p, err := s.repo.GetPrefs(ctx, userID); err == nil && p.PausedUntil != nil {
		return false
	}
	devs, err := s.repo.ListVoipDevices(ctx, userID)
	return err == nil && len(devs) > 0
}

// EndCallVoip tells a phone still ringing through CallKit that the call is over.
func (s *Service) EndCallVoip(ctx context.Context, userID uuid.UUID, data map[string]string) {
	if s.rdb == nil || !s.HasVoipDevice(ctx, userID) {
		return
	}
	raw, err := json.Marshal(PushJob{UserID: userID.String(), Category: "calls", Data: data, VoipOnly: true})
	if err != nil {
		return
	}
	if err := s.rdb.LPush(ctx, pushQueueKey, raw).Err(); err != nil {
		log.Warn().Err(err).Msg("voip end enqueue failed")
	}
}

// EndCallNative tells an Android phone that is still ringing with the app closed
// that the call is over. Data only: the app stops the ring and shows nothing.
func (s *Service) EndCallNative(ctx context.Context, userID uuid.UUID, data map[string]string) {
	if s.rdb == nil {
		return
	}
	raw, err := json.Marshal(PushJob{UserID: userID.String(), Category: "calls", Data: data, NativeOnly: true})
	if err != nil {
		return
	}
	if err := s.rdb.LPush(ctx, pushQueueKey, raw).Err(); err != nil {
		log.Warn().Err(err).Msg("call end enqueue failed")
	}
}

func (s *Service) UnregisterDevice(ctx context.Context, userID, deviceID uuid.UUID) error {
	err := s.repo.DeleteDevice(ctx, userID, deviceID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

func (s *Service) GetPrefs(ctx context.Context, userID uuid.UUID) (Prefs, error) {
	p, err := s.repo.EnsurePrefs(ctx, userID)
	if err != nil {
		return Prefs{}, err
	}
	p.Only, err = s.repo.Only(ctx, userID)
	return p, err
}

// fromOldSignup knows the last step of the sign-up of the apps from before #810,
// and nothing else sends these four off at once, and only these. Its switch speaks
// of messages: it does not turn the calls off without saying so. Those apps are
// still installed, and are what is in the stores until the next build.
func (r PatchPrefsRequest) fromOldSignup() bool {
	off := func(v *bool) bool { return v != nil && !*v }
	return off(r.Messages) && off(r.Groups) && off(r.Calls) && off(r.Stories) &&
		r.Lives == nil && r.Channels == nil && r.Games == nil && r.PauseSeconds == nil
}

func (s *Service) PatchPrefs(ctx context.Context, userID uuid.UUID, req PatchPrefsRequest) (Prefs, error) {
	if req.PauseSeconds != nil && (*req.PauseSeconds < 0 || *req.PauseSeconds > maxPauseSeconds) {
		return Prefs{}, ErrInvalidPause
	}
	if req.fromOldSignup() {
		req.Calls = nil
	}
	cur, err := s.repo.EnsurePrefs(ctx, userID)
	if err != nil {
		return Prefs{}, err
	}
	if req.Messages != nil {
		cur.Messages = *req.Messages
	}
	if req.Groups != nil {
		cur.Groups = *req.Groups
	}
	if req.Calls != nil {
		cur.Calls = *req.Calls
	}
	if req.Stories != nil {
		cur.Stories = *req.Stories
	}
	if req.Lives != nil {
		cur.Lives = *req.Lives
	}
	if req.Channels != nil {
		cur.Channels = *req.Channels
	}
	if req.Games != nil {
		cur.Games = *req.Games
	}
	if _, err := s.repo.UpsertPrefs(ctx, cur); err != nil {
		return Prefs{}, err
	}
	if req.PauseSeconds != nil {
		if _, err := s.repo.SetPause(ctx, userID, *req.PauseSeconds); err != nil {
			return Prefs{}, err
		}
	}
	return s.GetPrefs(ctx, userID)
}

// wants says whether a notification of this category goes out: its switch is on
// and nothing is paused. Security notices get through a pause (#718), as they
// have no switch: a sign-in that was not yours cannot wait for the pause to end.
func wants(prefs Prefs, category string) bool {
	if prefs.PausedUntil != nil && category != "security" {
		return false
	}
	return categoryEnabled(prefs, category)
}

// categoryEnabled is whether the category's switch is on. One without a switch
// always is.
func categoryEnabled(prefs Prefs, category string) bool {
	on := prefs.category(category)
	return on == nil || *on
}

// NotifyUser enqueues a push job if the user has the category enabled, wants to
// hear from whoever it comes from (see pushfrom), and has at least one device
// token. Actual FCM/APNs delivery is a worker concern.
func (s *Service) NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error {
	return s.notify(ctx, userID, category, title, body, data, false)
}

// NotifyUserNative is NotifyUser for devices with a native FCM token only.
//
// For what an open app shows by itself, and whose loss is small. Not for a call:
// online only means that some socket is still open, and an iPhone that has just
// left the app keeps one for up to 90 seconds with nobody behind it (#810).
func (s *Service) NotifyUserNative(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error {
	return s.notify(ctx, userID, category, title, body, data, true)
}

func (s *Service) notify(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string, nativeOnly bool) error {
	from, data := pushfrom.Take(data)
	prefs, err := s.repo.EnsurePrefs(ctx, userID)
	if err != nil {
		return err
	}
	if !wants(prefs, category) {
		return nil
	}
	if ok, err := s.wanted(ctx, userID, category, from); err != nil || !ok {
		return err
	}
	tokens, err := s.repo.ListTokens(ctx, userID)
	if err != nil {
		return err
	}
	if len(tokens) == 0 {
		return nil
	}
	// Trimmed to the 4 KB every push service enforces before it is queued,
	// or a long encrypted message is refused and notifies nobody (#480).
	job := fitPushJob(PushJob{
		UserID:     userID.String(),
		Title:      title,
		Body:       body,
		Data:       data,
		Category:   category,
		NativeOnly: nativeOnly,
	})
	raw, err := json.Marshal(job)
	if err != nil {
		return err
	}
	if s.rdb != nil {
		if err := s.rdb.LPush(ctx, pushQueueKey, raw).Err(); err != nil {
			log.Warn().Err(err).Msg("push enqueue failed")
			return err
		}
	}
	log.Debug().
		Str("user", userID.String()).
		Str("category", category).
		Int("devices", len(tokens)).
		Msg("push job enqueued")
	return nil
}

// TestPush enqueues a dummy notification for the current user (dev/smoke).
func (s *Service) TestPush(ctx context.Context, userID uuid.UUID) error {
	return s.NotifyUser(ctx, userID, "messages", "ZwoSocial", "Test notification", map[string]string{
		"type": "test",
	})
}
