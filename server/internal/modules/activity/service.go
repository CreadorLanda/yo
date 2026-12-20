package activity

import (
	"context"
	"strconv"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// Broadcaster reaches someone's open apps.
type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
}

// Notifier sends a push. The notifications service, behind an interface.
type Notifier interface {
	NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
}

type Service struct {
	repo        *Repository
	broadcaster Broadcaster
	push        Notifier
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) WithBroadcaster(b Broadcaster) *Service {
	s.broadcaster = b
	return s
}

func (s *Service) WithNotifier(n Notifier) *Service {
	s.push = n
	return s
}

const pageMax = 50

func (s *Service) List(ctx context.Context, userID uuid.UUID, before int64, limit int) (Page, error) {
	if limit <= 0 || limit > pageMax {
		limit = 30
	}
	items, err := s.repo.List(ctx, userID, before, limit)
	if err != nil {
		return Page{}, err
	}
	unread, err := s.repo.Unread(ctx, userID)
	if err != nil {
		return Page{}, err
	}
	return Page{Items: items, Unread: unread}, nil
}

func (s *Service) Unread(ctx context.Context, userID uuid.UUID) (int, error) {
	return s.repo.Unread(ctx, userID)
}

func (s *Service) MarkRead(ctx context.Context, userID uuid.UUID, req ReadRequest) error {
	if len(req.IDs) > 500 {
		req.IDs = req.IDs[:500]
	}
	return s.repo.MarkRead(ctx, userID, req.IDs, req.All)
}

// Record stores each item, shows it live and pushes it. Nobody is told about
// what they did themselves. Failures are logged, never returned: activity
// must not fail the comment or post that caused it.
func (s *Service) Record(ctx context.Context, items ...activityfeed.Item) {
	for _, it := range items {
		if it.ActorID != nil && *it.ActorID == it.UserID {
			continue
		}
		it.Preview = activityfeed.Trim(it.Preview)
		id, err := s.repo.Insert(ctx, it)
		if err != nil {
			log.Warn().Err(err).Str("kind", string(it.Kind)).Msg("activity not recorded")
			continue
		}
		full, err := s.repo.One(ctx, id)
		if err != nil {
			continue
		}
		if s.broadcaster != nil {
			s.broadcaster.PublishJSON([]uuid.UUID{it.UserID}, "activity.new", "", map[string]any{
				"type": "activity.new", "item": full,
			})
		}
		if s.push != nil {
			title, body := pushText(full)
			_ = s.push.NotifyUser(ctx, it.UserID, pushCategory(it.Kind), title, body, pushData(full))
		}
	}
}

// pushCategory keeps each kind under the switch people already have.
func pushCategory(k activityfeed.Kind) string {
	switch k {
	case activityfeed.ChannelPost, activityfeed.ChannelLive,
		activityfeed.ChannelCommentReply, activityfeed.ChannelCommentMention:
		return "channels"
	default:
		return "stories"
	}
}

func pushText(it Item) (title, body string) {
	who := "Someone"
	if it.Actor != nil {
		who = it.Actor.Name
		if who == "" {
			who = "@" + it.Actor.Username
		}
	}
	quote := func(base string) string {
		if it.Preview == "" {
			return base
		}
		return base + ": " + it.Preview
	}
	switch activityfeed.Kind(it.Kind) {
	case activityfeed.StoryMention:
		return who, "Mentioned you in their story"
	case activityfeed.StoryReshared:
		return who, "Added your story to their status"
	case activityfeed.StoryCommentReply, activityfeed.ChannelCommentReply:
		return who, quote("Replied to your comment")
	case activityfeed.StoryCommentMention, activityfeed.ChannelCommentMention:
		return who, quote("Mentioned you in a comment")
	case activityfeed.ChannelPost:
		if it.Preview == "" {
			return it.ChannelTitle, "New post"
		}
		return it.ChannelTitle, it.Preview
	case activityfeed.ChannelLive:
		return it.ChannelTitle, "Is live now"
	}
	return "ZwoSocial", "New activity"
}

func pushData(it Item) map[string]string {
	d := map[string]string{
		"type":        "activity",
		"activity_id": itoa(it.ID),
		"kind":        it.Kind,
	}
	set := func(k string, v *uuid.UUID) {
		if v != nil {
			d[k] = v.String()
		}
	}
	set("story_id", it.StoryID)
	set("channel_id", it.ChannelID)
	set("post_id", it.PostID)
	set("channel_comment_id", it.ChannelCommentID)
	set("live_id", it.LiveID)
	if it.StoryCommentID != nil {
		d["story_comment_id"] = itoa(*it.StoryCommentID)
	}
	return d
}

func itoa(n int64) string { return strconv.FormatInt(n, 10) }
