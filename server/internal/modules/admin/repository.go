package admin

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// AuditRecord is what a change writes to the audit log, beside the change.
type AuditRecord struct {
	ActorID       uuid.UUID
	ActorUsername string
	Action        string
	TargetLabel   string
	Detail        map[string]any
}

// Store is what the service needs from the database. *Repository is the
// real one; the tests use a fake.
type Store interface {
	Member(ctx context.Context, id uuid.UUID) (Me, error)
	Stats(ctx context.Context, now time.Time) (Stats, error)
	ListUsers(ctx context.Context, q ListQuery) (Page[UserRow], error)
	ListChannels(ctx context.Context, q ListQuery) (Page[ChannelRow], error)
	ListBots(ctx context.Context, q ListQuery) (Page[BotRow], error)
	ListAudit(ctx context.Context, limit, offset int) (Page[AuditEntry], error)
	// Target returns a target's label and current verification, or ErrNotFound.
	Target(ctx context.Context, t TargetType, id uuid.UUID) (label string, v Verification, err error)
	// UserRole returns a person's username and staff role, or ErrNotFound.
	UserRole(ctx context.Context, id uuid.UUID) (username string, r Role, err error)
	// ApplyVerification sets a target's verification and writes rec, together.
	ApplyVerification(ctx context.Context, t TargetType, id uuid.UUID, v Verification, rec AuditRecord) error
	// ApplyStaffRole sets a person's role and writes rec, together. It
	// refuses with ErrLastOwner to leave the team with no owner.
	ApplyStaffRole(ctx context.Context, id uuid.UUID, r Role, rec AuditRecord) error
	ListBotRequests(ctx context.Context, status string, limit, offset int) (Page[BotRequest], error)
	// BotRequestTarget returns what a decision is about, or ErrNotFound.
	BotRequestTarget(ctx context.Context, id uuid.UUID) (RequestTarget, error)
	// ApplyBotDecision closes a pending request and writes rec, together, or
	// refuses with ErrNotOpen.
	ApplyBotDecision(ctx context.Context, botID uuid.UUID, d Decision, rec AuditRecord) error
}

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

var _ Store = (*Repository)(nil)

func (r *Repository) Member(ctx context.Context, id uuid.UUID) (Me, error) {
	var me Me
	var role *string
	var avatar *string
	err := r.db.QueryRow(ctx, `
		SELECT id, username, display_name, avatar_uri, staff_role
		FROM users WHERE id = $1 AND kind = 'person'`, id).
		Scan(&me.ID, &me.Username, &me.DisplayName, &avatar, &role)
	if errors.Is(err, pgx.ErrNoRows) {
		return Me{}, ErrNotStaff
	}
	if err != nil {
		return Me{}, fmt.Errorf("admin member: %w", err)
	}
	if role == nil {
		return Me{}, ErrNotStaff
	}
	me.Role = Role(*role)
	if avatar != nil {
		me.AvatarURI = *avatar
	}
	return me, nil
}

func (r *Repository) Stats(ctx context.Context, now time.Time) (Stats, error) {
	var s Stats
	err := r.db.QueryRow(ctx, `
		SELECT
		  (SELECT COUNT(*) FROM users WHERE kind = 'person'),
		  (SELECT COUNT(*) FROM users WHERE kind = 'person' AND created_at > $1::timestamptz - INTERVAL '24 hours'),
		  (SELECT COUNT(*) FROM users WHERE kind = 'person' AND created_at > $1::timestamptz - INTERVAL '7 days'),
		  (SELECT COUNT(DISTINCT user_id) FROM devices WHERE platform <> 'bot' AND last_seen_at > $1::timestamptz - INTERVAL '24 hours'),
		  (SELECT COUNT(*) FROM channels),
		  (SELECT COUNT(*) FROM bots),
		  (SELECT COUNT(*) FROM users WHERE kind = 'person' AND verification <> 'none'),
		  (SELECT COUNT(*) FROM channels WHERE verification <> 'none'),
		  (SELECT COUNT(*) FROM bots WHERE verification <> 'none')`, now).
		Scan(&s.UsersTotal, &s.UsersNew24h, &s.UsersNew7d, &s.Active24h,
			&s.ChannelsTotal, &s.BotsTotal, &s.VerifiedUsers, &s.VerifiedChans, &s.VerifiedBots)
	if err != nil {
		return Stats{}, fmt.Errorf("admin stats: %w", err)
	}
	rows, err := r.db.Query(ctx, `
		SELECT to_char(d.day, 'YYYY-MM-DD'), COUNT(u.id)
		FROM generate_series(
		       date_trunc('day', $1::timestamptz AT TIME ZONE 'UTC') - INTERVAL '13 days',
		       date_trunc('day', $1::timestamptz AT TIME ZONE 'UTC'),
		       INTERVAL '1 day') AS d(day)
		LEFT JOIN users u
		  ON u.kind = 'person'
		 AND u.created_at AT TIME ZONE 'UTC' >= d.day
		 AND u.created_at AT TIME ZONE 'UTC' < d.day + INTERVAL '1 day'
		GROUP BY d.day ORDER BY d.day`, now)
	if err != nil {
		return Stats{}, fmt.Errorf("admin signups: %w", err)
	}
	defer rows.Close()
	s.Signups = []DayCount{}
	for rows.Next() {
		var dc DayCount
		if err := rows.Scan(&dc.Day, &dc.Count); err != nil {
			return Stats{}, fmt.Errorf("admin signups scan: %w", err)
		}
		s.Signups = append(s.Signups, dc)
	}
	return s, rows.Err()
}

// likePattern turns a search into an ILIKE pattern that matches it anywhere,
// with its own % and _ taken literally.
func likePattern(q string) string {
	q = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(strings.TrimSpace(q))
	return "%" + q + "%"
}

func (r *Repository) ListUsers(ctx context.Context, q ListQuery) (Page[UserRow], error) {
	where := []string{"u.kind = 'person'"}
	args := []any{}
	if s := strings.TrimSpace(q.Q); s != "" {
		args = append(args, likePattern(s))
		cond := fmt.Sprintf("(u.username ILIKE $%d OR u.display_name ILIKE $%d", len(args), len(args))
		if id, err := uuid.Parse(s); err == nil {
			args = append(args, id)
			cond += fmt.Sprintf(" OR u.id = $%d", len(args))
		}
		where = append(where, cond+")")
	}
	if q.Verification != "" {
		args = append(args, string(q.Verification))
		where = append(where, fmt.Sprintf("u.verification = $%d", len(args)))
	}
	if q.Staff {
		where = append(where, "u.staff_role IS NOT NULL")
	}
	cond := strings.Join(where, " AND ")
	var total int
	if err := r.db.QueryRow(ctx, "SELECT COUNT(*) FROM users u WHERE "+cond, args...).Scan(&total); err != nil {
		return Page[UserRow]{}, fmt.Errorf("admin count users: %w", err)
	}
	args = append(args, q.Limit, q.Offset)
	rows, err := r.db.Query(ctx, fmt.Sprintf(`
		SELECT u.id, u.username, u.display_name, u.avatar_uri, u.verification, u.verification_expires_at, u.staff_role, u.created_at,
		       (SELECT MAX(d.last_seen_at) FROM devices d WHERE d.user_id = u.id)
		FROM users u WHERE %s
		ORDER BY u.staff_role IS NULL, u.verification = 'none', u.created_at DESC
		LIMIT $%d OFFSET $%d`, cond, len(args)-1, len(args)), args...)
	if err != nil {
		return Page[UserRow]{}, fmt.Errorf("admin list users: %w", err)
	}
	defer rows.Close()
	page := Page[UserRow]{Items: []UserRow{}, Total: total}
	for rows.Next() {
		var u UserRow
		var avatar, role *string
		var v string
		if err := rows.Scan(&u.ID, &u.Username, &u.DisplayName, &avatar, &v, &u.VerificationExpiresAt, &role, &u.CreatedAt, &u.LastSeenAt); err != nil {
			return Page[UserRow]{}, fmt.Errorf("admin scan user: %w", err)
		}
		u.Verification = Verification(v)
		if avatar != nil {
			u.AvatarURI = *avatar
		}
		if role != nil {
			u.StaffRole = Role(*role)
		}
		page.Items = append(page.Items, u)
	}
	return page, rows.Err()
}

func (r *Repository) ListChannels(ctx context.Context, q ListQuery) (Page[ChannelRow], error) {
	where := []string{"TRUE"}
	args := []any{}
	if s := strings.TrimSpace(q.Q); s != "" {
		args = append(args, likePattern(s))
		where = append(where, fmt.Sprintf("(c.name ILIKE $%d OR c.handle ILIKE $%d)", len(args), len(args)))
	}
	if q.Verification != "" {
		args = append(args, string(q.Verification))
		where = append(where, fmt.Sprintf("c.verification = $%d", len(args)))
	}
	cond := strings.Join(where, " AND ")
	var total int
	if err := r.db.QueryRow(ctx, "SELECT COUNT(*) FROM channels c WHERE "+cond, args...).Scan(&total); err != nil {
		return Page[ChannelRow]{}, fmt.Errorf("admin count channels: %w", err)
	}
	args = append(args, q.Limit, q.Offset)
	rows, err := r.db.Query(ctx, fmt.Sprintf(`
		SELECT c.id, c.name, c.handle, c.avatar_url, c.verification, c.verification_expires_at,
		       (SELECT COUNT(*) FROM channel_members m WHERE m.channel_id = c.id),
		       o.username, c.created_at
		FROM channels c JOIN users o ON o.id = c.owner_id
		WHERE %s
		ORDER BY c.verification = 'none', c.created_at DESC
		LIMIT $%d OFFSET $%d`, cond, len(args)-1, len(args)), args...)
	if err != nil {
		return Page[ChannelRow]{}, fmt.Errorf("admin list channels: %w", err)
	}
	defer rows.Close()
	page := Page[ChannelRow]{Items: []ChannelRow{}, Total: total}
	for rows.Next() {
		var c ChannelRow
		var avatar *string
		var v string
		if err := rows.Scan(&c.ID, &c.Name, &c.Handle, &avatar, &v, &c.VerificationExpiresAt, &c.MemberCount, &c.OwnerUsername, &c.CreatedAt); err != nil {
			return Page[ChannelRow]{}, fmt.Errorf("admin scan channel: %w", err)
		}
		c.Verification = Verification(v)
		if avatar != nil {
			c.AvatarURL = *avatar
		}
		page.Items = append(page.Items, c)
	}
	return page, rows.Err()
}

func (r *Repository) ListBots(ctx context.Context, q ListQuery) (Page[BotRow], error) {
	where := []string{"TRUE"}
	args := []any{}
	if s := strings.TrimSpace(q.Q); s != "" {
		args = append(args, likePattern(s))
		where = append(where, fmt.Sprintf("(u.username ILIKE $%d OR u.display_name ILIKE $%d)", len(args), len(args)))
	}
	if q.Verification != "" {
		args = append(args, string(q.Verification))
		where = append(where, fmt.Sprintf("b.verification = $%d", len(args)))
	}
	cond := strings.Join(where, " AND ")
	from := "FROM bots b JOIN users u ON u.id = b.user_id JOIN users o ON o.id = b.owner_id"
	var total int
	if err := r.db.QueryRow(ctx, "SELECT COUNT(*) "+from+" WHERE "+cond, args...).Scan(&total); err != nil {
		return Page[BotRow]{}, fmt.Errorf("admin count bots: %w", err)
	}
	args = append(args, q.Limit, q.Offset)
	rows, err := r.db.Query(ctx, fmt.Sprintf(`
		SELECT b.user_id, u.username, u.display_name, b.verification, b.verification_expires_at, o.username, b.created_at
		%s WHERE %s
		ORDER BY b.verification = 'none', b.created_at DESC
		LIMIT $%d OFFSET $%d`, from, cond, len(args)-1, len(args)), args...)
	if err != nil {
		return Page[BotRow]{}, fmt.Errorf("admin list bots: %w", err)
	}
	defer rows.Close()
	page := Page[BotRow]{Items: []BotRow{}, Total: total}
	for rows.Next() {
		var b BotRow
		var v string
		if err := rows.Scan(&b.ID, &b.Username, &b.DisplayName, &v, &b.VerificationExpiresAt, &b.OwnerUsername, &b.CreatedAt); err != nil {
			return Page[BotRow]{}, fmt.Errorf("admin scan bot: %w", err)
		}
		b.Verification = Verification(v)
		page.Items = append(page.Items, b)
	}
	return page, rows.Err()
}

func (r *Repository) ListAudit(ctx context.Context, limit, offset int) (Page[AuditEntry], error) {
	var total int
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM admin_audit`).Scan(&total); err != nil {
		return Page[AuditEntry]{}, fmt.Errorf("admin count audit: %w", err)
	}
	rows, err := r.db.Query(ctx, `
		SELECT id, actor_username, action, target_type, target_id, target_label, detail, created_at
		FROM admin_audit ORDER BY created_at DESC LIMIT $1 OFFSET $2`, limit, offset)
	if err != nil {
		return Page[AuditEntry]{}, fmt.Errorf("admin list audit: %w", err)
	}
	defer rows.Close()
	page := Page[AuditEntry]{Items: []AuditEntry{}, Total: total}
	for rows.Next() {
		var e AuditEntry
		var tt string
		var detail []byte
		if err := rows.Scan(&e.ID, &e.ActorUsername, &e.Action, &tt, &e.TargetID, &e.TargetLabel, &detail, &e.CreatedAt); err != nil {
			return Page[AuditEntry]{}, fmt.Errorf("admin scan audit: %w", err)
		}
		e.TargetType = TargetType(tt)
		e.Detail = map[string]any{}
		if len(detail) > 0 {
			if err := json.Unmarshal(detail, &e.Detail); err != nil {
				return Page[AuditEntry]{}, fmt.Errorf("admin audit detail: %w", err)
			}
		}
		page.Items = append(page.Items, e)
	}
	return page, rows.Err()
}

func (r *Repository) Target(ctx context.Context, t TargetType, id uuid.UUID) (string, Verification, error) {
	var q string
	switch t {
	case TargetUser:
		q = `SELECT '@' || username, verification FROM users WHERE id = $1 AND kind = 'person'`
	case TargetChannel:
		q = `SELECT name || ' (@' || handle || ')', verification FROM channels WHERE id = $1`
	case TargetBot:
		q = `SELECT '@' || u.username, b.verification FROM bots b JOIN users u ON u.id = b.user_id WHERE b.user_id = $1`
	default:
		return "", "", ErrNotFound
	}
	var label, v string
	err := r.db.QueryRow(ctx, q, id).Scan(&label, &v)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", "", ErrNotFound
	}
	if err != nil {
		return "", "", fmt.Errorf("admin target: %w", err)
	}
	return label, Verification(v), nil
}

func (r *Repository) UserRole(ctx context.Context, id uuid.UUID) (string, Role, error) {
	var username string
	var role *string
	err := r.db.QueryRow(ctx, `SELECT username, staff_role FROM users WHERE id = $1 AND kind = 'person'`, id).
		Scan(&username, &role)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", RoleNone, ErrNotFound
	}
	if err != nil {
		return "", RoleNone, fmt.Errorf("admin user role: %w", err)
	}
	if role == nil {
		return username, RoleNone, nil
	}
	return username, Role(*role), nil
}

func (r *Repository) ApplyVerification(ctx context.Context, t TargetType, id uuid.UUID, v Verification, rec AuditRecord) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var q string
		switch t {
		case TargetUser:
			q = `UPDATE users SET verification = $2, verification_expires_at = NULL, updated_at = NOW() WHERE id = $1 AND kind = 'person'`
		case TargetChannel:
			// verified is what today's app reads; it follows verification.
			q = `UPDATE channels SET verification = $2, verified = ($2 <> 'none'), verification_expires_at = NULL WHERE id = $1`
		case TargetBot:
			q = `UPDATE bots SET verification = $2, verified = ($2 <> 'none'), verification_expires_at = NULL, updated_at = NOW() WHERE user_id = $1`
		default:
			return ErrNotFound
		}
		tag, err := tx.Exec(ctx, q, id, string(v))
		if err != nil {
			return fmt.Errorf("admin set verification: %w", err)
		}
		if tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		return writeAudit(ctx, tx, t, id, rec)
	})
}

func (r *Repository) ApplyStaffRole(ctx context.Context, id uuid.UUID, role Role, rec AuditRecord) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		// Lock the owners first, so two owners stepping down at once cannot
		// both see the other one still there.
		rows, err := tx.Query(ctx, `SELECT id FROM users WHERE staff_role = 'owner' FOR UPDATE`)
		if err != nil {
			return fmt.Errorf("admin lock owners: %w", err)
		}
		owners := map[uuid.UUID]bool{}
		for rows.Next() {
			var oid uuid.UUID
			if err := rows.Scan(&oid); err != nil {
				rows.Close()
				return fmt.Errorf("admin scan owner: %w", err)
			}
			owners[oid] = true
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return fmt.Errorf("admin owners: %w", err)
		}
		if owners[id] && role != RoleOwner && len(owners) == 1 {
			return ErrLastOwner
		}
		var value any
		if role != RoleNone {
			value = string(role)
		}
		tag, err := tx.Exec(ctx, `UPDATE users SET staff_role = $2, updated_at = NOW() WHERE id = $1 AND kind = 'person'`, id, value)
		if err != nil {
			return fmt.Errorf("admin set role: %w", err)
		}
		if tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		return writeAudit(ctx, tx, TargetUser, id, rec)
	})
}

func writeAudit(ctx context.Context, tx pgx.Tx, t TargetType, id uuid.UUID, rec AuditRecord) error {
	detail, err := json.Marshal(rec.Detail)
	if err != nil {
		return fmt.Errorf("admin audit detail: %w", err)
	}
	// A change made by the server itself (a payment, a badge running out)
	// has no actor account.
	var actor any
	if rec.ActorID != uuid.Nil {
		actor = rec.ActorID
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO admin_audit (actor_id, actor_username, action, target_type, target_id, target_label, detail)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		actor, rec.ActorUsername, rec.Action, string(t), id, rec.TargetLabel,
		// As text: in the pool's exec mode a []byte goes as bytea, which a
		// jsonb column refuses.
		string(detail))
	if err != nil {
		return fmt.Errorf("admin write audit: %w", err)
	}
	return nil
}
