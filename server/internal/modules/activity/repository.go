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
		                            channel_id, post_id, channel_comment_id, live_id, collab_id, preview,
		                            chat_id, conversation_id, table_id, detail)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
		RETURNING id
	`, it.UserID, it.ActorID, string(it.Kind), it.StoryID, it.StoryCommentID,
		it.ChannelID, it.PostID, it.ChannelCommentID, it.LiveID, it.CollabID, it.Preview,
		it.ChatID, it.ConversationID, it.TableID, it.Detail).Scan(&id)
	return id, err
}

// The actor's photo follows the shared photo rule, seen by the entry's owner (#626).
// A group's name is only for whoever is still in it.
var selectItems = `
	SELECT a.id, a.kind, a.created_at, a.read_at IS NOT NULL,
	       u.id, COALESCE(u.display_name, ''), COALESCE(u.username, ''), ` + contacts.Avatar("u", "a.user_id") + `,
	       a.story_id, a.story_comment_id, a.channel_id,
	       COALESCE(c.name, ''), COALESCE(c.avatar_url, ''),
	       a.post_id, a.channel_comment_id, a.live_id, a.collab_id, a.preview,
	       a.chat_id, COALESCE(g.title, ''), a.conversation_id, a.table_id, a.detail
	FROM activity_items a
	LEFT JOIN users u ON u.id = a.actor_id
	LEFT JOIN channels c ON c.id = a.channel_id
	LEFT JOIN chats g ON g.id = a.chat_id AND g.type = 'group' AND EXISTS (
		SELECT 1 FROM chat_participants p WHERE p.chat_id = g.id AND p.user_id = a.user_id
	)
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
		&it.PostID, &it.ChannelCommentID, &it.LiveID, &it.CollabID, &it.Preview,
		&it.ChatID, &it.ChatTitle, &it.ConversationID, &it.TableID, &it.Detail); err != nil {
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

// MarkKindRead marks the user's own entries of one kind as read, in one
// conversation or, with a nil chat, in all of them.
func (r *Repository) MarkKindRead(ctx context.Context, userID uuid.UUID, kind string, chat *uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE activity_items SET read_at = NOW()
		WHERE user_id = $1 AND kind = $2 AND ($3::uuid IS NULL OR chat_id = $3) AND read_at IS NULL
	`, userID, kind, chat)
	return err
}

// CollabActorsAfter counts the different people who added to a collab, as
// entries for userID newer than entry `after`: how a grouped push says
// "3 people added".
func (r *Repository) CollabActorsAfter(ctx context.Context, userID, collab uuid.UUID, after int64) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `
		SELECT COUNT(DISTINCT actor_id) FROM activity_items
		WHERE user_id = $1 AND collab_id = $2 AND kind = $3 AND id > $4
	`, userID, collab, string(activityfeed.StoryCollabContribution), after).Scan(&n)
	return n, err
}
