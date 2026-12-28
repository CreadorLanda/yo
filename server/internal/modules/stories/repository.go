package stories

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

type row struct {
	ID                    uuid.UUID
	AuthorID              uuid.UUID
	Kind                  string
	Caption               string
	MediaURL              *string
	Accent                string
	Visibility            string
	IsAnonymous           bool
	DurationSec           int
	ExpiresAt             time.Time
	CreatedAt             time.Time
	AuthorName            string
	AuthorUser            string
	AuthorAvatar          string
	Viewers               int
	IsViewed              bool
	AllowComments         bool
	AllowAnonymousReplies bool
	CommentsPrivate       bool
	MomentVisibility      string
	CloseColor            string
	CloseName             string
	CloseEmoji            string
	CollabID              *uuid.UUID
	MusicURL              *string
	MusicTitle            *string
	MusicStartMs          int
	// A reshare of a mention (#655): the original while it exists, its
	// author for good, and the author's name as it reads now.
	ResharedFromStoryID *uuid.UUID
	ResharedAuthorID    *uuid.UUID
	ResharedName        string
	ResharedUser        string
	ResharedAvatar      string
	AllowMentionReshare bool
}

// reshareRef is the story a reshare comes from.
type reshareRef struct {
	StoryID  uuid.UUID
	AuthorID uuid.UUID
}

func (r *Repository) Insert(
	ctx context.Context,
	author uuid.UUID,
	kind Kind,
	caption, mediaURL, accent string,
	vis Visibility,
	anon bool,
	durationSec int,
	expires time.Time,
	allowComments bool,
	commentsPrivate bool,
	allowAnonReplies bool,
	moment MomentVisibility,
	audience Audience,
	music *Music,
	collab *collabRef,
	reshare *reshareRef,
	allowReshare bool,
	clientID string,
) (id uuid.UUID, first bool, err error) {
	var media *string
	if mediaURL != "" {
		media = &mediaURL
	}
	var momentVis *string
	if moment != "" {
		m := string(moment)
		momentVis = &m
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, false, fmt.Errorf("insert story: %w", err)
	}
	defer tx.Rollback(ctx)

	var collabID, collabOwner *uuid.UUID
	if collab != nil {
		collabID, collabOwner = &collab.ID, &collab.Owner
	}
	var reshareFrom, reshareAuthor *uuid.UUID
	if reshare != nil {
		reshareFrom, reshareAuthor = &reshare.StoryID, &reshare.AuthorID
	}
	// The track must be the author's own audio upload: everyone who may see
	// the story may read the file, so naming someone else's would hand it out.
	var musicURL, musicTitle *string
	musicStart := 0
	if music != nil {
		var ok bool
		if err := tx.QueryRow(ctx, `
			SELECT EXISTS (
				SELECT 1 FROM media_objects m
				WHERE m.owner_id = $2 AND m.kind = 'audio' AND m.purged_at IS NULL
				  AND `+mediaMatches("$1::text")+`
			)`, music.URL, author).Scan(&ok); err != nil {
			return uuid.Nil, false, fmt.Errorf("insert story music: %w", err)
		}
		if !ok {
			return uuid.Nil, false, ErrInvalidMusic
		}
		musicURL, musicTitle, musicStart = &music.URL, &music.Title, music.StartMs
	}

	if err := tx.QueryRow(ctx, `
		INSERT INTO stories (
			author_id, kind, caption, media_url, accent, visibility,
			is_anonymous, duration_sec, expires_at,
			allow_comments, allow_anonymous_replies, moment_visibility,
			music_url, music_title, music_start_ms,
			collab_id, audience_owner_id,
			reshared_from_story_id, reshared_author_id, allow_mention_reshare, client_id, comments_private
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,NULLIF($21,''),$22)
		ON CONFLICT (author_id, client_id) WHERE client_id IS NOT NULL DO NOTHING
		RETURNING id
	`, author, string(kind), caption, media, accent, string(vis), anon, durationSec, expires,
		allowComments, allowAnonReplies, momentVis, musicURL, musicTitle, musicStart,
		collabID, collabOwner, reshareFrom, reshareAuthor, allowReshare, clientID, commentsPrivate).Scan(&id); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return uuid.Nil, false, nil // the same one, already there
		}
		return uuid.Nil, false, fmt.Errorf("insert story: %w", err)
	}
	// Whom the original's author hid it from stay hidden from the reshare,
	// also after the original is gone. In this transaction for the same
	// reason as the audience below.
	if reshare != nil {
		if _, err := tx.Exec(ctx, `
			INSERT INTO story_reshare_hidden (story_id, user_id)
			SELECT $1, hd.user_id FROM story_audience hd
			WHERE hd.story_id = $2 AND hd.rule = 'hide' AND hd.user_id <> $3
			ON CONFLICT DO NOTHING
		`, id, reshare.StoryID, author); err != nil {
			return uuid.Nil, false, fmt.Errorf("insert story reshare hidden: %w", err)
		}
	}
	// In the same transaction as the story: committed apart, there would be a
	// moment when the story exists and someone on "hide from" can read it.
	for rule, users := range map[string][]uuid.UUID{"allow": audience.Allow, "hide": audience.Hide} {
		if len(users) == 0 {
			continue
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO story_audience (story_id, user_id, rule)
			SELECT $1, u, $2 FROM unnest($3::uuid[]) AS u
			ON CONFLICT (story_id, user_id) DO UPDATE SET rule = 'hide'
		`, id, rule, uuidStrings(users)); err != nil {
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.Code == "23503" {
				// Someone on a list who has no account (or no longer does).
				return uuid.Nil, false, ErrInvalidAudience
			}
			return uuid.Nil, false, fmt.Errorf("insert story audience: %w", err)
		}
	}
	if momentVis != nil && musicURL != nil {
		if err := pinMomentMedia(ctx, tx, *musicURL, author); err != nil {
			return uuid.Nil, false, err
		}
	}
	if momentVis != nil && media != nil {
		if err := pinMomentMedia(ctx, tx, *media, author); err != nil {
			return uuid.Nil, false, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, false, fmt.Errorf("insert story: %w", err)
	}
	return id, true, nil
}

// Named finds a story of this author by the name that their phone gave it.
func (r *Repository) Named(ctx context.Context, author uuid.UUID, clientID string) (id uuid.UUID, err error) {
	err = r.db.QueryRow(ctx, `SELECT id FROM stories WHERE author_id = $1 AND client_id = $2`, author, clientID).Scan(&id)
	return id, err
}

// audienceOwner is whose audience a story follows: the owner of the
// collaborative story it belongs to, otherwise its own author.
const audienceOwner = `COALESCE(s.audience_owner_id, s.author_id)`

// collabMember is true when viewer may add to the collaborative story s
// belongs to, and so may always watch all of it: they accepted, and no block
// stands between them and its owner. Someone still deciding on an invite, or
// whom the owner blocked after they joined, watches only what the owner's
// audience rules give them.
func collabMember(viewer string) string {
	return `(s.collab_id IS NOT NULL AND ` + activeCollabMember("s.collab_id", "s.audience_owner_id", viewer) + `)`
}

// storyAudience is who may watch a live story; viewer is the placeholder
// holding the reader's id. Contacts require an active, unblocked direct chat.
// Close-friends stories reach the author's close_friends list as it stands
// now: someone taken off the list loses the stories already posted.
func storyAudience(viewer string) string {
	return `(
		s.author_id = ` + viewer + `
		OR (
		  ` + reshareAllowed(viewer) + `
		  AND (
		  ` + reshareOrigin(viewer) + `
		  OR (
		  ` + notBlockedContributor(viewer) + `
		  AND (
		  ` + collabMember(viewer) + `
		  OR (
		  ` + notHidden(viewer) + `
		  AND (
		s.visibility = 'public'
		OR (
		  s.visibility = 'custom'
		  AND EXISTS (
		    SELECT 1 FROM story_audience al
		    WHERE al.story_id = s.id AND al.user_id = ` + viewer + ` AND al.rule = 'allow'
		  )
		  AND NOT EXISTS (
		    SELECT 1 FROM blocks b
		    WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = ` + audienceOwner + `)
		       OR (b.blocker_id = ` + audienceOwner + ` AND b.blocked_id = ` + viewer + `)
		  )
		)
		OR (
		  s.visibility = 'close'
		  AND EXISTS (
		    SELECT 1 FROM close_friends cf
		    WHERE cf.owner_id = ` + audienceOwner + ` AND cf.friend_id = ` + viewer + `
		  )
		  AND NOT EXISTS (
		    SELECT 1 FROM blocks b
		    WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = ` + audienceOwner + `)
		       OR (b.blocker_id = ` + audienceOwner + ` AND b.blocked_id = ` + viewer + `)
		  )
		)
		OR (
		  s.visibility = 'contacts'
		  AND EXISTS (
		    SELECT 1
		    FROM chat_participants mine
		    JOIN chat_participants theirs ON theirs.chat_id = mine.chat_id
		    JOIN chats c ON c.id = mine.chat_id AND c.type = 'direct'
		    WHERE c.status = 'active'
		      AND mine.user_id = ` + viewer + `
		      AND theirs.user_id = ` + audienceOwner + `
		      AND NOT EXISTS (
		        SELECT 1 FROM blocks b
		        WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = ` + audienceOwner + `)
		           OR (b.blocker_id = ` + audienceOwner + ` AND b.blocked_id = ` + viewer + `)
		      )
		  )
		)
		  )
		  )
		  )
		  )
		  )
		)
	)`
}

// reshareAllowed keeps a reshare (#655) from anyone the original story's
// author blocked or was blocked by, and from anyone the author hid the
// original from. It is true for every other story.
func reshareAllowed(viewer string) string {
	return `(s.reshared_author_id IS NULL OR (
		    NOT EXISTS (
		      SELECT 1 FROM blocks b
		      WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = s.reshared_author_id)
		         OR (b.blocker_id = s.reshared_author_id AND b.blocked_id = ` + viewer + `)
		    )
		    AND NOT EXISTS (
		      SELECT 1 FROM story_reshare_hidden rh
		      WHERE rh.story_id = s.id AND rh.user_id = ` + viewer + `
		    )
		  ))`
}

// reshareOrigin lets the author of the original story watch a reshare of it,
// whoever the resharer shares it with: it is their story, and the activity
// entry that tells them of it opens it. Not across a block.
func reshareOrigin(viewer string) string {
	return `(s.reshared_author_id = ` + viewer + ` AND NOT EXISTS (
		    SELECT 1 FROM blocks b
		    WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = s.author_id)
		       OR (b.blocker_id = s.author_id AND b.blocked_id = ` + viewer + `)
		  ))`
}

// notBlockedContributor keeps someone from watching, inside a collaborative
// story, what a person they blocked (or who blocked them) added to it. It
// holds for the story's members too. Stories that are not collaborative are
// unaffected: they follow their own audience rules.
func notBlockedContributor(viewer string) string {
	return `(s.collab_id IS NULL OR NOT EXISTS (
		    SELECT 1 FROM blocks b
		    WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = s.author_id)
		       OR (b.blocker_id = s.author_id AND b.blocked_id = ` + viewer + `)
		  ))`
}

// notHidden is false when the author put viewer on the story's "hide from"
// list. It holds for every audience, moments included: someone hidden from a
// story is hidden from it everywhere.
func notHidden(viewer string) string {
	return `NOT EXISTS (
		    SELECT 1 FROM story_audience hd
		    WHERE hd.story_id = s.id AND hd.user_id = ` + viewer + ` AND hd.rule = 'hide'
		  )`
}

// momentAudience is who may see a story kept on its author's profile, at any
// age: the moment's own audience, inside the story's. Decided on reading, so
// it holds for moments kept before this rule and follows the close-friends
// list as it stands now. The media module repeats this rule for the story's
// pictures; the two must agree, or a moment shows up whose picture will not
// load.
func momentAudience(viewer string) string {
	return `(
		s.moment_visibility IS NOT NULL
		AND ` + storyAudience(viewer) + `
		AND (
		  s.author_id = ` + viewer + `
		  OR (
		    NOT EXISTS (
		      SELECT 1 FROM blocks b
		      WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = s.author_id)
		         OR (b.blocker_id = s.author_id AND b.blocked_id = ` + viewer + `)
		    )
		    AND ` + notHidden(viewer) + `
		    AND (
		      s.moment_visibility = 'public'
		      OR (
		        s.moment_visibility = 'contacts'
		        AND EXISTS (
		          SELECT 1
		          FROM chat_participants mine
		          JOIN chat_participants theirs ON theirs.chat_id = mine.chat_id
		          JOIN chats c ON c.id = mine.chat_id AND c.type = 'direct'
		          WHERE c.status = 'active'
		            AND mine.user_id = ` + viewer + `
		            AND theirs.user_id = s.author_id
		        )
		      )
		    )
		  )
		)
	)`
}

// storyColumns matches scanStory. viewer is the reader's placeholder.
func storyColumns(viewer string) string {
	return `s.id, s.author_id, s.kind, s.caption, s.media_url, s.accent, s.visibility,
		       s.is_anonymous, s.duration_sec, s.expires_at, s.created_at,
		       s.allow_comments, s.allow_anonymous_replies, s.comments_private,
		       COALESCE(u.display_name,''), COALESCE(u.username,''), COALESCE(u.avatar_uri,''),
		       (SELECT COUNT(*) FROM story_views v WHERE v.story_id = s.id),
		       EXISTS(SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.viewer_id = ` + viewer + `),
		       COALESCE(s.moment_visibility,''),
		       ` + closeLook("color") + `, ` + closeLook("name") + `, ` + closeLook("emoji") + `,
		       s.music_url, s.music_title, s.music_start_ms,
		       s.collab_id,
		       s.reshared_from_story_id, s.reshared_author_id,
		       COALESCE((SELECT ru.display_name FROM users ru WHERE ru.id = s.reshared_author_id), ''),
		       COALESCE((SELECT ru.username FROM users ru WHERE ru.id = s.reshared_author_id), ''),
		       COALESCE((SELECT ru.avatar_uri FROM users ru WHERE ru.id = s.reshared_author_id), ''),
		       s.allow_mention_reshare`
}

// closeLook is one field of the author's close-friends list look, on a
// close-friends story only.
func closeLook(field string) string {
	return `CASE WHEN s.visibility = 'close' THEN COALESCE(
		         (SELECT cl.` + field + ` FROM close_friend_lists cl WHERE cl.owner_id = ` + audienceOwner + `), '')
		       ELSE '' END`
}

func scanStory(sc pgx.Row) (row, error) {
	var x row
	err := sc.Scan(
		&x.ID, &x.AuthorID, &x.Kind, &x.Caption, &x.MediaURL, &x.Accent, &x.Visibility,
		&x.IsAnonymous, &x.DurationSec, &x.ExpiresAt, &x.CreatedAt,
		&x.AllowComments, &x.AllowAnonymousReplies, &x.CommentsPrivate,
		&x.AuthorName, &x.AuthorUser, &x.AuthorAvatar, &x.Viewers, &x.IsViewed,
		&x.MomentVisibility,
		&x.CloseColor, &x.CloseName, &x.CloseEmoji,
		&x.MusicURL, &x.MusicTitle, &x.MusicStartMs,
		&x.CollabID,
		&x.ResharedFromStoryID, &x.ResharedAuthorID,
		&x.ResharedName, &x.ResharedUser, &x.ResharedAvatar,
		&x.AllowMentionReshare,
	)
	return x, err
}

// mediaMatches is true when media_objects row m is the blob a story's
// media_url (the SQL expression url) points at, with or without host, query
// string or the /file suffix.
func mediaMatches(url string) string {
	return `split_part(regexp_replace(` + url + `, '^https?://[^/]+', ''), '?', 1)
		IN ('/api/media/' || m.id::text, '/api/media/' || m.id::text || '/file')`
}

// pinMomentMedia takes a moment's media off the relay deadline: every upload
// is swept after MEDIA_TTL, and a moment is meant to stay. Only the author's
// own blob is touched.
//
// This writes to a table the media module owns, in the story's transaction,
// so a moment and the pin on its media cannot exist one without the other.
// The posts module does the same for the same reason.
func pinMomentMedia(ctx context.Context, tx pgx.Tx, mediaURL string, author uuid.UUID) error {
	if _, err := tx.Exec(ctx, `
		UPDATE media_objects m
		SET keep_forever = TRUE, expires_at = NULL, expected_recipients = 0
		WHERE m.owner_id = $2 AND `+mediaMatches("$1::text"), mediaURL, author); err != nil {
		return fmt.Errorf("pin moment media: %w", err)
	}
	return nil
}

// releaseMomentMedia puts a former moment's media back on a deadline: the
// story's own expiry if it is still live, otherwise now, so the sweeper
// removes the bytes on its next run. Media a post or another moment still
// shows is left pinned.
func releaseMomentMedia(ctx context.Context, tx pgx.Tx, storyID uuid.UUID, mediaURL string, author uuid.UUID, until time.Time) error {
	if _, err := tx.Exec(ctx, `
		UPDATE media_objects m
		SET keep_forever = FALSE, expires_at = GREATEST($3::timestamptz, NOW())
		WHERE m.owner_id = $2 AND `+mediaMatches("$1::text")+`
		  AND NOT EXISTS (SELECT 1 FROM post_media pm WHERE pm.media_id = m.id)
		  AND NOT EXISTS (
		      SELECT 1 FROM stories o
		      WHERE o.id <> $4 AND o.moment_visibility IS NOT NULL
		        AND (o.media_url = $1::text OR o.music_url = $1::text)
		  )
	`, mediaURL, author, until, storyID); err != nil {
		return fmt.Errorf("release moment media: %w", err)
	}
	return nil
}

// Get returns a story the viewer may see: a live one in its audience, or a
// moment of any age in the moment's audience.
func (r *Repository) Get(ctx context.Context, id, viewer uuid.UUID) (row, error) {
	return scanStory(r.db.QueryRow(ctx, `
		SELECT `+storyColumns("$2")+`
		FROM stories s
		JOIN users u ON u.id = s.author_id
		WHERE s.id = $1
		  AND (
		    (s.expires_at > NOW() AND `+storyAudience("$2")+`)
		    OR `+momentAudience("$2")+`
		  )
	`, id, viewer))
}

// Moments is one page of an author's moments as the viewer may see them,
// newest first.
func (r *Repository) Moments(ctx context.Context, viewer, author uuid.UUID, before time.Time, limit int) ([]row, error) {
	var b *time.Time
	if !before.IsZero() {
		b = &before
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+storyColumns("$2")+`
		FROM stories s
		JOIN users u ON u.id = s.author_id
		WHERE s.author_id = $1 AND `+momentAudience("$2")+`
		  AND ($3::timestamptz IS NULL OR s.created_at < $3)
		ORDER BY s.created_at DESC, s.id DESC
		LIMIT $4
	`, author, viewer, b, limit)
	if err != nil {
		return nil, fmt.Errorf("list moments: %w", err)
	}
	defer rows.Close()
	var out []row
	for rows.Next() {
		x, err := scanStory(rows)
		if err != nil {
			return nil, fmt.Errorf("list moments: %w", err)
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

// SetMoment keeps the author's story on their profile with the given
// audience, or takes it off when vis is empty. Anonymous stories cannot be
// moments: a profile names its owner. Anything else is pgx.ErrNoRows.
func (r *Repository) SetMoment(ctx context.Context, id, author uuid.UUID, vis MomentVisibility) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("set moment: %w", err)
	}
	defer tx.Rollback(ctx)

	var media, music *string
	var expires time.Time
	err = tx.QueryRow(ctx, `
		UPDATE stories SET moment_visibility = NULLIF($3, '')
		WHERE id = $1 AND author_id = $2 AND NOT is_anonymous
		  -- A reshare is someone else's picture: it lasts as long as a story.
		  AND (reshared_author_id IS NULL OR $3 = '')
		RETURNING media_url, music_url, expires_at
	`, id, author, string(vis)).Scan(&media, &music, &expires)
	if err != nil {
		return err
	}
	for _, url := range []*string{media, music} {
		if url == nil {
			continue
		}
		if vis != "" {
			err = pinMomentMedia(ctx, tx, *url, author)
		} else {
			err = releaseMomentMedia(ctx, tx, id, *url, author, expires)
		}
		if err != nil {
			return err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("set moment: %w", err)
	}
	return nil
}

// Feed returns active stories visible to viewer, by storyAudience.
func (r *Repository) Feed(ctx context.Context, viewer uuid.UUID) ([]row, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+storyColumns("$1")+`
		FROM stories s
		JOIN users u ON u.id = s.author_id
		WHERE s.expires_at > NOW() AND `+storyAudience("$1")+`
		ORDER BY
		  CASE WHEN s.author_id = $1 THEN 0 ELSE 1 END,
		  s.created_at DESC
		LIMIT 100
	`, viewer)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []row
	for rows.Next() {
		x, err := scanStory(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

func (r *Repository) MarkViewed(ctx context.Context, storyID, viewer uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO story_views (story_id, viewer_id)
		VALUES ($1, $2)
		ON CONFLICT DO NOTHING
	`, storyID, viewer)
	return err
}

func (r *Repository) Delete(ctx context.Context, id, author uuid.UUID) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("delete story: %w", err)
	}
	defer tx.Rollback(ctx)

	var media, music, moment *string
	err = tx.QueryRow(ctx, `
		DELETE FROM stories WHERE id = $1 AND author_id = $2
		RETURNING media_url, music_url, moment_visibility
	`, id, author).Scan(&media, &music, &moment)
	if err != nil {
		return err
	}
	// A moment's media was pinned; a deleted one has nothing left to show.
	for _, url := range []*string{media, music} {
		if moment == nil || url == nil {
			continue
		}
		if err := releaseMomentMedia(ctx, tx, id, *url, author, time.Time{}); err != nil {
			return err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("delete story: %w", err)
	}
	return nil
}

// SetReactions makes emojis the caller's whole set on a story: anything not
// in the list goes, anything new arrives. An empty list clears them.
//
// Rows already there are left alone rather than deleted and reinserted, so
// created_at keeps meaning "when they first left this one" — that is the
// order the reaction is read back in.
func (r *Repository) SetReactions(ctx context.Context, storyID, userID uuid.UUID, emojis []string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `
		DELETE FROM story_reactions
		WHERE story_id = $1 AND user_id = $2 AND emoji <> ALL($3::text[])
	`, storyID, userID, emojis); err != nil {
		return err
	}
	if len(emojis) > 0 {
		if _, err := tx.Exec(ctx, `
			INSERT INTO story_reactions (story_id, user_id, emoji)
			SELECT $1, $2, e FROM unnest($3::text[]) AS e
			ON CONFLICT DO NOTHING
		`, storyID, userID, emojis); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

// uuidStrings is what pgx can put in an array parameter.
//
// pgx has no encode plan for []uuid.UUID — a scalar uuid.UUID is fine, the
// slice is not — so the ids travel as text and the query casts them back to
// uuid[]. The cast is on the parameter, not the column, so the index still
// does the work.
func uuidStrings(ids []uuid.UUID) []string {
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		out = append(out, id.String())
	}
	return out
}

// ReactionsFor counts the reactions on several stories at once, busiest
// emoji first.
//
// Takes a slice rather than one id so the feed costs one query instead of
// one per story: it returns a hundred of them.
func (r *Repository) ReactionsFor(ctx context.Context, storyIDs []uuid.UUID) (map[uuid.UUID][]Reaction, error) {
	out := map[uuid.UUID][]Reaction{}
	if len(storyIDs) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT story_id, emoji, COUNT(*)
		FROM story_reactions
		WHERE story_id = ANY($1::uuid[])
		GROUP BY story_id, emoji
		ORDER BY story_id, COUNT(*) DESC, emoji
	`, uuidStrings(storyIDs))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id uuid.UUID
		var x Reaction
		if err := rows.Scan(&id, &x.Emoji, &x.Count); err != nil {
			return nil, err
		}
		out[id] = append(out[id], x)
	}
	return out, rows.Err()
}

// MyReactionsFor is what one person left on several stories, oldest pick
// first.
func (r *Repository) MyReactionsFor(
	ctx context.Context, storyIDs []uuid.UUID, userID uuid.UUID,
) (map[uuid.UUID][]string, error) {
	out := map[uuid.UUID][]string{}
	if len(storyIDs) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT story_id, emoji
		FROM story_reactions
		WHERE story_id = ANY($1::uuid[]) AND user_id = $2
		ORDER BY story_id, created_at, emoji
	`, uuidStrings(storyIDs), userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id uuid.UUID
		var emoji string
		if err := rows.Scan(&id, &emoji); err != nil {
			return nil, err
		}
		out[id] = append(out[id], emoji)
	}
	return out, rows.Err()
}

// Viewers lists who opened a story, newest first, with the reaction each
// one left.
//
// Reactions are folded in here rather than fetched separately because the
// two are read together every time: a viewer list without reactions is a
// roll call, and the reactions are the part the author actually looks for.
func (r *Repository) Viewers(ctx context.Context, storyID uuid.UUID) ([]Viewer, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id, u.username, COALESCE(u.display_name, ''), COALESCE(u.avatar_uri, ''),
		       v.viewed_at, COALESCE(x.emojis, '{}'::text[]),
		       COALESCE(pv.stickers, '{}'::smallint[]), COALESCE(pv.options, '{}'::smallint[])
		FROM story_views v
		JOIN users u ON u.id = v.viewer_id
		LEFT JOIN LATERAL (
		       SELECT array_agg(sr.emoji ORDER BY sr.created_at, sr.emoji) AS emojis
		       FROM story_reactions sr
		       WHERE sr.story_id = v.story_id AND sr.user_id = v.viewer_id
		) x ON TRUE
		LEFT JOIN LATERAL (
		       SELECT array_agg(p.sticker ORDER BY p.sticker) AS stickers,
		              array_agg(p.option ORDER BY p.sticker) AS options
		       FROM story_poll_votes p
		       WHERE p.story_id = v.story_id AND p.user_id = v.viewer_id
		) pv ON TRUE
		WHERE v.story_id = $1
		ORDER BY v.viewed_at DESC
	`, storyID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Viewer{}
	for rows.Next() {
		var v Viewer
		var stickers, options []int16
		if err := rows.Scan(&v.UserID, &v.Username, &v.DisplayName, &v.AvatarURI,
			&v.ViewedAt, &v.Emojis, &stickers, &options); err != nil {
			return nil, err
		}
		for i := range stickers {
			if i < len(options) {
				v.PollVotes = append(v.PollVotes, StickerVote{Sticker: int(stickers[i]), Option: int(options[i])})
			}
		}
		// Older clients read a single emoji and know nothing of the list.
		if len(v.Emojis) > 0 {
			v.Emoji = v.Emojis[0]
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

// SetPollVote records user's pick on one poll of a story, replacing any
// earlier pick on the same poll.
func (r *Repository) SetPollVote(ctx context.Context, storyID, userID uuid.UUID, sticker, option int) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO story_poll_votes (story_id, user_id, sticker, option)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (story_id, sticker, user_id)
		DO UPDATE SET option = EXCLUDED.option, created_at = NOW()
	`, storyID, userID, sticker, option)
	if err != nil {
		return fmt.Errorf("set poll vote: %w", err)
	}
	return nil
}

// PollCountsFor counts the votes per sticker and option on each story.
func (r *Repository) PollCountsFor(ctx context.Context, storyIDs []uuid.UUID) (map[uuid.UUID]map[int]map[int]int, error) {
	out := map[uuid.UUID]map[int]map[int]int{}
	rows, err := r.db.Query(ctx, `
		SELECT story_id, sticker, option, COUNT(*)
		FROM story_poll_votes
		WHERE story_id = ANY($1::uuid[])
		GROUP BY story_id, sticker, option
	`, uuidStrings(storyIDs))
	if err != nil {
		return nil, fmt.Errorf("poll counts: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var id uuid.UUID
		var sticker, option int16
		var count int
		if err := rows.Scan(&id, &sticker, &option, &count); err != nil {
			return nil, err
		}
		if out[id] == nil {
			out[id] = map[int]map[int]int{}
		}
		if out[id][int(sticker)] == nil {
			out[id][int(sticker)] = map[int]int{}
		}
		out[id][int(sticker)][int(option)] = count
	}
	return out, rows.Err()
}

// MyPollVotesFor is the option userID picked on each poll, by story and
// sticker.
func (r *Repository) MyPollVotesFor(ctx context.Context, storyIDs []uuid.UUID, userID uuid.UUID) (map[uuid.UUID]map[int]int, error) {
	out := map[uuid.UUID]map[int]int{}
	rows, err := r.db.Query(ctx, `
		SELECT story_id, sticker, option
		FROM story_poll_votes
		WHERE story_id = ANY($1::uuid[]) AND user_id = $2
	`, uuidStrings(storyIDs), userID)
	if err != nil {
		return nil, fmt.Errorf("my poll votes: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var id uuid.UUID
		var sticker, option int16
		if err := rows.Scan(&id, &sticker, &option); err != nil {
			return nil, err
		}
		if out[id] == nil {
			out[id] = map[int]int{}
		}
		out[id][int(sticker)] = int(option)
	}
	return out, rows.Err()
}

// MentionTargets is who, of the named usernames, exists and may see the
// story: its audience, its lists and blocks all apply. The author is never
// a target.
func (r *Repository) MentionTargets(ctx context.Context, storyID uuid.UUID, usernames []string) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id
		FROM users u
		JOIN stories s ON s.id = $1
		WHERE lower(u.username) = ANY($2::text[])
		  AND u.id <> s.author_id
		  AND `+storyAudience("u.id")+`
	`, storyID, usernames)
	if err != nil {
		return nil, fmt.Errorf("story mention targets: %w", err)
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

// AddAnswer stores one answer to a question sticker.
func (r *Repository) AddAnswer(ctx context.Context, storyID, userID uuid.UUID, sticker int, body string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO story_question_answers (story_id, user_id, sticker, body)
		VALUES ($1, $2, $3, $4)
	`, storyID, userID, sticker, body)
	if err != nil {
		return fmt.Errorf("add answer: %w", err)
	}
	return nil
}

// Answers lists the answers on a story with who wrote them, newest first.
func (r *Repository) Answers(ctx context.Context, storyID uuid.UUID) ([]Answer, error) {
	rows, err := r.db.Query(ctx, `
		SELECT a.id, a.sticker, a.body, a.created_at,
		       u.id, u.username, COALESCE(u.display_name, ''), COALESCE(u.avatar_uri, '')
		FROM story_question_answers a
		JOIN users u ON u.id = a.user_id
		WHERE a.story_id = $1
		ORDER BY a.created_at DESC, a.id DESC
	`, storyID)
	if err != nil {
		return nil, fmt.Errorf("answers: %w", err)
	}
	defer rows.Close()
	out := []Answer{}
	for rows.Next() {
		var a Answer
		var sticker int16
		if err := rows.Scan(&a.ID, &sticker, &a.Body, &a.CreatedAt,
			&a.UserID, &a.Username, &a.DisplayName, &a.AvatarURI); err != nil {
			return nil, fmt.Errorf("scan answer: %w", err)
		}
		a.Sticker = int(sticker)
		out = append(out, a)
	}
	return out, rows.Err()
}

// SetCommentSettings changes a story's comment policy. Only its author may, and
// an absent field is left as it is. The same "not found" answers for someone
// else's story as for none, so it confirms nothing.
func (r *Repository) SetCommentSettings(ctx context.Context, id, author uuid.UUID, allow, private *bool) error {
	var got uuid.UUID
	return r.db.QueryRow(ctx, `
		UPDATE stories SET
		    allow_comments   = COALESCE($3, allow_comments),
		    comments_private = COALESCE($4, comments_private)
		WHERE id = $1 AND author_id = $2
		RETURNING id
	`, id, author, allow, private).Scan(&got)
}
