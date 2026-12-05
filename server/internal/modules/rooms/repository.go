package rooms

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Open returns the chat's open room, creating it if there is none.
//
// The partial unique index answers "is there one already", not a
// check-then-insert that two people pressing "open" at once would both pass.
// created says which happened, so only a new room is announced as opened.
//
// A new room is created with its owner already in it, in one transaction: an
// open room with nobody inside is what the sweeper ends, and it must never see
// one in the moment between opening and joining.
func (r *Repository) Open(ctx context.Context, chatID, owner uuid.UUID) (uuid.UUID, bool, error) {
	// Twice at most: the room found on conflict can end between the insert and
	// the read, and then the next insert succeeds.
	for range 2 {
		id, created, err := r.create(ctx, chatID, owner)
		if err != nil {
			return uuid.Nil, false, err
		}
		if created {
			return id, true, nil
		}
		err = r.db.QueryRow(ctx,
			`SELECT id FROM rooms WHERE chat_id = $1 AND ended_at IS NULL`, chatID).Scan(&id)
		if err == nil {
			return id, false, nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return uuid.Nil, false, fmt.Errorf("find open room: %w", err)
		}
	}
	return uuid.Nil, false, fmt.Errorf("open room: lost the race twice")
}

// create inserts the room and its owner, or reports that one is already open.
func (r *Repository) create(ctx context.Context, chatID, owner uuid.UUID) (uuid.UUID, bool, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, false, fmt.Errorf("open room: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var id uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO rooms (chat_id, owner_id, max_participants) VALUES ($1, $2, $3)
		ON CONFLICT (chat_id) WHERE ended_at IS NULL DO NOTHING
		RETURNING id
	`, chatID, owner, DefaultMaxParticipants).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return uuid.Nil, false, nil
	}
	if err != nil {
		return uuid.Nil, false, fmt.Errorf("open room: %w", err)
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO room_members (room_id, user_id) VALUES ($1, $2)`, id, owner); err != nil {
		return uuid.Nil, false, fmt.Errorf("add owner: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, false, fmt.Errorf("open room: %w", err)
	}
	return id, true, nil
}

// Get reads a room with the people in it now.
func (r *Repository) Get(ctx context.Context, id uuid.UUID) (Room, error) {
	var room Room
	err := r.db.QueryRow(ctx, `
		SELECT id, chat_id, owner_id, locked, max_participants, created_at, ended_at
		FROM rooms WHERE id = $1
	`, id).Scan(&room.ID, &room.ChatID, &room.OwnerID, &room.Locked,
		&room.MaxParticipants, &room.CreatedAt, &room.EndedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Room{}, ErrNoRoom
	}
	if err != nil {
		return Room{}, fmt.Errorf("get room: %w", err)
	}
	members, err := r.members(ctx, []uuid.UUID{id})
	if err != nil {
		return Room{}, err
	}
	room.Members = members[id]
	if room.Members == nil {
		room.Members = []Member{}
	}
	return room, nil
}

// members is who is in each of these rooms now, earliest first.
func (r *Repository) members(ctx context.Context, ids []uuid.UUID) (map[uuid.UUID][]Member, error) {
	rows, err := r.db.Query(ctx, `
		SELECT m.room_id, m.user_id, COALESCE(u.display_name, ''), m.joined_at
		FROM room_members m
		JOIN users u ON u.id = m.user_id
		WHERE m.room_id = ANY($1::uuid[]) AND m.left_at IS NULL
		ORDER BY m.joined_at, m.user_id
	`, uuidStrings(ids))
	if err != nil {
		return nil, fmt.Errorf("room members: %w", err)
	}
	defer rows.Close()
	out := make(map[uuid.UUID][]Member, len(ids))
	for rows.Next() {
		var roomID uuid.UUID
		var m Member
		if err := rows.Scan(&roomID, &m.UserID, &m.DisplayName, &m.JoinedAt); err != nil {
			return nil, fmt.Errorf("scan room member: %w", err)
		}
		out[roomID] = append(out[roomID], m)
	}
	return out, rows.Err()
}

// Join puts someone in a room.
//
// Already being in it is a success and changes nothing, so a client that
// retries after a dropped response is not refused by its own lock or by a
// full room it is already counted in. Rejoining after leaving reuses the row:
// one person, one row, whatever their connection did.
func (r *Repository) Join(ctx context.Context, roomID, userID uuid.UUID) (joined bool, err error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return false, fmt.Errorf("join room: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var endedAt *time.Time
	var locked bool
	var max int
	err = tx.QueryRow(ctx, `
		SELECT ended_at, locked, max_participants FROM rooms WHERE id = $1 FOR UPDATE
	`, roomID).Scan(&endedAt, &locked, &max)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && endedAt != nil) {
		return false, ErrNoRoom
	}
	if err != nil {
		return false, fmt.Errorf("lock room: %w", err)
	}

	var leftAt, kickedAt *time.Time
	err = tx.QueryRow(ctx, `
		SELECT left_at, kicked_at FROM room_members WHERE room_id = $1 AND user_id = $2
	`, roomID, userID).Scan(&leftAt, &kickedAt)
	known := err == nil
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return false, fmt.Errorf("read membership: %w", err)
	}
	if known && kickedAt != nil {
		return false, ErrKicked
	}
	if known && leftAt == nil {
		if _, err := tx.Exec(ctx, `
			UPDATE room_members SET last_seen_at = NOW() WHERE room_id = $1 AND user_id = $2
		`, roomID, userID); err != nil {
			return false, fmt.Errorf("refresh membership: %w", err)
		}
		return false, tx.Commit(ctx)
	}
	if locked {
		return false, ErrLocked
	}
	var present int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM room_members WHERE room_id = $1 AND left_at IS NULL`, roomID).Scan(&present); err != nil {
		return false, fmt.Errorf("count room: %w", err)
	}
	if present >= max {
		return false, ErrFull
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO room_members (room_id, user_id) VALUES ($1, $2)
		ON CONFLICT (room_id, user_id)
		DO UPDATE SET joined_at = NOW(), left_at = NULL, last_seen_at = NOW()
	`, roomID, userID); err != nil {
		return false, fmt.Errorf("add member: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return false, fmt.Errorf("join room: %w", err)
	}
	return true, nil
}

// Leave takes someone out of a room, and ends it if they were the last.
//
// The room row is locked first, so a join racing the last person out either
// lands before (and keeps the room open) or finds it ended.
func (r *Repository) Leave(ctx context.Context, roomID, userID uuid.UUID) (Departure, bool, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Departure{}, false, fmt.Errorf("leave room: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	d := Departure{RoomID: roomID, UserID: userID}
	err = tx.QueryRow(ctx, `SELECT chat_id FROM rooms WHERE id = $1 FOR UPDATE`, roomID).Scan(&d.ChatID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Departure{}, false, nil
	}
	if err != nil {
		return Departure{}, false, fmt.Errorf("lock room: %w", err)
	}
	tag, err := tx.Exec(ctx, `
		UPDATE room_members SET left_at = NOW()
		WHERE room_id = $1 AND user_id = $2 AND left_at IS NULL
	`, roomID, userID)
	if err != nil {
		return Departure{}, false, fmt.Errorf("leave room: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return Departure{}, false, nil
	}
	if d.Ended, err = endIfEmpty(ctx, tx, roomID); err != nil {
		return Departure{}, false, err
	}
	if err := tx.Commit(ctx); err != nil {
		return Departure{}, false, fmt.Errorf("leave room: %w", err)
	}
	return d, true, nil
}

// RoomsOf is every room this person is in now.
func (r *Repository) RoomsOf(ctx context.Context, userID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx,
		`SELECT room_id FROM room_members WHERE user_id = $1 AND left_at IS NULL`, userID)
	if err != nil {
		return nil, fmt.Errorf("rooms of user: %w", err)
	}
	defer rows.Close()
	var out []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("scan room: %w", err)
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// Heartbeat keeps someone's place. A room that ended, or one they are no
// longer in, is not a successful heartbeat: the client should leave the SFU
// rather than sit in a room the server has already emptied.
func (r *Repository) Heartbeat(ctx context.Context, roomID, userID uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE room_members m SET last_seen_at = NOW()
		FROM rooms r
		WHERE r.id = m.room_id AND r.ended_at IS NULL
		  AND m.room_id = $1 AND m.user_id = $2 AND m.left_at IS NULL
	`, roomID, userID)
	if err != nil {
		return fmt.Errorf("room heartbeat: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotInRoom
	}
	return nil
}

// SetLocked locks or unlocks an open room.
func (r *Repository) SetLocked(ctx context.Context, roomID uuid.UUID, locked bool) error {
	tag, err := r.db.Exec(ctx,
		`UPDATE rooms SET locked = $2 WHERE id = $1 AND ended_at IS NULL`, roomID, locked)
	if err != nil {
		return fmt.Errorf("lock room: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNoRoom
	}
	return nil
}

// Kick takes someone out and keeps them out of this room.
//
// Only someone in the room can be removed. The room cannot end here: whoever
// removed them is still in it.
func (r *Repository) Kick(ctx context.Context, roomID, userID uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE room_members SET left_at = NOW(), kicked_at = NOW()
		WHERE room_id = $1 AND user_id = $2 AND left_at IS NULL
	`, roomID, userID)
	if err != nil {
		return fmt.Errorf("kick from room: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotInRoom
	}
	return nil
}

// OpenFor lists the open rooms this person may drop into, with who is in each.
//
// A room in their chats, minus rooms they were removed from and one-to-one
// chats where either side blocked the other: a block keeps two people apart in
// a room the same way it does on a call.
func (r *Repository) OpenFor(ctx context.Context, userID uuid.UUID) ([]Room, error) {
	rows, err := r.db.Query(ctx, `
		SELECT r.id, r.chat_id, r.owner_id, r.locked, r.max_participants, r.created_at
		FROM rooms r
		JOIN chat_participants p ON p.chat_id = r.chat_id AND p.user_id = $1
		JOIN chats c ON c.id = r.chat_id AND c.status = 'active'
		WHERE r.ended_at IS NULL
		  AND NOT EXISTS (
		    SELECT 1 FROM room_members k
		    WHERE k.room_id = r.id AND k.user_id = $1 AND k.kicked_at IS NOT NULL)
		  AND NOT (c.type = 'direct' AND EXISTS (
		    SELECT 1 FROM chat_participants o
		    JOIN blocks b ON (b.blocker_id = $1 AND b.blocked_id = o.user_id)
		                  OR (b.blocker_id = o.user_id AND b.blocked_id = $1)
		    WHERE o.chat_id = r.chat_id AND o.user_id <> $1))
		ORDER BY r.created_at DESC
		LIMIT 100
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("open rooms: %w", err)
	}
	defer rows.Close()
	out := []Room{}
	ids := []uuid.UUID{}
	for rows.Next() {
		var room Room
		if err := rows.Scan(&room.ID, &room.ChatID, &room.OwnerID, &room.Locked,
			&room.MaxParticipants, &room.CreatedAt); err != nil {
			return nil, fmt.Errorf("scan room: %w", err)
		}
		out = append(out, room)
		ids = append(ids, room.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(ids) == 0 {
		return out, nil
	}
	members, err := r.members(ctx, ids)
	if err != nil {
		return nil, err
	}
	for i := range out {
		out[i].Members = members[out[i].ID]
		if out[i].Members == nil {
			out[i].Members = []Member{}
		}
	}
	return out, nil
}

// Sweep takes out people whose phones stopped answering, and ends rooms with
// nobody left in them or that have been open longer than maxAge.
//
// Someone whose phone dies reports nothing. Without this their tile stays in
// the room and the room stays "open" in every friend's list, offering an empty
// call — the fault calls and lives had, with the same backstop.
func (r *Repository) Sweep(ctx context.Context, stale, maxAge time.Duration) ([]Departure, []Departure, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, nil, fmt.Errorf("sweep rooms: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	rows, err := tx.Query(ctx, `
		UPDATE room_members m SET left_at = NOW()
		FROM rooms r
		WHERE r.id = m.room_id AND m.left_at IS NULL
		  AND (m.last_seen_at < NOW() - $1::interval
		       OR r.ended_at IS NOT NULL
		       OR r.created_at < NOW() - $2::interval)
		RETURNING m.room_id, r.chat_id, m.user_id
	`, stale.String(), maxAge.String())
	if err != nil {
		return nil, nil, fmt.Errorf("sweep members: %w", err)
	}
	var gone []Departure
	for rows.Next() {
		var d Departure
		if err := rows.Scan(&d.RoomID, &d.ChatID, &d.UserID); err != nil {
			rows.Close()
			return nil, nil, fmt.Errorf("scan swept member: %w", err)
		}
		gone = append(gone, d)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, nil, err
	}

	rows, err = tx.Query(ctx, `
		UPDATE rooms r SET ended_at = NOW()
		WHERE r.ended_at IS NULL
		  AND NOT EXISTS (SELECT 1 FROM room_members m WHERE m.room_id = r.id AND m.left_at IS NULL)
		RETURNING r.id, r.chat_id
	`)
	if err != nil {
		return nil, nil, fmt.Errorf("sweep rooms: %w", err)
	}
	var ended []Departure
	for rows.Next() {
		d := Departure{Ended: true}
		if err := rows.Scan(&d.RoomID, &d.ChatID); err != nil {
			rows.Close()
			return nil, nil, fmt.Errorf("scan swept room: %w", err)
		}
		ended = append(ended, d)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, nil, fmt.Errorf("sweep rooms: %w", err)
	}
	return gone, ended, nil
}

// endIfEmpty ends the room when nobody is left in it.
func endIfEmpty(ctx context.Context, tx pgx.Tx, roomID uuid.UUID) (bool, error) {
	tag, err := tx.Exec(ctx, `
		UPDATE rooms SET ended_at = NOW()
		WHERE id = $1 AND ended_at IS NULL
		  AND NOT EXISTS (SELECT 1 FROM room_members WHERE room_id = $1 AND left_at IS NULL)
	`, roomID)
	if err != nil {
		return false, fmt.Errorf("end room: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}

// uuidStrings is the form pgx can send as a uuid[] parameter.
func uuidStrings(ids []uuid.UUID) []string {
	out := make([]string, len(ids))
	for i, id := range ids {
		out[i] = id.String()
	}
	return out
}
