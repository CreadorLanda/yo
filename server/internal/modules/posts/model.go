// Package posts holds what stays on a profile: carousel posts and reels.
package posts

import (
	"time"

	"github.com/google/uuid"
)

type Kind string

const (
	// KindPost is one to MaxMedia photos or videos, shown as a carousel.
	KindPost Kind = "post"
	// KindReel is a single video.
	KindReel Kind = "reel"
)

type Visibility string

const (
	VisPublic   Visibility = "public"
	VisContacts Visibility = "contacts"
	// VisClose is the author's close-friends list, as it stands when they look.
	VisClose Visibility = "close"
	// VisCustom is "only share with": the people on the post's allow list.
	VisCustom Visibility = "custom"
)

const (
	// MaxMedia is how many slides a carousel holds.
	MaxMedia = 10
	// MaxCaptionRunes mirrors the CHECK on posts.caption.
	MaxCaptionRunes = 2200
	// MaxCommentRunes mirrors the CHECK on post_comments.body.
	MaxCommentRunes = 500
	// DefaultPageSize and MaxPageSize bound one page of a profile grid.
	DefaultPageSize = 30
	MaxPageSize     = 60
	// How long a post is among the stories, in hours: the same choices as a story.
	StoriesMinHours     = 1
	StoriesDefaultHours = 24
	StoriesMaxHours     = 72
)

// Media is one slide.
type Media struct {
	ID   uuid.UUID `json:"id"`
	Kind string    `json:"kind"`
	// URL is the path the client fetches the bytes from (same-origin API).
	URL        string `json:"url"`
	Width      *int   `json:"width,omitempty"`
	Height     *int   `json:"height,omitempty"`
	DurationMs *int   `json:"duration_ms,omitempty"`
}

type Post struct {
	ID           uuid.UUID  `json:"id"`
	AuthorID     uuid.UUID  `json:"author_id"`
	AuthorName   string     `json:"author_name,omitempty"`
	AuthorUser   string     `json:"author_username,omitempty"`
	AuthorAvatar string     `json:"author_avatar,omitempty"`
	Kind         Kind       `json:"kind"`
	Caption      string     `json:"caption"`
	Visibility   Visibility `json:"visibility"`
	// Always present, in slide order. Empty only if every blob was deleted
	// after the post was made.
	Media     []Media   `json:"media"`
	IsOwn     bool      `json:"is_own"`
	CreatedAt time.Time `json:"created_at"`
	// Until when it is also among the stories. It stays on the profile after.
	StoriesUntil time.Time `json:"stories_until"`

	Policy
	// How many people it is only for, and how many it is hidden from. For its
	// author alone.
	OnlyCount int `json:"only_count,omitempty"`
	HideCount int `json:"hide_count,omitempty"`
	// The comments the reader may read.
	CommentCount int `json:"comment_count"`
	// Every emoji left on it, busiest first, and the ones the reader left, in
	// the order they picked them. Never null; empty while reactions are off.
	Reactions   []Reaction `json:"reactions"`
	MyReactions []string   `json:"my_reactions"`
}

// Policy is what the author lets people do on a post.
type Policy struct {
	AllowComments         bool `json:"allow_comments"`
	AllowAnonymousReplies bool `json:"allow_anonymous_replies"`
	// Only the author reads the comments; each commenter sees their own threads.
	CommentsPrivate bool `json:"comments_private"`
	AllowReactions  bool `json:"allow_reactions"`
}

// PolicyRequest is what of it to change. A field left out is left alone, and on
// a new post takes the default: comments and reactions on, for everyone who sees
// the post, and nobody without a name.
type PolicyRequest struct {
	AllowComments         *bool `json:"allow_comments"`
	AllowAnonymousReplies *bool `json:"allow_anonymous_replies"`
	CommentsPrivate       *bool `json:"comments_private"`
	AllowReactions        *bool `json:"allow_reactions"`
}

func (r PolicyRequest) empty() bool { return r == PolicyRequest{} }

// over is p with what was asked changed.
func (r PolicyRequest) over(p Policy) Policy {
	for field, to := range map[*bool]*bool{
		&p.AllowComments: r.AllowComments, &p.AllowAnonymousReplies: r.AllowAnonymousReplies,
		&p.CommentsPrivate: r.CommentsPrivate, &p.AllowReactions: r.AllowReactions,
	} {
		if to != nil {
			*field = *to
		}
	}
	return p
}

// Reaction is one emoji and how many people left it.
type Reaction struct {
	Emoji string `json:"emoji"`
	Count int    `json:"count"`
}

// Reactor is someone who reacted to a post. Only its author reads these.
type Reactor struct {
	UserID      uuid.UUID `json:"user_id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name,omitempty"`
	AvatarURI   string    `json:"avatar_uri,omitempty"`
	// In the order they picked them.
	Emojis []string `json:"emojis"`
}

// Comment is one comment as whoever asks may see it.
type Comment struct {
	ID     int64     `json:"id"`
	PostID uuid.UUID `json:"post_id"`
	// The comment it answers, always one that answers none.
	ParentID *int64 `json:"parent_id,omitempty"`
	Body     string `json:"body"`
	// Empty on an anonymous comment.
	AuthorID     string     `json:"author_id"`
	AuthorName   string     `json:"author_name"`
	AuthorUser   string     `json:"author_username"`
	AuthorAvatar string     `json:"author_avatar"`
	IsAnonymous  bool       `json:"is_anonymous"`
	IsMine       bool       `json:"is_mine"`
	CreatedAt    time.Time  `json:"created_at"`
	Reactions    []Reaction `json:"reactions"`
	MyReactions  []string   `json:"my_reactions"`
}

// ReactRequest is everything the caller leaves on a post or a comment, in place
// of what they had left. Empty takes it all back.
type ReactRequest struct {
	Reactions *[]string `json:"reactions" binding:"required"`
}

type CommentRequest struct {
	Body        string `json:"body"`
	ParentID    *int64 `json:"parent_id"`
	IsAnonymous bool   `json:"is_anonymous"`
}

type CreateRequest struct {
	Kind       Kind       `json:"kind" binding:"required"`
	Caption    string     `json:"caption"`
	Visibility Visibility `json:"visibility"`
	// Ids returned by POST /media, in slide order. The caller must own them.
	MediaIDs []uuid.UUID `json:"media_ids" binding:"required"`
	// OnlyShareWith is who it is for. Required with visibility "custom", refused
	// with any other.
	OnlyShareWith []uuid.UUID `json:"only_share_with"`
	// HideFrom never see it, whatever its visibility.
	HideFrom []uuid.UUID `json:"hide_from"`
	// StoriesHours is how long it is among the stories, clamped to
	// [StoriesMinHours, StoriesMaxHours]; 0 means the default.
	StoriesHours int `json:"stories_hours"`
	// ClientID is the name that the phone gave it. The same one again is the
	// same post, and answers with it (#815).
	ClientID string `json:"client_id" binding:"max=64"`
	PolicyRequest
}

// newPost is a post once everything about it was checked.
type newPost struct {
	ClientID   string
	Kind       Kind
	Caption    string
	Visibility Visibility
	Media      []uuid.UUID
	// Allow and Hide are its two lists.
	Allow, Hide  []uuid.UUID
	Policy       Policy
	StoriesHours int
}

// ListQuery is one page of one author's grid, or of the feed, which has no Author.
type ListQuery struct {
	Author uuid.UUID
	// Empty means both kinds.
	Kind Kind
	// Zero means from the newest.
	Before time.Time
	Limit  int
}
