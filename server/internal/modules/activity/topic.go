package activity

import (
	"context"
	"fmt"

	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// AddToTopic puts an item in the unread entry about its topic, making the entry
// when there is none. The entry goes back to the top, tells the newest, and
// counts one more.
func (r *Repository) AddToTopic(ctx context.Context, it activityfeed.Item) (int64, error) {
	var id int64
	err := r.db.QueryRow(ctx, `
		INSERT INTO activity_items (user_id, kind, topic, detail, preview)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (user_id, kind, topic) WHERE topic <> '' AND read_at IS NULL DO UPDATE SET
			people = activity_items.people + 1, detail = EXCLUDED.detail, preview = EXCLUDED.preview,
			created_at = NOW(), seq = nextval(pg_get_serial_sequence('activity_items', 'id'))
		RETURNING id
	`, it.UserID, string(it.Kind), it.Topic.Key, it.Detail, it.Preview).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("add to topic: %w", err)
	}
	return id, nil
}

// UnreadTopic is the entry an item's topic is told in now.
func (r *Repository) UnreadTopic(ctx context.Context, it activityfeed.Item) (int64, error) {
	var id int64
	err := r.db.QueryRow(ctx, `
		SELECT id FROM activity_items WHERE user_id = $1 AND kind = $2 AND topic = $3 AND read_at IS NULL
	`, it.UserID, string(it.Kind), it.Topic.Key).Scan(&id)
	return id, err
}

// recordTopic stores what a connected app told, shows it live and pushes it:
// at once when it stands on its own, less and less often when it is one more
// of many.
func (s *Service) recordTopic(ctx context.Context, it activityfeed.Item) {
	id, err := s.repo.AddToTopic(ctx, it)
	if err != nil {
		log.Warn().Err(err).Str("kind", string(it.Kind)).Msg("activity not recorded")
		return
	}
	full, err := s.repo.One(ctx, id)
	if err != nil {
		log.Warn().Err(err).Str("kind", string(it.Kind)).Msg("activity not read back")
		return
	}
	s.publish(it.UserID, "activity.new", full)
	if s.push == nil || it.Silent {
		return
	}
	if it.Topic.Key == "" {
		s.pushItem(ctx, it, full)
		return
	}
	key := groupKey{user: it.UserID, topic: it.Topic.Key, kind: it.Kind}
	if full.People == 1 {
		// The person has seen everything before this.
		s.groups.restart(key)
	}
	s.pushInTurn(ctx, key, it, full)
}
