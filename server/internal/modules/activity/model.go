package activity

import (
	"time"

	"github.com/google/uuid"
)

// Actor is who did it. Absent for anonymous activity and for a channel's.
type Actor struct {
	ID        uuid.UUID `json:"id"`
	Name      string    `json:"name"`
	Username  string    `json:"username"`
	AvatarURL string    `json:"avatar_url"`
}

// Item is one entry in the tab, with what the app needs to draw and open it.
type Item struct {
	ID               int64      `json:"id"`
	Kind             string     `json:"kind"`
	CreatedAt        time.Time  `json:"created_at"`
	Read             bool       `json:"read"`
	Actor            *Actor     `json:"actor"`
	StoryID          *uuid.UUID `json:"story_id,omitempty"`
	StoryCommentID   *int64     `json:"story_comment_id,omitempty"`
	ChannelID        *uuid.UUID `json:"channel_id,omitempty"`
	ChannelTitle     string     `json:"channel_title,omitempty"`
	ChannelAvatar    string     `json:"channel_avatar,omitempty"`
	PostID           *uuid.UUID `json:"post_id,omitempty"`
	PostCommentID    *int64     `json:"post_comment_id,omitempty"`
	ChannelCommentID *uuid.UUID `json:"channel_comment_id,omitempty"`
	LiveID           *uuid.UUID `json:"live_id,omitempty"`
	CollabID         *uuid.UUID `json:"collab_id,omitempty"`
	ChatID           *uuid.UUID `json:"chat_id,omitempty"`
	// The group's name, while the reader is in it.
	ChatTitle      string     `json:"chat_title,omitempty"`
	ConversationID *uuid.UUID `json:"conversation_id,omitempty"`
	TableID        *uuid.UUID `json:"table_id,omitempty"`
	// A game, "voice" or "video", what changed in the account.
	Detail  string `json:"detail,omitempty"`
	Preview string `json:"preview"`

	// An entry many people share: how many, the last few of them (named ones
	// only) and the emoji they left. Any other entry is one person's.
	People int          `json:"people"`
	Actors []Actor      `json:"actors,omitempty"`
	Emojis []EmojiCount `json:"emojis,omitempty"`
	// Seq is where the entry stands in the list, newest first.
	Seq int64 `json:"seq"`

	grouped bool
	topic   string
}

// about is the story or the post an entry is about, nil for any other.
func (it Item) about() *uuid.UUID {
	if it.PostID != nil {
		return it.PostID
	}
	return it.StoryID
}

type EmojiCount struct {
	Emoji string `json:"emoji"`
	Count int    `json:"count"`
}

type Page struct {
	Items  []Item `json:"items"`
	Unread int    `json:"unread"`
	// Next is the cursor of the following page.
	Next int64 `json:"next"`
}

// ReadRequest names entries, or all of them, or all of one kind: seeing the
// missed calls anywhere reads their entries, listed or not.
type ReadRequest struct {
	IDs  []int64 `json:"ids"`
	All  bool    `json:"all"`
	Kind string  `json:"kind"`
	// ChatID, StoryID and PostID narrow Kind to one conversation, story or post.
	ChatID  *uuid.UUID `json:"chat_id"`
	StoryID *uuid.UUID `json:"story_id"`
	PostID  *uuid.UUID `json:"post_id"`
}
