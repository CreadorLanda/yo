package groups

import (
	"context"
	"errors"
	"time"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/mediakeep"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

func (r *Repository) Create(
	ctx context.Context,
	creator uuid.UUID,
	title, description, avatar string,
	memberIDs []uuid.UUID,
) (uuid.UUID, []uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, nil, err
	}
	defer tx.Rollback(ctx)

	var id uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO chats (type, title, description, avatar_url, created_by, status)
		VALUES ('group', $1, NULLIF($2,''), NULLIF($3,''), $4, 'active')
		RETURNING id
	`, title, description, avatar, creator).Scan(&id)
	if err != nil {
		return uuid.Nil, nil, err
	}
	// The photo stays as long as it is the group's, not for thirty days.
	if err := mediakeep.Keep(ctx, tx, creator, avatar); err != nil {
		return uuid.Nil, nil, err
	}

	// Creator as admin
	if _, err := tx.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, role)
		VALUES ($1, $2, 'admin')
	`, id, creator); err != nil {
		return uuid.Nil, nil, err
	}

	var notAdded []uuid.UUID
	seen := map[uuid.UUID]struct{}{creator: {}}
	for _, mid := range memberIDs {
		if _, ok := seen[mid]; ok {
			continue
		}
		seen[mid] = struct{}{}
		tag, err := tx.Exec(ctx, `
			INSERT INTO chat_participants (chat_id, user_id, role)
			SELECT $1, u.id, 'member' FROM users u
			WHERE u.id = $2 AND `+contacts.CanAddToGroup("u", "$3")+`
			ON CONFLICT DO NOTHING
		`, id, mid, creator)
		if err != nil {
			return uuid.Nil, nil, err
		}
		if tag.RowsAffected() == 0 {
			notAdded = append(notAdded, mid)
		}
	}

	// System message: group created
	if _, err := tx.Exec(ctx, `
		INSERT INTO messages (chat_id, sender_id, content, message_type)
		VALUES ($1, $2, $3, 'system')
	`, id, creator, "group:created:"+creator.String()); err != nil {
		return uuid.Nil, nil, err
	}

	return id, notAdded, tx.Commit(ctx)
}

type groupRow struct {
	ID                 uuid.UUID
	Title              *string
	Description        *string
	AvatarURL          *string
	CreatedBy          uuid.UUID
	CreatedAt          time.Time
	HistoryEnabled     bool
	HistoryMode        string
	HistoryLimit       int
	TextPermission     string
	StickersPermission string
	AudioPermission    string
	MediaPermission    string
	PostingPermission  string
	InfoPermission     string
	PostingUntil       *time.Time
}

func (r *Repository) Get(ctx context.Context, id uuid.UUID) (groupRow, error) {
	const q = `
		SELECT id, title, description, avatar_url, created_by, created_at,
		       history_enabled, history_mode, history_limit,
		       text_permission, stickers_permission, audio_permission,
		       media_permission, posting_permission, info_permission, posting_permission_until
		FROM chats
		WHERE id = $1 AND type = 'group'
	`
	var g groupRow
	err := r.db.QueryRow(ctx, q, id).Scan(
		&g.ID, &g.Title, &g.Description, &g.AvatarURL, &g.CreatedBy, &g.CreatedAt,
		&g.HistoryEnabled, &g.HistoryMode, &g.HistoryLimit,
		&g.TextPermission, &g.StickersPermission, &g.AudioPermission,
		&g.MediaPermission, &g.PostingPermission, &g.InfoPermission, &g.PostingUntil,
	)
	return g, err
}

func (r *Repository) ListForUser(ctx context.Context, userID uuid.UUID) ([]groupRow, error) {
	const q = `
		SELECT c.id, c.title, c.description, c.avatar_url, c.created_by, c.created_at,
		       c.history_enabled, c.history_mode, c.history_limit,
		       c.text_permission, c.stickers_permission, c.audio_permission,
		       c.media_permission, c.posting_permission, c.info_permission, c.posting_permission_until
		FROM chats c
		JOIN chat_participants cp ON cp.chat_id = c.id
		WHERE c.type = 'group' AND cp.user_id = $1
		ORDER BY c.created_at DESC
	`
	rows, err := r.db.Query(ctx, q, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []groupRow
	for rows.Next() {
		var g groupRow
		if err := rows.Scan(
			&g.ID, &g.Title, &g.Description, &g.AvatarURL, &g.CreatedBy, &g.CreatedAt,
			&g.HistoryEnabled, &g.HistoryMode, &g.HistoryLimit,
			&g.TextPermission, &g.StickersPermission, &g.AudioPermission,
			&g.MediaPermission, &g.PostingPermission, &g.InfoPermission, &g.PostingUntil,
		); err != nil {
			return nil, err
		}
		out = append(out, g)
	}
	return out, rows.Err()
}

// ListMembers is the member list for internal use (who to notify, who gets a
// key); only photos anyone may see are filled in. What a person sees is ListMembersFor.
func (r *Repository) ListMembers(ctx context.Context, chatID uuid.UUID) ([]Member, error) {
	return r.listMembers(ctx, chatID, uuid.Nil)
}

// ListMembersFor is the member list as the viewer may see it: a photo only
// where the shared photo rule allows (#626).
func (r *Repository) ListMembersFor(ctx context.Context, chatID, viewer uuid.UUID) ([]Member, error) {
	return r.listMembers(ctx, chatID, viewer)
}

func (r *Repository) listMembers(ctx context.Context, chatID, viewer uuid.UUID) ([]Member, error) {
	q := `
		SELECT cp.user_id, COALESCE(u.username,''), COALESCE(u.display_name,''),
		       ` + contacts.Avatar("u", "$2") + `, COALESCE(cp.role,'member'), cp.joined_at,
		       u.kind = 'bot'
		FROM chat_participants cp
		JOIN users u ON u.id = cp.user_id
		WHERE cp.chat_id = $1
		ORDER BY cp.role DESC, cp.joined_at ASC
	`
	rows, err := r.db.Query(ctx, q, chatID, viewer)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Member
	for rows.Next() {
		var m Member
		var role string
		if err := rows.Scan(&m.UserID, &m.Username, &m.DisplayName, &m.AvatarURI, &role, &m.JoinedAt, &m.IsBot); err != nil {
			return nil, err
		}
		m.Role = MemberRole(role)
		out = append(out, m)
	}
	return out, rows.Err()
}

func (r *Repository) MemberRole(ctx context.Context, chatID, userID uuid.UUID) (MemberRole, error) {
	var role string
	err := r.db.QueryRow(ctx, `
		SELECT COALESCE(role,'member') FROM chat_participants
		WHERE chat_id = $1 AND user_id = $2
	`, chatID, userID).Scan(&role)
	if err != nil {
		return "", err
	}
	return MemberRole(role), nil
}

func (r *Repository) IsParticipant(ctx context.Context, chatID, userID uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM chat_participants WHERE chat_id = $1 AND user_id = $2)
	`, chatID, userID).Scan(&ok)
	return ok, err
}

// Patch updates a group and returns what actually changed ("renamed",
// "description_changed", "photo_changed", "permissions_changed"), each of
// which is also written to the chat as a system notice.
//
// Authorization happens here, under the group lock: the name, photo and
// description follow the group's edit_info permission; history and the
// permissions themselves are for admins only.
func (r *Repository) Patch(
	ctx context.Context,
	id uuid.UUID,
	actor uuid.UUID,
	title, description, avatar *string,
	histEnabled *bool,
	histMode *HistoryMode,
	histLimit *int,
	permissions *GroupPermissions,
) ([]string, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if err := lockGroupRow(ctx, tx, id); err != nil {
		return nil, err
	}
	var role MemberRole
	if err := tx.QueryRow(ctx, `
		SELECT role FROM chat_participants WHERE chat_id = $1 AND user_id = $2 FOR UPDATE
	`, id, actor).Scan(&role); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotMember
		}
		return nil, err
	}
	var before groupRow
	if err := tx.QueryRow(ctx, `
		SELECT title, description, avatar_url, history_enabled, history_mode, history_limit,
		       text_permission, stickers_permission, audio_permission, media_permission,
		       posting_permission, info_permission, posting_permission_until
		FROM chats WHERE id = $1
	`, id).Scan(&before.Title, &before.Description, &before.AvatarURL, &before.HistoryEnabled,
		&before.HistoryMode, &before.HistoryLimit, &before.TextPermission, &before.StickersPermission,
		&before.AudioPermission, &before.MediaPermission, &before.PostingPermission,
		&before.InfoPermission, &before.PostingUntil); err != nil {
		return nil, err
	}
	rulesTouched := histEnabled != nil || histMode != nil || histLimit != nil || permissions != nil
	if rulesTouched && role != RoleAdmin {
		return nil, ErrNotAdmin
	}
	if (title != nil || description != nil || avatar != nil) &&
		roleRank(role) < roleRank(MemberRole(before.InfoPermission)) {
		return nil, ErrNotAdmin
	}

	var changed []string
	if title != nil && *title != deref(before.Title) {
		changed = append(changed, "renamed")
	}
	if description != nil && *description != deref(before.Description) {
		changed = append(changed, "description_changed")
	}
	if avatar != nil && *avatar != deref(before.AvatarURL) {
		changed = append(changed, "photo_changed")
	}
	if rulesChanged(before, histEnabled, histMode, histLimit, permissions) {
		changed = append(changed, "permissions_changed")
	}

	// Single UPDATE with COALESCE for optional fields.
	if _, err := tx.Exec(ctx, `
		UPDATE chats SET
			title = COALESCE($2, title),
			description = COALESCE($3, description),
			avatar_url = CASE WHEN $4::text IS NULL THEN avatar_url ELSE NULLIF($4::text, '') END,
			history_enabled = COALESCE($5, history_enabled),
			history_mode = COALESCE($6, history_mode),
			history_limit = COALESCE($7, history_limit),
			text_permission = COALESCE($8, text_permission),
			stickers_permission = COALESCE($9, stickers_permission),
			audio_permission = COALESCE($10, audio_permission),
			media_permission = COALESCE($11, media_permission),
			posting_permission = COALESCE($12, posting_permission),
			posting_permission_until = CASE WHEN $13::boolean THEN $14 ELSE posting_permission_until END,
			info_permission = COALESCE($15, info_permission)
		WHERE id = $1 AND type = 'group'
	`, id, title, description, avatar, histEnabled, histMode, histLimit,
		permissionValue(permissions, func(p GroupPermissions) PermissionLevel { return p.Text }),
		permissionValue(permissions, func(p GroupPermissions) PermissionLevel { return p.Stickers }),
		permissionValue(permissions, func(p GroupPermissions) PermissionLevel { return p.Audio }),
		permissionValue(permissions, func(p GroupPermissions) PermissionLevel { return p.Media }),
		permissionValue(permissions, func(p GroupPermissions) PermissionLevel { return p.Posting }),
		permissions != nil, permissionUntil(permissions),
		permissionValue(permissions, func(p GroupPermissions) PermissionLevel { return p.EditInfo })); err != nil {
		return nil, err
	}
	if avatar != nil {
		if err := mediakeep.Keep(ctx, tx, actor, *avatar); err != nil {
			return nil, err
		}
	}
	for _, event := range changed {
		if err := insertSystemTx(ctx, tx, id, actor, "group:"+event+":"+actor.String()); err != nil {
			return nil, err
		}
	}
	return changed, tx.Commit(ctx)
}

// permissionValue is the new value of one permission, or nil to leave it as
// it is: no permissions sent, or this one left empty.
func permissionValue(p *GroupPermissions, pick func(GroupPermissions) PermissionLevel) any {
	if p == nil {
		return nil
	}
	if v := pick(*p); v != "" {
		return v
	}
	return nil
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// rulesChanged says whether a patch changes the history or permission rules
// from what the group has now, so a save that changes nothing leaves no notice.
func rulesChanged(before groupRow, histEnabled *bool, histMode *HistoryMode, histLimit *int, p *GroupPermissions) bool {
	if histEnabled != nil && *histEnabled != before.HistoryEnabled {
		return true
	}
	if histMode != nil && string(*histMode) != before.HistoryMode {
		return true
	}
	if histLimit != nil && *histLimit != before.HistoryLimit {
		return true
	}
	if p == nil {
		return false
	}
	differs := func(next PermissionLevel, current string) bool { return next != "" && string(next) != current }
	if differs(p.Text, before.TextPermission) || differs(p.Stickers, before.StickersPermission) ||
		differs(p.Audio, before.AudioPermission) || differs(p.Media, before.MediaPermission) ||
		differs(p.Posting, before.PostingPermission) || differs(p.EditInfo, before.InfoPermission) {
		return true
	}
	switch {
	case p.PostingUntil == nil && before.PostingUntil == nil:
		return false
	case p.PostingUntil == nil || before.PostingUntil == nil:
		return true
	default:
		return !p.PostingUntil.Equal(*before.PostingUntil)
	}
}

func permissionUntil(p *GroupPermissions) any {
	if p == nil {
		return nil
	}
	return p.PostingUntil
}

// AddMemberWithHistory adds someone and decides, once, how far back they can
// read.
//
// `shareHistory` false stamps history_from with now, so they see the group
// from their arrival onwards. The decision belongs to whoever is adding, at
// the moment of adding — a group-wide switch could be flipped later and
// retroactively expose a conversation to someone who joined under other terms.
// Returns whether someone actually joined. A caller who was already a member
// changes nothing, and the group should not announce it or rotate its keys.
func (r *Repository) AddMemberWithHistory(ctx context.Context, chatID, userID uuid.UUID, role MemberRole, shareHistory bool) (bool, error) {
	var from any
	if !shareHistory {
		from = time.Now()
	}
	tag, err := r.db.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, role, history_from)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (chat_id, user_id) DO NOTHING
	`, chatID, userID, role, from)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

func (r *Repository) AddMember(ctx context.Context, chatID, userID uuid.UUID, role MemberRole) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, role)
		VALUES ($1, $2, $3)
		ON CONFLICT (chat_id, user_id) DO NOTHING
	`, chatID, userID, string(role))
	return err
}

func (r *Repository) RemoveMember(ctx context.Context, chatID, userID uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `
		DELETE FROM chat_participants WHERE chat_id = $1 AND user_id = $2
	`, chatID, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (r *Repository) SetRole(ctx context.Context, chatID, userID uuid.UUID, role MemberRole) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE chat_participants SET role = $3
		WHERE chat_id = $1 AND user_id = $2
	`, chatID, userID, string(role))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (r *Repository) AdminCount(ctx context.Context, chatID uuid.UUID) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM chat_participants
		WHERE chat_id = $1 AND role = 'admin'
	`, chatID).Scan(&n)
	return n, err
}

func (r *Repository) InsertSystem(ctx context.Context, chatID, actor uuid.UUID, text string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO messages (chat_id, sender_id, content, message_type)
		VALUES ($1, $2, $3, 'system')
	`, chatID, actor, text)
	return err
}
