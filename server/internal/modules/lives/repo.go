package lives

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

// Live is one broadcast.
type Live struct {
	ID uuid.UUID `json:"id"`
	// At most one of these is set: where the broadcast lives. Neither means it
	// was started from Stories and its audience is whoever the host picked.
	ChannelID *uuid.UUID `json:"channel_id,omitempty"`
	ChatID    *uuid.UUID `json:"chat_id,omitempty"`
	HostID    uuid.UUID  `json:"host_id"`
	HostName  string     `json:"host_name"`
	// HostAvatar is empty when they do not show their photo to everyone.
	HostAvatar string     `json:"host_avatar,omitempty"`
	Title      string     `json:"title"`
	StartedAt  time.Time  `json:"started_at"`
	EndedAt    *time.Time `json:"ended_at,omitempty"`
	// Viewers is the audience right now, excluding the host. Once the
	// broadcast ends this is zero and PeakViewers is what is left.
	Viewers     int `json:"viewers"`
	PeakViewers int `json:"peak_viewers"`
	// Audience is who may watch: place, contacts, selected or public.
	Audience AudienceKind `json:"audience"`
	// Joint means started in a direct chat, so both people host it.
	Joint           bool  `json:"joint"`
	CommentsEnabled bool  `json:"comments_enabled"`
	Hearts          int64 `json:"hearts"`
	// Mode is solo, guests, voice or screen (#575).
	Mode string `json:"mode"`
	// Seats is how many people besides the hosts can be on at once.
	Seats int `json:"seats"`
	// SeatPolicy is how a viewer gets a seat: request, free or invite.
	SeatPolicy string `json:"seat_policy"`
	// CoverMediaID is the optional cover picture; CoverURL is where it is read.
	CoverMediaID *uuid.UUID `json:"-"`
	CoverURL     string     `json:"cover_url,omitempty"`
}

// AudienceKind is who may watch a live.
type AudienceKind string

const (
	// AudiencePlace is the members of the chat, group or channel.
	AudiencePlace AudienceKind = "place"
	// AudienceContacts is everyone a host has a conversation with.
	AudienceContacts AudienceKind = "contacts"
	// AudienceSelected is the people the host picked, plus anyone invited.
	AudienceSelected AudienceKind = "selected"
	// AudiencePublic is anyone who has the link.
	AudiencePublic AudienceKind = "public"
)

func (a AudienceKind) valid() bool {
	switch a {
	case AudiencePlace, AudienceContacts, AudienceSelected, AudiencePublic:
		return true
	}
	return false
}

// Running reports whether it is still on.
func (l Live) Running() bool { return l.EndedAt == nil }

type StartInput struct {
	ChannelID *uuid.UUID
	ChatID    *uuid.UUID
	Title     string
	// Audience defaults to the place when there is one, and to contacts for a
	// live from Stories.
	Audience AudienceKind
	// Viewers is the guest list for a 'selected' audience.
	Viewers []uuid.UUID
	// Cohost is the other person in a direct chat. Set by the service, never
	// taken from the request.
	Cohost *uuid.UUID
	// Mode, Seats and SeatPolicy are normalised by the service (#575).
	Mode       string
	Seats      int
	SeatPolicy string
	// CoverMediaID is a picture the host uploaded for the live; it must be
	// theirs and an image.
	CoverMediaID *uuid.UUID
}

type Repo struct{ db *pgxpool.Pool }

func NewRepo(db *pgxpool.Pool) *Repo { return &Repo{db: db} }

var liveColumns = `
	l.id, l.channel_id, l.chat_id, l.host_id, COALESCE(u.display_name, ''), ` + contacts.PublicAvatar("u") + `,
	l.title, l.started_at, l.ended_at, l.peak_viewers,
	(SELECT count(*) FROM live_viewers v WHERE v.live_id = l.id AND v.left_at IS NULL),
	l.audience, l.joint, l.comments_enabled, l.hearts,
	l.mode, l.seats, l.seat_policy, l.cover_media_id
`

func scanLive(row pgx.Row) (Live, error) {
	var l Live
	err := row.Scan(&l.ID, &l.ChannelID, &l.ChatID, &l.HostID, &l.HostName, &l.HostAvatar,
		&l.Title, &l.StartedAt, &l.EndedAt, &l.PeakViewers, &l.Viewers,
		&l.Audience, &l.Joint, &l.CommentsEnabled, &l.Hearts,
		&l.Mode, &l.Seats, &l.SeatPolicy, &l.CoverMediaID)
	if l.CoverMediaID != nil {
		l.CoverURL = "/api/media/" + l.CoverMediaID.String() + "/file"
	}
	return l, err
}

// Start opens a broadcast.
//
// Refuses when one is already running in the same place. The unique partial
// indexes make that the database's answer rather than a check-then-insert,
// which two people pressing "go live" at the same moment would both pass.
func (r *Repo) Start(ctx context.Context, in StartInput, host uuid.UUID) (Live, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Live{}, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	if in.Audience == "" {
		in.Audience = AudienceContacts
		if in.ChannelID != nil || in.ChatID != nil {
			in.Audience = AudiencePlace
		}
	}

	if in.Mode == "" {
		in.Mode, in.Seats, in.SeatPolicy = ModeSolo, modeSeats[ModeSolo], SeatsRequest
	}

	// The cover must be the host's own picture, still on the server.
	if in.CoverMediaID != nil {
		var ok bool
		if err := tx.QueryRow(ctx, `
			SELECT EXISTS (SELECT 1 FROM media_objects
			               WHERE id = $1 AND owner_id = $2 AND kind = 'image' AND purged_at IS NULL)
		`, *in.CoverMediaID, host).Scan(&ok); err != nil {
			return Live{}, err
		}
		if !ok {
			return Live{}, ErrInvalid
		}
	}

	var id uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO lives (channel_id, chat_id, host_id, title, audience, joint, mode, seats, seat_policy, cover_media_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id
	`, in.ChannelID, in.ChatID, host, in.Title, in.Audience, in.Cohost != nil,
		in.Mode, in.Seats, in.SeatPolicy, in.CoverMediaID).Scan(&id)
	if err != nil {
		if isUniqueViolation(err) {
			return Live{}, ErrAlreadyLive
		}
		return Live{}, err
	}

	// The other person in a joint live is a co-host and a moderator from the
	// start, waiting to answer like a ringing call.
	if in.Cohost != nil {
		if _, err := tx.Exec(ctx, `
			INSERT INTO live_members (live_id, user_id, cohost, cohost_answer, moderator, invited_by)
			VALUES ($1, $2, TRUE, 'pending', TRUE, $3)
		`, id, *in.Cohost, host); err != nil {
			return Live{}, err
		}
	}
	for _, v := range in.Viewers {
		if v == host {
			continue
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO live_members (live_id, user_id, allowed, invited_by)
			VALUES ($1, $2, TRUE, $3)
			ON CONFLICT (live_id, user_id) DO UPDATE SET allowed = TRUE
		`, id, v, host); err != nil {
			return Live{}, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return Live{}, err
	}
	return r.Get(ctx, id)
}

func (r *Repo) Get(ctx context.Context, id uuid.UUID) (Live, error) {
	return scanLive(r.db.QueryRow(ctx, `
		SELECT `+liveColumns+`
		FROM lives l LEFT JOIN users u ON u.id = l.host_id
		WHERE l.id = $1
	`, id))
}

// RunningFor lists the broadcasts this user may watch right now.
//
// The same rules as Join, in one query: a place audience follows the chat or
// channel (a public channel admits anyone); contacts and public lives show to
// the hosts' contacts; a selected live shows to its guest list. Anyone with a
// part in a live sees it, and a ban hides it.
func (r *Repo) RunningFor(ctx context.Context, userID uuid.UUID) ([]Live, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+liveColumns+`
		FROM lives l
		LEFT JOIN users u ON u.id = l.host_id
		LEFT JOIN channels c ON c.id = l.channel_id
		WHERE l.ended_at IS NULL
		  AND NOT EXISTS (SELECT 1 FROM live_bans b WHERE b.live_id = l.id AND b.user_id = $1)
		  AND (
		    l.host_id = $1
		    OR EXISTS (SELECT 1 FROM live_members m
		               WHERE m.live_id = l.id AND m.user_id = $1
		                 AND (m.cohost OR m.moderator OR m.allowed OR m.stage IS NOT NULL))
		    OR (l.audience = 'place' AND (
		        (l.channel_id IS NOT NULL AND (
		            c.visibility = 'public'
		            OR EXISTS (SELECT 1 FROM channel_members m
		                       WHERE m.channel_id = l.channel_id AND m.user_id = $1)
		        ))
		        OR
		        (l.chat_id IS NOT NULL AND EXISTS (
		            SELECT 1 FROM chat_participants p
		            WHERE p.chat_id = l.chat_id AND p.user_id = $1))
		    ))
		    OR (l.audience IN ('contacts', 'public') AND EXISTS (
		        SELECT 1
		        FROM chat_participants me
		        JOIN chats dc ON dc.id = me.chat_id AND dc.type = 'direct' AND dc.status = 'active'
		        JOIN chat_participants them ON them.chat_id = dc.id AND them.user_id <> me.user_id
		        WHERE me.user_id = $1
		          AND (them.user_id = l.host_id OR them.user_id IN (
		              SELECT h.user_id FROM live_members h WHERE h.live_id = l.id AND h.cohost))
		    ))
		  )
		ORDER BY l.started_at DESC
		LIMIT 50
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Live{}
	for rows.Next() {
		l, err := scanLive(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, l)
	}
	return out, rows.Err()
}

// Watch adds someone to the audience and returns the new count.
//
// Rejoining clears left_at rather than inserting again: someone whose
// connection dropped and came back is one viewer, not two, and a counter that
// only goes up is a counter nobody can trust.
func (r *Repo) Watch(ctx context.Context, liveID, userID uuid.UUID) (Arrival, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Arrival{}, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var endedAt *time.Time
	if err := tx.QueryRow(ctx, `
		SELECT ended_at FROM lives WHERE id = $1 FOR UPDATE
	`, liveID).Scan(&endedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Arrival{}, ErrNoLive
		}
		return Arrival{}, err
	}
	if endedAt != nil {
		return Arrival{}, ErrNoLive
	}
	// The live's row is locked above, so nobody else is changing this one.
	var in Arrival
	var gone *bool
	if err := tx.QueryRow(ctx, `
		SELECT (SELECT left_at IS NOT NULL FROM live_viewers WHERE live_id = $1 AND user_id = $2)
	`, liveID, userID).Scan(&gone); err != nil {
		return Arrival{}, err
	}
	in.First, in.Back = gone == nil, gone != nil && *gone
	if _, err := tx.Exec(ctx, `
		INSERT INTO live_viewers (live_id, user_id) VALUES ($1, $2)
		ON CONFLICT (live_id, user_id)
		DO UPDATE SET left_at = NULL, last_seen_at = NOW(), joined_at = COALESCE(live_viewers.joined_at, NOW())
	`, liveID, userID); err != nil {
		return Arrival{}, err
	}
	var n int
	if err := tx.QueryRow(ctx,
		`SELECT count(*) FROM live_viewers WHERE live_id = $1 AND left_at IS NULL`, liveID).Scan(&n); err != nil {
		return Arrival{}, err
	}
	// The peak is the number worth keeping: the live count vanishes with the
	// broadcast, and "42 people watched" is what remains of it.
	if _, err := tx.Exec(ctx,
		`UPDATE lives SET peak_viewers = $2 WHERE id = $1 AND peak_viewers < $2`, liveID, n); err != nil {
		return Arrival{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return Arrival{}, err
	}
	in.Viewers = n
	return in, nil
}

// Heartbeat refreshes a viewer lease, and says whether there was one. A missing
// or ended live is an error: the client must leave the room instead of keeping a
// stale audience row alive.
func (r *Repo) Heartbeat(ctx context.Context, liveID, userID uuid.UUID) (bool, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	var endedAt *time.Time
	if err := tx.QueryRow(ctx, `SELECT ended_at FROM lives WHERE id = $1 FOR UPDATE`, liveID).Scan(&endedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return false, ErrNoLive
		}
		return false, err
	}
	if endedAt != nil {
		return false, ErrNoLive
	}
	result, err := tx.Exec(ctx, `
		UPDATE live_viewers SET last_seen_at = NOW()
		WHERE live_id = $1 AND user_id = $2 AND left_at IS NULL
	`, liveID, userID)
	if err != nil {
		return false, err
	}
	return result.RowsAffected() > 0, tx.Commit(ctx)
}

// Unwatch takes someone out and returns the new count.
func (r *Repo) Unwatch(ctx context.Context, liveID, userID uuid.UUID) (int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	var endedAt *time.Time
	if err := tx.QueryRow(ctx, `SELECT ended_at FROM lives WHERE id = $1 FOR UPDATE`, liveID).Scan(&endedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, ErrNoLive
		}
		return 0, err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE live_viewers SET left_at = NOW()
		WHERE live_id = $1 AND user_id = $2 AND left_at IS NULL
	`, liveID, userID); err != nil {
		return 0, err
	}
	var n int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM live_viewers WHERE live_id = $1 AND left_at IS NULL`, liveID).Scan(&n); err != nil {
		return 0, err
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return n, nil
}

func (r *Repo) ViewerCount(ctx context.Context, liveID uuid.UUID) (int, error) {
	var n int
	err := r.db.QueryRow(ctx,
		`SELECT count(*) FROM live_viewers WHERE live_id = $1 AND left_at IS NULL`,
		liveID).Scan(&n)
	return n, err
}

// Watching is who has the broadcast open, for telling them the count changed.
func (r *Repo) Watching(ctx context.Context, liveID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx,
		`SELECT user_id FROM live_viewers WHERE live_id = $1 AND left_at IS NULL`, liveID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []uuid.UUID{}
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// End closes a broadcast and empties its audience.
//
// The viewers are marked as gone in the same statement, or a live that ended
// would keep reporting the people who were watching when it did.
func (r *Repo) End(ctx context.Context, liveID uuid.UUID) (bool, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var endedAt *time.Time
	if err := tx.QueryRow(ctx, `SELECT ended_at FROM lives WHERE id = $1 FOR UPDATE`, liveID).Scan(&endedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return false, ErrNoLive
		}
		return false, err
	}
	if endedAt != nil {
		return false, nil
	}
	if _, err := tx.Exec(ctx, `UPDATE lives SET ended_at = NOW() WHERE id = $1`, liveID); err != nil {
		return false, err
	}
	if _, err := tx.Exec(ctx,
		`UPDATE live_viewers SET left_at = NOW() WHERE live_id = $1 AND left_at IS NULL`,
		liveID); err != nil {
		return false, err
	}
	if err := tx.Commit(ctx); err != nil {
		return false, err
	}
	return true, nil
}

// SweepStale closes broadcasts nobody can still be in.
//
// The host is not a reliable reporter of the end: their phone may die, lose
// signal, or be closed mid-sentence. Without this a dead broadcast stays live
// forever and the audience is offered a room with nothing in it — the same
// fault calls had, for the same reason.
func (r *Repo) SweepStale(ctx context.Context, olderThan time.Duration) (int64, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	rows, err := tx.Query(ctx, `
		UPDATE lives SET ended_at = NOW()
		WHERE ended_at IS NULL AND started_at < NOW() - $1::interval
		RETURNING id
	`, olderThan.String())
	if err != nil {
		return 0, err
	}
	var ended []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return 0, err
		}
		ended = append(ended, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return 0, err
	}
	rows.Close()
	if len(ended) > 0 {
		endedStrings := make([]string, len(ended))
		for i, id := range ended {
			endedStrings[i] = id.String()
		}
		if _, err := tx.Exec(ctx, `
			UPDATE live_viewers SET left_at = NOW()
			WHERE live_id = ANY($1::uuid[]) AND left_at IS NULL
		`, endedStrings); err != nil {
			return 0, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return int64(len(ended)), nil
}

// OpenLives is every live on air with its hosts, co-hosts included.
func (r *Repo) OpenLives(ctx context.Context) ([]OpenLive, error) {
	rows, err := r.db.Query(ctx, `
		SELECT l.id, l.host_id, m.user_id
		FROM lives l
		LEFT JOIN live_members m ON m.live_id = l.id AND m.cohost
		WHERE l.ended_at IS NULL
		ORDER BY l.id
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []OpenLive
	for rows.Next() {
		var id, host uuid.UUID
		var cohost *uuid.UUID
		if err := rows.Scan(&id, &host, &cohost); err != nil {
			return nil, err
		}
		if len(out) == 0 || out[len(out)-1].ID != id {
			out = append(out, OpenLive{ID: id, Hosts: []uuid.UUID{host}})
		}
		if cohost != nil {
			last := &out[len(out)-1]
			last.Hosts = append(last.Hosts, *cohost)
		}
	}
	return out, rows.Err()
}

// SweepStaleViewers closes audience leases that stopped heartbeating. It
// deliberately runs independently from the live age sweep: a long broadcast
// may have a dead viewer while the host remains healthy.
func (r *Repo) SweepStaleViewers(ctx context.Context, olderThan time.Duration) (int64, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE live_viewers SET left_at = NOW()
		WHERE left_at IS NULL AND last_seen_at < NOW() - $1::interval
	`, olderThan.String())
	return tag.RowsAffected(), err
}

func isUniqueViolation(err error) bool {
	var pgErr interface{ SQLState() string }
	return errors.As(err, &pgErr) && pgErr.SQLState() == "23505"
}
