package posts

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/audience"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// postColumns ends with the two lists' sizes, which only the author, $2, gets.
var postColumns = `
	p.id, p.author_id, p.kind, p.caption, p.visibility, p.created_at, p.stories_until,
	COALESCE(u.display_name,''), COALESCE(u.username,''), ` + contacts.Avatar("u", "$2") + `,
	p.allow_comments, p.allow_anonymous_replies, p.comments_private, p.allow_reactions,
	(SELECT COUNT(*) FROM post_audience a WHERE a.post_id = p.id AND a.rule = 'allow' AND p.author_id = $2),
	(SELECT COUNT(*) FROM post_audience a WHERE a.post_id = p.id AND a.rule = 'hide' AND p.author_id = $2)`

type row struct {
	ID           uuid.UUID
	AuthorID     uuid.UUID
	Kind         string
	Caption      string
	Visibility   string
	CreatedAt    time.Time
	StoriesUntil time.Time
	AuthorName   string
	AuthorUser   string
	AuthorAvatar string
	Policy       Policy
	OnlyCount    int
	HideCount    int
}

func scanRow(s pgx.Row) (row, error) {
	var x row
	err := s.Scan(&x.ID, &x.AuthorID, &x.Kind, &x.Caption, &x.Visibility, &x.CreatedAt, &x.StoriesUntil,
		&x.AuthorName, &x.AuthorUser, &x.AuthorAvatar,
		&x.Policy.AllowComments, &x.Policy.AllowAnonymousReplies, &x.Policy.CommentsPrivate, &x.Policy.AllowReactions,
		&x.OnlyCount, &x.HideCount)
	return x, err
}

// OwnedMedia returns the kind of each id that this user owns and may publish.
//
// Ids missing from the map are not theirs or are already gone.
func (r *Repository) OwnedMedia(ctx context.Context, owner uuid.UUID, ids []uuid.UUID) (map[uuid.UUID]string, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id, kind FROM media_objects
		WHERE id = ANY($1::uuid[]) AND owner_id = $2
		  AND purged_at IS NULL AND (expires_at IS NULL OR expires_at > NOW())
	`, uuidStrings(ids), owner)
	if err != nil {
		return nil, fmt.Errorf("owned media: %w", err)
	}
	defer rows.Close()
	out := make(map[uuid.UUID]string, len(ids))
	for rows.Next() {
		var id uuid.UUID
		var kind string
		if err := rows.Scan(&id, &kind); err != nil {
			return nil, fmt.Errorf("owned media: %w", err)
		}
		out[id] = kind
	}
	return out, rows.Err()
}

// Insert writes the post, its slides and whom it is for together, so a post never
// exists without the media it was published with, nor for a moment in front of
// someone it is hidden from.
func (r *Repository) Insert(ctx context.Context, author uuid.UUID, p newPost) (uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, fmt.Errorf("insert post: %w", err)
	}
	defer tx.Rollback(ctx)

	var id uuid.UUID
	if err := tx.QueryRow(ctx, `
		INSERT INTO posts (author_id, kind, caption, visibility,
		                   allow_comments, allow_anonymous_replies, comments_private, allow_reactions, stories_until, client_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW() + make_interval(hours => $9), NULLIF($10, ''))
		ON CONFLICT (author_id, client_id) WHERE client_id IS NOT NULL DO NOTHING
		RETURNING id
	`, author, string(p.Kind), p.Caption, string(p.Visibility),
		p.Policy.AllowComments, p.Policy.AllowAnonymousReplies, p.Policy.CommentsPrivate, p.Policy.AllowReactions, p.StoriesHours, p.ClientID,
	).Scan(&id); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			// The same one twice at the same time: the other was first.
			return r.Named(ctx, author, p.ClientID)
		}
		return uuid.Nil, fmt.Errorf("insert post: %w", err)
	}
	for i, mediaID := range p.Media {
		if _, err := tx.Exec(ctx, `
			INSERT INTO post_media (post_id, position, media_id) VALUES ($1, $2, $3)
		`, id, i, mediaID); err != nil {
			return uuid.Nil, fmt.Errorf("insert post media: %w", err)
		}
	}
	for rule, users := range map[string][]uuid.UUID{"allow": p.Allow, "hide": p.Hide} {
		if _, err := tx.Exec(ctx, `
			INSERT INTO post_audience (post_id, user_id, rule) SELECT $1, u, $2 FROM unnest($3::uuid[]) AS u
		`, id, rule, uuidStrings(users)); err != nil {
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.Code == "23503" {
				// Someone on a list who has no account, or no longer does.
				return uuid.Nil, ErrInvalidAudience
			}
			return uuid.Nil, fmt.Errorf("insert post audience: %w", err)
		}
	}
	// Every upload starts on the relay's deadline: the server holds media
	// until it is delivered, then sweeps it. A post is the opposite, so its
	// media is taken off that deadline here, in the same transaction, or the
	// post would quietly lose its pictures a month later.
	//
	// This writes to a table the media module owns. It is done here rather
	// than through that module so that a post and the pin on its media
	// cannot exist one without the other.
	if _, err := tx.Exec(ctx, `
		UPDATE media_objects
		SET keep_forever = TRUE, expires_at = NULL, expected_recipients = 0
		WHERE id = ANY($1::uuid[]) AND owner_id = $2
	`, uuidStrings(p.Media), author); err != nil {
		return uuid.Nil, fmt.Errorf("pin post media: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, fmt.Errorf("insert post: %w", err)
	}
	return id, nil
}

// Named finds a post of this author by the name that their phone gave it.
func (r *Repository) Named(ctx context.Context, author uuid.UUID, clientID string) (id uuid.UUID, err error) {
	err = r.db.QueryRow(ctx, `SELECT id FROM posts WHERE author_id = $1 AND client_id = $2`, author, clientID).Scan(&id)
	return id, err
}

// Get returns a post the viewer may see. One they may not is pgx.ErrNoRows,
// the same as one that does not exist.
func (r *Repository) Get(ctx context.Context, id, viewer uuid.UUID) (row, error) {
	return scanRow(r.db.QueryRow(ctx, `
		SELECT `+postColumns+`
		FROM posts p
		JOIN users u ON u.id = p.author_id
		WHERE p.id = $1 AND `+audience.Post("p", "$2"), id, viewer))
}

// ListByAuthor is one page of an author's grid as the viewer sees it, newest
// first.
func (r *Repository) ListByAuthor(ctx context.Context, viewer uuid.UUID, q ListQuery) ([]row, error) {
	return r.list(ctx, `p.author_id = $1`, q.Author, viewer, q)
}

// Feed is one page of what the viewer and the people they know have published
// and is still among the stories, newest first. After that a post is on its
// author's profile alone. A public post of somebody they never spoke to is only
// there from the start, or the feed would be everybody's. One for close friends or for chosen people is here
// with no conversation, since its author picked the viewer.
func (r *Repository) Feed(ctx context.Context, viewer uuid.UUID, q ListQuery) ([]row, error) {
	return r.list(ctx, `p.stories_until > NOW() AND (
		p.author_id = $1
		OR p.visibility IN ('close', 'custom')
		OR p.author_id IN (
			SELECT theirs.user_id
			FROM chat_participants mine
			JOIN chats c ON c.id = mine.chat_id AND c.type = 'direct' AND c.status = 'active'
			JOIN chat_participants theirs ON theirs.chat_id = mine.chat_id
			WHERE mine.user_id = $1
		)
	)`, viewer, viewer, q)
}

// list is a page of the posts of `who`, a condition on p with $1 in it, that
// the viewer may see.
func (r *Repository) list(ctx context.Context, who string, whose, viewer uuid.UUID, q ListQuery) ([]row, error) {
	var before *time.Time
	if !q.Before.IsZero() {
		before = &q.Before
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+postColumns+`
		FROM posts p
		JOIN users u ON u.id = p.author_id
		WHERE `+who+` AND `+audience.Post("p", "$2")+`
		  AND ($3::text = '' OR p.kind = $3::text)
		  AND ($4::timestamptz IS NULL OR p.created_at < $4)
		ORDER BY p.created_at DESC, p.id DESC
		LIMIT $5
	`, whose, viewer, string(q.Kind), before, q.Limit)
	if err != nil {
		return nil, fmt.Errorf("list posts: %w", err)
	}
	defer rows.Close()
	var out []row
	for rows.Next() {
		x, err := scanRow(rows)
		if err != nil {
			return nil, fmt.Errorf("list posts: %w", err)
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

// MediaFor loads the slides of several posts at once, in slide order.
//
// One query for the page rather than one per post. Purged blobs are left
// out: a slide that would only 404 is not a slide.
func (r *Repository) MediaFor(ctx context.Context, postIDs []uuid.UUID) (map[uuid.UUID][]Media, error) {
	out := map[uuid.UUID][]Media{}
	if len(postIDs) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT pm.post_id, m.id, m.kind, m.width, m.height, m.duration_ms
		FROM post_media pm
		JOIN media_objects m ON m.id = pm.media_id
		WHERE pm.post_id = ANY($1::uuid[]) AND m.purged_at IS NULL
		ORDER BY pm.post_id, pm.position
	`, uuidStrings(postIDs))
	if err != nil {
		return nil, fmt.Errorf("post media: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var postID uuid.UUID
		var m Media
		if err := rows.Scan(&postID, &m.ID, &m.Kind, &m.Width, &m.Height, &m.DurationMs); err != nil {
			return nil, fmt.Errorf("post media: %w", err)
		}
		m.URL = "/api/media/" + m.ID.String() + "/file"
		out[postID] = append(out[postID], m)
	}
	return out, rows.Err()
}

// SetPolicy changes what people may do on the author's own post. Anyone else's
// is pgx.ErrNoRows.
func (r *Repository) SetPolicy(ctx context.Context, id, author uuid.UUID, req PolicyRequest) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE posts SET
			allow_comments = COALESCE($3, allow_comments),
			allow_anonymous_replies = COALESCE($4, allow_anonymous_replies),
			comments_private = COALESCE($5, comments_private),
			allow_reactions = COALESCE($6, allow_reactions)
		WHERE id = $1 AND author_id = $2
	`, id, author, req.AllowComments, req.AllowAnonymousReplies, req.CommentsPrivate, req.AllowReactions)
	if err != nil {
		return fmt.Errorf("set post policy: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// Delete removes the author's own post. Anything else is pgx.ErrNoRows.
//
// Media that no other post still shows goes back on a deadline that has
// already passed, so the sweeper removes the bytes on its next run instead
// of keeping them for a post that no longer exists.
func (r *Repository) Delete(ctx context.Context, id, author uuid.UUID) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("delete post: %w", err)
	}
	defer tx.Rollback(ctx)

	rows, err := tx.Query(ctx, `
		SELECT pm.media_id FROM post_media pm
		JOIN posts p ON p.id = pm.post_id
		WHERE p.id = $1 AND p.author_id = $2
	`, id, author)
	if err != nil {
		return fmt.Errorf("delete post: %w", err)
	}
	var mediaIDs []uuid.UUID
	for rows.Next() {
		var mediaID uuid.UUID
		if err := rows.Scan(&mediaID); err != nil {
			rows.Close()
			return fmt.Errorf("delete post: %w", err)
		}
		mediaIDs = append(mediaIDs, mediaID)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return fmt.Errorf("delete post: %w", err)
	}

	tag, err := tx.Exec(ctx, `DELETE FROM posts WHERE id = $1 AND author_id = $2`, id, author)
	if err != nil {
		return fmt.Errorf("delete post: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	// What people were told about it leads nowhere now, and quotes comments that
	// went with it.
	if _, err := tx.Exec(ctx, `DELETE FROM activity_items WHERE post_id = $1`, id); err != nil {
		return fmt.Errorf("delete post activity: %w", err)
	}
	if _, err := tx.Exec(ctx, `
		UPDATE media_objects m
		SET keep_forever = FALSE, expires_at = NOW()
		WHERE m.id = ANY($1::uuid[]) AND m.owner_id = $2
		  AND NOT EXISTS (SELECT 1 FROM post_media pm WHERE pm.media_id = m.id)
	`, uuidStrings(mediaIDs), author); err != nil {
		return fmt.Errorf("release post media: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("delete post: %w", err)
	}
	return nil
}

// uuidStrings is what pgx can put in an array parameter: it has no encode
// plan for []uuid.UUID, so the ids travel as text and the query casts them.
func uuidStrings(ids []uuid.UUID) []string {
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		out = append(out, id.String())
	}
	return out
}
