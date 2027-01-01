package users

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

type Repository struct {
	db  *pgxpool.Pool
	now func() time.Time
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// WithClock is intended for deterministic integration tests. Production calls
// use PostgreSQL's CURRENT_TIMESTAMP as the session time authority.
func (r *Repository) WithClock(now func() time.Time) *Repository {
	r.now = now
	return r
}

const userColumns = `id, username, display_name,
	COALESCE(bio, '') AS bio,
	COALESCE(avatar_uri, '') AS avatar_uri,
	username_public, created_at, username_pending, email, (email_verified_at IS NOT NULL) AS email_verified,
	last_seen_visibility, photo_visibility, read_receipts, group_add_policy,
	ghost_mode, ghost_mode_started_at, ghost_mode_expires_at,
	ghost_mode_last_activated_at, story_mention_reshare, COALESCE(look, '') AS look, look_turn,
	-- A bot's badge is kept on its bots row; a person's here.
	COALESCE((SELECT b.verification FROM bots b WHERE b.user_id = users.id), users.verification) AS verification`

func scanUser(row pgx.Row) (*User, error) {
	return scanUserAt(row, time.Now().UTC())
}

func scanUserAt(row pgx.Row, now time.Time) (*User, error) {
	var u User
	if err := row.Scan(
		&u.ID, &u.Username, &u.DisplayName,
		&u.Bio, &u.AvatarURI,
		&u.UsernamePublic, &u.CreatedAt, &u.UsernamePending,
		&u.Email, &u.EmailVerified,
		&u.LastSeenVisibility, &u.PhotoVisibility, &u.ReadReceipts, &u.GroupAddPolicy,
		&u.GhostMode, &u.GhostModeStartedAt, &u.GhostModeExpiresAt,
		&u.GhostModeLastActivatedAt, &u.StoryMentionReshare, &u.Look, &u.LookTurn, &u.Verification,
	); err != nil {
		return nil, err
	}
	u.applyGhostModeState(now)
	return &u, nil
}

func (r *Repository) ByID(ctx context.Context, id uuid.UUID) (*User, error) {
	return scanUser(r.db.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE id = $1`, id))
}

func (r *Repository) ByIDAt(ctx context.Context, id uuid.UUID, now time.Time) (*User, error) {
	return scanUserAt(r.db.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE id = $1`, id), now)
}

func (r *Repository) ByUsername(ctx context.Context, username string) (*User, error) {
	return scanUser(r.db.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE username = $1`, strings.ToLower(username)))
}

// IsUsernameTaken returns true if SOMEONE ELSE has that username. Passing
// the caller's own id excludes them so a no-op PATCH doesn't think the
// username is taken by itself.
func (r *Repository) IsUsernameTaken(ctx context.Context, username string, exceptUser uuid.UUID) (bool, error) {
	const q = `SELECT EXISTS (SELECT 1 FROM users WHERE username = $1 AND id <> $2)`
	var taken bool
	if err := r.db.QueryRow(ctx, q, strings.ToLower(username), exceptUser).Scan(&taken); err != nil {
		return false, err
	}
	return taken, nil
}

// Patch applies a partial update; only non-nil fields move. Returns the
// fresh user row after the update.
func (r *Repository) Patch(ctx context.Context, id uuid.UUID, p PatchRequest) (*User, error) {
	setters := []string{}
	args := []any{}
	add := func(col string, v any) {
		args = append(args, v)
		setters = append(setters, fmt.Sprintf("%s = $%d", col, len(args)))
	}
	if p.Username != nil {
		add("username", strings.ToLower(*p.Username))
		// The name that the server made is not one that they chose: an app from before
		// #813 shows it in the field, and may send it back.
		setters = append(setters, fmt.Sprintf("username_pending = (username_pending AND username = $%d::varchar)", len(args)))
	}
	if p.DisplayName != nil {
		add("display_name", *p.DisplayName)
	}
	if p.Bio != nil {
		add("bio", *p.Bio)
	}
	if p.AvatarURI != nil {
		add("avatar_uri", *p.AvatarURI)
	}
	if p.UsernamePublic != nil {
		add("username_public", *p.UsernamePublic)
	}
	if p.LastSeenVisibility != nil {
		add("last_seen_visibility", string(*p.LastSeenVisibility))
	}
	if p.PhotoVisibility != nil {
		add("photo_visibility", string(*p.PhotoVisibility))
	}
	if p.ReadReceipts != nil {
		add("read_receipts", *p.ReadReceipts)
	}
	if p.GroupAddPolicy != nil {
		add("group_add_policy", string(*p.GroupAddPolicy))
	}
	if p.GhostMode != nil {
		add("ghost_mode", *p.GhostMode)
	}
	if p.StoryMentionReshare != nil {
		add("story_mention_reshare", *p.StoryMentionReshare)
	}
	if p.Look != nil {
		var look any
		if *p.Look != "" {
			look = *p.Look
		}
		add("look", look)
		if p.LookTurn != nil {
			add("look_turn", *p.LookTurn)
		} else {
			setters = append(setters, "look_turn = look_turn + 1")
		}
	}
	if len(setters) == 0 {
		return r.ByID(ctx, id)
	}
	setters = append(setters, "updated_at = NOW()")
	args = append(args, id)
	where := fmt.Sprintf("id = $%d", len(args))
	if p.LookTurn != nil {
		args = append(args, *p.LookTurn)
		where += fmt.Sprintf(" AND look_turn < $%d", len(args))
	}
	u, err := scanUser(r.db.QueryRow(ctx, fmt.Sprintf(
		`UPDATE users SET %s WHERE %s RETURNING %s`,
		strings.Join(setters, ", "), where, userColumns,
	), args...))
	if p.LookTurn == nil || !IsNoRows(err) {
		return u, err
	}
	// The account is gone, or another phone took that turn.
	if u, err = r.ByID(ctx, id); err != nil {
		return nil, err
	}
	return nil, &OlderLook{Look: u.Look, Turn: u.LookTurn}
}

// KeepAvatarMedia takes an uploaded photo off the relay deadline, so it stays
// as long as it is someone's avatar. Only the owner's own upload is touched;
// false means media is not one of owner's live uploads.
//
// This writes to a table the media module owns, as stories and posts do for
// the media they keep.
func (r *Repository) KeepAvatarMedia(ctx context.Context, owner, media uuid.UUID) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE media_objects
		SET keep_forever = TRUE, expires_at = NULL, expected_recipients = 0
		WHERE id = $1 AND owner_id = $2 AND purged_at IS NULL
	`, media, owner)
	if err != nil {
		return false, fmt.Errorf("keep avatar media: %w", err)
	}
	return tag.RowsAffected() == 1, nil
}

func (r *Repository) ActivateGhostMode(ctx context.Context, id uuid.UUID) (*User, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var active bool
	var expiresAt, lastActivatedAt *time.Time
	err = tx.QueryRow(ctx, `
		SELECT ghost_mode, ghost_mode_expires_at, ghost_mode_last_activated_at
		FROM users WHERE id = $1 FOR UPDATE
	`, id).Scan(&active, &expiresAt, &lastActivatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	var databaseNow time.Time
	if err := tx.QueryRow(ctx, `SELECT clock_timestamp()`).Scan(&databaseNow); err != nil {
		return nil, err
	}
	now := databaseNow.UTC()
	if r.now != nil {
		now = r.now().UTC()
	}
	if active && expiresAt != nil && now.Before(expiresAt.UTC()) {
		return nil, ErrGhostAlreadyActive
	}
	if lastActivatedAt != nil && sameUTCDate(lastActivatedAt.UTC(), now) {
		return nil, ErrGhostDailyLimit
	}

	startedAt := now
	expires := startedAt.Add(GhostModeDuration)
	expiresAt = &expires
	if _, err := tx.Exec(ctx, `
		UPDATE users
		SET ghost_mode = TRUE,
		    ghost_mode_started_at = $2,
		    ghost_mode_expires_at = $3,
		    ghost_mode_last_activated_at = $2,
		    updated_at = NOW()
		WHERE id = $1
	`, id, startedAt, expiresAt); err != nil {
		return nil, err
	}
	u, err := scanUserAt(tx.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE id = $1`, id), now)
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return u, nil
}

func (r *Repository) DeactivateGhostMode(ctx context.Context, id uuid.UUID) (*User, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var lockedID uuid.UUID
	if err := tx.QueryRow(ctx, `SELECT id FROM users WHERE id = $1 FOR UPDATE`, id).Scan(&lockedID); errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	} else if err != nil {
		return nil, err
	}
	var now time.Time
	if err := tx.QueryRow(ctx, `SELECT clock_timestamp()`).Scan(&now); err != nil {
		return nil, err
	}
	now = now.UTC()
	if r.now != nil {
		now = r.now().UTC()
	}
	if _, err := tx.Exec(ctx, `
		UPDATE users
		SET ghost_mode = FALSE,
		    ghost_mode_started_at = NULL,
		    ghost_mode_expires_at = NULL,
		    updated_at = NOW()
		WHERE id = $1
	`, id); err != nil {
		return nil, err
	}
	u, err := scanUserAt(tx.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE id = $1`, id), now)
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return u, nil
}

func sameUTCDate(a, b time.Time) bool {
	a, b = a.UTC(), b.UTC()
	return a.Year() == b.Year() && a.YearDay() == b.YearDay()
}

// Search finds users whose username or display_name matches the query.
// Only returns users with username_public = true. Limited to 20 results.
func (r *Repository) Search(ctx context.Context, query string, callerID uuid.UUID) ([]User, error) {
	const q = `
		SELECT ` + userColumns + `
		FROM users
		WHERE (username ILIKE '%' || $1 || '%' OR display_name ILIKE '%' || $1 || '%')
		  AND id <> $2
		  AND username_public = TRUE
		  AND contacts_visible = TRUE
		ORDER BY
			CASE WHEN username ILIKE $1 || '%' THEN 0
			     WHEN display_name ILIKE $1 || '%' THEN 1
			     ELSE 2
			END,
			display_name ASC
		LIMIT 20
	`
	rows, err := r.db.Query(ctx, q, query, callerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []User
	for rows.Next() {
		u, err := scanUser(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *u)
	}
	return out, rows.Err()
}

// IsNoRows mirrors the helper in auth — keeps the pgx import out of callers.
func IsNoRows(err error) bool { return err != nil && errors.Is(err, pgx.ErrNoRows) }

// Delete removes an account and everything that hangs off it.
//
// Immediate and irreversible, with no grace period: a "deleted" account that
// quietly still exists is a lie told to someone who asked to be gone. Every
// table that references users cascades, so this one statement takes the
// messages, keys, memberships, stories and devices with it.
func (r *Repository) Delete(ctx context.Context, id uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// SharesAnyChat reports whether two people are in a chat together, active or
// still asked for, with no block either way. It is the rule by which the keys
// of a private name are handed out (keys.Repository.SharesChat): whoever may
// write to them may also see who they are.
func (r *Repository) SharesAnyChat(ctx context.Context, a, b uuid.UUID) (bool, error) {
	var knows bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM chat_participants pa
			JOIN chat_participants pb ON pb.chat_id = pa.chat_id
			JOIN chats c ON c.id = pa.chat_id
			WHERE pa.user_id = $1 AND pb.user_id = $2 AND c.status IN ('active', 'pending')
		) AND NOT EXISTS (
			SELECT 1 FROM blocks
			WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)
		)
	`, a, b).Scan(&knows)
	return knows, err
}

// SharedChatIDs narrows a set of user ids to those the viewer has a chat
// with — the closest thing this app has to a contact list.
//
// One query for the whole set, not one per result: a search returns twenty
// rows and this decides whether each may show a photo, which is exactly the
// shape that turns into twenty round trips if written the obvious way.
func (r *Repository) SharedChatIDs(
	ctx context.Context,
	viewerID uuid.UUID,
	candidates []uuid.UUID,
) (map[uuid.UUID]bool, error) {
	shared := make(map[uuid.UUID]bool, len(candidates))
	if len(candidates) == 0 {
		return shared, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT u.id FROM users u
		WHERE u.id = ANY($2) AND `+contacts.SharesActiveChat("u.id", "$1"), viewerID, candidates)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		shared[id] = true
	}
	return shared, rows.Err()
}
