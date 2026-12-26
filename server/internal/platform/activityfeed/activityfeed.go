// Package activityfeed is the shape of an entry in someone's activity tab
// (#547): a reply, a mention, a live, a game. Everything that is pushed and is
// not a message goes through here, so what buzzed can be found again. Modules
// that cause activity record it through Recorder, so none of them imports the
// activity module.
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
	// StoryCollabExpiring: it ends soon and the person has added nothing.
	StoryCollabExpiring Kind = "story_collab_expiring"

	// Lives outside a channel: someone in your chats is on air, asks you to
	// watch, or asks you to host with them.
	LiveStarted      Kind = "live_started"
	LiveInvite       Kind = "live_invite"
	LiveCohostInvite Kind = "live_cohost_invite"

	// Game tables (#260). Detail is the game.
	GameInvite       Kind = "game_invite"
	GameRequest      Kind = "game_request"
	GameAccepted     Kind = "game_accepted"
	GameWanted       Kind = "game_wanted"
	GameWantedAnyone Kind = "game_wanted_anyone"

	// CallMissed: Detail is "voice" or "video".
	CallMissed Kind = "call_missed"

	// ChatAccepted: the person you wrote to took the conversation.
	ChatAccepted Kind = "chat_accepted"
	// ChatNoContact: a no-contact period applies. Names nobody.
	ChatNoContact Kind = "chat_no_contact"
	// AnonInvite: into an anonymous group. Never says by whom.
	AnonInvite Kind = "anon_invite"

	// What creators make (#753, #754). Detail is the creation, and the preview its
	// name or the reason that was given. None of them names anybody.
	CreationApproved   Kind = "creation_approved"
	CreationRefused    Kind = "creation_refused"
	CreationOff        Kind = "creation_off"
	CreationTestInvite Kind = "creation_test_invite"
	CreationFeedback   Kind = "creation_feedback"
	CreationError      Kind = "creation_error"
	CreatorStrike      Kind = "creator_strike"
	CreatorClosed      Kind = "creator_closed"
	CreatorOpened      Kind = "creator_opened"
	CreatorAnswered    Kind = "creator_answered"

	// The account's security. Detail is what changed; for a new sign-in, the
	// preview is the device.
	NewLogin          Kind = "new_login"
	CredentialChanged Kind = "credential_changed"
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
	ChatID           *uuid.UUID
	ConversationID   *uuid.UUID
	TableID          *uuid.UUID

	// Detail is the machine word a kind needs to read right, translated by
	// the app: a game, "voice" or "video", what changed in the account.
	Detail string

	// Silent entries go to the activity tab and the open apps, never to a
	// push: news worth seeing, not worth a buzz.
	Silent bool

	// Plain text the server already holds (a comment, a post). Never an
	// end-to-end encrypted message: the server cannot read those.
	Preview string

	// Push replaces the words and data the kind would get by itself. Released
	// apps route these pushes by the type they always had.
	Push *Push
}

// Push is a push written by whoever caused the entry. The entry's id is added
// to Data as activity_id, so opening the push reads the entry.
type Push struct {
	Category string
	Title    string
	Body     string
	Data     map[string]string
	// NativeOnly is for someone online: on Android the app may be in the
	// background with its socket open, and only a push shows there.
	NativeOnly bool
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
