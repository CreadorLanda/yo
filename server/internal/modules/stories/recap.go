package stories

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// recap is how someone's stories did, once they ended. The app reads it from
// the entry's detail.
type recap struct {
	author uuid.UUID
	// fan is whoever reacted the most, when someone reacted more than once.
	fan *uuid.UUID

	Stories   int      `json:"stories"`
	Views     int      `json:"views"`
	Reactions int      `json:"reactions"`
	Comments  int      `json:"comments"`
	Emojis    []string `json:"emojis,omitempty"`
}

// quiet is whether there is too little to tell.
func (r recap) quiet() bool { return r.Views < 3 && r.Reactions+r.Comments == 0 }

// SummariseEnded leaves one entry in the activity tab of everyone whose stories
// ended, about all of them together: how many people saw them, what they left
// and who reacted the most. It waits for the last story to end, or a day for
// someone who always has one up, so it is never one per story. It is there to
// be found and never buzzes.
func (s *Service) SummariseEnded(ctx context.Context) (int, error) {
	if s.activity == nil {
		return 0, nil
	}
	ended, err := s.repo.claimEnded(ctx)
	if err != nil {
		return 0, err
	}
	told := 0
	for _, r := range ended {
		if r.quiet() {
			continue
		}
		detail, err := json.Marshal(r)
		if err != nil {
			log.Warn().Err(err).Msg("story recap not written")
			continue
		}
		s.activity.Record(ctx, activityfeed.Item{
			UserID: r.author, ActorID: r.fan, Kind: activityfeed.StoryRecap,
			Detail: string(detail), Read: true, Silent: true,
		})
		told++
	}
	return told, nil
}

// claimEnded marks the stories to summarise and counts what they got. Marking
// and choosing are one statement, so no story is counted twice. What the author
// did on their own stories does not count.
func (r *Repository) claimEnded(ctx context.Context) ([]recap, error) {
	rows, err := r.db.Query(ctx, `
		WITH due AS (
			SELECT s.author_id FROM stories s
			WHERE s.recap_at IS NULL AND s.expires_at <= NOW() AND s.expires_at > NOW() - INTERVAL '3 days'
			GROUP BY s.author_id
			HAVING MIN(s.expires_at) <= NOW() - INTERVAL '1 day'
			    OR NOT EXISTS (SELECT 1 FROM stories l WHERE l.author_id = s.author_id AND l.expires_at > NOW())
		), claimed AS (
			UPDATE stories s SET recap_at = NOW()
			FROM due
			WHERE s.author_id = due.author_id
			  AND s.recap_at IS NULL AND s.expires_at <= NOW() AND s.expires_at > NOW() - INTERVAL '3 days'
			RETURNING s.id, s.author_id
		), reacted AS (
			SELECT c.author_id, x.user_id, x.emoji FROM claimed c
			JOIN story_reactions x ON x.story_id = c.id AND x.user_id <> c.author_id
		)
		SELECT c.author_id, COUNT(*),
		       (SELECT COUNT(*) FROM claimed m JOIN story_views v ON v.story_id = m.id
		        WHERE m.author_id = c.author_id AND v.viewer_id <> m.author_id),
		       (SELECT COUNT(*) FROM reacted x WHERE x.author_id = c.author_id),
		       (SELECT COUNT(*) FROM claimed m JOIN story_comments t ON t.story_id = m.id
		        WHERE m.author_id = c.author_id AND t.author_id <> m.author_id),
		       ARRAY(SELECT x.emoji FROM reacted x WHERE x.author_id = c.author_id
		             GROUP BY x.emoji ORDER BY COUNT(*) DESC, x.emoji LIMIT 3),
		       (SELECT x.user_id FROM reacted x
		        WHERE x.author_id = c.author_id AND NOT EXISTS (
		            SELECT 1 FROM blocks b
		            WHERE (b.blocker_id = c.author_id AND b.blocked_id = x.user_id)
		               OR (b.blocker_id = x.user_id AND b.blocked_id = c.author_id))
		        GROUP BY x.user_id HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC, x.user_id LIMIT 1)
		FROM claimed c
		GROUP BY c.author_id
	`)
	if err != nil {
		return nil, fmt.Errorf("claim ended stories: %w", err)
	}
	defer rows.Close()
	var out []recap
	for rows.Next() {
		var x recap
		if err := rows.Scan(&x.author, &x.Stories, &x.Views, &x.Reactions, &x.Comments, &x.Emojis, &x.fan); err != nil {
			return nil, fmt.Errorf("claim ended stories: %w", err)
		}
		out = append(out, x)
	}
	return out, rows.Err()
}
