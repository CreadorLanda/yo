package rooms

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
)

// Chats is what this module asks of the chat it lives in. An interface, not
// an import: modules here do not reach into each other's storage.
type Chats interface {
	IsParticipant(ctx context.Context, chatID, userID uuid.UUID) (bool, error)
	// MemberIDs is who to tell a room opened, changed or ended.
	MemberIDs(ctx context.Context, chatID uuid.UUID) ([]uuid.UUID, error)
	// ModeratesChat — a group admin or moderator, who may remove people from
	// their group's room without having opened it.
	ModeratesChat(ctx context.Context, chatID, userID uuid.UUID) (bool, error)
}

// Privacy is the chat's "who can call" setting. A room is a call nobody rings,
// so a group that keeps calls to its admins keeps rooms to them too.
type Privacy interface {
	CanCall(ctx context.Context, chatID, userID uuid.UUID) (bool, error)
}

// BlockList keeps two people apart in a one-to-one chat's room, as on a call.
// A group's room is not blocked: one member's decision about another is not a
// reason to keep them out of a room with other people in it.
type BlockList interface {
	EitherWay(ctx context.Context, a, b uuid.UUID) (bool, error)
	// PeerOf is the other person in a one-to-one chat, and an error for a group.
	PeerOf(ctx context.Context, chatID, userID uuid.UUID) (uuid.UUID, error)
}

// Identity resolves the name shown on someone's tile.
type Identity interface {
	DisplayName(ctx context.Context, userID uuid.UUID) (string, error)
}

// RoomControl reaches the SFU directly. A token is only checked on connect,
// so removing someone has to tell the SFU, or they would stay for as long as
// their connection held.
type RoomControl interface {
	Remove(ctx context.Context, room, identity string) error
}

// Announcer tells the chat's members what changed. event is the websocket
// type, body its payload.
type Announcer interface {
	Announce(ctx context.Context, users []uuid.UUID, event string, chatID uuid.UUID, body map[string]any)
}

// Websocket events. Every one but ended carries the room as it is now, so a
// client can replace what it has instead of patching it.
const (
	EventOpened  = "room.opened"
	EventJoined  = "room.joined"
	EventLeft    = "room.left"
	EventUpdated = "room.updated"
	EventEnded   = "room.ended"
)

type Service struct {
	signer   *livekit.Signer
	repo     *Repository
	chats    Chats
	users    Identity
	announce Announcer
	privacy  Privacy
	blocks   BlockList
	sfu      RoomControl
}

func NewService(signer *livekit.Signer, repo *Repository, chats Chats, users Identity, announce Announcer) *Service {
	return &Service{signer: signer, repo: repo, chats: chats, users: users, announce: announce}
}

// WithPrivacy, WithBlocks and WithSFU wire the optional checks. Separate from
// NewService so tests, and a server without an SFU, keep working.
func (s *Service) WithPrivacy(p Privacy) *Service  { s.privacy = p; return s }
func (s *Service) WithBlocks(b BlockList) *Service { s.blocks = b; return s }
func (s *Service) WithSFU(r RoomControl) *Service  { s.sfu = r; return s }

// Grant is what the client needs to be in a room.
type Grant struct {
	Room Room   `json:"room"`
	URL  string `json:"url"`
	// SFURoom is the room's name on the SFU, distinct from any call's.
	SFURoom  string    `json:"sfu_room"`
	Token    string    `json:"token"`
	Identity string    `json:"identity"`
	Expires  time.Time `json:"expires_at"`
}

// Open drops the person into their chat's room, opening it if there is none.
//
// Never rings anyone. The members are told a room opened, which their apps
// show; whether that should also wake a phone is the member's choice (#263).
func (s *Service) Open(ctx context.Context, chatID, userID uuid.UUID) (Grant, error) {
	if !s.signer.Enabled() {
		return Grant{}, ErrDisabled
	}
	if err := s.mayEnter(ctx, chatID, userID); err != nil {
		return Grant{}, err
	}
	roomID, created, err := s.repo.Open(ctx, chatID, userID)
	if err != nil {
		return Grant{}, err
	}
	if !created {
		return s.enter(ctx, roomID, userID)
	}
	room, err := s.repo.Get(ctx, roomID)
	if err != nil {
		return Grant{}, err
	}
	grant, err := s.grant(ctx, room, userID)
	if err != nil {
		// A room nobody can connect to helps nobody; take the opener back out,
		// which ends it.
		_, _, _ = s.repo.Leave(ctx, roomID, userID)
		return Grant{}, err
	}
	s.leaveOthers(ctx, userID, roomID)
	s.tell(ctx, room.ChatID, EventOpened, map[string]any{"room": room})
	return grant, nil
}

// Join drops the person into a room by id.
func (s *Service) Join(ctx context.Context, roomID, userID uuid.UUID) (Grant, error) {
	if !s.signer.Enabled() {
		return Grant{}, ErrDisabled
	}
	room, err := s.repo.Get(ctx, roomID)
	if err != nil || room.EndedAt != nil {
		return Grant{}, ErrNoRoom
	}
	if err := s.mayEnter(ctx, room.ChatID, userID); err != nil {
		return Grant{}, err
	}
	return s.enter(ctx, roomID, userID)
}

func (s *Service) enter(ctx context.Context, roomID, userID uuid.UUID) (Grant, error) {
	joined, err := s.repo.Join(ctx, roomID, userID)
	if err != nil {
		return Grant{}, err
	}
	room, err := s.repo.Get(ctx, roomID)
	if err != nil {
		return Grant{}, err
	}
	grant, err := s.grant(ctx, room, userID)
	if err != nil {
		if joined {
			s.depart(ctx, roomID, userID)
		}
		return Grant{}, err
	}
	if joined {
		s.leaveOthers(ctx, userID, roomID)
		s.tell(ctx, room.ChatID, EventJoined, map[string]any{"room": room, "user_id": userID})
	}
	return grant, nil
}

// Leave takes the person out. The room stays open for the others, and ends
// when the last one leaves.
func (s *Service) Leave(ctx context.Context, roomID, userID uuid.UUID) error {
	s.depart(ctx, roomID, userID)
	return nil
}

func (s *Service) Heartbeat(ctx context.Context, roomID, userID uuid.UUID) error {
	return s.repo.Heartbeat(ctx, roomID, userID)
}

// SetLocked locks or unlocks the room. Anyone in it may: the people inside
// decide together who else walks in, which is how a hangout works. Locking
// keeps everyone already in; it only turns away people arriving.
func (s *Service) SetLocked(ctx context.Context, roomID, userID uuid.UUID, locked bool) (Room, error) {
	room, err := s.repo.Get(ctx, roomID)
	if err != nil || room.EndedAt != nil {
		return Room{}, ErrNoRoom
	}
	if !room.Has(userID) {
		return Room{}, ErrNotInRoom
	}
	if room.Locked != locked {
		if err := s.repo.SetLocked(ctx, roomID, locked); err != nil {
			return Room{}, err
		}
		room.Locked = locked
		s.tell(ctx, room.ChatID, EventUpdated, map[string]any{"room": room})
	}
	return room, nil
}

// Kick removes someone and keeps them out of this room.
//
// The person who opened the room may, and so may a group's admins and
// moderators. Both have to be in the room: removing people from a room you
// are not in is moderating from outside, which is #264's question. The owner
// can only be removed by an admin.
func (s *Service) Kick(ctx context.Context, roomID, actor, target uuid.UUID) error {
	if actor == target {
		return ErrForbidden
	}
	room, err := s.repo.Get(ctx, roomID)
	if err != nil || room.EndedAt != nil {
		return ErrNoRoom
	}
	if !room.Has(actor) {
		return ErrNotInRoom
	}
	moderator, _ := s.chats.ModeratesChat(ctx, room.ChatID, actor)
	if !moderator && (room.OwnerID != actor || target == room.OwnerID) {
		return ErrForbidden
	}
	if err := s.repo.Kick(ctx, roomID, target); err != nil {
		return err
	}
	if s.sfu != nil {
		_ = s.sfu.Remove(ctx, SFURoom(roomID), target.String())
	}
	after, err := s.repo.Get(ctx, roomID)
	if err != nil {
		return nil
	}
	s.tell(ctx, room.ChatID, EventLeft, map[string]any{"room": after, "user_id": target, "kicked": true})
	return nil
}

// Open lists the rooms this person may drop into now.
func (s *Service) OpenRooms(ctx context.Context, userID uuid.UUID) ([]Room, error) {
	return s.repo.OpenFor(ctx, userID)
}

// Sweep takes out people whose phones stopped answering and ends rooms nobody
// is left in, telling the chats what changed.
func (s *Service) Sweep(ctx context.Context, stale, maxAge time.Duration) error {
	gone, ended, err := s.repo.Sweep(ctx, stale, maxAge)
	if err != nil {
		return err
	}
	over := make(map[uuid.UUID]bool, len(ended))
	for _, d := range ended {
		over[d.RoomID] = true
	}
	for _, d := range gone {
		if over[d.RoomID] {
			continue // the ended event says it all
		}
		if room, err := s.repo.Get(ctx, d.RoomID); err == nil {
			s.tell(ctx, d.ChatID, EventLeft, map[string]any{"room": room, "user_id": d.UserID})
		}
	}
	for _, d := range ended {
		s.tell(ctx, d.ChatID, EventEnded, map[string]any{"room_id": d.RoomID})
	}
	return nil
}

// mayEnter is "may this person be in this chat's room": in the chat, allowed
// to call there, and not blocked by the other side of a one-to-one chat.
// Every refusal is the same not-found, so none confirms more than another.
func (s *Service) mayEnter(ctx context.Context, chatID, userID uuid.UUID) error {
	in, err := s.chats.IsParticipant(ctx, chatID, userID)
	if err != nil || !in {
		return ErrNotAllowed
	}
	if s.privacy != nil {
		if ok, err := s.privacy.CanCall(ctx, chatID, userID); err != nil || !ok {
			return ErrNotAllowed
		}
	}
	if s.blocks != nil {
		if peer, err := s.blocks.PeerOf(ctx, chatID, userID); err == nil {
			if blocked, err := s.blocks.EitherWay(ctx, userID, peer); err != nil || blocked {
				return ErrNotAllowed
			}
		}
	}
	return nil
}

// grant signs the person's way into the room. Everyone in a room publishes:
// there is no audience in a hangout.
func (s *Service) grant(ctx context.Context, room Room, userID uuid.UUID) (Grant, error) {
	name, err := s.users.DisplayName(ctx, userID)
	if err != nil || name == "" {
		name = "…"
	}
	token, expires, err := s.signer.Sign(userID.String(), name, SFURoom(room.ID), livekit.Broadcaster)
	if err != nil {
		return Grant{}, err
	}
	return Grant{
		Room: room, URL: s.signer.URL(), SFURoom: SFURoom(room.ID),
		Token: token, Identity: userID.String(), Expires: expires,
	}, nil
}

// depart takes someone out of one room and says so.
func (s *Service) depart(ctx context.Context, roomID, userID uuid.UUID) {
	d, left, err := s.repo.Leave(ctx, roomID, userID)
	if err != nil || !left {
		return
	}
	if d.Ended {
		s.tell(ctx, d.ChatID, EventEnded, map[string]any{"room_id": roomID})
		return
	}
	if room, err := s.repo.Get(ctx, roomID); err == nil {
		s.tell(ctx, d.ChatID, EventLeft, map[string]any{"room": room, "user_id": userID})
	}
}

// leaveOthers takes someone out of every other room. A person is in one room
// at a time, which is what lets a friend see where they are; the app leaves
// the old room's SFU connection when it joins the new one.
func (s *Service) leaveOthers(ctx context.Context, userID, keep uuid.UUID) {
	ids, err := s.repo.RoomsOf(ctx, userID)
	if err != nil {
		return
	}
	for _, id := range ids {
		if id != keep {
			s.depart(ctx, id, userID)
		}
	}
}

func (s *Service) tell(ctx context.Context, chatID uuid.UUID, event string, body map[string]any) {
	if s.announce == nil {
		return
	}
	users, err := s.chats.MemberIDs(ctx, chatID)
	if err != nil || len(users) == 0 {
		return
	}
	body["chat_id"] = chatID
	s.announce.Announce(ctx, users, event, chatID, body)
}

// IsNotFound groups the errors a controller reports as not-found.
func IsNotFound(err error) bool {
	return errors.Is(err, ErrNoRoom) || errors.Is(err, ErrNotAllowed)
}
