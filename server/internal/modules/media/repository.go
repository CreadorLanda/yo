package media

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

var ErrMediaNotFound = errors.New("media_not_found")
var ErrMediaNotOwner = errors.New("media_not_owner")

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// UpdateSize records the size after the file was rewritten in place.
func (r *Repository) UpdateSize(ctx context.Context, id uuid.UUID, size int64) error {
	_, err := r.db.Exec(ctx, `UPDATE media_objects SET size_bytes = $2 WHERE id = $1`, id, size)
	return err
}

func (r *Repository) Insert(
	ctx context.Context,
	ownerID uuid.UUID,
	kind Kind,
	mime string,
	size int64,
	path string,
	name string,
	width, height, durationMs *int,
) (objectRow, error) {
	const q = `
		INSERT INTO media_objects (
			owner_id, kind, mime_type, size_bytes, width, height, duration_ms,
			original_name, storage_path
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
		RETURNING id, owner_id, kind, mime_type, size_bytes, width, height,
		          duration_ms, original_name, storage_path, created_at
	`
	var namePtr *string
	if name != "" {
		namePtr = &name
	}
	var row objectRow
	err := r.db.QueryRow(ctx, q,
		ownerID, string(kind), mime, size, width, height, durationMs, namePtr, path,
	).Scan(
		&row.ID, &row.OwnerID, &row.Kind, &row.MimeType, &row.SizeBytes,
		&row.Width, &row.Height, &row.DurationMs, &row.OriginalName,
		&row.StoragePath, &row.CreatedAt,
	)
	return row, err
}

func (r *Repository) Get(ctx context.Context, id uuid.UUID) (objectRow, error) {
	const q = `
		SELECT id, owner_id, kind, mime_type, size_bytes, width, height,
		       duration_ms, original_name, storage_path, created_at
		FROM media_objects WHERE id = $1
	`
	var row objectRow
	err := r.db.QueryRow(ctx, q, id).Scan(
		&row.ID, &row.OwnerID, &row.Kind, &row.MimeType, &row.SizeBytes,
		&row.Width, &row.Height, &row.DurationMs, &row.OriginalName,
		&row.StoragePath, &row.CreatedAt,
	)
	return row, err
}

// IsLive reports whether the bytes are still served: not swept, not past
// their deadline.
func (r *Repository) IsLive(ctx context.Context, id uuid.UUID) (bool, error) {
	var live bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM media_objects
			WHERE id = $1 AND purged_at IS NULL
			  AND (expires_at IS NULL OR expires_at > NOW())
		)
	`, id).Scan(&live)
	return live, err
}

// CanRead checks every currently supported media audience. Chat grants point
// at messages rather than users so membership, history cutoffs, deletion and
// disappearing-message expiry are evaluated live on every request.
func (r *Repository) CanRead(ctx context.Context, id, userID uuid.UUID) (bool, error) {
	q := `
		SELECT EXISTS (
			SELECT 1 FROM media_objects m
			WHERE m.id = $1
			  AND m.purged_at IS NULL
			  AND (m.expires_at IS NULL OR m.expires_at > NOW())
			  AND (
			    m.owner_id = $2
			    -- The cover of a live that is still running. Knowing the UUID is
			    -- not permission: the same mayWatch rules as joining apply, and
			    -- the cover closes when the live ends.
			    OR EXISTS (
			      SELECT 1 FROM lives lv
			      WHERE lv.cover_media_id = m.id AND lv.ended_at IS NULL
			        AND (
			          lv.host_id = $2
			          OR EXISTS (
			            SELECT 1 FROM live_members lm
			            WHERE lm.live_id = lv.id AND lm.user_id = $2 AND lm.cohost
			          )
			          OR (
			            NOT EXISTS (SELECT 1 FROM live_bans lb WHERE lb.live_id = lv.id AND lb.user_id = $2)
			            AND (
			              EXISTS (
			                SELECT 1 FROM live_members lm
			                WHERE lm.live_id = lv.id AND lm.user_id = $2
			                  AND (lm.moderator OR lm.allowed OR lm.stage IS NOT NULL)
			              )
			              OR (
			                lv.chat_id IS NOT NULL AND EXISTS (
			                  SELECT 1 FROM chat_participants cp
			                  WHERE cp.chat_id = lv.chat_id AND cp.user_id = $2
			                    AND cp.role IN ('admin', 'moderator')
			                )
			              )
			              OR (
			                lv.channel_id IS NOT NULL AND EXISTS (
			                  SELECT 1 FROM channels ch
			                  WHERE ch.id = lv.channel_id
			                    AND (
			                      ch.owner_id = $2
			                      OR EXISTS (
			                        SELECT 1 FROM channel_members cm
			                        WHERE cm.channel_id = ch.id AND cm.user_id = $2
			                          AND cm.role IN ('owner', 'admin')
			                      )
			                    )
			                )
			              )
			              OR lv.audience = 'public'
			              OR (
			                lv.audience = 'contacts' AND EXISTS (
			                  SELECT 1
			                  FROM chats dc
			                  JOIN chat_participants viewer_cp
			                    ON viewer_cp.chat_id = dc.id AND viewer_cp.user_id = $2
			                  JOIN chat_participants host_cp
			                    ON host_cp.chat_id = dc.id AND host_cp.user_id <> $2
			                  WHERE dc.type = 'direct' AND dc.status = 'active'
			                    AND (
			                      host_cp.user_id = lv.host_id
			                      OR EXISTS (
			                        SELECT 1 FROM live_members hm
			                        WHERE hm.live_id = lv.id AND hm.user_id = host_cp.user_id AND hm.cohost
			                      )
			                    )
			                )
			              )
			              OR (
			                lv.audience = 'place' AND (
			                  (
			                    lv.chat_id IS NOT NULL AND EXISTS (
			                      SELECT 1 FROM chat_participants cp
			                      WHERE cp.chat_id = lv.chat_id AND cp.user_id = $2
			                    )
			                  )
			                  OR (
			                    lv.channel_id IS NOT NULL AND EXISTS (
			                      SELECT 1 FROM channels ch
			                      WHERE ch.id = lv.channel_id
			                        AND (
			                          ch.visibility = 'public'
			                          OR ch.owner_id = $2
			                          OR EXISTS (
			                            SELECT 1 FROM channel_members cm
			                            WHERE cm.channel_id = ch.id AND cm.user_id = $2
			                          )
			                        )
			                    )
			                  )
			                )
			              )
			            )
			          )
			        )
			    )
			    -- The picture that a creator goes by, which is on everything they
			    -- made (#753). It is chosen for that, and is not the one of the account.
			    OR EXISTS (SELECT 1 FROM creators cr WHERE cr.avatar_id = m.id AND cr.closed_at IS NULL)
			    OR EXISTS (
			      SELECT 1
			      FROM chat_media_access a
			      JOIN messages msg ON msg.id = a.message_id
			      JOIN chat_participants cp ON cp.chat_id = msg.chat_id AND cp.user_id = $2
			      WHERE a.media_id = m.id
			        AND msg.deleted_at IS NULL
			        AND (msg.expires_at IS NULL OR msg.expires_at > NOW())
			        AND (cp.history_from IS NULL OR msg.created_at >= cp.history_from)
			        -- A limited-view message (view once, #498): the file stays
			        -- closed until this person has opened it. After the last
			        -- allowed open it stays readable for two minutes, because
			        -- the app opens the message and then fetches the file; a
			        -- download that never recorded an open is refused.
			        AND (
			          msg.view_limit IS NULL
			          OR EXISTS (
			            SELECT 1 FROM message_views mv
			            WHERE mv.message_id = msg.id AND mv.user_id = $2
			              AND (
			                mv.views < msg.view_limit
			                OR mv.last_at >= NOW() - interval '2 minutes'
			              )
			          )
			        )
			    )
			    OR EXISTS (
			      SELECT 1 FROM stories s
			      WHERE (
			        -- The story's own audience, live or kept as a moment.
			        (
			          s.author_id = $2
			          OR (
			          -- A reshare of a mention (#655): never to anyone the
			          -- original's author blocked, was blocked by or hid the
			          -- original from, and always to that author. The same
			          -- rules as the stories module's reshareAllowed and
			          -- reshareOrigin.
			          (s.reshared_author_id IS NULL OR (
			            NOT EXISTS (
			              SELECT 1 FROM blocks b
			              WHERE (b.blocker_id = $2 AND b.blocked_id = s.reshared_author_id)
			                 OR (b.blocker_id = s.reshared_author_id AND b.blocked_id = $2)
			            )
			            AND NOT EXISTS (
			              SELECT 1 FROM story_reshare_hidden rh
			              WHERE rh.story_id = s.id AND rh.user_id = $2
			            )
			          ))
			          AND (
			          (s.reshared_author_id = $2 AND NOT EXISTS (
			            SELECT 1 FROM blocks b
			            WHERE (b.blocker_id = $2 AND b.blocked_id = s.author_id)
			               OR (b.blocker_id = s.author_id AND b.blocked_id = $2)
			          ))
			          OR (
			          -- Inside a collaborative story, nobody watches what a
			          -- person they blocked added, and its members watch all of
			          -- it. The same rules as the stories module.
			          (s.collab_id IS NULL OR NOT EXISTS (
			            SELECT 1 FROM blocks b
			            WHERE (b.blocker_id = $2 AND b.blocked_id = s.author_id)
			               OR (b.blocker_id = s.author_id AND b.blocked_id = $2)
			          ))
			          AND (
			          (s.collab_id IS NOT NULL AND EXISTS (
			            SELECT 1 FROM story_collab_members cm
			            WHERE cm.collab_id = s.collab_id AND cm.user_id = $2
			          ))
			          OR (
			          -- "Hide from" holds for every audience. The same rules
			          -- as the stories module's storyAudience.
			          NOT EXISTS (
			            SELECT 1 FROM story_audience hd
			            WHERE hd.story_id = s.id AND hd.user_id = $2 AND hd.rule = 'hide'
			          )
			          AND (
			          s.visibility = 'public'
			          OR (
			            s.visibility = 'custom'
			            AND EXISTS (
			              SELECT 1 FROM story_audience al
			              WHERE al.story_id = s.id AND al.user_id = $2 AND al.rule = 'allow'
			            )
			            AND NOT EXISTS (
			              SELECT 1 FROM blocks b
			              WHERE (b.blocker_id = COALESCE(s.audience_owner_id, s.author_id) AND b.blocked_id = $2)
			                 OR (b.blocker_id = $2 AND b.blocked_id = COALESCE(s.audience_owner_id, s.author_id))
			            )
			          )
			          OR (
			            s.visibility = 'contacts'
			            AND EXISTS (
			              SELECT 1
			              FROM chats c
			              JOIN chat_participants author_cp
			                ON author_cp.chat_id = c.id AND author_cp.user_id = COALESCE(s.audience_owner_id, s.author_id)
			              JOIN chat_participants viewer_cp
			                ON viewer_cp.chat_id = c.id AND viewer_cp.user_id = $2
			              WHERE c.type = 'direct'
			                AND c.status = 'active'
			                AND NOT EXISTS (
			                  SELECT 1 FROM blocks b
			                  WHERE (b.blocker_id = COALESCE(s.audience_owner_id, s.author_id) AND b.blocked_id = $2)
			                     OR (b.blocker_id = $2 AND b.blocked_id = COALESCE(s.audience_owner_id, s.author_id))
			                )
			            )
			          )
			          OR (
			            s.visibility = 'close'
			            AND EXISTS (
			              SELECT 1 FROM close_friends cf
			              WHERE cf.owner_id = COALESCE(s.audience_owner_id, s.author_id) AND cf.friend_id = $2
			            )
			            AND NOT EXISTS (
			              SELECT 1 FROM blocks b
			              WHERE (b.blocker_id = COALESCE(s.audience_owner_id, s.author_id) AND b.blocked_id = $2)
			                 OR (b.blocker_id = $2 AND b.blocked_id = COALESCE(s.audience_owner_id, s.author_id))
			            )
			          )
			          ))
			          )
			          )
			          )
			          )
			        )
			        -- And still live, or a moment: kept on the author's profile
			        -- at any age, for whom the author chose there among that
			        -- audience. The same rule as the stories module's
			        -- momentAudience.
			        AND (s.expires_at > NOW() OR (
			          s.moment_visibility IS NOT NULL
			          AND (
			            s.author_id = $2
			            OR (
			              NOT EXISTS (
			                SELECT 1 FROM blocks b
			                WHERE (b.blocker_id = s.author_id AND b.blocked_id = $2)
			                   OR (b.blocker_id = $2 AND b.blocked_id = s.author_id)
			              )
			              AND NOT EXISTS (
			                SELECT 1 FROM story_audience hd
			                WHERE hd.story_id = s.id AND hd.user_id = $2 AND hd.rule = 'hide'
			              )
			              AND (
			                s.moment_visibility = 'public'
			                OR (
			                  s.moment_visibility = 'contacts'
			                  AND EXISTS (
			                    SELECT 1
			                    FROM chats c
			                    JOIN chat_participants author_cp
			                      ON author_cp.chat_id = c.id AND author_cp.user_id = s.author_id
			                    JOIN chat_participants viewer_cp
			                      ON viewer_cp.chat_id = c.id AND viewer_cp.user_id = $2
			                    WHERE c.type = 'direct' AND c.status = 'active'
			                  )
			                )
			              )
			            )
			          )
			        ))
			      )
			        -- The story's picture or video, or the track played under it.
			        AND (
			          split_part(regexp_replace(s.media_url, '^https?://[^/]+', ''), '?', 1)
			            IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			          OR split_part(regexp_replace(s.music_url, '^https?://[^/]+', ''), '?', 1)
			            IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			        )
			    )
			    OR EXISTS (
			      -- Profile posts and reels. The same audience rule as the
			      -- posts module's own queries: the two must agree, or a post
			      -- shows up whose pictures will not load (or the reverse).
			      SELECT 1 FROM post_media pm
			      JOIN posts p ON p.id = pm.post_id
			      WHERE pm.media_id = m.id
			        AND (
			          p.author_id = $2
			          OR (
			            NOT EXISTS (
			              SELECT 1 FROM blocks b
			              WHERE (b.blocker_id = $2 AND b.blocked_id = p.author_id)
			                 OR (b.blocker_id = p.author_id AND b.blocked_id = $2)
			            )
			            AND (
			              p.visibility = 'public'
			              OR (
			                p.visibility = 'contacts'
			                AND EXISTS (
			                  SELECT 1
			                  FROM chats c
			                  JOIN chat_participants author_cp
			                    ON author_cp.chat_id = c.id AND author_cp.user_id = p.author_id
			                  JOIN chat_participants viewer_cp
			                    ON viewer_cp.chat_id = c.id AND viewer_cp.user_id = $2
			                  WHERE c.type = 'direct' AND c.status = 'active'
			                )
			              )
			            )
			          )
			        )
			    )
			    OR EXISTS (
			      SELECT 1 FROM channels c
			      WHERE (c.visibility = 'public' OR EXISTS (
			        SELECT 1 FROM channel_members cm WHERE cm.channel_id = c.id AND cm.user_id = $2
			      ))
			      AND (
			        split_part(regexp_replace(c.avatar_url, '^https?://[^/]+', ''), '?', 1)
			          IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			        OR split_part(regexp_replace(c.cover_url, '^https?://[^/]+', ''), '?', 1)
			          IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			        OR EXISTS (
			          -- A post's picture, or the one on its link card.
			          SELECT 1 FROM channel_posts p
			          WHERE p.channel_id = c.id
			            AND (
			              split_part(regexp_replace(p.media_url, '^https?://[^/]+', ''), '?', 1)
			                IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			              OR p.link_preview->>'image'
			                IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			            )
			        )
			      )
			    )
			    OR EXISTS (
			      -- A group's photo: for its members, and for someone who has
			      -- proved they hold a live invite. An active invite alone is
			      -- not enough: a stranger who never saw the code must not
			      -- read the picture. $3 is the invite code on this request,
			      -- or empty; previewing GET /group-invites/:code records a
			      -- grant so the app can still fetch the file by id.
			      SELECT 1 FROM chats c
			      WHERE c.type = 'group'
			        AND split_part(regexp_replace(c.avatar_url, '^https?://[^/]+', ''), '?', 1)
			            IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			        AND (
			          EXISTS (SELECT 1 FROM chat_participants cp WHERE cp.chat_id = c.id AND cp.user_id = $2)
			          OR (
			            $3 <> '' AND EXISTS (
			              SELECT 1 FROM group_invites gi
			              JOIN chat_participants maker
			                ON maker.chat_id = gi.chat_id AND maker.user_id = gi.created_by AND maker.role = 'admin'
			              WHERE gi.chat_id = c.id AND gi.code = $3
			                AND gi.revoked_at IS NULL
			                AND (gi.expires_at IS NULL OR gi.expires_at > NOW())
			            )
			          )
			          OR EXISTS (
			            SELECT 1 FROM group_invite_avatar_grants g
			            JOIN group_invites gi ON gi.code = g.invite_code AND gi.chat_id = g.chat_id
			            JOIN chat_participants maker
			              ON maker.chat_id = gi.chat_id AND maker.user_id = gi.created_by AND maker.role = 'admin'
			            WHERE g.chat_id = c.id AND g.user_id = $2
			              AND gi.revoked_at IS NULL
			              AND (gi.expires_at IS NULL OR gi.expires_at > NOW())
			          )
			        )
			    )
			    OR EXISTS (
			      SELECT 1 FROM users u
			      WHERE split_part(regexp_replace(u.avatar_uri, '^https?://[^/]+', ''), '?', 1)
			              IN ('/api/media/' || $1::text, '/api/media/' || $1::text || '/file')
			        AND (
			          /*PHOTO*/
			        )
			    )
			    OR EXISTS (
			      SELECT 1 FROM sticker_packs p WHERE p.tray_media_id = m.id AND p.owner_id = $2
			    )
			  )
		)
	`
	// The photo rule is shared with every screen that returns an avatar (#626).
	q = strings.Replace(q, "/*PHOTO*/", contacts.CanSeePhoto("u", "$2"), 1)
	var allowed bool
	err := r.db.QueryRow(ctx, q, id, userID, inviteFrom(ctx)).Scan(&allowed)
	return allowed, err
}

func (r *Repository) Delete(ctx context.Context, id, ownerID uuid.UUID) (objectRow, error) {
	const q = `
		DELETE FROM media_objects
		WHERE id = $1 AND owner_id = $2
		RETURNING id, owner_id, kind, mime_type, size_bytes, width, height,
		          duration_ms, original_name, storage_path, created_at
	`
	var row objectRow
	err := r.db.QueryRow(ctx, q, id, ownerID).Scan(
		&row.ID, &row.OwnerID, &row.Kind, &row.MimeType, &row.SizeBytes,
		&row.Width, &row.Height, &row.DurationMs, &row.OriginalName,
		&row.StoragePath, &row.CreatedAt,
	)
	if err != nil {
		return row, err
	}
	return row, nil
}

func IsNoRows(err error) bool {
	return err != nil && err == pgx.ErrNoRows
}

// ── Retention ───────────────────────────────────────────────────────────────

// SetExpiry stamps the deadline and how many recipients must fetch the blob
// before it can be removed early.
func (r *Repository) SetExpiry(ctx context.Context, id uuid.UUID, expiresAt time.Time, recipients int) error {
	_, err := r.db.Exec(ctx, `
		UPDATE media_objects
		SET expires_at = $2, expected_recipients = $3
		WHERE id = $1
	`, id, expiresAt, recipients)
	return err
}

// Renew moves the deadline of the live files among ids to expiresAt. A later
// deadline, a file kept for good and one already gone stay as they are.
func (r *Repository) Renew(ctx context.Context, ids []uuid.UUID, expiresAt time.Time) error {
	text := make([]string, len(ids))
	for i, id := range ids {
		text[i] = id.String()
	}
	_, err := r.db.Exec(ctx, `
		UPDATE media_objects
		SET expires_at = $2
		WHERE id = ANY($1::uuid[]) AND purged_at IS NULL AND NOT keep_forever
		  AND expires_at < $2
	`, text, expiresAt)
	return err
}

// MarkFetched records that a recipient downloaded the bytes. Re-fetching is
// idempotent so a retry does not skew the count.
func (r *Repository) MarkFetched(ctx context.Context, id, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO media_fetches (media_id, user_id) VALUES ($1, $2)
		ON CONFLICT (media_id, user_id) DO NOTHING
	`, id, userID)
	return err
}

// SetKeepForever exempts a blob from the sweep (server backup enabled).
func (r *Repository) SetKeepForever(ctx context.Context, id uuid.UUID, keep bool) error {
	_, err := r.db.Exec(ctx, `UPDATE media_objects SET keep_forever = $2 WHERE id = $1`, id, keep)
	return err
}

// purgeCandidate is a row whose bytes are due for deletion.
type purgeCandidate struct {
	ID          uuid.UUID
	StoragePath string
}

// DuePurge lists blobs that are past their deadline, or that every expected
// recipient has already fetched. Rows already purged and rows the uploader
// keeps are skipped.
func (r *Repository) DuePurge(ctx context.Context, limit int) ([]purgeCandidate, error) {
	const q = `
		SELECT m.id, m.storage_path
		FROM media_objects m
		WHERE m.purged_at IS NULL
		  AND NOT m.keep_forever
		  AND (
		        (m.expires_at IS NOT NULL AND m.expires_at <= NOW())
		     OR (
		          m.expected_recipients > 0
		          AND (SELECT COUNT(*) FROM media_fetches f
		               WHERE f.media_id = m.id AND f.user_id <> m.owner_id)
		              >= m.expected_recipients
		        )
		      )
		  AND NOT EXISTS (
		      SELECT 1 FROM stickers s WHERE s.media_id = m.id
		  )
		  AND NOT EXISTS (
		      SELECT 1 FROM sticker_packs p WHERE p.tray_media_id = m.id
		  )
		ORDER BY m.created_at
		LIMIT $1
	`
	rows, err := r.db.Query(ctx, q, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []purgeCandidate
	for rows.Next() {
		var c purgeCandidate
		if err := rows.Scan(&c.ID, &c.StoragePath); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// MarkPurged leaves the row as a tombstone so the message can still show
// "media expired" instead of a broken reference.
func (r *Repository) MarkPurged(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx,
		`UPDATE media_objects SET purged_at = NOW() WHERE id = $1`, id)
	return err
}
