// Package admin serves the team's admin panel: who may use it, the
// verification of people, channels and bots, a few numbers about the
// platform, and a record of every change made from it.
package admin

import (
	"time"

	"github.com/google/uuid"
)

// Role is a team member's role. Each one may do what the one below it may.
type Role string

const (
	RoleNone      Role = ""
	RoleModerator Role = "moderator" // reads everything
	RoleAdmin     Role = "admin"     // also changes verification
	RoleOwner     Role = "owner"     // also names the team and grants the official badge
)

func (r Role) rank() int {
	switch r {
	case RoleModerator:
		return 1
	case RoleAdmin:
		return 2
	case RoleOwner:
		return 3
	}
	return 0
}

// AtLeast reports whether r may do what min may.
func (r Role) AtLeast(min Role) bool { return r.rank() >= min.rank() && r.rank() > 0 }

func (r Role) valid() bool { return r == RoleNone || r.rank() > 0 }

// Verification is the kind of badge an account, channel or bot carries.
type Verification string

const (
	VerificationNone        Verification = "none"
	VerificationVerified    Verification = "verified"    // a confirmed person
	VerificationBrand       Verification = "brand"       // a company, shop or media outlet
	VerificationInstitution Verification = "institution" // government, school, hospital, NGO
	VerificationOfficial    Verification = "official"    // ZwoSocial itself
)

func (v Verification) valid() bool {
	switch v {
	case VerificationNone, VerificationVerified, VerificationBrand, VerificationInstitution, VerificationOfficial:
		return true
	}
	return false
}

// TargetType is what a change was made to.
type TargetType string

const (
	TargetUser    TargetType = "user"
	TargetChannel TargetType = "channel"
	TargetBot     TargetType = "bot"
	// What the creators module writes in the same record.
	TargetCreator  TargetType = "creator"
	TargetCreation TargetType = "creation"
)

// Me is the signed-in team member.
type Me struct {
	ID          uuid.UUID `json:"id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
	AvatarURI   string    `json:"avatar_uri,omitempty"`
	Role        Role      `json:"role"`
}

// DayCount is one day of a daily series, the day in UTC.
type DayCount struct {
	Day   string `json:"day"`
	Count int    `json:"count"`
}

// Stats are the panel's overview numbers.
type Stats struct {
	UsersTotal    int        `json:"users_total"`
	UsersNew24h   int        `json:"users_new_24h"`
	UsersNew7d    int        `json:"users_new_7d"`
	Active24h     int        `json:"active_24h"`
	ChannelsTotal int        `json:"channels_total"`
	BotsTotal     int        `json:"bots_total"`
	VerifiedUsers int        `json:"verified_users"`
	VerifiedChans int        `json:"verified_channels"`
	VerifiedBots  int        `json:"verified_bots"`
	Signups       []DayCount `json:"signups"`
}

// UserRow is a person in the panel's lists.
type UserRow struct {
	ID           uuid.UUID    `json:"id"`
	Username     string       `json:"username"`
	DisplayName  string       `json:"display_name"`
	AvatarURI    string       `json:"avatar_uri,omitempty"`
	Verification Verification `json:"verification"`
	// VerificationExpiresAt is when a paid badge runs out; nil if it does not.
	VerificationExpiresAt *time.Time `json:"verification_expires_at,omitempty"`
	StaffRole             Role       `json:"staff_role"`
	CreatedAt             time.Time  `json:"created_at"`
	LastSeenAt            *time.Time `json:"last_seen_at,omitempty"`
}

// ChannelRow is a channel in the panel's lists.
type ChannelRow struct {
	ID                    uuid.UUID    `json:"id"`
	Name                  string       `json:"name"`
	Handle                string       `json:"handle"`
	AvatarURL             string       `json:"avatar_url,omitempty"`
	Verification          Verification `json:"verification"`
	VerificationExpiresAt *time.Time   `json:"verification_expires_at,omitempty"`
	MemberCount           int          `json:"member_count"`
	OwnerUsername         string       `json:"owner_username"`
	CreatedAt             time.Time    `json:"created_at"`
}

// BotRow is a bot in the panel's lists.
type BotRow struct {
	ID                    uuid.UUID    `json:"id"`
	Username              string       `json:"username"`
	DisplayName           string       `json:"display_name"`
	Verification          Verification `json:"verification"`
	VerificationExpiresAt *time.Time   `json:"verification_expires_at,omitempty"`
	OwnerUsername         string       `json:"owner_username"`
	CreatedAt             time.Time    `json:"created_at"`
}

// AuditEntry is one change made from the panel.
type AuditEntry struct {
	ID            uuid.UUID      `json:"id"`
	ActorUsername string         `json:"actor_username"`
	Action        string         `json:"action"`
	TargetType    TargetType     `json:"target_type"`
	TargetID      uuid.UUID      `json:"target_id"`
	TargetLabel   string         `json:"target_label"`
	Detail        map[string]any `json:"detail"`
	CreatedAt     time.Time      `json:"created_at"`
}

// Page is one page of a list, with the total that matched.
type Page[T any] struct {
	Items []T `json:"items"`
	Total int `json:"total"`
}

// ListQuery filters a list. Verification "" means any; Staff keeps only the team.
type ListQuery struct {
	Q            string
	Verification Verification
	Staff        bool
	Limit        int
	Offset       int
}

// SetVerificationRequest is the body of PATCH …/verification.
type SetVerificationRequest struct {
	Verification Verification `json:"verification" binding:"required"`
	Note         string       `json:"note" binding:"max=500"`
}

// SetRoleRequest is the body of PATCH /admin/users/:id/staff-role. An empty
// role takes the person off the team.
type SetRoleRequest struct {
	Role Role `json:"role"`
}

// Audit actions.
const (
	ActionSetVerification     = "set_verification"
	ActionSetStaffRole        = "set_staff_role"
	ActionBotRequestApproved  = "bot_request_approved" // a bot asked for the badge and got it
	ActionBotRequestRejected  = "bot_request_rejected"
	ActionVerificationPaid    = "verification_paid"    // a payment extended a badge
	ActionVerificationExpired = "verification_expired" // a paid badge ran out
)
