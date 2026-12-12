package stories

import (
	"context"
	"encoding/json"
	"regexp"
	"strings"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// MaxStoryMentions bounds who one story can notify. Past this a story is a
// broadcast, not a mention.
const MaxStoryMentions = 20

// Notifier sends a push. The notifications service, behind an interface so
// this module does not import it.
type Notifier interface {
	NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
}

// WithNotifier lets stories tell people they were mentioned.
func (s *Service) WithNotifier(n Notifier) *Service {
	s.push = n
	return s
}

// The same shape the app's mention parser accepts: an @ that does not follow
// a word character (so an email address is not a mention).
var mentionPattern = regexp.MustCompile(`(?:^|[^\p{L}\p{N}_.@])@([\p{L}\p{N}_.]{1,32})`)

// mentionedUsernames lists everyone a story names, lowercased and once each:
// mention stickers, the older single mention field, and @handles typed into
// the story's text, on any kind of story.
func mentionedUsernames(kind Kind, caption string) []string {
	seen := map[string]bool{}
	var out []string
	add := func(name string) {
		name = strings.ToLower(strings.TrimRight(strings.TrimPrefix(strings.TrimSpace(name), "@"), "."))
		if name == "" || seen[name] || len(out) >= MaxStoryMentions {
			return
		}
		seen[name] = true
		out = append(out, name)
	}
	scan := func(text string) {
		for _, m := range mentionPattern.FindAllStringSubmatch(text, -1) {
			add(m[1])
		}
	}

	raw := strings.TrimSpace(caption)
	if !strings.HasPrefix(raw, "{") {
		scan(raw)
		return out
	}
	var fields struct {
		Text     string `json:"text"`
		Question string `json:"q"`
		Mention  string `json:"mention"`
	}
	if json.Unmarshal([]byte(raw), &fields) != nil {
		scan(raw)
		return out
	}
	for _, st := range stickersOf(kind, raw) {
		if st.Type == StickerMention {
			add(st.Username)
		}
		scan(st.Question)
	}
	add(fields.Mention)
	scan(fields.Text)
	scan(fields.Question)
	return out
}

// notifyMentions pushes to the people a new story names — only those who
// may see it: a mention does not widen the audience, and someone hidden
// from the story is not told it exists.
func (s *Service) notifyMentions(ctx context.Context, st Story, caption string) {
	if s.push == nil && s.activity == nil {
		return
	}
	names := mentionedUsernames(st.Kind, caption)
	if len(names) == 0 {
		return
	}
	targets, err := s.repo.MentionTargets(ctx, st.ID, names)
	if err != nil {
		log.Warn().Err(err).Str("story", st.ID.String()).Msg("story mentions not resolved")
		return
	}
	// With the activity tab (#547), the mention is an entry there, and that
	// sends the push.
	if s.activity != nil {
		var actor *uuid.UUID
		if !st.IsAnonymous {
			a := st.AuthorID
			actor = &a
		}
		id := st.ID
		items := make([]activityfeed.Item, 0, len(targets))
		for _, uid := range targets {
			items = append(items, activityfeed.Item{UserID: uid, ActorID: actor, Kind: activityfeed.StoryMention, StoryID: &id})
		}
		s.activity.Record(ctx, items...)
		return
	}
	title := st.AuthorName
	if title == "" {
		title = st.AuthorUser
	}
	body := "Mentioned you in their story"
	if st.IsAnonymous || title == "" {
		title, body = "ZwoSocial", "Someone mentioned you in a story"
	}
	for _, uid := range targets {
		_ = s.push.NotifyUser(ctx, uid, "stories", title, body, map[string]string{
			"type":     "story.mention",
			"story_id": st.ID.String(),
		})
	}
}
