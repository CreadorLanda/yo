package notifications

import (
	"time"

	"github.com/google/uuid"
)

type Platform string

const (
	PlatformIOS     Platform = "ios"
	PlatformAndroid Platform = "android"
	PlatformWeb     Platform = "web"
	PlatformUnknown Platform = "unknown"
)

type Device struct {
	ID        uuid.UUID `json:"id"`
	UserID    uuid.UUID `json:"user_id"`
	DeviceID  uuid.UUID `json:"device_id"`
	Platform  Platform  `json:"platform"`
	Token     string    `json:"token"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Prefs struct {
	UserID   uuid.UUID `json:"user_id"`
	Messages bool      `json:"messages"`
	Groups   bool      `json:"groups"`
	Calls    bool      `json:"calls"`
	Stories  bool      `json:"stories"`
	// Lives is being told when a contact, a group or a followed channel goes live.
	Lives bool `json:"lives"`
	// Channels is new posts and answers in channels, Games is being invited to
	// a table or asked to play.
	Channels bool `json:"channels"`
	Games    bool `json:"games"`
	// PausedUntil is when a pause of every notification ends (#718), nil when
	// there is none or it is over.
	PausedUntil *time.Time `json:"paused_until"`
	// Only narrows a category to some people, groups, channels or games. A
	// category that is not here notifies of everybody.
	Only map[string][]Source `json:"only,omitempty"`
}

// category is the switch of a category, or nil for one that has none.
func (p *Prefs) category(name string) *bool {
	switch name {
	case "messages":
		return &p.Messages
	// Events happen in groups, under the same switch. They are a category of
	// their own because a push in "groups" is a message, with a reply box.
	case "groups", "events":
		return &p.Groups
	case "calls":
		return &p.Calls
	case "stories":
		return &p.Stories
	case "lives":
		return &p.Lives
	case "channels":
		return &p.Channels
	case "games":
		return &p.Games
	default:
		return nil
	}
}

type RegisterDeviceRequest struct {
	// DeviceID is optional — falls back to JWT device claim.
	DeviceID string   `json:"device_id"`
	Platform Platform `json:"platform"`
	Token    string   `json:"token" binding:"required"`
	// Locale is the app's language on this device ("pt", "en"), so pushes
	// written on the server read in it (#654). Optional: older apps send
	// none and keep the last one stored.
	Locale string `json:"locale"`
}

// SetVoipTokenRequest is the PushKit token of this device.
type SetVoipTokenRequest struct {
	Token string `json:"token" binding:"required"`
}

type PatchPrefsRequest struct {
	Messages *bool `json:"messages"`
	Groups   *bool `json:"groups"`
	Calls    *bool `json:"calls"`
	Stories  *bool `json:"stories"`
	Lives    *bool `json:"lives"`
	Channels *bool `json:"channels"`
	Games    *bool `json:"games"`
	// PauseSeconds pauses every notification for that long from now, and 0 ends
	// the pause. A length and not a moment, so a phone whose clock is wrong
	// still pauses for the time the person chose.
	PauseSeconds *int `json:"pause_seconds"`
}

// PushJob is enqueued on Redis for a future worker (FCM/APNs).
type PushJob struct {
	UserID   string            `json:"user_id"`
	Title    string            `json:"title"`
	Body     string            `json:"body"`
	Data     map[string]string `json:"data,omitempty"`
	Category string            `json:"category"` // messages | groups | events | calls | stories | lives | channels | games | security
	// NativeOnly keeps the job off the Expo route: it goes to devices that hold
	// a native FCM token (Android) and to nobody else. Used for a ringing call
	// to a person who is online, where the app already rings by itself on iOS.
	NativeOnly bool `json:"native_only,omitempty"`
	// VoipOnly sends nothing but the VoIP push that tells a ringing iPhone the
	// call is over (#402). Everything else is skipped.
	VoipOnly bool `json:"voip_only,omitempty"`
	// Tokens limits a retry to the devices that missed the push, so the ones
	// that got it do not get it twice. Empty means every device.
	Tokens []string `json:"tokens,omitempty"`
	// Attempt counts the retries so far.
	Attempt int `json:"attempt,omitempty"`
}
