package activity

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

// Entries many people share: one per person told, kind and story or post.

// actorsShown is how many of the people in a shared entry are named with it.
const actorsShown = 3

// target is what a shared entry is about: its column, and which one. Nil when it
// says neither a story nor a post, and then nobody can share it.
func target(it activityfeed.Item) (column string, id *uuid.UUID) {
	if it.PostID != nil {
		return "post_id", it.PostID
	}
	return "story_id", it.StoryID
}

// commentOf is the comment an entry leads to.
func commentOf(it activityfeed.Item) *int64 {
	if it.PostID != nil {
		return it.PostCommentID
	}
	return it.StoryCommentID
}

// Join puts one person's part in the entry it belongs to, making the entry when
// it is the first. It returns the entry's id, 0 when there was nothing to
// change, and whether this is news: then the entry is unread again and back at
// the top.
func (r *Repository) Join(ctx context.Context, it activityfeed.Item) (id int64, news bool, err error) {
	m := it.Member
	column, about := target(it)
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, false, fmt.Errorf("join activity: %w", err)
	}
	defer tx.Rollback(ctx)

	// Either way the entry's row is locked, so two people at once are counted
	// one after the other.
	if m.Quiet || m.Gone {
		err = tx.QueryRow(ctx, `
			SELECT id FROM activity_items
			WHERE user_id = $1 AND kind = $2 AND `+column+` = $3 AND grouped
			FOR UPDATE
		`, it.UserID, string(it.Kind), about).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, false, nil
		}
	} else {
		err = tx.QueryRow(ctx, `
			INSERT INTO activity_items (user_id, kind, `+column+`, grouped, people)
			VALUES ($1, $2, $3, TRUE, 0)
			ON CONFLICT (user_id, kind, `+column+`) WHERE grouped DO UPDATE SET grouped = TRUE
			RETURNING id
		`, it.UserID, string(it.Kind), about).Scan(&id)
	}
	if err != nil {
		return 0, false, fmt.Errorf("join activity: %w", err)
	}

	switch {
	case m.Gone:
		_, err = tx.Exec(ctx, `
			UPDATE activity_members SET left_at = NOW(), detail = '', preview = ''
			WHERE item_id = $1 AND member = $2 AND left_at IS NULL
		`, id, m.Key)
	case m.Quiet:
		_, err = tx.Exec(ctx, `
			UPDATE activity_members SET comment_id = $3, detail = $4, preview = $5
			WHERE item_id = $1 AND member = $2 AND left_at IS NULL
		`, id, m.Key, commentOf(it), it.Detail, it.Preview)
	default:
		var first bool
		// clock_timestamp: two people in one transaction's time still have an order.
		err = tx.QueryRow(ctx, `
			INSERT INTO activity_members (item_id, member, actor_id, comment_id, detail, preview, at)
			VALUES ($1, $2, $3, $4, $5, $6, clock_timestamp())
			ON CONFLICT (item_id, member) DO UPDATE SET
				comment_id = EXCLUDED.comment_id, detail = EXCLUDED.detail, preview = EXCLUDED.preview,
				left_at = NULL, at = CASE WHEN $7 THEN activity_members.at ELSE EXCLUDED.at END
			RETURNING xmax = 0
		`, id, m.Key, it.ActorID, commentOf(it), it.Detail, it.Preview, m.Once).Scan(&first)
		news = first || !m.Once
	}
	if err != nil {
		return 0, false, fmt.Errorf("join activity: %w", err)
	}

	// The entry leads with whoever came last.
	if _, err = tx.Exec(ctx, `
		UPDATE activity_items a SET
			actor_id = l.actor_id,
			story_comment_id = CASE WHEN a.post_id IS NULL THEN l.comment_id END,
			post_comment_id = CASE WHEN a.post_id IS NOT NULL THEN l.comment_id END,
			detail = COALESCE(l.detail, ''), preview = COALESCE(l.preview, ''),
			people = (SELECT COUNT(*) FROM activity_members WHERE item_id = $1 AND left_at IS NULL),
			created_at = CASE WHEN $2 THEN NOW() ELSE a.created_at END,
			read_at = CASE WHEN $2 THEN NULL ELSE a.read_at END,
			seq = CASE WHEN $2 THEN nextval(pg_get_serial_sequence('activity_items', 'id')) ELSE a.seq END
		FROM (SELECT 1) one LEFT JOIN LATERAL (
			SELECT actor_id, comment_id, detail, preview FROM activity_members
			WHERE item_id = $1 AND left_at IS NULL ORDER BY at DESC LIMIT 1
		) l ON TRUE
		WHERE a.id = $1
	`, id, news); err != nil {
		return 0, false, fmt.Errorf("join activity: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, false, fmt.Errorf("join activity: %w", err)
	}
	return id, news, nil
}

// fillShared names the last people in each shared entry, and counts the emoji
// they left.
func (r *Repository) fillShared(ctx context.Context, items []Item) error {
	at := map[int64]*Item{}
	var ids []int64
	for i := range items {
		if items[i].grouped {
			at[items[i].ID] = &items[i]
			ids = append(ids, items[i].ID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT a.id, u.id, COALESCE(u.display_name, ''), COALESCE(u.username, ''), `+contacts.Avatar("u", "a.user_id")+`
		FROM activity_items a
		CROSS JOIN LATERAL (
			SELECT actor_id, at FROM activity_members
			WHERE item_id = a.id AND left_at IS NULL AND actor_id IS NOT NULL
			ORDER BY at DESC LIMIT $2
		) m
		JOIN users u ON u.id = m.actor_id
		WHERE a.id = ANY($1)
		ORDER BY a.id, m.at DESC
	`, ids, actorsShown)
	if err != nil {
		return fmt.Errorf("people in activity: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var who Actor
		if err := rows.Scan(&id, &who.ID, &who.Name, &who.Username, &who.AvatarURL); err != nil {
			return fmt.Errorf("people in activity: %w", err)
		}
		at[id].Actors = append(at[id].Actors, who)
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("people in activity: %w", err)
	}

	emojis, err := r.db.Query(ctx, `
		SELECT m.item_id, e.emoji, COUNT(*)
		FROM activity_members m CROSS JOIN LATERAL unnest(string_to_array(m.detail, ' ')) AS e(emoji)
		WHERE m.item_id = ANY($1) AND m.left_at IS NULL AND e.emoji <> ''
		GROUP BY m.item_id, e.emoji
		ORDER BY m.item_id, COUNT(*) DESC, MAX(m.at) DESC, e.emoji
	`, ids)
	if err != nil {
		return fmt.Errorf("emoji in activity: %w", err)
	}
	defer emojis.Close()
	for emojis.Next() {
		var id int64
		var e EmojiCount
		if err := emojis.Scan(&id, &e.Emoji, &e.Count); err != nil {
			return fmt.Errorf("emoji in activity: %w", err)
		}
		at[id].Emojis = append(at[id].Emojis, e)
	}
	return emojis.Err()
}

// PageRequest is where a page of the list starts.
type PageRequest struct {
	// Before is the last page's Next, or an entry's id when IsCursor is false.
	Before   int64
	IsCursor bool
	Limit    int
	// Kinds narrows the list to these. Nil: every kind.
	Kinds []string
	// Unread leaves out what was read.
	Unread bool
}

// groupKey is one shared entry of one person.
type groupKey struct {
	user uuid.UUID
	// about is the story or the post.
	about uuid.UUID
	topic string
	kind  activityfeed.Kind
}
