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
		                            chat_id, conversation_id, table_id, detail, read_at, post_comment_id)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, CASE WHEN $16 THEN NOW() END, $17)
		RETURNING id
	`, it.UserID, it.ActorID, string(it.Kind), it.StoryID, it.StoryCommentID,
		it.ChannelID, it.PostID, it.ChannelCommentID, it.LiveID, it.CollabID, it.Preview,
		it.ChatID, it.ConversationID, it.TableID, it.Detail, it.Read, it.PostCommentID).Scan(&id)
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
	       a.chat_id, COALESCE(g.title, ''), a.conversation_id, a.table_id, a.detail,
	       a.people, a.grouped, a.topic, COALESCE(a.seq, a.id), a.post_comment_id
	FROM activity_items a
	LEFT JOIN users u ON u.id = a.actor_id
	LEFT JOIN channels c ON c.id = a.channel_id
	LEFT JOIN chats g ON g.id = a.chat_id AND g.type = 'group' AND EXISTS (
		SELECT 1 FROM chat_participants p WHERE p.chat_id = g.id AND p.user_id = a.user_id
	)
`

// List is a page of someone's entries, newest first, older than req.Before
// (0: from the top). Without a cursor, Before is the last entry's id, which
// stands wherever that entry stands now.
func (r *Repository) List(ctx context.Context, userID uuid.UUID, req PageRequest) ([]Item, error) {
	rows, err := r.db.Query(ctx, selectItems+`
		WHERE a.user_id = $1 AND a.people > 0
		  AND ($2::bigint = 0 OR COALESCE(a.seq, a.id) < CASE WHEN $4 THEN $2 ELSE COALESCE(
		        (SELECT COALESCE(b.seq, b.id) FROM activity_items b WHERE b.id = $2 AND b.user_id = $1), $2) END)
		  AND ($4 OR a.kind <> $5)
		  AND ($6::text[] IS NULL OR a.kind = ANY($6)) AND (NOT $7 OR a.read_at IS NULL)
		ORDER BY COALESCE(a.seq, a.id) DESC
		LIMIT $3
	`, userID, req.Before, req.Limit, req.IsCursor, string(activityfeed.StoryRecap),
		req.Kinds, req.Unread)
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
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return out, r.fillShared(ctx, out)
}

// One reads a single entry back, hydrated like List.
func (r *Repository) One(ctx context.Context, id int64) (Item, error) {
	it, err := scanItem(r.db.QueryRow(ctx, selectItems+` WHERE a.id = $1`, id))
	if err != nil {
		return Item{}, err
	}
	list := []Item{it}
	err = r.fillShared(ctx, list)
	return list[0], err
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
		&it.ChatID, &it.ChatTitle, &it.ConversationID, &it.TableID, &it.Detail,
		&it.People, &it.grouped, &it.topic, &it.Seq, &it.PostCommentID); err != nil {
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
		`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND read_at IS NULL AND people > 0`, userID).Scan(&n)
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
// conversation, on one story or on one post or, with none of them, everywhere.
func (r *Repository) MarkKindRead(ctx context.Context, userID uuid.UUID, req ReadRequest) error {
	_, err := r.db.Exec(ctx, `
		UPDATE activity_items SET read_at = NOW()
		WHERE user_id = $1 AND kind = $2 AND ($3::uuid IS NULL OR chat_id = $3)
		  AND ($4::uuid IS NULL OR story_id = $4) AND ($5::uuid IS NULL OR post_id = $5) AND read_at IS NULL
	`, userID, req.Kind, req.ChatID, req.StoryID, req.PostID)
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
