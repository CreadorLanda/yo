// Package anon is anonymous conversations (#211, #513): direct and group
// threads where each participant chooses to appear by name or as Anónimo#N,
// with media and a server-enforced expiry.
//
// The guarantee is that a user id, username or avatar is never serialised
// for someone who is anonymous: not to the other participants, not to
// admins. The database knows (delivery, moderation and blocking need it); the
// wire does not. Every participant leaves this package through
// participantView, so that is the one place the rule lives.
package anon

import (
	"fmt"
	"time"

	"github.com/google/uuid"
)

const (
	KindDM    = "dm"
	KindGroup = "group"

	RoleAdmin  = "admin"
	RoleMember = "member"

	StatusInvited = "invited"
	StatusActive  = "active"
	StatusLeft    = "left"
	StatusRemoved = "removed"
	StatusBanned  = "banned"

	// Default and bounds for how long a message lives.
	DefaultTTL = 24 * time.Hour
	MinTTL     = 5 * time.Minute
	MaxTTL     = 24 * time.Hour

	maxBodyLen  = 2000
	maxTitleLen = 80
)

// Conversation is one conversation as the caller sees it.
type Conversation struct {
	ID         uuid.UUID `json:"id"`
	Kind       string    `json:"kind"`
	Title      string    `json:"title,omitempty"`
	TTLSeconds int       `json:"ttl_seconds"`
	// Always false. Sent so the app can say so rather than assume.
	E2EE bool `json:"e2ee"`
	// Admins only, groups only.
	InviteToken string `json:"invite_token,omitempty"`
	// The normal chat a DM became once everyone revealed.
	ChatID        *uuid.UUID    `json:"chat_id,omitempty"`
	Me            Participant   `json:"me"`
	Participants  []Participant `json:"participants,omitempty"`
	Unread        int           `json:"unread"`
	Preview       string        `json:"preview,omitempty"`
	LastMessageAt time.Time     `json:"last_message_at"`
	CreatedAt     time.Time     `json:"created_at"`
}

// Participant is one person in a conversation. Identity fields are filled
// only when that person is known; see participantView.
type Participant struct {
	ID uuid.UUID `json:"id"`
	// Set while the participant is anonymous: shown as Anónimo#N.
	AliasNo   *int   `json:"alias_no,omitempty"`
	Anonymous bool   `json:"anonymous"`
	Revealed  bool   `json:"revealed"`
	Role      string `json:"role"`
	Status    string `json:"status"`
	IsMe      bool   `json:"is_me"`

	UserID      *uuid.UUID `json:"user_id,omitempty"`
	Username    string     `json:"username,omitempty"`
	DisplayName string     `json:"display_name,omitempty"`
	AvatarURI   string     `json:"avatar_uri,omitempty"`
}

// Message carries the participant id, never the user id.
type Message struct {
	ID             int64     `json:"id"`
	ConversationID uuid.UUID `json:"conversation_id"`
	ParticipantID  uuid.UUID `json:"participant_id"`
	Body           string    `json:"body,omitempty"`
	Media          *MediaRef `json:"media,omitempty"`
	CreatedAt      time.Time `json:"created_at"`
	ExpiresAt      time.Time `json:"expires_at"`
}

// MediaRef describes an attachment. The URL goes through this package, not
// /api/media: that path returns the object, and the object has an owner_id.
// No original file name either; it can carry a name.
type MediaRef struct {
	Kind       string `json:"kind"`
	MimeType   string `json:"mime_type"`
	SizeBytes  int64  `json:"size_bytes"`
	Width      *int   `json:"width,omitempty"`
	Height     *int   `json:"height,omitempty"`
	DurationMs *int   `json:"duration_ms,omitempty"`
	URL        string `json:"url"`
}

func mediaURL(messageID int64) string {
	return fmt.Sprintf("/api/anon/messages/%d/media", messageID)
}

// participantRow is a participant as stored, identity included. It must not
// be serialised; participantView is the only way out.
type participantRow struct {
	ID          uuid.UUID
	UserID      uuid.UUID
	AliasNo     *int
	Revealed    bool
	Role        string
	Status      string
	BlockedAt   *time.Time
	LastReadID  int64
	JoinedAt    time.Time
	Username    string
	DisplayName string
	AvatarURI   *string
}

// known reports whether the participant may be named: they joined under
// their name, or revealed themselves since.
func (p participantRow) known() bool { return p.AliasNo == nil || p.Revealed }

// participantView is what anyone, the person themselves included, receives.
// The caller learns their own alias the same way as everyone else; their own
// identity they already have.
func participantView(p participantRow, me uuid.UUID) Participant {
	v := Participant{
		ID:       p.ID,
		Revealed: p.Revealed,
		Role:     p.Role,
		Status:   p.Status,
		IsMe:     p.UserID == me,
	}
	if !p.known() {
		n := *p.AliasNo
		v.AliasNo = &n
		v.Anonymous = true
		return v
	}
	uid := p.UserID
	v.UserID = &uid
	v.Username = p.Username
	v.DisplayName = p.DisplayName
	if p.AvatarURI != nil {
		v.AvatarURI = *p.AvatarURI
	}
	return v
}

// conversationRow is a conversation as stored.
type conversationRow struct {
	ID            uuid.UUID
	Kind          string
	Title         string
	CreatedBy     uuid.UUID
	DMTarget      *uuid.UUID
	TTLSeconds    int
	InviteToken   *string
	ChatID        *uuid.UUID
	CreatedAt     time.Time
	LastMessageAt time.Time
}

// CreateGroupRequest opens a group; the creator is its first admin.
type CreateGroupRequest struct {
	Title      string `json:"title"`
	TTLSeconds int    `json:"ttl_seconds"`
	Anonymous  bool   `json:"anonymous"`
}

// StartDMRequest opens a direct conversation with someone.
type StartDMRequest struct {
	UserID     uuid.UUID `json:"user_id"`
	TTLSeconds int       `json:"ttl_seconds"`
	Anonymous  bool      `json:"anonymous"`
}

// UpdateRequest changes a group title or the expiry of new messages.
type UpdateRequest struct {
	Title      *string `json:"title"`
	TTLSeconds *int    `json:"ttl_seconds"`
}

// SendRequest is a message: text, an attachment, or both.
type SendRequest struct {
	Body    string     `json:"body"`
	MediaID *uuid.UUID `json:"media_id"`
}

// ReportRequest flags a conversation, optionally one participant and some
// messages.
type ReportRequest struct {
	Reason        string     `json:"reason"`
	ParticipantID *uuid.UUID `json:"participant_id"`
	MessageIDs    []int64    `json:"message_ids"`
}
