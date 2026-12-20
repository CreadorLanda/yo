package stories

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// collabRow is a collaborative story as stored.
type collabRow struct {
	ID         uuid.UUID
	OwnerID    uuid.UUID
	Title      string
	Visibility Visibility
	ExpiresAt  time.Time
	CreatedAt  time.Time
}

// collabRef is what a contribution needs to know about the collab it joins.
type collabRef struct {
	ID    uuid.UUID
	Owner uuid.UUID
}

func (r *Repository) InsertCollab(
	ctx context.Context, owner uuid.UUID, title string, vis Visibility, expires time.Time, members []uuid.UUID,
) (uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, fmt.Errorf("insert collab: %w", err)
	}
	defer tx.Rollback(ctx)

	var id uuid.UUID
	if err := tx.QueryRow(ctx, `
		INSERT INTO story_collabs (owner_id, title, visibility, expires_at)
		VALUES ($1, $2, $3, $4) RETURNING id
	`, owner, title, string(vis), expires).Scan(&id); err != nil {
		return uuid.Nil, fmt.Errorf("insert collab: %w", err)
	}
	// The owner first, so their name leads the list of contributors. The
	// owner is in from the start; everyone else is invited and waits until
	// they accept.
	all := append([]uuid.UUID{owner}, members...)
	for i, m := range all {
		if _, err := tx.Exec(ctx, `
			INSERT INTO story_collab_members (collab_id, user_id, added_at, accepted_at)
			VALUES ($1, $2, NOW() + ($3 || ' milliseconds')::interval,
			        CASE WHEN $4 THEN NOW() END)
		`, id, m, fmt.Sprint(i), i == 0); err != nil {
			return uuid.Nil, fmt.Errorf("insert collab member: %w", err)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, fmt.Errorf("insert collab: %w", err)
	}
	return id, nil
}

// LiveCollab returns a collab that has not ended, or pgx.ErrNoRows.
func (r *Repository) LiveCollab(ctx context.Context, id uuid.UUID) (collabRow, error) {
	var c collabRow
	var vis string
	err := r.db.QueryRow(ctx, `
		SELECT id, owner_id, title, visibility, expires_at, created_at
		FROM story_collabs WHERE id = $1 AND expires_at > NOW()
	`, id).Scan(&c.ID, &c.OwnerID, &c.Title, &vis, &c.ExpiresAt, &c.CreatedAt)
	c.Visibility = Visibility(vis)
	return c, err
}

// IsCollabMember is true when user is on the collab's list in any way,
// invited or in. It tells "not yours" from "not found"; it does not let anyone
// add to the story, which takes IsActiveCollabMember.
func (r *Repository) IsCollabMember(ctx context.Context, collab, user uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM story_collab_members WHERE collab_id = $1 AND user_id = $2)
	`, collab, user).Scan(&ok)
	return ok, err
}

// IsActiveCollabMember is true when user may add to the collab: they
// accepted, and no block stands between them and its owner.
func (r *Repository) IsActiveCollabMember(ctx context.Context, collab, owner, user uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `SELECT `+activeCollabMember("$1", "$2", "$3"), collab, owner, user).Scan(&ok)
	return ok, err
}

// activeCollabMember is the SQL for "user is in collab": they accepted their
// place, and neither they nor owner have blocked the other since. A block
// after joining ends what membership gave: adding to the story and watching
// all of it. Each argument is a placeholder or a column.
func activeCollabMember(collab, owner, user string) string {
	return `(EXISTS (
		    SELECT 1 FROM story_collab_members am
		    WHERE am.collab_id = ` + collab + ` AND am.user_id = ` + user + `
		      AND am.accepted_at IS NOT NULL
		  ) AND NOT EXISTS (
		    SELECT 1 FROM blocks ab
		    WHERE (ab.blocker_id = ` + owner + ` AND ab.blocked_id = ` + user + `)
		       OR (ab.blocker_id = ` + user + ` AND ab.blocked_id = ` + owner + `)
		  ))`
}

// notBlockedWithOwner is the SQL for "no block either way between user and
// the collab's owner", with c the story_collabs row.
func notBlockedWithOwner(user string) string {
	return `NOT EXISTS (
		    SELECT 1 FROM blocks ob
		    WHERE (ob.blocker_id = c.owner_id AND ob.blocked_id = ` + user + `)
		       OR (ob.blocker_id = ` + user + ` AND ob.blocked_id = c.owner_id)
		  )`
}

// ContactsAmong is who, of ids, is a contact of owner: an active direct chat
// and no block either way. Collaborators are chosen from these.
func (r *Repository) ContactsAmong(ctx context.Context, owner uuid.UUID, ids []uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id
		FROM users u
		WHERE u.id = ANY($2::uuid[])
		  AND EXISTS (
		    SELECT 1
		    FROM chat_participants mine
		    JOIN chat_participants theirs ON theirs.chat_id = mine.chat_id
		    JOIN chats c ON c.id = mine.chat_id AND c.type = 'direct'
		    WHERE c.status = 'active' AND mine.user_id = $1 AND theirs.user_id = u.id
		  )
		  AND NOT EXISTS (
		    SELECT 1 FROM blocks b
		    WHERE (b.blocker_id = $1 AND b.blocked_id = u.id)
		       OR (b.blocker_id = u.id AND b.blocked_id = $1)
		  )
	`, owner, uuidStrings(ids))
	if err != nil {
		return nil, fmt.Errorf("collab contacts: %w", err)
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

// AddCollabMembers invites people and returns those who were not already on
// the list. Someone already invited or in is left as they are and does not
// count again. The whole list, invites included, stays within max: the count
// and the insert happen in one transaction that holds the collab's row, so two
// invites at once wait for each other instead of both passing the check.
func (r *Repository) AddCollabMembers(ctx context.Context, collab uuid.UUID, ids []uuid.UUID, max int) ([]uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("add collab members: %w", err)
	}
	defer tx.Rollback(ctx)

	// The lock comes first, in a statement of its own: under read committed
	// each statement sees what was committed before it began, so the count
	// below, run once the lock is ours, sees every invite that got there
	// first.
	var locked uuid.UUID
	err = tx.QueryRow(ctx, `SELECT id FROM story_collabs WHERE id = $1 FOR UPDATE`, collab).Scan(&locked)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCollabNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("lock collab: %w", err)
	}
	var have, fresh int
	if err := tx.QueryRow(ctx, `
		SELECT
		  (SELECT COUNT(*) FROM story_collab_members m WHERE m.collab_id = $1),
		  (SELECT COUNT(*) FROM unnest($2::uuid[]) AS u
		   WHERE NOT EXISTS (
		     SELECT 1 FROM story_collab_members m WHERE m.collab_id = $1 AND m.user_id = u
		   ))
	`, collab, uuidStrings(ids)).Scan(&have, &fresh); err != nil {
		return nil, fmt.Errorf("count collab members: %w", err)
	}
	if have+fresh > max {
		return nil, ErrInvalidCollab
	}

	rows, err := tx.Query(ctx, `
		INSERT INTO story_collab_members (collab_id, user_id)
		SELECT $1, u FROM unnest($2::uuid[]) AS u
		ON CONFLICT DO NOTHING
		RETURNING user_id
	`, collab, uuidStrings(ids))
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return nil, ErrInvalidCollab
		}
		return nil, fmt.Errorf("add collab members: %w", err)
	}
	var out []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, err
		}
		out = append(out, id)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("add collab members: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("add collab members: %w", err)
	}
	return out, nil
}

// AcceptCollabInvite marks user's invite accepted. Accepting twice is
// harmless. pgx.ErrNoRows when there is no invite, or a block now stands
// between user and the owner.
func (r *Repository) AcceptCollabInvite(ctx context.Context, collab, user uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE story_collab_members m
		SET accepted_at = COALESCE(m.accepted_at, NOW())
		FROM story_collabs c
		WHERE m.collab_id = $1 AND m.user_id = $2 AND c.id = m.collab_id
		  AND c.expires_at > NOW()
		  AND `+notBlockedWithOwner("$2")+`
	`, collab, user)
	if err != nil {
		return fmt.Errorf("accept collab invite: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// RemoveCollabMember takes someone off the collab. With dropStories what
// they added goes too; without, it stays for whoever they wrote it for.
func (r *Repository) RemoveCollabMember(ctx context.Context, collab, user uuid.UUID, dropStories bool) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("remove collab member: %w", err)
	}
	defer tx.Rollback(ctx)
	if dropStories {
		if _, err := tx.Exec(ctx, `DELETE FROM stories WHERE collab_id = $1 AND author_id = $2`, collab, user); err != nil {
			return fmt.Errorf("remove collab stories: %w", err)
		}
	}
	tag, err := tx.Exec(ctx, `DELETE FROM story_collab_members WHERE collab_id = $1 AND user_id = $2`, collab, user)
	if err != nil {
		return fmt.Errorf("remove collab member: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return tx.Commit(ctx)
}

// DeleteCollab ends a collab and everything added to it. Owner only.
func (r *Repository) DeleteCollab(ctx context.Context, id, owner uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM story_collabs WHERE id = $1 AND owner_id = $2`, id, owner)
	if err != nil {
		return fmt.Errorf("delete collab: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// CollabsFor reads several collabs with their contributors, in the order
// they were added, and how many live stories each added, as viewer may see
// them. Two kinds of people are left off the list:
//
//   - anyone viewer blocked or who blocked viewer: their parts are already
//     kept from viewer, and their name and photo must be too;
//   - anyone still deciding on an invite, except for the owner, who sees
//     them marked pending, and the invited person themselves. Being asked is
//     not joining, so the audience is not told about it.
//
// The viewer is always on their own list.
func (r *Repository) CollabsFor(ctx context.Context, ids []uuid.UUID, viewer uuid.UUID) (map[uuid.UUID]*CollabInfo, error) {
	out := map[uuid.UUID]*CollabInfo{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT c.id, c.owner_id, c.title, c.visibility, c.expires_at, c.created_at,
		       u.id, u.username, COALESCE(u.display_name, ''), COALESCE(u.avatar_uri, ''),
		       (SELECT COUNT(*) FROM stories s
		        WHERE s.collab_id = c.id AND s.author_id = u.id AND s.expires_at > NOW()),
		       m.accepted_at IS NULL
		FROM story_collabs c
		JOIN story_collab_members m ON m.collab_id = c.id
		JOIN users u ON u.id = m.user_id
		WHERE c.id = ANY($1::uuid[])
		  AND (
		    m.user_id = $2
		    OR (
		      (m.accepted_at IS NOT NULL OR c.owner_id = $2)
		      AND NOT EXISTS (
		        SELECT 1 FROM blocks b
		        WHERE (b.blocker_id = $2 AND b.blocked_id = m.user_id)
		           OR (b.blocker_id = m.user_id AND b.blocked_id = $2)
		      )
		    )
		  )
		ORDER BY c.id, m.added_at, u.id
	`, uuidStrings(ids), viewer)
	if err != nil {
		return nil, fmt.Errorf("collabs: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var (
			c   CollabInfo
			vis string
			p   Contributor
		)
		if err := rows.Scan(&c.ID, &c.OwnerID, &c.Title, &vis, &c.ExpiresAt, &c.CreatedAt,
			&p.UserID, &p.Username, &p.DisplayName, &p.AvatarURI, &p.Stories, &p.Pending); err != nil {
			return nil, fmt.Errorf("scan collab: %w", err)
		}
		p.IsOwner = p.UserID == c.OwnerID
		got := out[c.ID]
		if got == nil {
			c.Visibility = Visibility(vis)
			c.IsOwner = c.OwnerID == viewer
			c.Contributors = []Contributor{}
			got = &c
			out[c.ID] = got
		}
		if p.UserID == viewer {
			got.Invited = p.Pending
		}
		got.Contributors = append(got.Contributors, p)
	}
	return out, rows.Err()
}

// MyCollabs lists the live collabs the person is in or invited to, newest
// first. One whose owner and the person have blocked each other is gone from
// the list, as the owner's other stories are.
func (r *Repository) MyCollabs(ctx context.Context, user uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT c.id
		FROM story_collabs c
		JOIN story_collab_members m ON m.collab_id = c.id AND m.user_id = $1
		WHERE c.expires_at > NOW()
		  AND `+notBlockedWithOwner("$1")+`
		ORDER BY c.created_at DESC, c.id
	`, user)
	if err != nil {
		return nil, fmt.Errorf("my collabs: %w", err)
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

// CollabWatchable is true when viewer is in the collab or invited to it, with
// no block between them and its owner, or may watch at least one of its live
// stories, so a person cannot read the roster of a story they were never
// shown.
func (r *Repository) CollabWatchable(ctx context.Context, id, viewer uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
		  SELECT 1 FROM story_collabs c
		  WHERE c.id = $1 AND c.expires_at > NOW()
		    AND (
		      (EXISTS (SELECT 1 FROM story_collab_members m WHERE m.collab_id = c.id AND m.user_id = $2)
		       AND `+notBlockedWithOwner("$2")+`)
		      OR EXISTS (
		        SELECT 1 FROM stories s
		        WHERE s.collab_id = c.id AND s.expires_at > NOW() AND `+storyAudience("$2")+`
		      )
		    )
		)
	`, id, viewer).Scan(&ok)
	return ok, err
}

// DisplayName is what to call someone in a push, or "" if unknown.
func (r *Repository) DisplayName(ctx context.Context, id uuid.UUID) (string, error) {
	var name string
	err := r.db.QueryRow(ctx, `SELECT COALESCE(NULLIF(display_name, ''), username, '') FROM users WHERE id = $1`, id).Scan(&name)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return name, err
}

// rosterMember is someone in a collab and whether they have accepted.
type rosterMember struct {
	UserID   uuid.UUID
	Accepted bool
}

// CollabMembers lists everyone in a collab, invites included, the owner too.
func (r *Repository) CollabMembers(ctx context.Context, collab uuid.UUID) ([]rosterMember, error) {
	rows, err := r.db.Query(ctx, `
		SELECT user_id, accepted_at IS NOT NULL
		FROM story_collab_members
		WHERE collab_id = $1
		ORDER BY added_at
	`, collab)
	if err != nil {
		return nil, fmt.Errorf("collab members: %w", err)
	}
	defer rows.Close()
	var out []rosterMember
	for rows.Next() {
		var m rosterMember
		if err := rows.Scan(&m.UserID, &m.Accepted); err != nil {
			return nil, fmt.Errorf("collab members: %w", err)
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// collabReminder is one person to tell that a collab they joined is ending
// and they have not added to it.
type collabReminder struct {
	UserID    uuid.UUID
	CollabID  uuid.UUID
	Title     string
	ExpiresAt time.Time
}

// ClaimCollabReminders marks, and returns, everyone who accepted a collab
// that ends within `within`, has added nothing to it and has not been
// reminded. Claiming and marking are one statement, so two sweeps never
// remind the same person twice.
func (r *Repository) ClaimCollabReminders(ctx context.Context, within time.Duration) ([]collabReminder, error) {
	rows, err := r.db.Query(ctx, `
		UPDATE story_collab_members m
		SET reminded_at = NOW()
		FROM story_collabs c
		WHERE c.id = m.collab_id
		  AND m.accepted_at IS NOT NULL
		  AND m.user_id <> c.owner_id
		  AND m.reminded_at IS NULL
		  AND c.expires_at > NOW()
		  AND c.expires_at <= NOW() + make_interval(secs => $1)
		  AND NOT EXISTS (
		      SELECT 1 FROM stories s WHERE s.collab_id = c.id AND s.author_id = m.user_id
		  )
		RETURNING m.user_id, c.id, c.title, c.expires_at
	`, within.Seconds())
	if err != nil {
		return nil, fmt.Errorf("claim collab reminders: %w", err)
	}
	defer rows.Close()
	var out []collabReminder
	for rows.Next() {
		var c collabReminder
		if err := rows.Scan(&c.UserID, &c.CollabID, &c.Title, &c.ExpiresAt); err != nil {
			return nil, fmt.Errorf("claim collab reminders: %w", err)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}
