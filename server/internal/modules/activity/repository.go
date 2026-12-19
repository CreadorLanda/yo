package activity

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

func (r *Repository) Insert(ctx context.Context, it activityfeed.Item) (int64, error) {
	var id int64
	err := r.db.QueryRow(ctx, `
		INSERT INTO activity_items (user_id, actor_id, kind, story_id, story_comment_id,
		                            channel_id, post_id, channel_comment_id, live_id, preview)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
		RETURNING id
	`, it.UserID, it.ActorID, string(it.Kind), it.StoryID, it.StoryCommentID,
		it.ChannelID, it.PostID, it.ChannelCommentID, it.LiveID, it.Preview).Scan(&id)
	return id, err
}

// The actor's photo follows the shared photo rule, seen by the entry's owner (#626).
var selectItems = `
	SELECT a.id, a.kind, a.created_at, a.read_at IS NOT NULL,
	       u.id, COALESCE(u.display_name, ''), COALESCE(u.username, ''), ` + contacts.Avatar("u", "a.user_id") + `,
	       a.story_id, a.story_comment_id, a.channel_id,
	       COALESCE(c.name, ''), COALESCE(c.avatar_url, ''),
	       a.post_id, a.channel_comment_id, a.live_id, a.preview
	FROM activity_items a
	LEFT JOIN users u ON u.id = a.actor_id
	LEFT JOIN channels c ON c.id = a.channel_id
`

// List is a page of someone's entries, newest first, older than before (0: from the top).
func (r *Repository) List(ctx context.Context, userID uuid.UUID, before int64, limit int) ([]Item, error) {
	rows, err := r.db.Query(ctx, selectItems+`
		WHERE a.user_id = $1 AND ($2 = 0 OR a.id < $2)
		ORDER BY a.id DESC
		LIMIT $3
	`, userID, before, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]Item, 0)
	for rows.Next() {
		it, err := scanItem(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, it)
	}
	return out, rows.Err()
}

// One reads a single entry back, hydrated like List.
func (r *Repository) One(ctx context.Context, id int64) (Item, error) {
	return scanItem(r.db.QueryRow(ctx, selectItems+` WHERE a.id = $1`, id))
}

type scanner interface {
	Scan(dest ...any) error
}

func scanItem(row scanner) (Item, error) {
	var it Item
	var actorID *uuid.UUID
	var name, username, avatar string
	if err := row.Scan(&it.ID, &it.Kind, &it.CreatedAt, &it.Read,
		&actorID, &name, &username, &avatar,
		&it.StoryID, &it.StoryCommentID, &it.ChannelID, &it.ChannelTitle, &it.ChannelAvatar,
		&it.PostID, &it.ChannelCommentID, &it.LiveID, &it.Preview); err != nil {
		return Item{}, err
	}
	if actorID != nil {
		it.Actor = &Actor{ID: *actorID, Name: name, Username: username, AvatarURL: avatar}
	}
	it.CreatedAt = it.CreatedAt.UTC()
	return it, nil
}

func (r *Repository) Unread(ctx context.Context, userID uuid.UUID) (int, error) {
	var n int
	err := r.db.QueryRow(ctx,
		`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND read_at IS NULL`, userID).Scan(&n)
	return n, err
}

// MarkRead marks the given entries, or all of them, as read; only the user's own.
func (r *Repository) MarkRead(ctx context.Context, userID uuid.UUID, ids []int64, all bool) error {
	if all {
		_, err := r.db.Exec(ctx,
			`UPDATE activity_items SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL`, userID)
		return err
	}
	if len(ids) == 0 {
		return nil
	}
	_, err := r.db.Exec(ctx, `
		UPDATE activity_items SET read_at = NOW()
		WHERE user_id = $1 AND id = ANY($2) AND read_at IS NULL
	`, userID, ids)
	return err
}
