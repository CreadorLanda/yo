package channels

import (
	"context"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// WithActivity puts comment replies, mentions and new posts in people's
// activity tab (#547), which also sends the push.
func (s *Service) WithActivity(r activityfeed.Recorder) *Service {
	s.activity = r
	return s
}

// SetNotifications turns the channel's posts and lives on or off for one
// follower. Only someone following it has anything to turn.
func (s *Service) SetNotifications(ctx context.Context, channelID, user uuid.UUID, on bool) (Channel, error) {
	ok, err := s.repo.SetNotify(ctx, channelID, user, on)
	if err != nil {
		return Channel{}, err
	}
	if !ok {
		return Channel{}, ErrNotFollowing
	}
	return s.Get(ctx, channelID, user)
}

// NotifiedFollowers is who a post or a live in the channel should reach.
func (s *Service) NotifiedFollowers(ctx context.Context, channelID uuid.UUID) ([]uuid.UUID, error) {
	return s.repo.NotifiedFollowers(ctx, channelID)
}

// postActivity tells the followers who want it about a new post. The channel
// speaks, not the admin who typed it: there is no actor.
func (s *Service) postActivity(ctx context.Context, post Post) {
	if s.activity == nil {
		return
	}
	followers, err := s.repo.NotifiedFollowers(ctx, post.ChannelID)
	if err != nil {
		log.Warn().Err(err).Msg("channel followers not loaded")
		return
	}
	chID, postID := post.ChannelID, post.ID
	items := make([]activityfeed.Item, 0, len(followers))
	for _, uid := range followers {
		if uid == post.AuthorID {
			continue
		}
		items = append(items, activityfeed.Item{
			UserID: uid, Kind: activityfeed.ChannelPost,
			ChannelID: &chID, PostID: &postID, Preview: post.Text,
		})
	}
	s.activity.Record(ctx, items...)
}

// commentActivity tells the author of the comment replied to, and anyone the
// comment names. An anonymous parent has no author on record to tell.
func (s *Service) commentActivity(ctx context.Context, channelID uuid.UUID, c Comment) {
	if s.activity == nil {
		return
	}
	chID, postID, commentID := channelID, c.PostID, c.ID
	item := func(user uuid.UUID, kind activityfeed.Kind) activityfeed.Item {
		return activityfeed.Item{
			UserID: user, ActorID: c.AuthorID, Kind: kind,
			ChannelID: &chID, PostID: &postID, ChannelCommentID: &commentID, Preview: c.Text,
		}
	}
	told := map[uuid.UUID]bool{}
	if c.AuthorID != nil {
		told[*c.AuthorID] = true
	}
	var items []activityfeed.Item
	if c.ParentID != nil {
		if _, to, err := s.repo.CommentAuthor(ctx, *c.ParentID); err == nil && to != nil && !told[*to] {
			told[*to] = true
			items = append(items, item(*to, activityfeed.ChannelCommentReply))
		}
	}
	if names := activityfeed.Mentions(c.Text); len(names) > 0 {
		targets, err := s.repo.MentionTargets(ctx, channelID, names)
		if err != nil {
			log.Warn().Err(err).Msg("comment mentions not resolved")
		}
		for _, uid := range targets {
			if !told[uid] {
				told[uid] = true
				items = append(items, item(uid, activityfeed.ChannelCommentMention))
			}
		}
	}
	s.activity.Record(ctx, items...)
}
