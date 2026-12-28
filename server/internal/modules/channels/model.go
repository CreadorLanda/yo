package channels

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

type Visibility string
type PostPermission string
type JoinMode string
type MemberRole string
type PostType string

const (
	VisPublic  Visibility = "public"
	VisPrivate Visibility = "private"

	PostAdmins     PostPermission = "admins"
	PostPublishers PostPermission = "publishers"
	PostEveryone   PostPermission = "everyone"

	JoinOpen    JoinMode = "open"
	JoinRequest JoinMode = "request"
	JoinInvite  JoinMode = "invite"

	RoleOwner     MemberRole = "owner"
	RoleAdmin     MemberRole = "admin"
	RolePublisher MemberRole = "publisher"
	RoleMember    MemberRole = "member"
	RoleNone      MemberRole = "none"

	PostText  PostType = "text"
	PostImage PostType = "image"
	PostVideo PostType = "video"
	PostGame  PostType = "game"
	PostLive  PostType = "live"
	PostVoice PostType = "voice"
)

type Channel struct {
	ID                uuid.UUID      `json:"id"`
	OwnerID           uuid.UUID      `json:"owner_id"`
	Name              string         `json:"name"`
	Handle            string         `json:"handle"`
	Description       string         `json:"description"`
	Category          string         `json:"category"`
	AvatarURL         string         `json:"avatar_url,omitempty"`
	CoverURL          string         `json:"cover_url,omitempty"`
	Visibility        Visibility     `json:"visibility"`
	WhoCanPost        PostPermission `json:"who_can_post"`
	CommentsEnabled   bool           `json:"comments_enabled"`
	AllowAnonComments bool           `json:"allow_anon_comments"`
	ReactionsEnabled  bool           `json:"reactions_enabled"`
	JoinMode          JoinMode       `json:"join_mode"`
	Verified          bool           `json:"verified"`
	// Verification is the kind of badge: none, verified, brand, institution
	// or official. Verified stays for apps that only know the yes/no.
	Verification string     `json:"verification"`
	Members      int        `json:"members"`
	Following    bool       `json:"following"`
	Role         MemberRole `json:"role"`
	// Whether this channel's posts and lives notify the viewer; absent when
	// they do not follow it (#547).
	Notifications *bool     `json:"notifications,omitempty"`
	CreatedAt     time.Time `json:"created_at"`
	Posts         []Post    `json:"posts,omitempty"`
}

type Post struct {
	ID        uuid.UUID `json:"id"`
	ChannelID uuid.UUID `json:"channel_id"`
	AuthorID  uuid.UUID `json:"author_id"`
	Text      string    `json:"text"`
	PostType  PostType  `json:"post_type"`
	MediaURL  string    `json:"media_url,omitempty"`
	// As the media was uploaded; absent when nobody said.
	MediaWidth      int `json:"media_width,omitempty"`
	MediaHeight     int `json:"media_height,omitempty"`
	MediaDurationMS int `json:"media_duration_ms,omitempty"`
	Views           int `json:"views"`
	// CommentCount includes replies, so a post reads right before anyone
	// opens its comments (#553).
	CommentCount int             `json:"comment_count"`
	CreatedAt    time.Time       `json:"created_at"`
	MyEmoji      string          `json:"my_emoji,omitempty"`
	MyEmojis     []string        `json:"my_emojis,omitempty"`
	Reactions    []React         `json:"reactions,omitempty"`
	GamePayload  json.RawMessage `json:"game_payload,omitempty"`
	// LinkPreview is the card of the post's link, once the author's phone built it.
	LinkPreview json.RawMessage `json:"link_preview,omitempty"`
	// CardPending is only in the news of a new post: its author's phone is
	// reading the link, and the card follows in channel.post.card.
	CardPending bool `json:"card_pending,omitempty"`
}

type React struct {
	Emoji string `json:"emoji"`
	Count int    `json:"count"`
}

type Comment struct {
	ID         uuid.UUID  `json:"id"`
	PostID     uuid.UUID  `json:"post_id"`
	ParentID   *uuid.UUID `json:"parent_id,omitempty"`
	AuthorID   *uuid.UUID `json:"author_id,omitempty"`
	AuthorName string     `json:"author_name,omitempty"`
	// AuthorUsername lets a reader mention the author (#374); empty when anonymous.
	AuthorUsername string    `json:"author_username,omitempty"`
	Text           string    `json:"text"`
	Anonymous      bool      `json:"anonymous"`
	CreatedAt      time.Time `json:"created_at"`
	// EditedAt is set once the author has changed the text (#555).
	EditedAt  *time.Time `json:"edited_at,omitempty"`
	MyEmojis  []string   `json:"my_emojis,omitempty"`
	Reactions []React    `json:"reactions,omitempty"`
}

type CreateChannelRequest struct {
	Name              string         `json:"name" binding:"required"`
	Handle            string         `json:"handle" binding:"required"`
	Description       string         `json:"description"`
	Category          string         `json:"category"`
	AvatarURL         string         `json:"avatar_url"`
	CoverURL          string         `json:"cover_url"`
	Visibility        Visibility     `json:"visibility"`
	WhoCanPost        PostPermission `json:"who_can_post"`
	CommentsEnabled   *bool          `json:"comments_enabled"`
	AllowAnonComments *bool          `json:"allow_anon_comments"`
	ReactionsEnabled  *bool          `json:"reactions_enabled"`
	JoinMode          JoinMode       `json:"join_mode"`
}

type PatchChannelRequest struct {
	Name              *string         `json:"name"`
	Handle            *string         `json:"handle"`
	Description       *string         `json:"description"`
	Category          *string         `json:"category"`
	AvatarURL         *string         `json:"avatar_url"`
	CoverURL          *string         `json:"cover_url"`
	Visibility        *Visibility     `json:"visibility"`
	WhoCanPost        *PostPermission `json:"who_can_post"`
	CommentsEnabled   *bool           `json:"comments_enabled"`
	AllowAnonComments *bool           `json:"allow_anon_comments"`
	ReactionsEnabled  *bool           `json:"reactions_enabled"`
	JoinMode          *JoinMode       `json:"join_mode"`
}

type CreatePostRequest struct {
	Text        string          `json:"text"`
	PostType    PostType        `json:"post_type"`
	MediaURL    string          `json:"media_url"`
	GamePayload json.RawMessage `json:"game_payload"`
	// CardPending says a link card is on its way. See Post.CardPending.
	CardPending bool `json:"card_pending"`
	// ClientID is the name that the phone gave it. The same one again is the
	// same post, and answers with it (#815).
	ClientID string `json:"client_id" binding:"max=64"`
}

type ReactRequest struct {
	Emoji     string    `json:"emoji"`
	Reactions *[]string `json:"reactions"`
}

// PostViews is a post's view count after a view was recorded (#553).
type PostViews struct {
	PostID uuid.UUID `json:"post_id"`
	Views  int       `json:"views"`
}

// ViewsRequest names the posts that scrolled into view.
type ViewsRequest struct {
	PostIDs []uuid.UUID `json:"post_ids" binding:"required"`
}

// CommentEvent is what followers receive when a comment lands, with the
// post's new total so a closed comment sheet can still show it.
type CommentEvent struct {
	Comment      Comment `json:"comment"`
	CommentCount int     `json:"comment_count"`
}

// EditCommentRequest is the new text of a comment (#555).
type EditCommentRequest struct {
	Text string `json:"text" binding:"required"`
}

// CommentEdit is what changes when a comment is edited: the response to the
// author and the realtime event everyone else gets.
type CommentEdit struct {
	ID       uuid.UUID `json:"id"`
	PostID   uuid.UUID `json:"post_id"`
	Text     string    `json:"text"`
	EditedAt time.Time `json:"edited_at"`
}

type CommentRequest struct {
	Text      string     `json:"text" binding:"required"`
	Anonymous bool       `json:"anonymous"`
	ParentID  *uuid.UUID `json:"parent_id"`
}
