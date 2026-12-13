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
	// The owner first, so their name leads the list of contributors.
	all := append([]uuid.UUID{owner}, members...)
	for i, m := range all {
		if _, err := tx.Exec(ctx, `
			INSERT INTO story_collab_members (collab_id, user_id, added_at)
			VALUES ($1, $2, NOW() + ($3 || ' milliseconds')::interval)
		`, id, m, fmt.Sprint(i)); err != nil {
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

func (r *Repository) IsCollabMember(ctx context.Context, collab, user uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM story_collab_members WHERE collab_id = $1 AND user_id = $2)
	`, collab, user).Scan(&ok)
	return ok, err
}

func (r *Repository) CountCollabMembers(ctx context.Context, collab uuid.UUID) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM story_collab_members WHERE collab_id = $1`, collab).Scan(&n)
	return n, err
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

// AddCollabMembers adds people and returns those who were not already in.
func (r *Repository) AddCollabMembers(ctx context.Context, collab uuid.UUID, ids []uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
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
// they were added, and how many live stories each added.
func (r *Repository) CollabsFor(ctx context.Context, ids []uuid.UUID, viewer uuid.UUID) (map[uuid.UUID]*CollabInfo, error) {
	out := map[uuid.UUID]*CollabInfo{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT c.id, c.owner_id, c.title, c.visibility, c.expires_at, c.created_at,
		       u.id, u.username, COALESCE(u.display_name, ''), COALESCE(u.avatar_uri, ''),
		       (SELECT COUNT(*) FROM stories s
		        WHERE s.collab_id = c.id AND s.author_id = u.id AND s.expires_at > NOW())
		FROM story_collabs c
		JOIN story_collab_members m ON m.collab_id = c.id
		JOIN users u ON u.id = m.user_id
		WHERE c.id = ANY($1::uuid[])
		ORDER BY c.id, m.added_at, u.id
	`, uuidStrings(ids))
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
			&p.UserID, &p.Username, &p.DisplayName, &p.AvatarURI, &p.Stories); err != nil {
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
		got.Contributors = append(got.Contributors, p)
	}
	return out, rows.Err()
}

// MyCollabs lists the live collabs the person may add to, newest first.
func (r *Repository) MyCollabs(ctx context.Context, user uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT c.id
		FROM story_collabs c
		JOIN story_collab_members m ON m.collab_id = c.id AND m.user_id = $1
		WHERE c.expires_at > NOW()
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

// CollabWatchable is true when viewer is in the collab or may watch at least
// one of its live stories, so a person cannot read the roster of a story
// they were never shown.
func (r *Repository) CollabWatchable(ctx context.Context, id, viewer uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
		  SELECT 1 FROM story_collabs c
		  WHERE c.id = $1 AND c.expires_at > NOW()
		    AND (
		      EXISTS (SELECT 1 FROM story_collab_members m WHERE m.collab_id = c.id AND m.user_id = $2)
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
