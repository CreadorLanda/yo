package integrations

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// socialRow is a social app someone connected, with the account it goes
// through.
type socialRow struct {
	UserID       uuid.UUID
	Toolkit      string
	PageID       string
	PageName     string
	AutoStories  bool
	AutoPosts    bool
	AutoChannels bool
	Inbox        bool
	InChats      bool
	LookedAt     *time.Time
	NewsAt       *time.Time
	Fails        int

	AccountID    string
	AccountLabel string
	AccountRef   string
}

const socialColumns = `s.user_id, s.toolkit, s.page_id, s.page_name, s.auto_stories, s.auto_posts, s.auto_channels,
	s.inbox, s.in_chats, s.looked_at, s.news_at, s.fails, c.provider_account_id, c.account_label, c.account_ref`

func scanSocial(row pgx.Row) (socialRow, error) {
	var s socialRow
	err := row.Scan(&s.UserID, &s.Toolkit, &s.PageID, &s.PageName, &s.AutoStories, &s.AutoPosts, &s.AutoChannels,
		&s.Inbox, &s.InChats, &s.LookedAt, &s.NewsAt, &s.Fails, &s.AccountID, &s.AccountLabel, &s.AccountRef)
	return s, err
}

func collectSocial(rows pgx.Rows, err error) ([]socialRow, error) {
	if err != nil {
		return nil, fmt.Errorf("list social apps: %w", err)
	}
	defer rows.Close()
	var out []socialRow
	for rows.Next() {
		s, err := scanSocial(rows)
		if err != nil {
			return nil, fmt.Errorf("list social apps: %w", err)
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// Social is every social app of someone's that is connected.
func (r *Repository) Social(ctx context.Context, userID uuid.UUID) ([]socialRow, error) {
	return collectSocial(r.db.Query(ctx, `
		SELECT `+socialColumns+`
		FROM integration_social s JOIN integration_connections c ON c.user_id = s.user_id AND c.toolkit = s.toolkit
		WHERE s.user_id = $1 AND c.status = 'active' ORDER BY s.toolkit
	`, userID))
}

// SocialOf is one of them.
func (r *Repository) SocialOf(ctx context.Context, userID uuid.UUID, toolkit string) (socialRow, error) {
	s, err := scanSocial(r.db.QueryRow(ctx, `
		SELECT `+socialColumns+`
		FROM integration_social s JOIN integration_connections c ON c.user_id = s.user_id AND c.toolkit = s.toolkit
		WHERE s.user_id = $1 AND s.toolkit = $2 AND c.status = 'active'
	`, userID, toolkit))
	if errors.Is(err, pgx.ErrNoRows) {
		return s, ErrNotConnected
	}
	return s, err
}

// Rename is an account that could not be named when it was connected.
func (r *Repository) Rename(ctx context.Context, userID uuid.UUID, toolkit, label, ref string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE integration_connections SET account_label = $3, account_ref = $4 WHERE user_id = $1 AND toolkit = $2
	`, userID, toolkit, label, ref)
	return err
}

// StartSocial is an account that was just connected, or connected again. What
// was chosen before stays; the conversations are found again, since it may be
// another account.
func (r *Repository) StartSocial(ctx context.Context, userID uuid.UUID, toolkit string) error {
	_, err := r.db.Exec(ctx, `
		WITH gone AS (DELETE FROM integration_threads WHERE user_id = $1 AND toolkit = $2)
		INSERT INTO integration_social (user_id, toolkit) VALUES ($1, $2)
		ON CONFLICT (user_id, toolkit) DO UPDATE SET looked_at = NULL, look_at = now(), news_at = NULL, fails = 0
	`, userID, toolkit)
	if err != nil {
		return fmt.Errorf("start social app: %w", err)
	}
	return nil
}

// SetPage chooses the page. The conversations of another one are not its.
func (r *Repository) SetPage(ctx context.Context, userID uuid.UUID, toolkit string, page Target) error {
	_, err := r.db.Exec(ctx, `
		WITH changed AS (
			UPDATE integration_social SET page_id = $3, page_name = $4, looked_at = NULL, look_at = now(), news_at = NULL, fails = 0
			WHERE user_id = $1 AND toolkit = $2 AND page_id <> $3
			RETURNING user_id, toolkit
		)
		DELETE FROM integration_threads t USING changed c WHERE t.user_id = c.user_id AND t.toolkit = c.toolkit
	`, userID, toolkit, page.ID, page.Name)
	if err != nil {
		return fmt.Errorf("set page: %w", err)
	}
	return nil
}

// SetSocial changes what was asked, and leaves the rest. Turning the messages
// off forgets the conversations.
func (r *Repository) SetSocial(ctx context.Context, userID uuid.UUID, toolkit string, req SocialRequest) error {
	_, err := r.db.Exec(ctx, `
		WITH gone AS (
			DELETE FROM integration_threads WHERE user_id = $1 AND toolkit = $2 AND NOT COALESCE($6, TRUE)
		)
		UPDATE integration_social SET
			auto_stories = COALESCE($3, auto_stories), auto_posts = COALESCE($4, auto_posts),
			auto_channels = COALESCE($5, auto_channels), inbox = COALESCE($6, inbox), in_chats = COALESCE($7, in_chats),
			looked_at = CASE WHEN COALESCE($6, inbox) = inbox THEN looked_at END,
			look_at = CASE WHEN COALESCE($6, inbox) = inbox THEN look_at ELSE now() END,
			fails = CASE WHEN COALESCE($6, inbox) = inbox THEN fails ELSE 0 END
		WHERE user_id = $1 AND toolkit = $2
	`, userID, toolkit, req.AutoStories, req.AutoPosts, req.AutoChannels, req.Inbox, req.InChats)
	if err != nil {
		return fmt.Errorf("set social app: %w", err)
	}
	return nil
}

// ── Looking for messages ────────────────────────────────────────────────────

// DueLooks takes the accounts whose turn it is to be looked at. Nobody else
// takes them before lease is over.
func (r *Repository) DueLooks(ctx context.Context, limit int, lease time.Duration) ([]socialRow, error) {
	return collectSocial(r.db.Query(ctx, `
		WITH due AS (
			SELECT s.user_id, s.toolkit FROM integration_social s
			JOIN integration_connections c ON c.user_id = s.user_id AND c.toolkit = s.toolkit
			WHERE s.inbox AND s.look_at <= now() AND c.status = 'active' AND (s.toolkit <> 'facebook' OR s.page_id <> '')
			ORDER BY s.look_at LIMIT $1 FOR UPDATE OF s SKIP LOCKED
		)
		UPDATE integration_social s SET look_at = now() + $2::interval
		FROM due, integration_connections c
		WHERE s.user_id = due.user_id AND s.toolkit = due.toolkit AND c.user_id = s.user_id AND c.toolkit = s.toolkit
		RETURNING `+socialColumns, limit, lease))
}

// Looked says when to look next. news is whether something was found.
func (r *Repository) Looked(ctx context.Context, userID uuid.UUID, toolkit string, ok, news bool, next time.Time) error {
	_, err := r.db.Exec(ctx, `
		UPDATE integration_social SET look_at = $5,
			looked_at = CASE WHEN $3 THEN now() ELSE looked_at END,
			fails = CASE WHEN $3 THEN 0 ELSE fails + 1 END,
			news_at = CASE WHEN $4 THEN now() ELSE news_at END
		WHERE user_id = $1 AND toolkit = $2
	`, userID, toolkit, ok, news, next)
	if err != nil {
		return fmt.Errorf("save look: %w", err)
	}
	return nil
}

// ── Conversations ───────────────────────────────────────────────────────────

type threadRow struct {
	ID         uuid.UUID
	UserID     uuid.UUID
	Toolkit    string
	Ref        string
	PersonID   string
	PersonName string
	UpdatedAt  time.Time
	LastInAt   *time.Time
	LastAt     time.Time
	Mine       bool
	Unread     int
	// ReadAt is the time of the last message the person has seen.
	ReadAt time.Time
	// LastText is the first words of the last message. They are not kept: Sealed
	// is, which only the person's phones open. LastKind is what came with it.
	LastText   string
	Sealed     string
	LastKind   string
	PinnedAt   *time.Time
	Muted      bool
	ArchivedAt *time.Time
}

const threadColumns = `t.id, t.user_id, t.toolkit, t.ref, t.person_id, t.person_name, t.updated_at, t.last_in_at, t.last_at, t.mine, t.unread, t.read_at,
	t.last_sealed, t.last_kind, t.pinned_at, t.muted, t.archived_at`

func scanThread(row pgx.Row) (threadRow, error) {
	var t threadRow
	err := row.Scan(&t.ID, &t.UserID, &t.Toolkit, &t.Ref, &t.PersonID, &t.PersonName, &t.UpdatedAt, &t.LastInAt, &t.LastAt, &t.Mine, &t.Unread, &t.ReadAt,
		&t.Sealed, &t.LastKind, &t.PinnedAt, &t.Muted, &t.ArchivedAt)
	return t, err
}

// Threads lists someone's conversations, the latest first. toolkit is empty for
// every app.
func (r *Repository) Threads(ctx context.Context, userID uuid.UUID, toolkit string, limit int) ([]threadRow, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+threadColumns+` FROM integration_threads t
		JOIN integration_connections c ON c.user_id = t.user_id AND c.toolkit = t.toolkit
		WHERE t.user_id = $1 AND ($2 = '' OR t.toolkit = $2) AND c.status = 'active'
		ORDER BY t.last_at DESC LIMIT $3
	`, userID, toolkit, limit)
	if err != nil {
		return nil, fmt.Errorf("list threads: %w", err)
	}
	defer rows.Close()
	var out []threadRow
	for rows.Next() {
		t, err := scanThread(rows)
		if err != nil {
			return nil, fmt.Errorf("list threads: %w", err)
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

// Thread is one of someone's own.
func (r *Repository) Thread(ctx context.Context, userID, id uuid.UUID) (threadRow, error) {
	t, err := scanThread(r.db.QueryRow(ctx, `SELECT `+threadColumns+` FROM integration_threads t WHERE t.id = $1 AND t.user_id = $2`, id, userID))
	if errors.Is(err, pgx.ErrNoRows) {
		return t, ErrNotFound
	}
	return t, err
}

// SaveThread keeps what a look found. What was read meanwhile stays read, and
// the other person's last message never goes back in time.
func (r *Repository) SaveThread(ctx context.Context, t threadRow) (threadRow, error) {
	saved, err := scanThread(r.db.QueryRow(ctx, `
		INSERT INTO integration_threads AS t (user_id, toolkit, ref, person_id, person_name, updated_at, last_in_at, last_at, mine, unread, read_at, last_sealed, last_kind)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		ON CONFLICT (user_id, toolkit, ref) DO UPDATE SET
			person_id = COALESCE(NULLIF(EXCLUDED.person_id, ''), t.person_id),
			person_name = COALESCE(NULLIF(EXCLUDED.person_name, ''), t.person_name),
			updated_at = GREATEST(EXCLUDED.updated_at, t.updated_at),
			last_in_at = GREATEST(EXCLUDED.last_in_at, t.last_in_at),
			last_at = GREATEST(EXCLUDED.last_at, t.last_at),
			mine = CASE WHEN EXCLUDED.last_at >= t.last_at THEN EXCLUDED.mine ELSE t.mine END,
			last_sealed = CASE WHEN EXCLUDED.last_at >= t.last_at THEN EXCLUDED.last_sealed ELSE t.last_sealed END,
			last_kind = CASE WHEN EXCLUDED.last_at >= t.last_at THEN EXCLUDED.last_kind ELSE t.last_kind END,
			unread = CASE WHEN t.read_at > EXCLUDED.read_at THEN t.unread ELSE EXCLUDED.unread END,
			read_at = GREATEST(EXCLUDED.read_at, t.read_at)
		RETURNING `+threadColumns, t.UserID, t.Toolkit, t.Ref, t.PersonID, t.PersonName, t.UpdatedAt, t.LastInAt, t.LastAt, t.Mine, t.Unread, t.ReadAt,
		t.Sealed, t.LastKind))
	if err != nil {
		return t, fmt.Errorf("save thread: %w", err)
	}
	return saved, nil
}

// KeepThread pins, mutes or archives one, and leaves the rest as it is.
func (r *Repository) KeepThread(ctx context.Context, userID, id uuid.UUID, req ThreadRequest) (threadRow, error) {
	t, err := scanThread(r.db.QueryRow(ctx, `
		UPDATE integration_threads t SET
			pinned_at = CASE WHEN $3::bool IS NULL THEN pinned_at WHEN $3 THEN COALESCE(pinned_at, now()) END,
			muted = COALESCE($4, muted),
			archived_at = CASE WHEN $5::bool IS NULL THEN archived_at WHEN $5 THEN COALESCE(archived_at, now()) END
		WHERE id = $1 AND user_id = $2
		RETURNING `+threadColumns, id, userID, req.Pinned, req.Muted, req.Archived))
	if errors.Is(err, pgx.ErrNoRows) {
		return t, ErrNotFound
	}
	if err != nil {
		return t, fmt.Errorf("keep thread: %w", err)
	}
	return t, nil
}

// CloseThread is Meta saying that it is too late to answer, whatever we
// thought.
func (r *Repository) CloseThread(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx, `UPDATE integration_threads SET last_in_at = NULL WHERE id = $1`, id)
	return err
}

// ── Shares ──────────────────────────────────────────────────────────────────

type shareRow struct {
	ID        uuid.UUID
	UserID    uuid.UUID
	Toolkit   string
	Kind      string
	Caption   string
	Media     []uuid.UUID
	Overlay   *uuid.UUID
	Token     string
	Status    string
	Reason    string
	Parts     int
	Part      int
	Container string
	Attempts  int
	CreatedAt time.Time
}

const shareColumns = `id, user_id, toolkit, kind, caption, media::text[], overlay, token, status, reason, parts, part, container, attempts, created_at`

func scanShare(row pgx.Row) (shareRow, error) {
	var s shareRow
	var media []string
	err := row.Scan(&s.ID, &s.UserID, &s.Toolkit, &s.Kind, &s.Caption, &media, &s.Overlay, &s.Token, &s.Status, &s.Reason,
		&s.Parts, &s.Part, &s.Container, &s.Attempts, &s.CreatedAt)
	if err != nil {
		return s, err
	}
	for _, m := range media {
		id, err := uuid.Parse(m)
		if err != nil {
			return s, err
		}
		s.Media = append(s.Media, id)
	}
	return s, nil
}

func collectShares(rows pgx.Rows, err error) ([]shareRow, error) {
	if err != nil {
		return nil, fmt.Errorf("list shares: %w", err)
	}
	defer rows.Close()
	var out []shareRow
	for rows.Next() {
		s, err := scanShare(rows)
		if err != nil {
			return nil, fmt.Errorf("list shares: %w", err)
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// AddShare queues one, unless the person already has limit on their way.
func (r *Repository) AddShare(ctx context.Context, s shareRow, limit int) (shareRow, error) {
	media := make([]string, len(s.Media))
	for i, id := range s.Media {
		media[i] = id.String()
	}
	out, err := scanShare(r.db.QueryRow(ctx, `
		INSERT INTO integration_shares (id, user_id, toolkit, kind, caption, media, overlay, token)
		SELECT $1, $2, $3, $4, $5, $6::uuid[], $7, $8
		WHERE (SELECT count(*) FROM integration_shares WHERE user_id = $2 AND status = 'queued') < $9
		ON CONFLICT (id) DO NOTHING
		RETURNING `+shareColumns, s.ID, s.UserID, s.Toolkit, s.Kind, s.Caption, media, s.Overlay, s.Token, limit))
	if errors.Is(err, pgx.ErrNoRows) {
		// Asked for before, or one too many.
		out, err = scanShare(r.db.QueryRow(ctx, `SELECT `+shareColumns+` FROM integration_shares WHERE id = $1`, s.ID))
		if errors.Is(err, pgx.ErrNoRows) {
			return out, ErrTooManyShares
		}
	}
	if err != nil {
		return out, fmt.Errorf("add share: %w", err)
	}
	return out, nil
}

// Shares lists someone's latest ones.
func (r *Repository) Shares(ctx context.Context, userID uuid.UUID, limit int) ([]shareRow, error) {
	return collectShares(r.db.Query(ctx, `
		SELECT `+shareColumns+` FROM integration_shares WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2
	`, userID, limit))
}

// DueShares takes the ones whose turn it is. Nobody else takes them before
// lease is over.
func (r *Repository) DueShares(ctx context.Context, limit int, lease time.Duration) ([]shareRow, error) {
	return collectShares(r.db.Query(ctx, `
		UPDATE integration_shares SET due_at = now() + $2::interval, attempts = attempts + 1
		WHERE id IN (
			SELECT id FROM integration_shares WHERE status = 'queued' AND due_at <= now()
			ORDER BY due_at LIMIT $1 FOR UPDATE SKIP LOCKED
		)
		RETURNING `+shareColumns, limit, lease))
}

// KeepShare saves how far one got, and when to go on.
func (r *Repository) KeepShare(ctx context.Context, s shareRow, due time.Time) error {
	_, err := r.db.Exec(ctx, `
		UPDATE integration_shares SET parts = $2, part = $3, container = $4, attempts = $5, reason = $6, due_at = $7
		WHERE id = $1 AND status = 'queued'
	`, s.ID, s.Parts, s.Part, s.Container, s.Attempts, s.Reason, due)
	if err != nil {
		return fmt.Errorf("keep share: %w", err)
	}
	return nil
}

// EndShare is one published, or given up on. What it said is not kept. False
// when it had ended before.
func (r *Repository) EndShare(ctx context.Context, id uuid.UUID, status, reason string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE integration_shares SET status = $2, reason = $3, caption = '', container = '', ended_at = now()
		WHERE id = $1 AND status = 'queued'
	`, id, status, reason)
	if err != nil {
		return false, fmt.Errorf("end share: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}

// StopShares gives up on what is on its way to an app that was disconnected.
func (r *Repository) StopShares(ctx context.Context, userID uuid.UUID, toolkit string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE integration_shares SET status = 'failed', reason = $3, caption = '', container = '', ended_at = now()
		WHERE user_id = $1 AND toolkit = $2 AND status = 'queued'
	`, userID, toolkit, reasonOff)
	return err
}

// ShareByToken is one still on its way, for whoever fetches its files.
func (r *Repository) ShareByToken(ctx context.Context, token string) (shareRow, error) {
	s, err := scanShare(r.db.QueryRow(ctx, `
		SELECT `+shareColumns+` FROM integration_shares
		WHERE token = $1 AND status = 'queued'
	`, token))
	if errors.Is(err, pgx.ErrNoRows) {
		return s, ErrNotFound
	}
	return s, err
}

// AddSend lets a photo of someone's be fetched with a token, until a time.
func (r *Repository) AddSend(ctx context.Context, userID uuid.UUID, token string, until time.Time) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `INSERT INTO integration_sends (user_id, token, until) VALUES ($1, $2, $3) RETURNING id`, userID, token, until).Scan(&id)
	if err != nil {
		return id, fmt.Errorf("add send: %w", err)
	}
	return id, nil
}

// SendByToken is one that can still be fetched.
func (r *Repository) SendByToken(ctx context.Context, token string) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `SELECT id FROM integration_sends WHERE token = $1 AND until > now()`, token).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return id, ErrNotFound
	}
	return id, err
}

// OnTheirWay is every share and every photo whose files are still needed.
func (r *Repository) OnTheirWay(ctx context.Context) (map[uuid.UUID]bool, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id FROM integration_shares WHERE status = 'queued'
		UNION ALL SELECT id FROM integration_sends WHERE until > now()
	`)
	if err != nil {
		return nil, fmt.Errorf("list queued shares: %w", err)
	}
	defer rows.Close()
	out := map[uuid.UUID]bool{}
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out[id] = true
	}
	return out, rows.Err()
}

// PurgeShares forgets the shares that ended a week ago, and the photos that
// were fetched.
func (r *Repository) PurgeShares(ctx context.Context) error {
	if _, err := r.db.Exec(ctx, `DELETE FROM integration_shares WHERE ended_at < now() - interval '7 days'`); err != nil {
		return err
	}
	_, err := r.db.Exec(ctx, `DELETE FROM integration_sends WHERE until < now()`)
	return err
}

// PurgeThreads forgets the conversations whose last message is older than life.
func (r *Repository) PurgeThreads(ctx context.Context, life time.Duration) error {
	if _, err := r.db.Exec(ctx, `DELETE FROM integration_threads WHERE last_at < $1`, time.Now().Add(-life)); err != nil {
		return fmt.Errorf("purge threads: %w", err)
	}
	return nil
}
