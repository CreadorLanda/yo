package posts

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/audience"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

// social is what people leave on posts, as the service needs it.
type social interface {
	ReactionsFor(ctx context.Context, ids []uuid.UUID, viewer uuid.UUID) (map[uuid.UUID]left, error)
	SetReactions(ctx context.Context, id, user uuid.UUID, emojis []string) error
	Reactors(ctx context.Context, id, viewer uuid.UUID) ([]Reactor, error)

	CommentCounts(ctx context.Context, ids []uuid.UUID, viewer uuid.UUID) (map[uuid.UUID]int, error)
	Comments(ctx context.Context, id, viewer uuid.UUID, ownThreads bool) ([]Comment, error)
	InsertComment(ctx context.Context, id, author uuid.UUID, parent *int64, body string, anon bool) (int64, error)
	CommentByID(ctx context.Context, id int64) (commentRef, error)
	DeleteComment(ctx context.Context, id int64) error
	SetCommentReactions(ctx context.Context, id int64, user uuid.UUID, emojis []string) error

	MentionTargets(ctx context.Context, id uuid.UUID, usernames []string) ([]uuid.UUID, error)
	CommentersUnder(ctx context.Context, comment int64) ([]commenter, error)
	LastComment(ctx context.Context, id uuid.UUID, by commenter) (int64, string, error)
}

// left is the emoji on one post or comment: everyone's, and the reader's own.
type left struct {
	all  []Reaction
	mine []string
}

// commentRef is a comment's place: its post, whoever wrote it, and the thread it
// is in.
type commentRef struct {
	post, author, postAuthor uuid.UUID
	thread                   int64
	threadAuthor             uuid.UUID
}

// commenter is someone with comments on a post, under their name or not.
type commenter struct {
	id   uuid.UUID
	anon bool
}

// readReactions gathers rows of (key, emoji, how many people, whether the reader
// is one of them), already in order.
func readReactions[K comparable](rows pgx.Rows) (map[K]left, error) {
	defer rows.Close()
	out := map[K]left{}
	for rows.Next() {
		var key K
		var x Reaction
		if err := rows.Scan(&key, &x.Emoji, &x.Count); err != nil {
			return nil, err
		}
		l := out[key]
		// The reader's own come after everyone's, without a count.
		if x.Count == 0 {
			l.mine = append(l.mine, x.Emoji)
		} else {
			l.all = append(l.all, x)
		}
		out[key] = l
	}
	return out, rows.Err()
}

// reactionsQuery is what readReactions reads: everyone's emoji with how many left
// each, busiest first, and then the reader's ($2), oldest first and counted as 0.
func reactionsQuery(table, key, match string) string {
	return `
		SELECT ` + key + `, emoji, people FROM (
			SELECT ` + key + `, emoji, COUNT(*) AS people, NULL::timestamptz AS at
			FROM ` + table + ` WHERE ` + match + ` GROUP BY ` + key + `, emoji
			UNION ALL
			SELECT ` + key + `, emoji, 0, created_at FROM ` + table + ` WHERE ` + match + ` AND user_id = $2
		) r ORDER BY ` + key + `, people DESC, at, emoji`
}

func (r *Repository) ReactionsFor(ctx context.Context, ids []uuid.UUID, viewer uuid.UUID) (map[uuid.UUID]left, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	rows, err := r.db.Query(ctx, reactionsQuery("post_reactions", "post_id", "post_id = ANY($1::uuid[])"), uuidStrings(ids), viewer)
	if err != nil {
		return nil, fmt.Errorf("post reactions: %w", err)
	}
	out, err := readReactions[uuid.UUID](rows)
	if err != nil {
		return nil, fmt.Errorf("post reactions: %w", err)
	}
	return out, nil
}

// SetReactions makes emojis what this person leaves on the post. One that stays
// keeps its place in the order.
func (r *Repository) SetReactions(ctx context.Context, id, user uuid.UUID, emojis []string) error {
	if err := r.replaceReactions(ctx, "post_reactions", "post_id", id, user, emojis); err != nil {
		return fmt.Errorf("set post reactions: %w", err)
	}
	return nil
}

func (r *Repository) SetCommentReactions(ctx context.Context, id int64, user uuid.UUID, emojis []string) error {
	if err := r.replaceReactions(ctx, "post_comment_reactions", "comment_id", id, user, emojis); err != nil {
		return fmt.Errorf("set comment reactions: %w", err)
	}
	return nil
}

func (r *Repository) replaceReactions(ctx context.Context, table, key string, id any, user uuid.UUID, emojis []string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	// Two taps in a row run at the same time, and each knows only its own set.
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, fmt.Sprint(table, id, user)); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM `+table+` WHERE `+key+` = $1 AND user_id = $2 AND emoji <> ALL($3::text[])`,
		id, user, emojis); err != nil {
		return err
	}
	// clock_timestamp: two picked together still have an order.
	if _, err := tx.Exec(ctx, `
		INSERT INTO `+table+` (`+key+`, user_id, emoji, created_at)
		SELECT $1, $2, e.emoji, clock_timestamp() FROM unnest($3::text[]) WITH ORDINALITY AS e(emoji, n) ORDER BY e.n
		ON CONFLICT DO NOTHING
	`, id, user, emojis); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// Reactors is who reacted to a post, the last one first.
func (r *Repository) Reactors(ctx context.Context, id, viewer uuid.UUID) ([]Reactor, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id, u.username, COALESCE(u.display_name, ''), `+contacts.Avatar("u", "$2")+`, x.emojis
		FROM (
			SELECT user_id, array_agg(emoji ORDER BY created_at, emoji) AS emojis, MAX(created_at) AS at
			FROM post_reactions WHERE post_id = $1 GROUP BY user_id
		) x
		JOIN users u ON u.id = x.user_id
		ORDER BY x.at DESC, u.id
	`, id, viewer)
	if err != nil {
		return nil, fmt.Errorf("post reactors: %w", err)
	}
	defer rows.Close()
	out := []Reactor{}
	for rows.Next() {
		var x Reactor
		if err := rows.Scan(&x.UserID, &x.Username, &x.DisplayName, &x.AvatarURI, &x.Emojis); err != nil {
			return nil, fmt.Errorf("post reactors: %w", err)
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

// CommentCounts is how many comments of each post the reader may read: all of
// their own post's, none of one with comments off, and on one where they are
// private only the threads they started.
func (r *Repository) CommentCounts(ctx context.Context, ids []uuid.UUID, viewer uuid.UUID) (map[uuid.UUID]int, error) {
	out := map[uuid.UUID]int{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT c.post_id, COUNT(*)
		FROM post_comments c
		JOIN posts p ON p.id = c.post_id
		LEFT JOIN post_comments top ON top.id = c.parent_id
		WHERE c.post_id = ANY($1::uuid[])
		  AND (p.author_id = $2 OR (p.allow_comments AND (NOT p.comments_private OR c.author_id = $2 OR top.author_id = $2)))
		GROUP BY c.post_id
	`, uuidStrings(ids), viewer)
	if err != nil {
		return nil, fmt.Errorf("post comment counts: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var id uuid.UUID
		var n int
		if err := rows.Scan(&id, &n); err != nil {
			return nil, fmt.Errorf("post comment counts: %w", err)
		}
		out[id] = n
	}
	return out, rows.Err()
}

// Comments is a post's comments, oldest first with the replies after each.
// ownThreads leaves only the ones the reader started or answered.
//
// Whoever wrote an anonymous one is left out here and not by each caller. is_mine
// stays true for the reader's own: it is what lets them delete it, and says
// nothing to anyone else.
func (r *Repository) Comments(ctx context.Context, id, viewer uuid.UUID, ownThreads bool) ([]Comment, error) {
	rows, err := r.db.Query(ctx, `
		SELECT c.id, c.post_id, c.parent_id, c.body, c.is_anonymous, c.created_at,
		       CASE WHEN c.is_anonymous THEN '' ELSE c.author_id::text END,
		       CASE WHEN c.is_anonymous THEN '' ELSE COALESCE(u.display_name, '') END,
		       CASE WHEN c.is_anonymous THEN '' ELSE COALESCE(u.username, '') END,
		       CASE WHEN c.is_anonymous THEN '' ELSE `+contacts.Avatar("u", "$2")+` END,
		       c.author_id = $2
		FROM post_comments c
		JOIN users u ON u.id = c.author_id
		LEFT JOIN post_comments top ON top.id = c.parent_id
		WHERE c.post_id = $1 AND (NOT $3::bool OR c.author_id = $2 OR top.author_id = $2)
		ORDER BY COALESCE(c.parent_id, c.id), c.id
	`, id, viewer, ownThreads)
	if err != nil {
		return nil, fmt.Errorf("post comments: %w", err)
	}
	defer rows.Close()
	out := []Comment{}
	ids := []int64{}
	for rows.Next() {
		var c Comment
		if err := rows.Scan(&c.ID, &c.PostID, &c.ParentID, &c.Body, &c.IsAnonymous, &c.CreatedAt,
			&c.AuthorID, &c.AuthorName, &c.AuthorUser, &c.AuthorAvatar, &c.IsMine); err != nil {
			return nil, fmt.Errorf("post comments: %w", err)
		}
		out, ids = append(out, c), append(ids, c.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("post comments: %w", err)
	}
	reactions, err := r.db.Query(ctx, reactionsQuery("post_comment_reactions", "comment_id", "comment_id = ANY($1)"), ids, viewer)
	if err != nil {
		return nil, fmt.Errorf("comment reactions: %w", err)
	}
	on, err := readReactions[int64](reactions)
	if err != nil {
		return nil, fmt.Errorf("comment reactions: %w", err)
	}
	for i := range out {
		l := on[out[i].ID]
		out[i].Reactions, out[i].MyReactions = some(l.all), some(l.mine)
	}
	return out, nil
}

func (r *Repository) InsertComment(ctx context.Context, id, author uuid.UUID, parent *int64, body string, anon bool) (int64, error) {
	var comment int64
	if err := r.db.QueryRow(ctx, `
		INSERT INTO post_comments (post_id, author_id, parent_id, body, is_anonymous)
		VALUES ($1, $2, $3, $4, $5) RETURNING id
	`, id, author, parent, body, anon).Scan(&comment); err != nil {
		return 0, fmt.Errorf("insert post comment: %w", err)
	}
	return comment, nil
}

// CommentByID is pgx.ErrNoRows for one that is not there.
func (r *Repository) CommentByID(ctx context.Context, id int64) (commentRef, error) {
	var c commentRef
	err := r.db.QueryRow(ctx, `
		SELECT c.post_id, c.author_id, p.author_id, COALESCE(top.id, c.id), COALESCE(top.author_id, c.author_id)
		FROM post_comments c
		JOIN posts p ON p.id = c.post_id
		LEFT JOIN post_comments top ON top.id = c.parent_id
		WHERE c.id = $1
	`, id).Scan(&c.post, &c.author, &c.postAuthor, &c.thread, &c.threadAuthor)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		err = fmt.Errorf("post comment: %w", err)
	}
	return c, err
}

// DeleteComment also takes the replies to it, and what it told whoever it
// answered or named. The author's entry, which many share, is corrected apart.
func (r *Repository) DeleteComment(ctx context.Context, id int64) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("delete post comment: %w", err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `
		DELETE FROM activity_items a USING post_comments c
		WHERE (c.id = $1 OR c.parent_id = $1) AND a.post_id = c.post_id AND a.post_comment_id = c.id AND NOT a.grouped
	`, id); err != nil {
		return fmt.Errorf("delete post comment: %w", err)
	}
	if _, err := tx.Exec(ctx, `DELETE FROM post_comments WHERE id = $1`, id); err != nil {
		return fmt.Errorf("delete post comment: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("delete post comment: %w", err)
	}
	return nil
}

// MentionTargets is who of these a comment can name: anyone who sees the post.
func (r *Repository) MentionTargets(ctx context.Context, id uuid.UUID, usernames []string) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id FROM users u JOIN posts p ON p.id = $1
		WHERE lower(u.username) = ANY($2::text[]) AND `+audience.Post("p", "u.id"), id, usernames)
	if err != nil {
		return nil, fmt.Errorf("comment mentions: %w", err)
	}
	out, err := pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
	if err != nil {
		return nil, fmt.Errorf("comment mentions: %w", err)
	}
	return out, nil
}

// CommentersUnder is who wrote a comment and the replies that go with it.
func (r *Repository) CommentersUnder(ctx context.Context, comment int64) ([]commenter, error) {
	rows, err := r.db.Query(ctx, `
		SELECT DISTINCT author_id, is_anonymous FROM post_comments WHERE id = $1 OR parent_id = $1
	`, comment)
	if err != nil {
		return nil, fmt.Errorf("commenters: %w", err)
	}
	defer rows.Close()
	var out []commenter
	for rows.Next() {
		var c commenter
		if err := rows.Scan(&c.id, &c.anon); err != nil {
			return nil, fmt.Errorf("commenters: %w", err)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// LastComment is the newest comment someone still has on a post; 0 for none.
func (r *Repository) LastComment(ctx context.Context, id uuid.UUID, by commenter) (int64, string, error) {
	var comment int64
	var body string
	err := r.db.QueryRow(ctx, `
		SELECT id, body FROM post_comments
		WHERE post_id = $1 AND author_id = $2 AND is_anonymous = $3
		ORDER BY id DESC LIMIT 1
	`, id, by.id, by.anon).Scan(&comment, &body)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, "", nil
	}
	if err != nil {
		return 0, "", fmt.Errorf("last comment: %w", err)
	}
	return comment, body, nil
}
