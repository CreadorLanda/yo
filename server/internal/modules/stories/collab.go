package stories

import (
	"context"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/audience"
)

// MaxCollabMembers bounds one collaborative story, owner included. Past this
// it is a feed, not a story people make together.
const MaxCollabMembers = 10

var (
	ErrCollabNotFound = errors.New("collab_not_found")
	ErrNotCollabOwner = errors.New("not_collab_owner")
	// ErrInvalidCollab covers a title that is too long, a visibility a
	// collab cannot have, too many people, someone who is not a contact, and
	// a contribution that sets what the collab decides.
	ErrInvalidCollab = errors.New("invalid_collab")
)

// Contributor is someone who may add to a collaborative story.
type Contributor struct {
	UserID      uuid.UUID `json:"user_id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name,omitempty"`
	AvatarURI   string    `json:"avatar_uri,omitempty"`
	IsOwner     bool      `json:"is_owner"`
	// Stories is how many live stories they added.
	Stories int `json:"stories"`
	// Pending is an invite not yet accepted. Only the owner and the invited
	// person see such an entry.
	Pending bool `json:"pending,omitempty"`
}

// CollabInfo is a collaborative story and who is in it.
type CollabInfo struct {
	ID         uuid.UUID  `json:"id"`
	OwnerID    uuid.UUID  `json:"owner_id"`
	Title      string     `json:"title"`
	Visibility Visibility `json:"visibility"`
	ExpiresAt  time.Time  `json:"expires_at"`
	CreatedAt  time.Time  `json:"created_at"`
	IsOwner    bool       `json:"is_owner"`
	// Invited is true while the viewer has been asked and has not accepted:
	// they can accept or decline, not add to it yet.
	Invited bool `json:"invited,omitempty"`
	// Contributors in the order they joined, the owner first.
	Contributors []Contributor `json:"contributors"`
}

type CreateCollabRequest struct {
	Title string `json:"title"`
	// Visibility is public, contacts or close; empty means contacts.
	Visibility Visibility `json:"visibility"`
	TTLHours   int        `json:"ttl_hours"`
	// CollaboratorIDs are chosen from the owner's contacts.
	CollaboratorIDs []uuid.UUID `json:"collaborator_ids"`
}

type AddCollabMembersRequest struct {
	UserIDs []uuid.UUID `json:"user_ids"`
}

// contactIDs checks that every id is a distinct contact of owner other than
// owner. Anything else fails the whole request: a silently shorter list would
// leave the owner thinking someone was added.
func (s *Service) contactIDs(ctx context.Context, owner uuid.UUID, ids []uuid.UUID) ([]uuid.UUID, error) {
	ids = audience.Others(owner, ids)
	if len(ids) == 0 {
		return nil, nil
	}
	if len(ids) >= MaxCollabMembers {
		return nil, ErrInvalidCollab
	}
	found, err := s.repo.ContactsAmong(ctx, owner, ids)
	if err != nil {
		return nil, err
	}
	if len(found) != len(ids) {
		return nil, ErrInvalidCollab
	}
	return ids, nil
}

// CreateCollab starts a collaborative story. It holds nothing yet: the owner
// and the others add to it with Create and CollabID.
func (s *Service) CreateCollab(ctx context.Context, owner uuid.UUID, req CreateCollabRequest) (CollabInfo, error) {
	title := strings.TrimSpace(req.Title)
	if utf8.RuneCountInString(title) > 60 {
		return CollabInfo{}, ErrInvalidCollab
	}
	vis := req.Visibility
	if vis == "" {
		vis = VisContacts
	}
	switch vis {
	case VisPublic, VisContacts, VisClose:
	default:
		return CollabInfo{}, ErrInvalidCollab
	}
	members, err := s.contactIDs(ctx, owner, req.CollaboratorIDs)
	if err != nil {
		return CollabInfo{}, err
	}
	if vis == VisClose {
		if err := s.repo.EnsureCloseList(ctx, owner, randomCloseColor()); err != nil {
			return CollabInfo{}, err
		}
	}
	id, err := s.repo.InsertCollab(ctx, owner, title, vis, time.Now().UTC().Add(clampTTL(req.TTLHours)), members)
	if err != nil {
		return CollabInfo{}, err
	}
	s.collabTold(ctx, func(ctx context.Context) {
		s.collabInvited(ctx, owner, id, title, members)
		roster, _ := s.repo.CollabMembers(ctx, id)
		s.collabChanged(id, "invited", roster)
	})
	return s.Collab(ctx, id, owner)
}

// clampTTL is the story lifetime rule, shared with Create.
func clampTTL(hours int) time.Duration {
	if hours <= 0 {
		hours = StoryTTLDefaultHours
	}
	if hours < StoryTTLMinHours {
		hours = StoryTTLMinHours
	}
	if hours > StoryTTLMaxHours {
		hours = StoryTTLMaxHours
	}
	return time.Duration(hours) * time.Hour
}

// Collab reads one collaborative story. A person who is neither in it nor
// able to watch any of it gets "not found", as for a story.
func (s *Service) Collab(ctx context.Context, id, viewer uuid.UUID) (CollabInfo, error) {
	ok, err := s.repo.CollabWatchable(ctx, id, viewer)
	if err != nil {
		return CollabInfo{}, err
	}
	if !ok {
		return CollabInfo{}, ErrCollabNotFound
	}
	got, err := s.repo.CollabsFor(ctx, []uuid.UUID{id}, viewer)
	if err != nil {
		return CollabInfo{}, err
	}
	c := got[id]
	if c == nil {
		return CollabInfo{}, ErrCollabNotFound
	}
	return *c, nil
}

// MyCollabs lists the live collaborative stories the caller may add to.
func (s *Service) MyCollabs(ctx context.Context, user uuid.UUID) ([]CollabInfo, error) {
	ids, err := s.repo.MyCollabs(ctx, user)
	if err != nil {
		return nil, err
	}
	got, err := s.repo.CollabsFor(ctx, ids, user)
	if err != nil {
		return nil, err
	}
	out := make([]CollabInfo, 0, len(ids))
	for _, id := range ids {
		if c := got[id]; c != nil {
			out = append(out, *c)
		}
	}
	return out, nil
}

// ownedCollab is a live collab the caller owns. Anyone else, and an ended
// one, read as not found.
func (s *Service) ownedCollab(ctx context.Context, id, user uuid.UUID) (collabRow, error) {
	c, err := s.repo.LiveCollab(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return collabRow{}, ErrCollabNotFound
		}
		return collabRow{}, err
	}
	if c.OwnerID != user {
		if ok, err := s.repo.IsCollabMember(ctx, id, user); err != nil {
			return collabRow{}, err
		} else if !ok {
			return collabRow{}, ErrCollabNotFound
		}
		return collabRow{}, ErrNotCollabOwner
	}
	return c, nil
}

// AddCollabMembers lets the owner invite more of their contacts. Asking
// someone already invited or in again changes nothing and is not an error.
// The limit counts invites as well as people who accepted, and holds when
// two invites arrive at once.
func (s *Service) AddCollabMembers(ctx context.Context, id, owner uuid.UUID, ids []uuid.UUID) (CollabInfo, error) {
	c, err := s.ownedCollab(ctx, id, owner)
	if err != nil {
		return CollabInfo{}, err
	}
	ids, err = s.contactIDs(ctx, owner, ids)
	if err != nil {
		return CollabInfo{}, err
	}
	added, err := s.repo.AddCollabMembers(ctx, id, ids, MaxCollabMembers)
	if err != nil {
		return CollabInfo{}, err
	}
	s.collabTold(ctx, func(ctx context.Context) {
		s.collabInvited(ctx, owner, id, c.Title, added)
		roster, _ := s.repo.CollabMembers(ctx, id)
		s.collabChanged(id, "invited", roster)
	})
	return s.Collab(ctx, id, owner)
}

// AcceptCollab is the invited person saying yes. From then on they may add to
// the story, watch all of it, and the audience sees them on the list.
// Declining is leaving: RemoveCollabMember with their own id.
func (s *Service) AcceptCollab(ctx context.Context, id, user uuid.UUID) (CollabInfo, error) {
	before, err := s.repo.CollabMembers(ctx, id)
	if err != nil {
		return CollabInfo{}, err
	}
	_, already := memberState(before, user)
	err = s.repo.AcceptCollabInvite(ctx, id, user)
	if errors.Is(err, pgx.ErrNoRows) {
		return CollabInfo{}, ErrCollabNotFound
	}
	if err != nil {
		return CollabInfo{}, err
	}
	// Accepting twice tells the owner once.
	if !already {
		s.collabTold(ctx, func(ctx context.Context) {
			c, err := s.repo.LiveCollab(ctx, id)
			if err != nil {
				return
			}
			s.tellCollab(ctx, collabNotice{
				Kind: activityfeed.StoryCollabAccepted, Actor: user, Collab: id, Title: c.Title,
				To: []uuid.UUID{c.OwnerID},
			})
			roster, _ := s.repo.CollabMembers(ctx, id)
			s.collabChanged(id, "accepted", roster)
		})
	}
	return s.Collab(ctx, id, user)
}

// RemoveCollabMember takes someone out. The owner may remove anyone but
// themselves, and what the person added goes with them; anyone may leave, and
// what they added stays. The owner cannot leave: they end it instead.
func (s *Service) RemoveCollabMember(ctx context.Context, id, actor, user uuid.UUID) error {
	c, err := s.repo.LiveCollab(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrCollabNotFound
		}
		return err
	}
	if user == c.OwnerID {
		return ErrInvalidCollab
	}
	// Whether they had accepted decides what the owner is told: declining an
	// invite and leaving a story are different news.
	before, err := s.repo.CollabMembers(ctx, id)
	if err != nil {
		return err
	}
	_, wasIn := memberState(before, user)
	switch {
	case actor == c.OwnerID:
		err = s.repo.RemoveCollabMember(ctx, id, user, true)
	case actor == user:
		err = s.repo.RemoveCollabMember(ctx, id, user, false)
	default:
		if ok, e := s.repo.IsCollabMember(ctx, id, actor); e != nil {
			return e
		} else if !ok {
			return ErrCollabNotFound
		}
		return ErrNotCollabOwner
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrCollabNotFound
	}
	if err != nil {
		return err
	}
	s.collabTold(ctx, func(ctx context.Context) {
		n := collabNotice{Actor: actor, Collab: id, Title: c.Title}
		switch {
		case actor == c.OwnerID:
			n.Kind, n.To = activityfeed.StoryCollabRemoved, []uuid.UUID{user}
		case wasIn:
			n.Kind, n.Silent, n.To = activityfeed.StoryCollabLeft, true, []uuid.UUID{c.OwnerID}
		default:
			n.Kind, n.Silent, n.To = activityfeed.StoryCollabDeclined, true, []uuid.UUID{c.OwnerID}
		}
		s.tellCollab(ctx, n)
		s.collabChanged(id, "removed", before)
	})
	return nil
}

// DeleteCollab ends the story and everything added to it. Owner only.
func (s *Service) DeleteCollab(ctx context.Context, id, owner uuid.UUID) error {
	c, err := s.ownedCollab(ctx, id, owner)
	if err != nil {
		return err
	}
	before, err := s.repo.CollabMembers(ctx, id)
	if err != nil {
		return err
	}
	err = s.repo.DeleteCollab(ctx, id, owner)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrCollabNotFound
	}
	if err != nil {
		return err
	}
	// Everyone who took part sees it ended in their activity; nobody is
	// buzzed for it.
	s.collabTold(ctx, func(ctx context.Context) {
		s.tellCollab(ctx, collabNotice{
			Kind: activityfeed.StoryCollabEnded, Actor: owner, Collab: id, Title: c.Title, Silent: true,
			To: accepted(before),
		})
		s.collabChanged(id, "ended", before)
	})
	return nil
}

// collabContributed tells the owner and everyone who accepted, except the
// author, that a part was added. The activity tab groups the pushes.
func (s *Service) collabContributed(ctx context.Context, collab, author, story uuid.UUID) {
	s.collabTold(ctx, func(ctx context.Context) {
		c, err := s.repo.LiveCollab(ctx, collab)
		if err != nil {
			return
		}
		roster, err := s.repo.CollabMembers(ctx, collab)
		if err != nil {
			return
		}
		st := story
		s.tellCollab(ctx, collabNotice{
			Kind: activityfeed.StoryCollabContribution, Actor: author, Collab: collab, Title: c.Title, Story: &st,
			To: accepted(roster),
		})
		s.collabChanged(collab, "contribution", roster)
	})
}

// collabForPost resolves the collab a new story joins and checks the caller
// may add to it. Who watches and until when are the collab's: the story's own
// visibility and TTL are ignored, and what cannot apply to a shared story
// (anonymity, a moment, audience lists) is an error rather than dropped.
func (s *Service) collabForPost(ctx context.Context, id, author uuid.UUID, req CreateRequest) (collabRow, error) {
	if req.IsAnonymous || req.MomentVisibility != "" || req.Visibility == VisCustom ||
		len(req.OnlyShareWith) > 0 || len(req.HideFrom) > 0 {
		return collabRow{}, ErrInvalidCollab
	}
	c, err := s.repo.LiveCollab(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return collabRow{}, ErrCollabNotFound
		}
		return collabRow{}, err
	}
	// Only someone who accepted, and is not blocked by or blocking the owner,
	// adds to it.
	ok, err := s.repo.IsActiveCollabMember(ctx, id, c.OwnerID, author)
	if err != nil {
		return collabRow{}, err
	}
	if !ok {
		// Not told whether it exists: only its members know.
		return collabRow{}, ErrCollabNotFound
	}
	return c, nil
}

// attachCollabs fills in each story's collaborative-story roster, in place.
// One query for the slice, as for reactions.
func (s *Service) attachCollabs(ctx context.Context, list []Story, viewer uuid.UUID) error {
	seen := map[uuid.UUID]bool{}
	var ids []uuid.UUID
	for _, st := range list {
		if st.CollabID != nil && !seen[*st.CollabID] {
			seen[*st.CollabID] = true
			ids = append(ids, *st.CollabID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	got, err := s.repo.CollabsFor(ctx, ids, viewer)
	if err != nil {
		return err
	}
	for i := range list {
		if list[i].CollabID != nil {
			list[i].Collab = got[*list[i].CollabID]
		}
	}
	return nil
}

func (s *Service) notifyCollabInvite(ctx context.Context, owner, collab uuid.UUID, title string, invited []uuid.UUID) {
	if s.push == nil || len(invited) == 0 {
		return
	}
	who, err := s.repo.DisplayName(ctx, owner)
	if err != nil || who == "" {
		who = "ZwoSocial"
	}
	body := "Invited you to add to their story"
	if title != "" {
		body = "Invited you to add to their story “" + title + "”"
	}
	for _, uid := range invited {
		_ = s.push.NotifyUser(ctx, uid, "stories", who, body, map[string]string{
			"type":      "story.collab_invite",
			"collab_id": collab.String(),
		})
	}
}
