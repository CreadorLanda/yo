package users

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
)

var (
	ErrNotFound              = errors.New("user_not_found")
	ErrInvalidVisibility     = errors.New("invalid_visibility")
	ErrInvalidGroupAddPolicy = errors.New("invalid_group_add_policy")
	ErrInvalidLook           = errors.New("invalid_look")
	ErrUsernameInvalid       = errors.New("username_invalid")
	ErrUsernameTaken         = errors.New("username_taken")
	ErrGhostAlreadyActive    = errors.New("ghost_mode_already_active")
	ErrGhostDailyLimit       = errors.New("ghost_mode_daily_limit")
	ErrMixedGhostPatch       = errors.New("ghost_mode_must_be_updated_alone")
	// ErrInvalidAvatar is an avatar that is neither a photo the caller
	// uploaded nor an http(s) URL.
	ErrInvalidAvatar = errors.New("invalid_avatar")
)

// avatarMediaRe is one of our uploads, as the upload hands it back
// (/api/media/<id>/file) or as a client resolved it against a host.
var avatarMediaRe = regexp.MustCompile(`^(?:https?://[^/]+)?/api/media/([0-9a-fA-F-]{36})(?:/file)?(?:\?.*)?$`)

// resolveAvatar checks an avatar and returns how it is stored: an upload as
// its bare path, so it does not depend on which host the client used, and
// the media id to keep; an outside URL as given.
func resolveAvatar(v string) (stored string, media uuid.UUID, err error) {
	v = strings.TrimSpace(v)
	if v == "" {
		return "", uuid.Nil, nil
	}
	if m := avatarMediaRe.FindStringSubmatch(v); m != nil {
		id, perr := uuid.Parse(m[1])
		if perr != nil {
			return "", uuid.Nil, ErrInvalidAvatar
		}
		return "/api/media/" + id.String() + "/file", id, nil
	}
	u, perr := url.Parse(v)
	if perr != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return "", uuid.Nil, ErrInvalidAvatar
	}
	return v, uuid.Nil, nil
}

// usernameRe — same rule the mobile client uses (3–20 chars, lowercase
// letters, digits, underscores). Validating server-side too keeps the
// invariant: every username row in the DB is well-formed.
var usernameRe = regexp.MustCompile(`^[a-z0-9_]{3,20}$`)

// lookRe is the shape of a character: version 1, a letter and a number for each
// choice, and two colours. Which numbers there are is known to who draws it, so
// that a new hat takes no new server. Migration 0140 holds the same.
var lookRe = regexp.MustCompile(`^1\.([a-z][0-9]{1,3}){0,16}\.[0-9A-F]{6}\.[0-9A-F]{6}$`)

// maxLookTurn is the largest number that a phone writes without losing any of it.
const maxLookTurn = 1<<53 - 1

// OlderLook refuses a character whose turn is taken already, and is the one that stays.
type OlderLook struct {
	Look string
	Turn int64
}

func (*OlderLook) Error() string { return "older" }

func validLook(look string) bool { return len(look) <= 96 && lookRe.MatchString(look) }

type Service struct {
	repo *Repository
	// beforeDelete runs before an account is erased, while its memberships
	// still say who it shared chats with (bots ask for its data gone, #343).
	beforeDelete []func(ctx context.Context, userID uuid.UUID) error
	// afterDelete runs once the account is gone.
	afterDelete []func(ctx context.Context, userID uuid.UUID) error
}

// WithAfterDelete registers work to do once an account is gone, for what the
// database cannot take with it.
func (s *Service) WithAfterDelete(f func(ctx context.Context, userID uuid.UUID) error) *Service {
	s.afterDelete = append(s.afterDelete, f)
	return s
}

// WithBeforeDelete registers work to do before an account is erased. A
// failure there is logged by the caller's hook and never blocks deletion.
func (s *Service) WithBeforeDelete(f func(ctx context.Context, userID uuid.UUID) error) *Service {
	s.beforeDelete = append(s.beforeDelete, f)
	return s
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) WithClock(now func() time.Time) *Service {
	s.repo.WithClock(now)
	return s
}

// Me returns the authenticated user's full profile.
func (s *Service) Me(ctx context.Context, userID uuid.UUID) (*User, error) {
	u, err := s.repo.ByID(ctx, userID)
	if IsNoRows(err) {
		return nil, ErrNotFound
	}
	return u, err
}

// ByUsername — public lookup. Honours username_public: a private name is found
// only by its owner and by whoever has a chat with them, as when their keys are
// asked for. A block, either way, wins.
func (s *Service) ByUsername(ctx context.Context, callerID uuid.UUID, username string) (*User, error) {
	u, err := s.repo.ByUsername(ctx, username)
	if IsNoRows(err) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if !u.UsernamePublic && u.ID != callerID {
		knows, err := s.repo.SharesAnyChat(ctx, callerID, u.ID)
		if err != nil {
			return nil, fmt.Errorf("look for a shared chat: %w", err)
		}
		if !knows {
			return nil, ErrNotFound
		}
	}
	return u, nil
}

// CheckAvailability — strict username validation + uniqueness check.
func (s *Service) CheckAvailability(ctx context.Context, callerID uuid.UUID, username string) (AvailabilityResponse, error) {
	if !usernameRe.MatchString(username) {
		return AvailabilityResponse{Username: username, Available: false}, ErrUsernameInvalid
	}
	taken, err := s.repo.IsUsernameTaken(ctx, username, callerID)
	if err != nil {
		return AvailabilityResponse{}, err
	}
	return AvailabilityResponse{Username: username, Available: !taken}, nil
}

// Search finds users by username or display_name. Only returns users who
// have username_public = true. The caller is excluded from results.
//
// Returns PublicView, never User: the wide struct carries privacy settings,
// and a search that reports whether somebody has ghost mode on has handed
// over the very thing ghost mode is for.
func (s *Service) Search(ctx context.Context, callerID uuid.UUID, query string) ([]PublicView, error) {
	if len(query) < 2 {
		return nil, nil
	}
	found, err := s.repo.Search(ctx, query, callerID)
	if err != nil {
		return nil, err
	}
	return s.publicViews(ctx, callerID, found)
}

// ByUsernamePublic is the same narrowing for a single lookup.
//
// Goes through ByUsername rather than the repository, so the private-username
// rule and the not-found mapping stay in one place. Reaching past it here
// would have quietly re-exposed anybody with username_public = false.
func (s *Service) ByUsernamePublic(
	ctx context.Context,
	callerID uuid.UUID,
	username string,
) (*PublicView, error) {
	u, err := s.ByUsername(ctx, callerID, username)
	if err != nil {
		return nil, err
	}
	views, err := s.publicViews(ctx, callerID, []User{*u})
	if err != nil || len(views) == 0 {
		return nil, err
	}
	return &views[0], nil
}

// publicViews resolves "do we share a chat" once for the whole set, then
// renders each row through it — a search returns twenty people and asking per
// row is twenty round trips.
func (s *Service) publicViews(
	ctx context.Context,
	callerID uuid.UUID,
	found []User,
) ([]PublicView, error) {
	ids := make([]uuid.UUID, 0, len(found))
	for i := range found {
		ids = append(ids, found[i].ID)
	}
	shared, err := s.repo.SharedChatIDs(ctx, callerID, ids)
	if err != nil {
		// A failed lookup must not become "everyone is a contact". Falling
		// closed shows fewer photos than it could; falling open shows photos
		// somebody asked to keep for their contacts.
		shared = map[uuid.UUID]bool{}
	}
	views := make([]PublicView, 0, len(found))
	for i := range found {
		views = append(views, found[i].PublicViewFor(shared[found[i].ID]))
	}
	return views, nil
}

// Patch applies a profile patch. Validates the username (when supplied)
// and surfaces a precise error so the controller can map it to 409.
func (s *Service) Patch(ctx context.Context, userID uuid.UUID, p PatchRequest) (*User, error) {
	ghostMode := p.GhostMode
	p.GhostMode = nil
	if ghostMode != nil && hasPatchFields(p) {
		return nil, ErrMixedGhostPatch
	}
	if p.Username != nil {
		if !usernameRe.MatchString(*p.Username) {
			return nil, ErrUsernameInvalid
		}
		taken, err := s.repo.IsUsernameTaken(ctx, *p.Username, userID)
		if err != nil {
			return nil, err
		}
		if taken {
			return nil, ErrUsernameTaken
		}
	}
	// Reject an unknown visibility rather than letting the CHECK constraint
	// fail: a 400 naming the field is something a client can act on, a 500
	// from the database is not.
	for _, v := range []*Visibility{p.LastSeenVisibility, p.PhotoVisibility} {
		if v != nil && !v.valid() {
			return nil, ErrInvalidVisibility
		}
	}

	if p.GroupAddPolicy != nil && !p.GroupAddPolicy.valid() {
		return nil, ErrInvalidGroupAddPolicy
	}

	if p.Look != nil && *p.Look != "" && !validLook(*p.Look) || p.LookTurn != nil && (p.Look == nil || *p.LookTurn < 1 || *p.LookTurn > maxLookTurn) {
		return nil, ErrInvalidLook
	}

	if p.AvatarURI != nil {
		stored, media, err := resolveAvatar(*p.AvatarURI)
		if err != nil {
			return nil, err
		}
		// An upload must be the caller's own: everyone who may see the
		// profile may read the avatar's file, so naming someone else's
		// media here would hand it out. Kept for good, or the sweeper would
		// take the photo away once the upload's relay deadline passed.
		if media != uuid.Nil {
			ok, err := s.repo.KeepAvatarMedia(ctx, userID, media)
			if err != nil {
				return nil, err
			}
			if !ok {
				return nil, ErrInvalidAvatar
			}
		}
		p.AvatarURI = &stored
	}

	var u *User
	var err error
	if hasPatchFields(p) {
		u, err = s.repo.Patch(ctx, userID, p)
	} else if ghostMode == nil {
		u, err = s.repo.ByID(ctx, userID)
	}
	if IsNoRows(err) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if ghostMode == nil {
		return u, nil
	}
	if *ghostMode {
		return s.ActivateGhostMode(ctx, userID)
	}
	return s.DeactivateGhostMode(ctx, userID)
}

func (s *Service) ActivateGhostMode(ctx context.Context, userID uuid.UUID) (*User, error) {
	return s.repo.ActivateGhostMode(ctx, userID)
}

func (s *Service) DeactivateGhostMode(ctx context.Context, userID uuid.UUID) (*User, error) {
	return s.repo.DeactivateGhostMode(ctx, userID)
}

func hasPatchFields(p PatchRequest) bool {
	return p.Username != nil || p.DisplayName != nil || p.Bio != nil || p.AvatarURI != nil ||
		p.UsernamePublic != nil || p.LastSeenVisibility != nil || p.PhotoVisibility != nil ||
		p.ReadReceipts != nil || p.GroupAddPolicy != nil || p.StoryMentionReshare != nil || p.Look != nil
}

// Delete removes the account for good.
//
// No grace period and no soft flag: an account that is "deleted" but still
// there is a lie told to someone who asked to be gone. Everything that
// references the user cascades away with it.
func (s *Service) Delete(ctx context.Context, userID uuid.UUID) error {
	for _, f := range s.beforeDelete {
		_ = f(ctx, userID)
	}
	err := s.repo.Delete(ctx, userID)
	if IsNoRows(err) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}
	for _, f := range s.afterDelete {
		_ = f(ctx, userID)
	}
	return nil
}
