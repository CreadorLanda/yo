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
	// PausedUntil is when a pause of every notification ends (#718), nil when
	// there is none or it is over.
	PausedUntil *time.Time `json:"paused_until"`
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
	Category string            `json:"category"` // messages | groups | calls | stories | lives
	// NativeOnly keeps the job off the Expo route: it goes to devices that hold
	// a native FCM token (Android) and to nobody else. Used for a ringing call
	// to a person who is online, where the app already rings by itself on iOS.
	NativeOnly bool `json:"native_only,omitempty"`
	// VoipOnly sends nothing but the VoIP push that tells a ringing iPhone the
	// call is over (#402). Everything else is skipped.
	VoipOnly bool `json:"voip_only,omitempty"`
}
