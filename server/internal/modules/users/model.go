package users

import (
	"time"

	"github.com/google/uuid"
)

// User is the public-facing shape of a user account. Anything the API
// returns lives here; persistence-only fields stay in the repository.
type User struct {
	ID             uuid.UUID `json:"id"`
	Username       string    `json:"username"`
	DisplayName    string    `json:"display_name"`
	Bio            string    `json:"bio,omitempty"`
	AvatarURI      string    `json:"avatar_uri,omitempty"`
	UsernamePublic bool      `json:"username_public"`
	CreatedAt      time.Time `json:"created_at"`
	// UsernamePending: the name was made by the server when the account was, and
	// they still have to choose one. The app asks for it.
	UsernamePending bool    `json:"username_pending,omitempty"`
	Email           *string `json:"email,omitempty"`
	EmailVerified   bool    `json:"email_verified"`
	// Verification is the badge the ZwoSocial team gave this account: none,
	// verified, brand, institution or official. Public — the badge is shown
	// to everyone, which is the point of it.
	Verification string `json:"verification"`

	// Privacy. Served on /users/me only — see PublicView.
	LastSeenVisibility Visibility `json:"last_seen_visibility"`
	PhotoVisibility    Visibility `json:"photo_visibility"`
	// Reciprocal: off means you neither send read receipts nor see anyone
	// else's. A setting that only hides your own is a way to take without
	// giving.
	ReadReceipts bool `json:"read_receipts"`
	// Who may put this person in a group.
	GroupAddPolicy GroupAddPolicy `json:"group_add_policy"`
	// The wider switch: no read receipts, no typing, no recording indicator.
	// Reciprocal on the same terms — see migration 0042.
	GhostMode                 bool       `json:"ghost_mode"`
	GhostModeStartedAt        *time.Time `json:"ghost_mode_started_at,omitempty"`
	GhostModeExpiresAt        *time.Time `json:"ghost_mode_expires_at,omitempty"`
	GhostModeNextActivationAt *time.Time `json:"ghost_mode_next_activation_at,omitempty"`
	// Last activation is used for the server-side daily quota and is never
	// exposed as a user profile field.
	GhostModeLastActivatedAt *time.Time `json:"-"`
	// StoryMentionReshare is the default for a new story's "let the people
	// I mention add it to their status" (#655). A publish may still say
	// otherwise.
	StoryMentionReshare bool `json:"story_mention_reshare"`
	// Look is what their character looks like in the 3D games, as they made it.
	// Empty until they do. Served to them alone: to others it goes through a
	// game, said by their own phone.
	Look string `json:"look,omitempty"`
	// LookTurn goes up by one each time the character changes, so that a phone
	// that was away does not put an old one over a newer one.
	LookTurn int64 `json:"look_turn,omitempty"`
}

const GhostModeDuration = 2 * time.Hour

func (u *User) applyGhostModeState(now time.Time) {
	now = now.UTC()
	if u.GhostMode && u.GhostModeExpiresAt != nil && !now.Before(u.GhostModeExpiresAt.UTC()) {
		u.GhostMode = false
	}
	if u.GhostModeLastActivatedAt == nil {
		return
	}
	last := u.GhostModeLastActivatedAt.UTC()
	next := time.Date(last.Year(), last.Month(), last.Day()+1, 0, 0, 0, 0, time.UTC)
	if now.Before(next) {
		u.GhostModeNextActivationAt = &next
	}
}

// Visibility is who may see a given detail.
type Visibility string

const (
	VisEveryone Visibility = "everyone"
	VisContacts Visibility = "contacts"
	VisNobody   Visibility = "nobody"
)

func (v Visibility) valid() bool {
	return v == VisEveryone || v == VisContacts || v == VisNobody
}

// GroupAddPolicy is who may put a person in a group. With "invite" nobody adds
// them: they join through an invite link.
type GroupAddPolicy string

const (
	GroupAddEveryone GroupAddPolicy = "everyone"
	GroupAddContacts GroupAddPolicy = "contacts"
	GroupAddInvite   GroupAddPolicy = "invite"
)

func (p GroupAddPolicy) valid() bool {
	return p == GroupAddEveryone || p == GroupAddContacts || p == GroupAddInvite
}

// PatchRequest is the body of PATCH /users/me. Pointer fields mean "only
// touch the columns the client actually sent".
type PatchRequest struct {
	Username    *string `json:"username,omitempty"        binding:"omitempty,min=3,max=20"`
	DisplayName *string `json:"display_name,omitempty"    binding:"omitempty,min=1,max=100"`
	Bio         *string `json:"bio,omitempty"             binding:"omitempty,max=500"`
	// AvatarURI is an uploaded photo's path (/api/media/<id>/file, with or
	// without a host) or an outside http(s) URL; the service checks which.
	AvatarURI      *string `json:"avatar_uri,omitempty"      binding:"omitempty,max=2048"`
	UsernamePublic *bool   `json:"username_public,omitempty"`

	LastSeenVisibility *Visibility     `json:"last_seen_visibility,omitempty"`
	PhotoVisibility    *Visibility     `json:"photo_visibility,omitempty"`
	ReadReceipts       *bool           `json:"read_receipts,omitempty"`
	GroupAddPolicy     *GroupAddPolicy `json:"group_add_policy,omitempty"`
	GhostMode          *bool           `json:"ghost_mode,omitempty"`
	// StoryMentionReshare changes the default for new stories only.
	StoryMentionReshare *bool `json:"story_mention_reshare,omitempty"`
	// Look is their character. Empty takes it away, and they are again the one
	// that comes out of their id.
	Look *string `json:"look,omitempty"`
	// LookTurn is the turn that this change takes: one more than the last that the
	// phone knows of. Left out, by apps from before there were turns, it is the next one.
	LookTurn *int64 `json:"look_turn,omitempty"`
}

type AvailabilityResponse struct {
	Username  string `json:"username"`
	Available bool   `json:"available"`
}

// PublicView is what one person may see of another.
//
// The `User` struct above carries privacy settings, and `GET /users/search`
// and `GET /users/by-username/:username` were serialising it whole. Searching
// for somebody told you whether they had read receipts off, whether they were
// in ghost mode, and whether their last seen was frozen — which is precisely
// the information those settings exist to withhold. Knowing a person has
// ghost mode on is itself the signal they turned it on to avoid giving.
//
// The comment on `User` has said "Served on /users/me only — see PublicView"
// from the beginning. This is that type; it had never been written.
type PublicView struct {
	ID          uuid.UUID `json:"id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
	Bio         string    `json:"bio,omitempty"`
	AvatarURI   string    `json:"avatar_uri,omitempty"`
	// Verification is the account's badge (see User.Verification).
	Verification string `json:"verification"`
}

// PublicViewFor renders a user as seen by someone else.
//
// `share` is whether the two have a chat together — the closest thing this app
// has to being a contact.
//
// Not reciprocal, unlike read receipts or a frozen last seen: hiding your own
// photo does not mean you stop seeing anyone else's. Those settings are
// bargains about a signal you emit; this one is about a picture of your face,
// and there is nothing to trade.
func (u *User) PublicViewFor(share bool) PublicView {
	view := PublicView{
		ID:           u.ID,
		Username:     u.Username,
		DisplayName:  u.DisplayName,
		Bio:          u.Bio,
		AvatarURI:    u.AvatarURI,
		Verification: u.Verification,
	}
	if !canSeePhoto(u, share) {
		view.AvatarURI = ""
	}
	return view
}

func canSeePhoto(subject *User, share bool) bool {
	switch subject.PhotoVisibility {
	case VisNobody:
		return false
	case VisContacts:
		return share
	default:
		return true
	}
}
