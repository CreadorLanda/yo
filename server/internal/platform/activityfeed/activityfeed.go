// Package activityfeed is the shape of an entry in someone's activity tab
// (#547): a reply, a mention, a channel post. Modules that cause activity
// record it through Recorder, so none of them imports the activity module.
package activityfeed

import (
	"context"
	"regexp"
	"strings"

	"github.com/google/uuid"
)

type Kind string

const (
	StoryMention Kind = "story_mention"
	// StoryReshared: someone the author mentioned added the story to their
	// own (#655). StoryID is the reshare.
	StoryReshared         Kind = "story_reshared"
	StoryCommentReply     Kind = "story_comment_reply"
	StoryCommentMention   Kind = "story_comment_mention"
	ChannelCommentReply   Kind = "channel_comment_reply"
	ChannelCommentMention Kind = "channel_comment_mention"
	ChannelPost           Kind = "channel_post"
	ChannelLive           Kind = "channel_live"

	// Collaborative stories (#654). The entry carries the collab's id, and
	// its name as the preview.
	StoryCollabInvite       Kind = "story_collab_invite"
	StoryCollabAccepted     Kind = "story_collab_accepted"
	StoryCollabDeclined     Kind = "story_collab_declined"
	StoryCollabContribution Kind = "story_collab_contribution"
	StoryCollabLeft         Kind = "story_collab_left"
	StoryCollabRemoved      Kind = "story_collab_removed"
	StoryCollabEnded        Kind = "story_collab_ended"
)

// Item is one entry for one person. Only the target that applies is set.
type Item struct {
	UserID uuid.UUID
	// Nil when whoever did it is anonymous, or is the channel itself.
	ActorID *uuid.UUID
	Kind    Kind

	StoryID          *uuid.UUID
	StoryCommentID   *int64
	ChannelID        *uuid.UUID
	PostID           *uuid.UUID
	ChannelCommentID *uuid.UUID
	LiveID           *uuid.UUID
	CollabID         *uuid.UUID

	// Silent entries go to the activity tab and the open apps, never to a
	// push: news worth seeing, not worth a buzz.
	Silent bool

	// Plain text the server already holds (a comment, a post). Never an
	// end-to-end encrypted message: the server cannot read those.
	Preview string
}

// Recorder stores items, tells the person live and sends the push.
type Recorder interface {
	Record(ctx context.Context, items ...Item)
}

// PreviewMax bounds the text kept with an entry.
const PreviewMax = 140

// Trim cuts a preview to PreviewMax runes.
func Trim(text string) string {
	text = strings.TrimSpace(text)
	r := []rune(text)
	if len(r) <= PreviewMax {
		return text
	}
	return string(r[:PreviewMax-1]) + "…"
}

// An @ that does not follow a word character, so an email is not a mention.
var mentionPattern = regexp.MustCompile(`(?:^|[^\p{L}\p{N}_.@])@([\p{L}\p{N}_.]{1,32})`)

// MaxMentions bounds who one piece of text can notify.
const MaxMentions = 20

// Mentions lists the @usernames in text, lowercased, once each.
func Mentions(text string) []string {
	seen := map[string]bool{}
	var out []string
	for _, m := range mentionPattern.FindAllStringSubmatch(text, -1) {
		name := strings.ToLower(strings.TrimRight(m[1], "."))
		if name == "" || seen[name] {
			continue
		}
		seen[name] = true
		out = append(out, name)
		if len(out) >= MaxMentions {
			break
		}
	}
	return out
}
