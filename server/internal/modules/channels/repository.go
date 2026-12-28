package channels

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/mediakeep"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

type channelRow struct {
	ID                uuid.UUID
	OwnerID           uuid.UUID
	Name              string
	Handle            string
	Description       string
	Category          string
	AvatarURL         *string
	CoverURL          *string
	Visibility        string
	WhoCanPost        string
	CommentsEnabled   bool
	AllowAnonComments bool
	ReactionsEnabled  bool
	JoinMode          string
	Verified          bool
	Verification      string
	CreatedAt         time.Time
	Members           int
	Following         bool
	Role              string
	// Only read by Get: whether the viewer's follow notifies them (#547).
	Notify *bool
}

func (r *Repository) Create(
	ctx context.Context,
	owner uuid.UUID,
	name, handle, desc, category, avatar, cover string,
	vis Visibility, who PostPermission, join JoinMode,
	comments, anon, reacts bool,
) (uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx)

	var id uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO channels (
			owner_id, name, handle, description, category, avatar_url, cover_url,
			visibility, who_can_post, comments_enabled, allow_anon_comments,
			reactions_enabled, join_mode
		) VALUES ($1,$2,$3,$4,$5,NULLIF($6,''),NULLIF($7,''),$8,$9,$10,$11,$12,$13)
		RETURNING id
	`, owner, name, handle, desc, category, avatar, cover,
		string(vis), string(who), comments, anon, reacts, string(join),
	).Scan(&id)
	if err != nil {
		return uuid.Nil, err
	}
	// Photo and cover stay as long as they are the channel's.
	if err := mediakeep.Keep(ctx, tx, owner, avatar, cover); err != nil {
		return uuid.Nil, err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO channel_members (channel_id, user_id, role)
		VALUES ($1, $2, 'owner')
	`, id, owner); err != nil {
		return uuid.Nil, err
	}
	return id, tx.Commit(ctx)
}

func (r *Repository) List(ctx context.Context, viewer uuid.UUID, category string) ([]channelRow, error) {
	q := `
		SELECT c.id, c.owner_id, c.name, c.handle, c.description, c.category,
		       c.avatar_url, c.cover_url, c.visibility, c.who_can_post,
		       c.comments_enabled, c.allow_anon_comments, c.reactions_enabled,
		       c.join_mode, c.verified, c.verification, c.created_at,
		       (SELECT COUNT(*) FROM channel_members m WHERE m.channel_id = c.id),
		       EXISTS(SELECT 1 FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = $1),
		       COALESCE((SELECT m.role FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = $1), 'none')
		FROM channels c
		WHERE (c.visibility = 'public' OR EXISTS(
			SELECT 1 FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = $1
		))
	`
	args := []any{viewer}
	if category != "" && category != "all" {
		q += ` AND c.category = $2`
		args = append(args, category)
	}
	q += ` ORDER BY c.created_at DESC LIMIT 100`

	rows, err := r.db.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanChannels(rows)
}

func (r *Repository) Get(ctx context.Context, id, viewer uuid.UUID) (channelRow, error) {
	const q = `
		SELECT c.id, c.owner_id, c.name, c.handle, c.description, c.category,
		       c.avatar_url, c.cover_url, c.visibility, c.who_can_post,
		       c.comments_enabled, c.allow_anon_comments, c.reactions_enabled,
		       c.join_mode, c.verified, c.verification, c.created_at,
		       (SELECT COUNT(*) FROM channel_members m WHERE m.channel_id = c.id),
		       EXISTS(SELECT 1 FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = $2),
		       COALESCE((SELECT m.role FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = $2), 'none'),
		       (SELECT m.notify FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = $2)
		FROM channels c WHERE c.id = $1
	`
	var c channelRow
	err := r.db.QueryRow(ctx, q, id, viewer).Scan(
		&c.ID, &c.OwnerID, &c.Name, &c.Handle, &c.Description, &c.Category,
		&c.AvatarURL, &c.CoverURL, &c.Visibility, &c.WhoCanPost,
		&c.CommentsEnabled, &c.AllowAnonComments, &c.ReactionsEnabled,
		&c.JoinMode, &c.Verified, &c.Verification, &c.CreatedAt, &c.Members, &c.Following, &c.Role, &c.Notify,
	)
	return c, err
}

// MemberIDs is everyone following the channel.
//
// Needed by anything that has to reach a channel's audience without importing
// this module's storage — announcing a live, for one.
func (r *Repository) MemberIDs(ctx context.Context, channelID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx,
		`SELECT user_id FROM channel_members WHERE channel_id = $1`, channelID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []uuid.UUID{}
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

func (r *Repository) HandleTaken(ctx context.Context, handle string, except *uuid.UUID) (bool, error) {
	var n int
	if except != nil {
		err := r.db.QueryRow(ctx, `
			SELECT COUNT(*) FROM channels WHERE handle = $1 AND id <> $2
		`, handle, *except).Scan(&n)
		return n > 0, err
	}
	err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM channels WHERE handle = $1`, handle).Scan(&n)
	return n > 0, err
}

func (r *Repository) Follow(ctx context.Context, channelID, userID uuid.UUID, role MemberRole) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO channel_members (channel_id, user_id, role)
		VALUES ($1, $2, $3)
		ON CONFLICT (channel_id, user_id) DO NOTHING
	`, channelID, userID, string(role))
	return err
}

func (r *Repository) Unfollow(ctx context.Context, channelID, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		DELETE FROM channel_members
		WHERE channel_id = $1 AND user_id = $2 AND role <> 'owner'
	`, channelID, userID)
	return err
}

func (r *Repository) Patch(
	ctx context.Context, id, actor uuid.UUID,
	name, handle, desc, cat, avatar, cover *string,
	vis *Visibility, who *PostPermission, join *JoinMode,
	comments, anon, reacts *bool,
) error {
	_, err := r.db.Exec(ctx, `
		UPDATE channels SET
			name = COALESCE($2, name),
			handle = COALESCE($3, handle),
			description = COALESCE($4, description),
			category = COALESCE($5, category),
			avatar_url = COALESCE($6, avatar_url),
			cover_url = COALESCE($7, cover_url),
			visibility = COALESCE($8, visibility),
			who_can_post = COALESCE($9, who_can_post),
			join_mode = COALESCE($10, join_mode),
			comments_enabled = COALESCE($11, comments_enabled),
			allow_anon_comments = COALESCE($12, allow_anon_comments),
			reactions_enabled = COALESCE($13, reactions_enabled)
		WHERE id = $1
	`, id, name, handle, desc, cat, avatar, cover, vis, who, join, comments, anon, reacts)
	if err != nil {
		return err
	}
	for _, u := range []*string{avatar, cover} {
		if u != nil {
			if err := mediakeep.Keep(ctx, r.db, actor, *u); err != nil {
				return err
			}
		}
	}
	return nil
}

func (r *Repository) InsertPost(
	ctx context.Context,
	channelID, author uuid.UUID,
	text string, ptype PostType, media string, payload json.RawMessage,
) (uuid.UUID, error) {
	id, _, err := r.InsertPostOnce(ctx, channelID, author, text, ptype, media, payload, "")
	return id, err
}

// InsertPostOnce is InsertPost for one that a phone named. When the name was used
// before nothing is written, and `first` is false with the id of what is there.
func (r *Repository) InsertPostOnce(
	ctx context.Context,
	channelID, author uuid.UUID,
	text string, ptype PostType, media string, payload json.RawMessage, clientID string,
) (id uuid.UUID, first bool, err error) {
	var mediaPtr *string
	if media != "" {
		mediaPtr = &media
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, false, fmt.Errorf("insert channel post: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := tx.QueryRow(ctx, `
		INSERT INTO channel_posts (channel_id, author_id, text, post_type, media_url, game_payload, client_id)
		VALUES ($1,$2,$3,$4,$5,$6,NULLIF($7,''))
		ON CONFLICT (channel_id, author_id, client_id) WHERE client_id IS NOT NULL DO NOTHING
		RETURNING id
	`, channelID, author, text, string(ptype), mediaPtr, payloadOrNil(payload), clientID).Scan(&id); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			id, err = r.Named(ctx, channelID, author, clientID)
			return id, false, err
		}
		return uuid.Nil, false, fmt.Errorf("insert channel post: %w", err)
	}
	// With the post, so that there is never one whose file is swept after a month.
	if err := mediakeep.Keep(ctx, tx, author, media); err != nil {
		return uuid.Nil, false, err
	}
	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, false, fmt.Errorf("insert channel post: %w", err)
	}
	return id, true, nil
}

// Named finds a post of this author in the channel by the name that their phone gave it.
func (r *Repository) Named(ctx context.Context, channelID, author uuid.UUID, clientID string) (id uuid.UUID, err error) {
	err = r.db.QueryRow(ctx, `SELECT id FROM channel_posts WHERE channel_id = $1 AND author_id = $2 AND client_id = $3`, channelID, author, clientID).Scan(&id)
	return id, err
}

// postColumns are a post's, with the size of what comes with it, so an app can
// leave the right room before it loads. scanPost reads them.
const postColumns = `
	p.id, p.channel_id, p.author_id, p.text, p.post_type, p.media_url, p.views, p.created_at, p.game_payload, p.link_preview,
	(SELECT COUNT(*) FROM channel_comments c WHERE c.post_id = p.id),
	COALESCE(m.width, 0), COALESCE(m.height, 0), COALESCE(m.duration_ms, 0)
	FROM channel_posts p
	LEFT JOIN media_objects m ON m.id =
		substring(p.media_url FROM '/api/media/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')::uuid`

func scanPost(row pgx.Row) (Post, error) {
	var p Post
	var media *string
	var ptype string
	var payload, card []byte
	if err := row.Scan(
		&p.ID, &p.ChannelID, &p.AuthorID, &p.Text, &ptype, &media, &p.Views, &p.CreatedAt, &payload, &card,
		&p.CommentCount, &p.MediaWidth, &p.MediaHeight, &p.MediaDurationMS,
	); err != nil {
		return p, err
	}
	p.PostType = PostType(ptype)
	if media != nil {
		p.MediaURL = *media
	}
	p.GamePayload = payload
	p.LinkPreview = card
	return p, nil
}

func (r *Repository) ListPosts(ctx context.Context, channelID, viewer uuid.UUID, limit int) ([]Post, error) {
	if limit <= 0 || limit > 50 {
		limit = 30
	}
	rows, err := r.db.Query(ctx, `SELECT `+postColumns+`
		WHERE p.channel_id = $1
		ORDER BY p.created_at DESC, p.id DESC
		LIMIT $2
	`, channelID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Post
	for rows.Next() {
		p, err := scanPost(rows)
		if err != nil {
			return nil, err
		}
		reacts, _ := r.ListReactions(ctx, p.ID)
		p.Reactions = reacts
		p.MyEmojis, _ = r.MyReactions(ctx, p.ID, viewer)
		if len(p.MyEmojis) > 0 {
			p.MyEmoji = p.MyEmojis[0]
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func (r *Repository) GetPost(ctx context.Context, postID uuid.UUID) (Post, error) {
	return scanPost(r.db.QueryRow(ctx, `SELECT `+postColumns+` WHERE p.id = $1`, postID))
}

func payloadOrNil(payload json.RawMessage) any {
	if len(payload) == 0 {
		return nil
	}
	return payload
}

// MarkViewed records that user saw each post of channelID in postIDs, once
// per person (#553). Only posts seen for the first time move their counter;
// the new counts of those come back, and nothing else does — ids from
// another channel or already seen are skipped silently.
func (r *Repository) MarkViewed(ctx context.Context, channelID, userID uuid.UUID, postIDs []uuid.UUID) ([]PostViews, error) {
	// As text: pgx has no encode plan for []uuid.UUID.
	ids := make([]string, len(postIDs))
	for i, id := range postIDs {
		ids[i] = id.String()
	}
	rows, err := r.db.Query(ctx, `
		WITH fresh AS (
			INSERT INTO channel_post_views (post_id, user_id)
			SELECT p.id, $2 FROM channel_posts p
			WHERE p.channel_id = $1 AND p.id = ANY($3::uuid[])
			ON CONFLICT DO NOTHING
			RETURNING post_id
		)
		UPDATE channel_posts p SET views = p.views + 1
		FROM fresh WHERE p.id = fresh.post_id
		RETURNING p.id, p.views
	`, channelID, userID, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []PostViews
	for rows.Next() {
		var v PostViews
		if err := rows.Scan(&v.PostID, &v.Views); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

// CommentCount is how many comments, replies included, a post has.
func (r *Repository) CommentCount(ctx context.Context, postID uuid.UUID) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM channel_comments WHERE post_id = $1`, postID).Scan(&n)
	return n, err
}

func (r *Repository) SetReaction(ctx context.Context, postID, userID uuid.UUID, emoji string) error {
	return r.SetReactions(ctx, postID, userID, []string{emoji})
}

func (r *Repository) SetReactions(ctx context.Context, postID, userID uuid.UUID, emojis []string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, fmt.Sprintf("channel-post-reaction:%s:%s", postID, userID)); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM channel_post_reactions WHERE post_id = $1 AND user_id = $2`, postID, userID); err != nil {
		return err
	}
	for _, emoji := range emojis {
		if _, err := tx.Exec(ctx, `INSERT INTO channel_post_reactions (post_id, user_id, emoji) VALUES ($1,$2,$3)`, postID, userID, emoji); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (r *Repository) ClearReaction(ctx context.Context, postID, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		DELETE FROM channel_post_reactions WHERE post_id = $1 AND user_id = $2
	`, postID, userID)
	return err
}

func (r *Repository) ListReactions(ctx context.Context, postID uuid.UUID) ([]React, error) {
	rows, err := r.db.Query(ctx, `
		SELECT emoji, COUNT(*) FROM channel_post_reactions
		WHERE post_id = $1 GROUP BY emoji ORDER BY COUNT(*) DESC
	`, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []React
	for rows.Next() {
		var x React
		if err := rows.Scan(&x.Emoji, &x.Count); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

func (r *Repository) MyReactions(ctx context.Context, postID, userID uuid.UUID) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT emoji FROM channel_post_reactions WHERE post_id = $1 AND user_id = $2 ORDER BY created_at ASC`, postID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var emoji string
		if err := rows.Scan(&emoji); err != nil {
			return nil, err
		}
		out = append(out, emoji)
	}
	return out, rows.Err()
}

// UserDisplayName returns a user's display name (” when unknown); used to
// label a non-anonymous comment author. Channels reads the shared `users`
// table read-only, as ListComments already does.
func (r *Repository) UserDisplayName(ctx context.Context, id uuid.UUID) (string, error) {
	var name string
	err := r.db.QueryRow(ctx, `SELECT COALESCE(display_name, '') FROM users WHERE id = $1`, id).Scan(&name)
	if err != nil {
		return "", err
	}
	return name, nil
}

func (r *Repository) AddComment(ctx context.Context, postID uuid.UUID, author *uuid.UUID, text string, anon bool, parentID *uuid.UUID) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `
		INSERT INTO channel_comments (post_id, author_id, text, anonymous, parent_id)
		VALUES ($1,$2,$3,$4,$5) RETURNING id
	`, postID, author, text, anon, parentID).Scan(&id)
	return id, err
}

func (r *Repository) CommentPost(ctx context.Context, commentID uuid.UUID) (uuid.UUID, error) {
	var postID uuid.UUID
	err := r.db.QueryRow(ctx, `SELECT post_id FROM channel_comments WHERE id = $1`, commentID).Scan(&postID)
	return postID, err
}

func (r *Repository) GetComment(ctx context.Context, id uuid.UUID) (uuid.UUID, *uuid.UUID, error) {
	var postID uuid.UUID
	var parentID *uuid.UUID
	err := r.db.QueryRow(ctx, `SELECT post_id, parent_id FROM channel_comments WHERE id = $1`, id).Scan(&postID, &parentID)
	return postID, parentID, err
}

// CommentAuthor is a comment's post and author; the author is nil for an
// anonymous comment, which keeps no record of who wrote it.
func (r *Repository) CommentAuthor(ctx context.Context, id uuid.UUID) (uuid.UUID, *uuid.UUID, error) {
	var postID uuid.UUID
	var author *uuid.UUID
	err := r.db.QueryRow(ctx, `SELECT post_id, author_id FROM channel_comments WHERE id = $1`, id).Scan(&postID, &author)
	return postID, author, err
}

// EditComment replaces a comment's text and stamps when (#555).
func (r *Repository) EditComment(ctx context.Context, id uuid.UUID, text string) (time.Time, error) {
	var at time.Time
	err := r.db.QueryRow(ctx,
		`UPDATE channel_comments SET text = $2, edited_at = NOW() WHERE id = $1 RETURNING edited_at`,
		id, text).Scan(&at)
	return at.UTC(), err
}

func (r *Repository) ListComments(ctx context.Context, postID, viewer uuid.UUID) ([]Comment, error) {
	rows, err := r.db.Query(ctx, `
		SELECT c.id, c.post_id, c.parent_id, c.author_id, c.text, c.anonymous, c.created_at, c.edited_at,
		       COALESCE(u.display_name, ''), COALESCE(u.username, '')
		FROM channel_comments c
		LEFT JOIN users u ON u.id = c.author_id
		WHERE c.post_id = $1
		ORDER BY c.created_at ASC
		LIMIT 100
	`, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Comment
	for rows.Next() {
		var c Comment
		var name, username string
		if err := rows.Scan(&c.ID, &c.PostID, &c.ParentID, &c.AuthorID, &c.Text, &c.Anonymous, &c.CreatedAt, &c.EditedAt, &name, &username); err != nil {
			return nil, err
		}
		if !c.Anonymous {
			c.AuthorName = name
			c.AuthorUsername = username
		}
		c.Reactions, _ = r.ListCommentReactions(ctx, c.ID)
		c.MyEmojis, _ = r.MyCommentReactions(ctx, c.ID, viewer)
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *Repository) SetCommentReactions(ctx context.Context, commentID, userID uuid.UUID, emojis []string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, fmt.Sprintf("channel-comment-reaction:%s:%s", commentID, userID)); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM channel_comment_reactions WHERE comment_id = $1 AND user_id = $2`, commentID, userID); err != nil {
		return err
	}
	for _, emoji := range emojis {
		if _, err := tx.Exec(ctx, `INSERT INTO channel_comment_reactions (comment_id, user_id, emoji) VALUES ($1,$2,$3)`, commentID, userID, emoji); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (r *Repository) ClearCommentReactions(ctx context.Context, commentID, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `DELETE FROM channel_comment_reactions WHERE comment_id = $1 AND user_id = $2`, commentID, userID)
	return err
}

func (r *Repository) ListCommentReactions(ctx context.Context, commentID uuid.UUID) ([]React, error) {
	rows, err := r.db.Query(ctx, `SELECT emoji, COUNT(*) FROM channel_comment_reactions WHERE comment_id = $1 GROUP BY emoji ORDER BY COUNT(*) DESC`, commentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []React
	for rows.Next() {
		var x React
		if err := rows.Scan(&x.Emoji, &x.Count); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

func (r *Repository) MyCommentReactions(ctx context.Context, commentID, userID uuid.UUID) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT emoji FROM channel_comment_reactions WHERE comment_id = $1 AND user_id = $2 ORDER BY created_at ASC`, commentID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var emoji string
		if err := rows.Scan(&emoji); err != nil {
			return nil, err
		}
		out = append(out, emoji)
	}
	return out, rows.Err()
}

func scanChannels(rows pgx.Rows) ([]channelRow, error) {
	var out []channelRow
	for rows.Next() {
		var c channelRow
		if err := rows.Scan(
			&c.ID, &c.OwnerID, &c.Name, &c.Handle, &c.Description, &c.Category,
			&c.AvatarURL, &c.CoverURL, &c.Visibility, &c.WhoCanPost,
			&c.CommentsEnabled, &c.AllowAnonComments, &c.ReactionsEnabled,
			&c.JoinMode, &c.Verified, &c.Verification, &c.CreatedAt, &c.Members, &c.Following, &c.Role,
		); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *Repository) UpdatePostText(ctx context.Context, postID uuid.UUID, text string) error {
	tag, err := r.db.Exec(ctx,
		`UPDATE channel_posts SET text = $2, edited_at = NOW() WHERE id = $1`,
		postID, text)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// DeletePost removes a post and lets go of its file, which the sweeper then
// deletes on its next run, unless it is of something else too: another post, a
// moment, a message, or the photo or the cover of a channel.
func (r *Repository) DeletePost(ctx context.Context, postID uuid.UUID) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("delete channel post: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	var author uuid.UUID
	var media string
	if err := tx.QueryRow(ctx, `
		DELETE FROM channel_posts WHERE id = $1 RETURNING author_id, COALESCE(media_url, '')
	`, postID).Scan(&author, &media); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		return fmt.Errorf("delete channel post: %w", err)
	}
	for _, id := range mediakeep.IDs(media) {
		if _, err := tx.Exec(ctx, `
			UPDATE media_objects m SET keep_forever = FALSE, expires_at = NOW()
			WHERE m.id = $1 AND m.owner_id = $2 AND m.keep_forever
			  AND NOT EXISTS (SELECT 1 FROM post_media pm WHERE pm.media_id = m.id)
			  AND NOT EXISTS (SELECT 1 FROM chat_media_access a WHERE a.media_id = m.id)
			  AND NOT EXISTS (SELECT 1 FROM channel_posts p WHERE strpos(p.media_url, m.id::text) > 0)
			  AND NOT EXISTS (SELECT 1 FROM channels c WHERE strpos(c.avatar_url, m.id::text) > 0 OR strpos(c.cover_url, m.id::text) > 0)
			  AND NOT EXISTS (
			      SELECT 1 FROM stories s
			      WHERE s.author_id = m.owner_id AND (s.moment_visibility IS NOT NULL OR s.expires_at > NOW())
			        AND (strpos(s.media_url, m.id::text) > 0 OR strpos(s.music_url, m.id::text) > 0))
		`, id, author); err != nil {
			return fmt.Errorf("release channel post media: %w", err)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("delete channel post: %w", err)
	}
	return nil
}

// SetNotify turns a follower's notifications for the channel on or off (#547).
func (r *Repository) SetNotify(ctx context.Context, channelID, userID uuid.UUID, on bool) (bool, error) {
	tag, err := r.db.Exec(ctx,
		`UPDATE channel_members SET notify = $3 WHERE channel_id = $1 AND user_id = $2`, channelID, userID, on)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

// NotifiedFollowers is everyone the channel's posts and lives should reach.
func (r *Repository) NotifiedFollowers(ctx context.Context, channelID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx,
		`SELECT user_id FROM channel_members WHERE channel_id = $1 AND notify`, channelID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []uuid.UUID{}
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// MentionTargets is who a comment on the channel can name: anyone, on a
// public channel; its members, on a private one.
func (r *Repository) MentionTargets(ctx context.Context, channelID uuid.UUID, usernames []string) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id FROM users u
		JOIN channels c ON c.id = $1
		WHERE lower(u.username) = ANY($2::text[])
		  AND (c.visibility = 'public'
		       OR EXISTS (SELECT 1 FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = u.id))
	`, channelID, usernames)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []uuid.UUID{}
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}
