package groups

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Invite is a link that lets whoever has it join a group (#565).
type Invite struct {
	Code      string     `json:"code"`
	GroupID   uuid.UUID  `json:"group_id"`
	CreatedBy uuid.UUID  `json:"created_by"`
	CreatedAt time.Time  `json:"created_at"`
	ExpiresAt *time.Time `json:"expires_at"`
	Uses      int        `json:"uses"`
}

// InvitePreview is what someone holding the link sees before joining: only
// what the group shows its members anyway, never who is in it.
type InvitePreview struct {
	GroupID     uuid.UUID  `json:"group_id"`
	Title       string     `json:"title"`
	AvatarURL   string     `json:"avatar_url"`
	Description string     `json:"description"`
	MemberCount int        `json:"member_count"`
	IsMember    bool       `json:"is_member"`
	ExpiresAt   *time.Time `json:"expires_at"`
}

type CreateInviteRequest struct {
	// 0 means the link does not expire.
	ExpiresInSeconds int `json:"expires_in_seconds"`
}

type JoinInviteResponse struct {
	GroupID uuid.UUID `json:"group_id"`
	Joined  bool      `json:"joined"`
}

// activeInvite is the shared condition for a link that still works.
const activeInvite = `revoked_at IS NULL AND (expires_at IS NULL OR expires_at > NOW())`

func (r *Repository) CreateInvite(ctx context.Context, chatID, actor uuid.UUID, code string, expiresAt *time.Time) (Invite, error) {
	inv := Invite{Code: code, GroupID: chatID, CreatedBy: actor, ExpiresAt: expiresAt}
	err := r.db.QueryRow(ctx, `
		INSERT INTO group_invites (code, chat_id, created_by, expires_at)
		VALUES ($1, $2, $3, $4)
		RETURNING created_at
	`, code, chatID, actor, expiresAt).Scan(&inv.CreatedAt)
	return inv, err
}

func (r *Repository) ActiveInvites(ctx context.Context, chatID uuid.UUID) ([]Invite, error) {
	rows, err := r.db.Query(ctx, `
		SELECT code, chat_id, created_by, created_at, expires_at, uses
		FROM group_invites WHERE chat_id = $1 AND `+activeInvite+`
		ORDER BY created_at DESC
	`, chatID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]Invite, 0)
	for rows.Next() {
		var inv Invite
		if err := rows.Scan(&inv.Code, &inv.GroupID, &inv.CreatedBy, &inv.CreatedAt, &inv.ExpiresAt, &inv.Uses); err != nil {
			return nil, err
		}
		out = append(out, inv)
	}
	return out, rows.Err()
}

// RevokeInvite reports whether a working link of this group was revoked.
func (r *Repository) RevokeInvite(ctx context.Context, chatID uuid.UUID, code string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE group_invites SET revoked_at = NOW()
		WHERE chat_id = $1 AND code = $2 AND `+activeInvite, chatID, code)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

// PreviewInvite resolves a working link whose maker is still an admin.
func (r *Repository) PreviewInvite(ctx context.Context, code string, viewer uuid.UUID) (InvitePreview, error) {
	var p InvitePreview
	err := r.db.QueryRow(ctx, `
		SELECT c.id, COALESCE(c.title, ''), COALESCE(c.avatar_url, ''), COALESCE(c.description, ''),
		       (SELECT COUNT(*) FROM chat_participants WHERE chat_id = c.id),
		       EXISTS (SELECT 1 FROM chat_participants WHERE chat_id = c.id AND user_id = $2),
		       i.expires_at
		FROM group_invites i
		JOIN chats c ON c.id = i.chat_id AND c.type = 'group'
		JOIN chat_participants a ON a.chat_id = i.chat_id AND a.user_id = i.created_by AND a.role = 'admin'
		WHERE i.code = $1 AND i.revoked_at IS NULL AND (i.expires_at IS NULL OR i.expires_at > NOW())
	`, code, viewer).Scan(&p.GroupID, &p.Title, &p.AvatarURL, &p.Description, &p.MemberCount, &p.IsMember, &p.ExpiresAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return p, ErrInviteNotFound
	}
	if err != nil {
		return p, err
	}
	// Proof of the code, so the photo can be fetched afterwards by id. The
	// media rule still requires this invite to be live.
	if _, err := r.db.Exec(ctx, `
		INSERT INTO group_invite_avatar_grants (user_id, chat_id, invite_code)
		VALUES ($1, $2, $3)
		ON CONFLICT (user_id, chat_id) DO UPDATE SET
		    invite_code = EXCLUDED.invite_code, granted_at = NOW()
	`, viewer, p.GroupID, code); err != nil {
		return InvitePreview{}, err
	}
	return p, nil
}

// JoinViaInvite adds the user as a plain member who reads only from now on.
// Joined is false when they were already in the group.
func (r *Repository) JoinViaInvite(ctx context.Context, code string, userID uuid.UUID) (uuid.UUID, bool, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, false, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var chatID, maker uuid.UUID
	if err := tx.QueryRow(ctx, `
		SELECT chat_id, created_by FROM group_invites
		WHERE code = $1 AND `+activeInvite+`
		FOR UPDATE
	`, code).Scan(&chatID, &maker); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return uuid.Nil, false, ErrInviteNotFound
		}
		return uuid.Nil, false, err
	}
	// Same lock order as every admin mutation, so a demotion that commits
	// first is seen here and the link stops working with it.
	if err := lockGroupRow(ctx, tx, chatID); err != nil {
		return uuid.Nil, false, ErrInviteNotFound
	}
	if err := lockGroupMemberRole(ctx, tx, chatID, maker, RoleAdmin); err != nil {
		return uuid.Nil, false, ErrInviteNotFound
	}

	// Someone banned (#333) stays out, link or not.
	var banned bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM group_bans WHERE chat_id = $1 AND user_id = $2)`,
		chatID, userID).Scan(&banned); err != nil {
		return uuid.Nil, false, err
	}
	if banned {
		return uuid.Nil, false, ErrMemberBanned
	}

	var joined uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, role, history_from)
		VALUES ($1, $2, 'member', NOW())
		ON CONFLICT (chat_id, user_id) DO NOTHING
		RETURNING user_id
	`, chatID, userID).Scan(&joined)
	if errors.Is(err, pgx.ErrNoRows) {
		return chatID, false, tx.Commit(ctx)
	}
	if err != nil {
		return uuid.Nil, false, err
	}
	if _, err := tx.Exec(ctx, `UPDATE chats SET key_epoch = key_epoch + 1 WHERE id = $1`, chatID); err != nil {
		return uuid.Nil, false, err
	}
	if _, err := tx.Exec(ctx, `UPDATE group_invites SET uses = uses + 1 WHERE code = $1`, code); err != nil {
		return uuid.Nil, false, err
	}
	if err := insertSystemTx(ctx, tx, chatID, userID, "group:joined_via_link:"+userID.String()); err != nil {
		return uuid.Nil, false, err
	}
	return chatID, true, tx.Commit(ctx)
}
