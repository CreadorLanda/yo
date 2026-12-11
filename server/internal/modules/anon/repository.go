package anon

import (
	"context"
	"encoding/json"
	"errors"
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

// querier is what both the pool and a transaction offer.
type querier interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

const participantCols = `
	p.id, p.user_id, p.alias_no, p.revealed, p.role, p.status, p.blocked_at,
	p.last_read_id, p.joined_at, u.username, u.display_name, u.avatar_uri`

func scanParticipant(row pgx.Row) (participantRow, error) {
	var p participantRow
	err := row.Scan(&p.ID, &p.UserID, &p.AliasNo, &p.Revealed, &p.Role, &p.Status,
		&p.BlockedAt, &p.LastReadID, &p.JoinedAt, &p.Username, &p.DisplayName, &p.AvatarURI)
	return p, err
}

const conversationCols = `
	c.id, c.kind, c.title, c.created_by, c.dm_target, c.ttl_seconds,
	c.invite_token, c.chat_id, c.created_at, c.last_message_at`

func scanConversation(row pgx.Row) (conversationRow, error) {
	var c conversationRow
	err := row.Scan(&c.ID, &c.Kind, &c.Title, &c.CreatedBy, &c.DMTarget, &c.TTLSeconds,
		&c.InviteToken, &c.ChatID, &c.CreatedAt, &c.LastMessageAt)
	return c, err
}

// seat describes one participant row to insert.
type seat struct {
	userID    uuid.UUID
	anonymous bool
	revealed  bool
	role      string
	status    string
	blocked   bool
}

// addSeat inserts a participant, numbering them if they chose an alias.
// Numbers come from a counter on the conversation and are never reused, so
// Anónimo#3 leaving and someone else arriving does not make a new #3.
func addSeat(ctx context.Context, q querier, convID uuid.UUID, s seat) (uuid.UUID, error) {
	var alias *int
	if s.anonymous {
		var n int
		if err := q.QueryRow(ctx, `
			UPDATE anon_conversations SET next_alias = next_alias + 1
			WHERE id = $1 RETURNING next_alias - 1
		`, convID).Scan(&n); err != nil {
			return uuid.Nil, err
		}
		alias = &n
	}
	var blockedAt *time.Time
	if s.blocked {
		now := time.Now()
		blockedAt = &now
	}
	var id uuid.UUID
	err := q.QueryRow(ctx, `
		INSERT INTO anon_participants (conversation_id, user_id, alias_no, revealed, role, status, blocked_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id
	`, convID, s.userID, alias, s.revealed, s.role, s.status, blockedAt).Scan(&id)
	return id, err
}

func (r *Repository) createGroup(ctx context.Context, creator uuid.UUID, title string, ttl int, token string, anonymous bool) (uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx)

	var id uuid.UUID
	if err := tx.QueryRow(ctx, `
		INSERT INTO anon_conversations (kind, title, created_by, ttl_seconds, invite_token)
		VALUES ('group', $1, $2, $3, $4) RETURNING id
	`, title, creator, ttl, token).Scan(&id); err != nil {
		return uuid.Nil, err
	}
	if _, err := addSeat(ctx, tx, id, seat{
		userID: creator, anonymous: anonymous, revealed: !anonymous,
		role: RoleAdmin, status: StatusActive,
	}); err != nil {
		return uuid.Nil, err
	}
	return id, tx.Commit(ctx)
}

// findDM returns the DM this starter already has with this target, if any.
func (r *Repository) findDM(ctx context.Context, starter, target uuid.UUID) (uuid.UUID, bool, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT id FROM anon_conversations
		WHERE kind = 'dm' AND created_by = $1 AND dm_target = $2
	`, starter, target).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return uuid.Nil, false, nil
	}
	return id, err == nil, err
}

// createDM opens a direct conversation. silenced marks the target's side as
// blocked from the start: they never see it, and the starter is not told.
func (r *Repository) createDM(ctx context.Context, starter, target uuid.UUID, ttl int, anonymous, silenced bool) (uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx)

	var id uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO anon_conversations (kind, created_by, dm_target, ttl_seconds)
		VALUES ('dm', $1, $2, $3)
		ON CONFLICT (created_by, dm_target) WHERE kind = 'dm' DO NOTHING
		RETURNING id
	`, starter, target, ttl).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		// Lost a race with a concurrent start: use the one that won.
		tx.Rollback(ctx)
		id, _, err = r.findDM(ctx, starter, target)
		return id, err
	}
	if err != nil {
		return uuid.Nil, err
	}
	if _, err := addSeat(ctx, tx, id, seat{
		userID: starter, anonymous: anonymous, revealed: !anonymous,
		role: RoleMember, status: StatusActive,
	}); err != nil {
		return uuid.Nil, err
	}
	// The recipient is known to the starter (they chose whom to write to), so
	// they appear by name. Revealed stays false: in a DM it means agreeing to
	// turn this into a normal chat, which they have not done.
	if _, err := addSeat(ctx, tx, id, seat{
		userID: target, role: RoleMember, status: StatusActive, blocked: silenced,
	}); err != nil {
		return uuid.Nil, err
	}
	return id, tx.Commit(ctx)
}

func (r *Repository) conversation(ctx context.Context, id uuid.UUID) (conversationRow, error) {
	return scanConversation(r.db.QueryRow(ctx,
		`SELECT `+conversationCols+` FROM anon_conversations c WHERE c.id = $1`, id))
}

func (r *Repository) conversationByToken(ctx context.Context, token string) (conversationRow, error) {
	return scanConversation(r.db.QueryRow(ctx,
		`SELECT `+conversationCols+` FROM anon_conversations c WHERE c.invite_token = $1 AND c.kind = 'group'`, token))
}

// currentSeat is the caller's invited or active row in a conversation.
func (r *Repository) currentSeat(ctx context.Context, convID, userID uuid.UUID) (participantRow, error) {
	return scanParticipant(r.db.QueryRow(ctx, `
		SELECT `+participantCols+`
		FROM anon_participants p JOIN users u ON u.id = p.user_id
		WHERE p.conversation_id = $1 AND p.user_id = $2 AND p.status IN ('invited', 'active')
	`, convID, userID))
}

func (r *Repository) seatByID(ctx context.Context, convID, participantID uuid.UUID) (participantRow, error) {
	return scanParticipant(r.db.QueryRow(ctx, `
		SELECT `+participantCols+`
		FROM anon_participants p JOIN users u ON u.id = p.user_id
		WHERE p.conversation_id = $1 AND p.id = $2
	`, convID, participantID))
}

// activeSeats lists who is in the conversation now.
func (r *Repository) activeSeats(ctx context.Context, convID uuid.UUID) ([]participantRow, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+participantCols+`
		FROM anon_participants p JOIN users u ON u.id = p.user_id
		WHERE p.conversation_id = $1 AND p.status = 'active'
		ORDER BY p.joined_at, p.id
	`, convID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []participantRow
	for rows.Next() {
		p, err := scanParticipant(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// isBanned reports whether this person was banned from the conversation in
// any earlier seat.
func (r *Repository) isBanned(ctx context.Context, convID, userID uuid.UUID) (bool, error) {
	var banned bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM anon_participants
		               WHERE conversation_id = $1 AND user_id = $2 AND status = 'banned')
	`, convID, userID).Scan(&banned)
	return banned, err
}

func (r *Repository) join(ctx context.Context, convID, userID uuid.UUID, anonymous bool) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := addSeat(ctx, tx, convID, seat{
		userID: userID, anonymous: anonymous, revealed: !anonymous,
		role: RoleMember, status: StatusActive,
	}); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// invite adds invited seats, skipping anyone who already has one or was
// banned. Returns who was invited.
func (r *Repository) invite(ctx context.Context, convID uuid.UUID, userIDs []uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		INSERT INTO anon_participants (conversation_id, user_id, status)
		SELECT $1, u.id, 'invited' FROM users u
		WHERE u.id = ANY($2::uuid[])
		  AND NOT EXISTS (SELECT 1 FROM anon_participants p
		                  WHERE p.conversation_id = $1 AND p.user_id = u.id
		                    AND p.status IN ('invited', 'active', 'banned'))
		ON CONFLICT DO NOTHING
		RETURNING user_id
	`, convID, uuidStrings(userIDs))
	if err != nil {
		return nil, err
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

// accept turns an invitation into a seat, with the alias chosen now.
func (r *Repository) accept(ctx context.Context, convID, participantID uuid.UUID, anonymous bool) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var alias *int
	if anonymous {
		var n int
		if err := tx.QueryRow(ctx, `
			UPDATE anon_conversations SET next_alias = next_alias + 1
			WHERE id = $1 RETURNING next_alias - 1
		`, convID).Scan(&n); err != nil {
			return err
		}
		alias = &n
	}
	if _, err := tx.Exec(ctx, `
		UPDATE anon_participants
		SET status = 'active', alias_no = $2, revealed = $3, joined_at = NOW()
		WHERE id = $1 AND status = 'invited'
	`, participantID, alias, !anonymous); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *Repository) setStatus(ctx context.Context, participantID uuid.UUID, status string) error {
	_, err := r.db.Exec(ctx, `UPDATE anon_participants SET status = $2 WHERE id = $1`, participantID, status)
	return err
}

// ensureAdmin hands the group to its longest-standing member when the last
// admin goes, so a group is never left with nobody able to moderate it.
func (r *Repository) ensureAdmin(ctx context.Context, convID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE anon_participants SET role = 'admin'
		WHERE id = (
			SELECT id FROM anon_participants
			WHERE conversation_id = $1 AND status = 'active'
			ORDER BY joined_at, id LIMIT 1
		)
		AND NOT EXISTS (
			SELECT 1 FROM anon_participants
			WHERE conversation_id = $1 AND status = 'active' AND role = 'admin'
		)
	`, convID)
	return err
}

func (r *Repository) reveal(ctx context.Context, participantID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `UPDATE anon_participants SET revealed = TRUE WHERE id = $1`, participantID)
	return err
}

func (r *Repository) block(ctx context.Context, participantID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `
		UPDATE anon_participants SET blocked_at = NOW()
		WHERE id = $1 AND blocked_at IS NULL
	`, participantID)
	return err
}

func (r *Repository) setGraduated(ctx context.Context, convID, chatID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `UPDATE anon_conversations SET chat_id = $2 WHERE id = $1`, convID, chatID)
	return err
}

func (r *Repository) update(ctx context.Context, convID uuid.UUID, title *string, ttl *int) error {
	_, err := r.db.Exec(ctx, `
		UPDATE anon_conversations
		SET title = COALESCE($2, title), ttl_seconds = COALESCE($3, ttl_seconds)
		WHERE id = $1
	`, convID, title, ttl)
	return err
}

func (r *Repository) setInviteToken(ctx context.Context, convID uuid.UUID, token string) error {
	_, err := r.db.Exec(ctx, `UPDATE anon_conversations SET invite_token = $2 WHERE id = $1`, convID, token)
	return err
}

func (r *Repository) insertMessage(ctx context.Context, convID, participantID uuid.UUID, body string, mediaID *uuid.UUID, expiresAt time.Time) (int64, time.Time, error) {
	var id int64
	var created time.Time
	err := r.db.QueryRow(ctx, `
		INSERT INTO anon_messages (conversation_id, participant_id, body, media_id, expires_at)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, created_at
	`, convID, participantID, body, mediaID, expiresAt).Scan(&id, &created)
	if err != nil {
		return 0, time.Time{}, err
	}
	_, err = r.db.Exec(ctx, `UPDATE anon_conversations SET last_message_at = $2 WHERE id = $1`, convID, created)
	return id, created, err
}

// visibleTo is the filter every read goes through: not expired, sent since
// this seat joined, and nothing from the other side after a block.
const visibleTo = `
	m.conversation_id = $1
	AND m.expires_at > NOW()
	AND m.created_at >= $2
	AND ($3::timestamptz IS NULL OR m.participant_id = $4 OR m.created_at <= $3)`

const messageCols = `
	m.id, m.conversation_id, m.participant_id, m.body, m.created_at, m.expires_at,
	mo.kind, mo.mime_type, mo.size_bytes, mo.width, mo.height, mo.duration_ms,
	(mo.id IS NOT NULL AND mo.purged_at IS NULL)`

func scanMessage(row pgx.Row) (Message, error) {
	var m Message
	var kind, mimeType *string
	var size *int64
	var w, h, dur *int
	var hasMedia bool
	if err := row.Scan(&m.ID, &m.ConversationID, &m.ParticipantID, &m.Body, &m.CreatedAt, &m.ExpiresAt,
		&kind, &mimeType, &size, &w, &h, &dur, &hasMedia); err != nil {
		return Message{}, err
	}
	if hasMedia && kind != nil {
		m.Media = &MediaRef{
			Kind: *kind, MimeType: *mimeType, SizeBytes: *size,
			Width: w, Height: h, DurationMs: dur, URL: mediaURL(m.ID),
		}
	}
	return m, nil
}

func (r *Repository) messages(ctx context.Context, me participantRow, convID uuid.UUID, afterID int64, limit int) ([]Message, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+messageCols+`
		FROM anon_messages m
		LEFT JOIN media_objects mo ON mo.id = m.media_id
		WHERE `+visibleTo+` AND m.id > $5
		ORDER BY m.id
		LIMIT $6
	`, convID, me.JoinedAt, me.BlockedAt, me.ID, afterID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Message{}
	for rows.Next() {
		m, err := scanMessage(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// messageMedia returns the media id of a message the reader may see.
func (r *Repository) messageMedia(ctx context.Context, me participantRow, convID uuid.UUID, messageID int64) (uuid.UUID, error) {
	var id *uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT m.media_id FROM anon_messages m
		WHERE `+visibleTo+` AND m.id = $5
	`, convID, me.JoinedAt, me.BlockedAt, me.ID, messageID).Scan(&id)
	if err != nil {
		return uuid.Nil, err
	}
	if id == nil {
		return uuid.Nil, pgx.ErrNoRows
	}
	return *id, nil
}

// messageConversation finds which conversation a message is in, so the media
// URL needs only the message id.
func (r *Repository) messageConversation(ctx context.Context, messageID int64) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `SELECT conversation_id FROM anon_messages WHERE id = $1`, messageID).Scan(&id)
	return id, err
}

// summary is what the list needs about one conversation for one reader.
type summary struct {
	unread  int
	preview string
	media   string
}

func (r *Repository) summary(ctx context.Context, me participantRow, convID uuid.UUID) (summary, error) {
	var s summary
	var preview, media *string
	err := r.db.QueryRow(ctx, `
		SELECT
		  (SELECT count(*) FROM anon_messages m
		   WHERE `+visibleTo+` AND m.id > $5 AND m.participant_id <> $4),
		  last.body, last.kind
		FROM (SELECT 1) one
		LEFT JOIN LATERAL (
		  SELECT m.body, mo.kind FROM anon_messages m
		  LEFT JOIN media_objects mo ON mo.id = m.media_id
		  WHERE `+visibleTo+`
		  ORDER BY m.id DESC LIMIT 1
		) last ON TRUE
	`, convID, me.JoinedAt, me.BlockedAt, me.ID, me.LastReadID).Scan(&s.unread, &preview, &media)
	if preview != nil {
		s.preview = *preview
	}
	if media != nil {
		s.media = *media
	}
	return s, err
}

// seatsOf lists the caller's current seats, newest conversation first. A
// blocked DM drops out of the blocker's list.
func (r *Repository) seatsOf(ctx context.Context, userID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT c.id FROM anon_participants p
		JOIN anon_conversations c ON c.id = p.conversation_id
		WHERE p.user_id = $1 AND p.status IN ('invited', 'active') AND p.blocked_at IS NULL
		ORDER BY c.last_message_at DESC
		LIMIT 200
	`, userID)
	if err != nil {
		return nil, err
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

func (r *Repository) markRead(ctx context.Context, participantID uuid.UUID, messageID int64) error {
	_, err := r.db.Exec(ctx, `
		UPDATE anon_participants SET last_read_id = GREATEST(last_read_id, $2) WHERE id = $1
	`, participantID, messageID)
	return err
}

func (r *Repository) countSince(ctx context.Context, participantID uuid.UUID, since time.Time) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `
		SELECT count(*) FROM anon_messages WHERE participant_id = $1 AND created_at > $2
	`, participantID, since).Scan(&n)
	return n, err
}

func (r *Repository) dmsStartedSince(ctx context.Context, starter uuid.UUID, since time.Time) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `
		SELECT count(*) FROM anon_conversations
		WHERE kind = 'dm' AND created_by = $1 AND created_at > $2
	`, starter, since).Scan(&n)
	return n, err
}

// eitherBlocked consults the ordinary block list.
func (r *Repository) eitherBlocked(ctx context.Context, a, b uuid.UUID) (bool, error) {
	var blocked bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM blocks
		               WHERE (blocker_id = $1 AND blocked_id = $2)
		                  OR (blocker_id = $2 AND blocked_id = $1))
	`, a, b).Scan(&blocked)
	return blocked, err
}

func (r *Repository) userExists(ctx context.Context, id uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM users WHERE id = $1)`, id).Scan(&ok)
	return ok, err
}

// evidenceItem is a reported message as moderation keeps it.
type evidenceItem struct {
	MessageID int64     `json:"message_id"`
	SenderID  uuid.UUID `json:"sender_id"`
	Body      string    `json:"body"`
	MediaID   *string   `json:"media_id,omitempty"`
	SentAt    time.Time `json:"sent_at"`
}

func (r *Repository) insertReport(ctx context.Context, me participantRow, convID, reporter uuid.UUID, reported *uuid.UUID, reason string, messageIDs []int64) error {
	rows, err := r.db.Query(ctx, `
		SELECT m.id, p.user_id, m.body, m.media_id::text, m.created_at
		FROM anon_messages m JOIN anon_participants p ON p.id = m.participant_id
		WHERE `+visibleTo+` AND m.id = ANY($5)
		ORDER BY m.id
	`, convID, me.JoinedAt, me.BlockedAt, me.ID, messageIDs)
	if err != nil {
		return err
	}
	evidence := []evidenceItem{}
	for rows.Next() {
		var e evidenceItem
		if err := rows.Scan(&e.MessageID, &e.SenderID, &e.Body, &e.MediaID, &e.SentAt); err != nil {
			rows.Close()
			return err
		}
		evidence = append(evidence, e)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}
	raw, err := json.Marshal(evidence)
	if err != nil {
		return err
	}
	_, err = r.db.Exec(ctx, `
		INSERT INTO anon_reports (conversation_id, reporter_id, reported_user, reason, evidence)
		VALUES ($1, $2, $3, $4, $5::jsonb)
	`, convID, reporter, reported, reason, string(raw))
	return err
}

// deleteExpired removes messages past their deadline. Their files carry the
// same deadline and go with the media sweep.
func (r *Repository) deleteExpired(ctx context.Context) (int64, error) {
	tag, err := r.db.Exec(ctx, `DELETE FROM anon_messages WHERE expires_at <= NOW()`)
	if err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}

// uuidStrings passes a uuid list in a form pgx can encode as uuid[].
func uuidStrings(ids []uuid.UUID) []string {
	out := make([]string, len(ids))
	for i, id := range ids {
		out[i] = id.String()
	}
	return out
}
