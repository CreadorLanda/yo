// Package rooms runs hangout rooms: a place in a chat that stays open while
// anyone is in it, which people drop into and out of without ringing anyone.
//
// Not part of calls. A call rings people and ends when it is answered or
// missed; a room rings nobody and is simply there until the last person
// leaves. Not part of lives either: in a room everyone publishes, so there is
// no audience to keep off the stage.
//
// A room belongs to a chat, and "may you be in it" is "are you in the chat".
// The streams are end-to-end encrypted with a key the devices derive from that
// chat, as calls are, so the server never holds it.
package rooms

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

var (
	// ErrDisabled means no SFU is configured.
	ErrDisabled = errors.New("rooms_disabled")
	// ErrNotAllowed means this person may not be in this chat's room. Reported
	// as not-found, so the answer does not confirm the room exists.
	ErrNotAllowed = errors.New("not_allowed")
	// ErrNoRoom means there is no open room by that id.
	ErrNoRoom = errors.New("no_room")
	// ErrLocked means the people inside locked the room. Those already in stay.
	ErrLocked = errors.New("room_locked")
	// ErrFull means the room has as many people as it takes.
	ErrFull = errors.New("room_full")
	// ErrKicked means this person was removed from this room and may not come
	// back to it. Said plainly: they were in it, so there is nothing to hide.
	ErrKicked = errors.New("kicked")
	// ErrForbidden is an action this person may not take in a room they are in,
	// such as removing someone without being its host or a group admin.
	ErrForbidden = errors.New("forbidden")
	// ErrNotInRoom is acting on a room you are not in, or removing someone who
	// is not there.
	ErrNotInRoom = errors.New("not_in_room")
)

// DefaultMaxParticipants is how many people a room takes. Eight tiles is what
// a phone screen holds before faces become thumbnails.
const DefaultMaxParticipants = 8

// Room is one open (or ended) room and who is in it now.
type Room struct {
	ID      uuid.UUID `json:"id"`
	ChatID  uuid.UUID `json:"chat_id"`
	OwnerID uuid.UUID `json:"owner_id"`
	Locked  bool      `json:"locked"`
	// MaxParticipants caps the people in the room at once.
	MaxParticipants int        `json:"max_participants"`
	CreatedAt       time.Time  `json:"created_at"`
	EndedAt         *time.Time `json:"ended_at,omitempty"`
	// Members is who is in the room right now, earliest first. Never null, so
	// a client can render the list without a guard.
	Members []Member `json:"members"`
}

// Member is someone in the room. No photo: the client already has every chat
// member's picture, under the privacy rules that apply to it there.
type Member struct {
	UserID      uuid.UUID `json:"user_id"`
	DisplayName string    `json:"display_name"`
	JoinedAt    time.Time `json:"joined_at"`
}

// Has reports whether this person is in the room.
func (r Room) Has(userID uuid.UUID) bool {
	for _, m := range r.Members {
		if m.UserID == userID {
			return true
		}
	}
	return false
}

// SFURoom is the room's name on the SFU. Prefixed so it can never meet a call
// for the same chat, which is a different room with different people in it.
func SFURoom(id uuid.UUID) string { return "hangout-" + id.String() }

// Departure is someone leaving a room, and whether the room ended with it.
type Departure struct {
	RoomID uuid.UUID
	ChatID uuid.UUID
	UserID uuid.UUID
	Ended  bool
}
