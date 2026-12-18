package stories

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// WithActivity puts story mentions and comment replies in people's activity
// tab (#547), which also sends the push.
func (s *Service) WithActivity(r activityfeed.Recorder) *Service {
	s.activity = r
	return s
}

// commentMentionTargets is who a comment can name: anyone the story is
// shown to, its author included (unlike MentionTargets, for the story itself).
func (r *Repository) commentMentionTargets(ctx context.Context, storyID uuid.UUID, usernames []string) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id
		FROM users u
		JOIN stories s ON s.id = $1
		WHERE lower(u.username) = ANY($2::text[])
		  AND `+storyAudience("u.id")+`
	`, storyID, usernames)
	if err != nil {
		return nil, fmt.Errorf("comment mention targets: %w", err)
	}
	defer rows.Close()
	var out []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// commentActivity tells the person replied to, and anyone the comment names.
// replyTo is the comment actually answered, before it was folded into its
// thread. Someone told about the reply is not told again about the mention.
func (s *Service) commentActivity(ctx context.Context, story Story, author uuid.UUID, replyTo *int64, commentID int64, body string, anon bool) {
	if s.activity == nil {
		return
	}
	var actor *uuid.UUID
	if !anon {
		a := author
		actor = &a
	}
	storyID := story.ID
	item := func(user uuid.UUID, kind activityfeed.Kind) activityfeed.Item {
		id := commentID
		return activityfeed.Item{
			UserID: user, ActorID: actor, Kind: kind,
			StoryID: &storyID, StoryCommentID: &id, Preview: body,
		}
	}
	told := map[uuid.UUID]bool{author: true}
	var items []activityfeed.Item
	if replyTo != nil {
		if to, _, err := s.repo.commentByID(ctx, *replyTo); err == nil && !told[to] {
			told[to] = true
			items = append(items, item(to, activityfeed.StoryCommentReply))
		}
	}
	if names := activityfeed.Mentions(body); len(names) > 0 {
		targets, err := s.repo.commentMentionTargets(ctx, story.ID, names)
		if err != nil {
			log.Warn().Err(err).Msg("comment mentions not resolved")
		}
		for _, uid := range targets {
			if !told[uid] {
				told[uid] = true
				items = append(items, item(uid, activityfeed.StoryCommentMention))
			}
		}
	}
	s.activity.Record(ctx, items...)
}
