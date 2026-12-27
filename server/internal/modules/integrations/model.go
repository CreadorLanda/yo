package integrations

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// Toolkit is a service people can connect, and what bots may do with it.
type Toolkit struct {
	Slug string
	Name string
	// WhoAmI is the action that names the account, and Label the field in
	// its answer that holds the name (e.g. a GitHub login), or the ones to try.
	WhoAmI string
	Label  []string
	// Ref is the field with the id the service gives the person in its events,
	// when that is not the name, or the ones to try.
	Ref []string
	// WhoAmIArgs is what WhoAmI needs to be told.
	WhoAmIArgs map[string]any
	// Group is where the screen files it: "calendar", "mail", "code", "tasks",
	// "files" or "chat".
	Group string
	// Actions is every action a bot may run. Anything else is refused, even
	// for a bot the person granted.
	Actions map[string]bool
	// Events is what the person can be told of.
	Events []Event
	// Targets lists what an event can be about, for the ones about one thing.
	Targets *TargetList
	// Hosts are the ones an entry may open. Whatever else a delivery points at
	// is not followed.
	Hosts []string
	// Network is set for the ones people post to and get messages from.
	Network network
}

func (t Toolkit) event(key string) (Event, bool) {
	for _, e := range t.Events {
		if e.Key == key {
			return e, true
		}
	}
	return Event{}, false
}

// BotRef is a bot allowed to use a connection.
type BotRef struct {
	ID          uuid.UUID `json:"id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
}

// EventView is something the person can be told of, and whether they are.
type EventView struct {
	Key string `json:"key"`
	On  bool   `json:"on"`
	// Target is "repo" or "board" for an event about one of them, and Targets
	// the ones chosen.
	Target  string   `json:"target,omitempty"`
	Targets []Target `json:"targets,omitempty"`
}

// Target is one repository, or one board.
type Target struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// EventRequest turns an event on or off, for one target when it has them.
type EventRequest struct {
	On     *bool   `json:"on" binding:"required"`
	Target *Target `json:"target"`
}

// Connection is a person's linked account, as the app shows it. Status is
// "active", or "expired" when it has to be linked again.
type Connection struct {
	Status      string     `json:"status"`
	Account     string     `json:"account"`
	ConnectedAt *time.Time `json:"connected_at,omitempty"`
	LastUsedAt  *time.Time `json:"last_used_at,omitempty"`
	Bots        []BotRef   `json:"bots"`
}

// ToolkitView is one entry of the connected-apps screen.
type ToolkitView struct {
	Slug       string      `json:"slug"`
	Name       string      `json:"name"`
	Group      string      `json:"group"`
	Available  bool        `json:"available"`
	Events     []EventView `json:"events"`
	Connection *Connection `json:"connection,omitempty"`
	// Social is only there for a social app that is connected.
	Social *SocialView `json:"social,omitempty"`
}

// SocialView is what is published at a social app without asking each time,
// and whether its messages are shown.
type SocialView struct {
	// NeedsPage: one of the person's pages has to be chosen before anything
	// can be done. Page is the one.
	NeedsPage    bool    `json:"needs_page"`
	Page         *Target `json:"page,omitempty"`
	AutoStories  bool    `json:"auto_stories"`
	AutoPosts    bool    `json:"auto_posts"`
	AutoChannels bool    `json:"auto_channels"`
	Inbox        bool    `json:"inbox"`
	// InChats: its conversations stand among the chats of here.
	InChats bool `json:"in_chats"`
	// InboxRefused: the app does not let its messages be read.
	InboxRefused bool `json:"inbox_refused"`
	// CanShare: this server can publish there.
	CanShare bool `json:"can_share"`
}

// SocialRequest changes some of it.
type SocialRequest struct {
	Page         *Target `json:"page"`
	AutoStories  *bool   `json:"auto_stories"`
	AutoPosts    *bool   `json:"auto_posts"`
	AutoChannels *bool   `json:"auto_channels"`
	Inbox        *bool   `json:"inbox"`
	InChats      *bool   `json:"in_chats"`
}

// ShareRequest publishes one thing at one or more social apps.
type ShareRequest struct {
	// ID is the app's own for this. Asking twice with the same one publishes
	// once.
	ID   uuid.UUID `json:"id" binding:"required"`
	Apps []string  `json:"apps" binding:"required"`
	// Kind is "story", "post" or "reel".
	Kind    string      `json:"kind" binding:"required"`
	Caption string      `json:"caption"`
	Media   []uuid.UUID `json:"media_ids"`
	// Overlay is a see-through PNG with a story's words, drawing and stickers,
	// the shape of the screen it was made on.
	Overlay *uuid.UUID `json:"overlay_id"`
}

// ShareView is one of them, for one app. Status is "queued", "done" or
// "failed", with Reason saying why.
type ShareView struct {
	ID        uuid.UUID `json:"id"`
	App       string    `json:"app"`
	Kind      string    `json:"kind"`
	Status    string    `json:"status"`
	Reason    string    `json:"reason,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// InboxView is the conversations people have with the person's accounts.
type InboxView struct {
	Threads []ThreadView `json:"threads"`
	Unread  int          `json:"unread"`
	Apps    []InboxApp   `json:"apps"`
}

// InboxApp is one whose messages are looked for.
type InboxApp struct {
	App     string `json:"app"`
	Account string `json:"account"`
	Refused bool   `json:"refused"`
	InChats bool   `json:"in_chats"`
}

type ThreadView struct {
	ID   uuid.UUID `json:"id"`
	App  string    `json:"app"`
	Name string    `json:"name"`
	// LastAt is the last message, and Mine whether the person sent it. Sealed
	// is its first words, which only the person's phones open, and Kind what
	// came with it (see [MessageView]).
	LastAt time.Time `json:"last_at"`
	Mine   bool      `json:"mine"`
	Sealed string    `json:"sealed,omitempty"`
	Kind   string    `json:"kind,omitempty"`
	Unread int       `json:"unread"`
	// ReplyUntil is when the 24 hours to answer end. Absent: they ended, and
	// the other person has to write first.
	ReplyUntil *time.Time `json:"reply_until,omitempty"`
	PinnedAt   *time.Time `json:"pinned_at,omitempty"`
	Muted      bool       `json:"muted"`
	Archived   bool       `json:"archived"`
}

// ThreadRequest changes how a conversation is kept here. Nothing of it is seen
// at the app itself.
type ThreadRequest struct {
	Pinned   *bool `json:"pinned"`
	Muted    *bool `json:"muted"`
	Archived *bool `json:"archived"`
}

// ThreadPage is a conversation, oldest message first. Open is where it is at
// the app itself.
type ThreadPage struct {
	Thread   ThreadView    `json:"thread"`
	Messages []MessageView `json:"messages"`
	// Next is the cursor of older messages. Empty: these are the first.
	Next string `json:"next,omitempty"`
	Open string `json:"open"`
	// MaxBytes is the longest answer the app takes.
	MaxBytes int `json:"max_bytes"`
	// Can is what else can be done here.
	Can abilities `json:"can"`
}

type MessageView struct {
	ID   string    `json:"id"`
	Mine bool      `json:"mine"`
	Text string    `json:"text"`
	At   time.Time `json:"at"`
	// Attachment is what came with it: "photo", "video", "audio", "file",
	// "sticker", "share", "story_mention", "story_reply" or "other". URL is
	// where it is, at the app itself, for as long as that address works.
	Attachment string `json:"attachment,omitempty"`
	URL        string `json:"url,omitempty"`
	Preview    string `json:"preview,omitempty"`
	Width      int    `json:"width,omitempty"`
	Height     int    `json:"height,omitempty"`
	// ReplyTo is the message it answers.
	ReplyTo   string         `json:"reply_to,omitempty"`
	Reactions []ReactionView `json:"reactions,omitempty"`
}

type ReactionView struct {
	Emoji string `json:"emoji"`
	Mine  bool   `json:"mine"`
}

// ReplyRequest is words or a photo, never both: there they are two messages.
type ReplyRequest struct {
	Text string `json:"text"`
	// Media is a photo uploaded only for this. It is gone an hour later.
	Media *uuid.UUID `json:"media_id"`
	// ReplyTo is the message it answers, where that can be said.
	ReplyTo string `json:"reply_to"`
}

// ReactRequest leaves an emoji on a message, or takes it back when empty.
type ReactRequest struct {
	Message string `json:"message_id" binding:"required"`
	Emoji   string `json:"emoji"`
}

type connectionRow struct {
	UserID            uuid.UUID
	Toolkit           string
	Provider          string
	ProviderAccountID string
	Status            string
	AccountLabel      string
	AccountRef        string
	ConnectedAt       *time.Time
	LastUsedAt        *time.Time
}

// LinkResponse is where the app sends the person to connect.
type LinkResponse struct {
	URL string `json:"url"`
}

type GrantRequest struct {
	Allowed *bool `json:"allowed" binding:"required"`
}

// BotStatus is what a bot learns about a person's connection.
type BotStatus struct {
	Connected bool   `json:"connected"`
	Granted   bool   `json:"granted"`
	Account   string `json:"account,omitempty"`
}

type ExecuteRequest struct {
	UserID    uuid.UUID      `json:"user_id" binding:"required"`
	Action    string         `json:"action" binding:"required"`
	Arguments map[string]any `json:"arguments"`
}

type ExecuteResponse struct {
	Data json.RawMessage `json:"data"`
}
