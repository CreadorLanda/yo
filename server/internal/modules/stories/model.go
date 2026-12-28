package stories

import (
	"time"

	"github.com/google/uuid"
)

type Kind string

const (
	KindImage    Kind = "image"
	KindVideo    Kind = "video"
	KindText     Kind = "text"
	KindAudio    Kind = "audio"
	KindPoll     Kind = "poll"
	KindQuestion Kind = "question"
)

type Visibility string

const (
	VisPublic   Visibility = "public"
	VisContacts Visibility = "contacts"
	VisClose    Visibility = "close"
	// VisCustom is "only share with": the people on the story's allow list.
	VisCustom Visibility = "custom"
)

// Audience is who a story is limited to and who it is hidden from.
type Audience struct {
	Allow []uuid.UUID
	Hide  []uuid.UUID
}

// MomentVisibility is who sees a story kept on its author's profile, among
// the people who may see the story itself. It narrows that audience and never
// widens it: MomentPublic on a close-friends story reaches close friends only.
type MomentVisibility string

const (
	MomentPublic   MomentVisibility = "public"
	MomentContacts MomentVisibility = "contacts"
	// MomentPrivate keeps it on the profile for the author alone.
	MomentPrivate MomentVisibility = "private"
)

// Moments pages: one profile grid at a time.
const (
	MomentsDefaultPageSize = 30
	MomentsMaxPageSize     = 60
)

type Story struct {
	ID           uuid.UUID  `json:"id"`
	AuthorID     uuid.UUID  `json:"author_id,omitempty"`
	AuthorName   string     `json:"author_name,omitempty"`
	AuthorUser   string     `json:"author_username,omitempty"`
	AuthorAvatar string     `json:"author_avatar,omitempty"`
	Kind         Kind       `json:"kind"`
	Caption      string     `json:"caption"`
	MediaURL     string     `json:"media_url,omitempty"`
	Accent       string     `json:"accent"`
	Visibility   Visibility `json:"visibility"`
	IsAnonymous  bool       `json:"is_anonymous"`
	// MomentVisibility is set when the author keeps the story on their
	// profile. Absent for every other story.
	MomentVisibility MomentVisibility `json:"moment_visibility,omitempty"`
	// On a close-friends story: the ring colour, name and emoji the author
	// gave the list.
	CloseColor string `json:"close_color,omitempty"`
	CloseName  string `json:"close_name,omitempty"`
	CloseEmoji string `json:"close_emoji,omitempty"`
	// Comment policy, chosen at publish time.
	AllowComments         bool `json:"allow_comments"`
	AllowAnonymousReplies bool `json:"allow_anonymous_replies"`
	// Only the author reads the comments; each commenter sees their own thread.
	CommentsPrivate bool      `json:"comments_private"`
	DurationSec     int       `json:"duration_sec"`
	ExpiresAt       time.Time `json:"expires_at"`
	CreatedAt       time.Time `json:"created_at"`
	Viewers         int       `json:"viewers"`
	IsViewed        bool      `json:"is_viewed"`
	IsOwn           bool      `json:"is_own"`
	// Every emoji left on the story with how many people left it, busiest
	// first. Always present, empty when nobody has reacted.
	Reactions []Reaction `json:"reactions"`
	// What the reader themselves left, in the order they picked it. Separate
	// from the counts because the client needs both: which chips to fill in,
	// and how big each number is.
	MyReactions []string `json:"my_reactions"`
	// Poll is how a poll story has been answered; absent on every other kind.
	Poll *PollResults `json:"poll,omitempty"`
	// CollabID and Collab are set on a story added to a collaborative story:
	// its roster, with every contributor's name and avatar. Watch the
	// stories with the same CollabID as one, oldest first.
	CollabID *uuid.UUID  `json:"collab_id,omitempty"`
	Collab   *CollabInfo `json:"collab,omitempty"`
	// Polls has the results of every poll on the story, in sticker order.
	// Poll is the first of them, for clients from before several stickers.
	Polls []PollResults `json:"polls,omitempty"`
	// Music is the track played under the story; absent when there is none.
	Music *Music `json:"music,omitempty"`
	// MentionsMe is set when the story names the reader (#655), and
	// MentionKind says where: "sticker", "caption" or "comment". Never on
	// the reader's own story.
	MentionsMe  bool   `json:"mentions_me,omitempty"`
	MentionKind string `json:"mention_kind,omitempty"`
	// AllowMentionReshare is the author's "let the people I mention add this
	// to their status". CanReshare is whether the reader may, now: they are
	// named in the caption or a sticker, the author allows it, and the story
	// is a live, signed picture or video that is not itself a reshare.
	AllowMentionReshare bool `json:"allow_mention_reshare"`
	CanReshare          bool `json:"can_reshare,omitempty"`
	// ResharedFrom is set on a reshare: whose story it was, and the
	// original's id while the reader may still watch it.
	ResharedFrom *ResharedFrom `json:"reshared_from,omitempty"`
}

// Music is a track from the author's device, played under a story from
// StartMs for as long as the story lasts.
type Music struct {
	URL     string `json:"url"`
	Title   string `json:"title"`
	StartMs int    `json:"start_ms"`
}

// MusicTitleMax caps the track name, in characters.
const MusicTitleMax = 120

// Reaction is one emoji on a story and how many people left it.
type Reaction struct {
	Emoji string `json:"emoji"`
	Count int    `json:"count"`
}

// ReactionCatalogue is the set of emoji this server accepts, so a client
// does not have to carry its own copy and drift from it.
//
// The split is presentation only — a client is free to show them as one row.
type ReactionCatalogue struct {
	Standard []string `json:"standard"`
	Extended []string `json:"extended"`
	All      []string `json:"all"`
}

type CreateRequest struct {
	Kind        Kind       `json:"kind" binding:"required"`
	Caption     string     `json:"caption"`
	MediaURL    string     `json:"media_url"`
	Accent      string     `json:"accent"`
	Visibility  Visibility `json:"visibility"`
	IsAnonymous bool       `json:"is_anonymous"`
	// Pointers so an omitted field keeps the default rather than meaning
	// false — a client that does not know about these must not switch
	// comments off for every story it publishes.
	AllowComments         *bool `json:"allow_comments"`
	AllowAnonymousReplies *bool `json:"allow_anonymous_replies"`
	CommentsPrivate       *bool `json:"comments_private"`
	DurationSec           int   `json:"duration_sec"`
	// MomentVisibility keeps the story on the author's profile after it
	// expires. Empty means it is not kept, which is what a client that
	// predates moments gets.
	MomentVisibility MomentVisibility `json:"moment_visibility"`
	// TTLHours is clamped to [StoryTTLMinHours, StoryTTLMaxHours]; 0 means default.
	TTLHours int `json:"ttl_hours"`
	// OnlyShareWith limits the story to these people. Required with
	// visibility "custom", refused with any other.
	OnlyShareWith []uuid.UUID `json:"only_share_with"`
	// CollabID adds the story to a collaborative story the author is in. The
	// collab decides who watches and until when, so visibility and TTL are
	// ignored, and visibility lists, anonymity or a moment are refused.
	CollabID *uuid.UUID `json:"collab_id"`
	// HideFrom keeps the story from these people whatever its visibility,
	// and keeps it off their view of the author's moments.
	HideFrom []uuid.UUID `json:"hide_from"`
	// MusicURL is one of the author's own audio uploads, played under the
	// story from MusicStartMs. Empty for a story without music.
	MusicURL     string `json:"music_url"`
	MusicTitle   string `json:"music_title"`
	MusicStartMs int    `json:"music_start_ms"`
	// ResharedFromStoryID adds a story the author was mentioned in to their
	// own (#655). Only a picture or video story that names them in its
	// caption or a sticker, whose author allows it. The reshare starts
	// without the original's comments, reactions or views.
	ResharedFromStoryID *uuid.UUID `json:"reshared_from_story_id"`
	// AllowMentionReshare lets the people this story mentions reshare it.
	// Absent takes the author's default (users.story_mention_reshare).
	AllowMentionReshare *bool `json:"allow_mention_reshare"`
	// ClientID is the name that the phone gave it. The same one again is the
	// same story, and answers with it (#815).
	ClientID string `json:"client_id" binding:"max=64"`
}

// ReactRequest sets the whole set of reactions the caller leaves on a story,
// replacing whatever they left before.
//
// Replace rather than add: the client shows the reaction bar with the
// caller's own picks filled in, so "these are my reactions now" is the state
// it already holds. Adding would need a second call to take one back.
type ReactRequest struct {
	// Emoji is the single-emoji form that shipped first, still sent by older
	// clients. Reactions wins when both arrive.
	Emoji string `json:"emoji"`
	// A pointer so an absent field can be told from `[]`: absent is a
	// malformed request, `[]` clears every reaction.
	Reactions *[]string `json:"reactions"`
}

// Viewer is one row of the "seen by" list. Only the story's author can read
// these: who watched is as private as what they watched.
type Viewer struct {
	UserID      uuid.UUID `json:"user_id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name,omitempty"`
	AvatarURI   string    `json:"avatar_uri,omitempty"`
	ViewedAt    time.Time `json:"viewed_at"`
	// Emoji is the viewer's first reaction, kept for clients that predate
	// multiple ones. Read Emojis instead.
	Emoji string `json:"emoji,omitempty"`
	// Every emoji this viewer left, oldest first. Empty when they left none.
	Emojis []string `json:"emojis,omitempty"`
	// PollVote is the option this viewer picked on a poll story, absent when
	// they have not voted or the story is not a poll.
	PollVote *int `json:"poll_vote,omitempty"`
	// PollVotes is every poll this viewer answered on the story.
	PollVotes []StickerVote `json:"poll_votes,omitempty"`
}

// StickerVote is the option picked on one poll sticker.
type StickerVote struct {
	Sticker int `json:"sticker"`
	Option  int `json:"option"`
}

// How long a story may be kept alive, in hours.
//
// Exported so the bound has one definition: the client offers these choices
// and the server enforces them, and a mismatch shows up as a story quietly
// expiring earlier than the author was told it would.
const (
	StoryTTLMinHours     = 1
	StoryTTLDefaultHours = 24
	StoryTTLMaxHours     = 72
)

// MomentRequest keeps a story on the profile, changes who sees it there, or
// takes it off the profile when Visibility is empty.
type MomentRequest struct {
	Visibility MomentVisibility `json:"visibility"`
}

// CommentSettingsRequest changes a published story's comment policy. A field
// left out is left alone.
type CommentSettingsRequest struct {
	AllowComments   *bool `json:"allow_comments"`
	CommentsPrivate *bool `json:"comments_private"`
}
