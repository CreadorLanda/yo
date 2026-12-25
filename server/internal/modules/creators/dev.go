package creators

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── trying it before it is sent ─────────────────────────────────────────────
//
// A session ties a folder on a computer to the phone of the same person. Each
// save is one more turn of it. Nobody else can open one: a code that somebody
// sends you runs nothing on your phone.

// Session is what a computer gets when it opens one.
type Session struct {
	ID        uuid.UUID `json:"session"`
	Link      string    `json:"link"`
	ExpiresAt time.Time `json:"expires_at"`
}

// Turn is what the phone gets of it: the last thing that was saved, sealed like
// anything else, with what was found in it.
type Turn struct {
	Session   uuid.UUID           `json:"session"`
	Kind      creations.Kind      `json:"kind"`
	Name      string              `json:"name"`
	Turn      int                 `json:"turn"`
	ExpiresAt time.Time           `json:"expires_at"`
	Manifest  *creations.Manifest `json:"manifest"`
	Findings  []creations.Finding `json:"findings"`
	URL       string              `json:"url"`
	URLClosed string              `json:"url_closed,omitempty"`
	Sealed
}

// OpenSession opens one. The oldest one makes room for a fourth.
func (s *Service) OpenSession(ctx context.Context, c Creator, kind creations.Kind, name string) (Session, error) {
	if !kind.Valid() {
		return Session{}, ErrInvalid
	}
	name, err := short(name, maxName, false)
	if err != nil || name == "" {
		return Session{}, ErrInvalid
	}
	until := s.now().Add(sessionLasts)
	id, closed, err := s.repo.NewSession(ctx, c.ID, kind, name, until)
	if err != nil {
		return Session{}, err
	}
	for _, old := range closed {
		s.ended(c.UserID, old)
	}
	return Session{ID: id, Link: s.cfg.Links + "/z/dev/" + id.String(), ExpiresAt: until.UTC().Truncate(time.Second)}, nil
}

// Sitting is a session in the list of the ones that are open.
type Sitting struct {
	Session   uuid.UUID      `json:"session"`
	Kind      creations.Kind `json:"kind"`
	Name      string         `json:"name"`
	Turn      int            `json:"turn"`
	CreatedAt time.Time      `json:"created_at"`
	ExpiresAt time.Time      `json:"expires_at"`
}

// OpenSessions are the ones of a creator, the last one first.
func (s *Service) OpenSessions(ctx context.Context, c Creator) ([]Sitting, error) {
	return s.repo.Sessions(ctx, c.ID, s.now())
}

func (s *Service) ended(user, id uuid.UUID) {
	s.sessions.close(id)
	s.tell(user, "creators.dev", map[string]any{"type": "creators.dev", "session": id, "closed": true})
}

// Turn is what the phone of whoever opened the session runs now. The computer
// hears that a phone is there.
func (s *Service) Turn(ctx context.Context, user, id uuid.UUID) (Turn, error) {
	d, err := s.repo.Session(ctx, user, id, s.now())
	if err != nil {
		return Turn{}, err
	}
	t := Turn{Session: id, Kind: d.Kind, Name: d.Name, Turn: d.Turn, ExpiresAt: d.ExpiresAt.UTC(), Findings: []creations.Finding{}}
	v, err := one(s.repo.LastTurn(ctx, id))
	if err != nil {
		return Turn{}, err
	}
	if v != nil {
		t.Manifest, t.Findings, t.Sealed = v.Manifest, v.Findings, v.Sealed
		t.URL = s.base(v.Kind, v.Creation, v.Hash, v.Network, true)
		if v.Kind == creations.Game && len(v.Network) > 0 {
			t.URLClosed = s.base(v.Kind, v.Creation, v.Hash, nil, true)
		}
	}
	s.sessions.publish(id, Event{Name: "seen", Data: map[string]any{"turn": d.Turn}})
	return t, nil
}

// Line is one thing that a phone says of what it runs.
type Line struct {
	Type  string `json:"type"` // "log" or "frames"
	At    int64  `json:"at,omitempty"`
	Level string `json:"level,omitempty"`
	Text  string `json:"text,omitempty"`
	Stack string `json:"stack,omitempty"`

	FPS    float64 `json:"fps,omitempty"`
	Worst  float64 `json:"worst,omitempty"`
	Long   int     `json:"long,omitempty"`
	Memory int64   `json:"memory,omitempty"`
}

const (
	maxLines = 200
	maxText  = 4096
)

var levels = []string{"debug", "log", "info", "warn", "error"}

// Log passes on to the computer what a phone says. It is written nowhere. A
// terminal will show it, so nothing in it can move a cursor or colour a screen.
func (s *Service) Log(ctx context.Context, user, id uuid.UUID, lines []json.RawMessage) error {
	if len(lines) > maxLines {
		return ErrTooBig
	}
	if _, err := s.repo.Session(ctx, user, id, s.now()); err != nil {
		return err
	}
	for _, raw := range lines {
		var l Line
		if json.Unmarshal(raw, &l) != nil {
			continue
		}
		switch l.Type {
		case "log":
			if !slices.Contains(levels, l.Level) {
				l.Level = "log"
			}
			l = Line{Type: "log", At: l.At, Level: l.Level, Text: printable(l.Text), Stack: printable(l.Stack)}
		case "frames":
			l = Line{Type: "frames", At: l.At, FPS: min(max(l.FPS, 0), 1000), Worst: min(max(l.Worst, 0), 1e6), Long: min(max(l.Long, 0), 1000), Memory: max(l.Memory, 0)}
		default:
			continue
		}
		s.sessions.publish(id, Event{Name: "log", Data: l})
	}
	return nil
}

func printable(text string) string {
	if r := []rune(text); len(r) > maxText {
		text = string(r[:maxText]) + "…"
	}
	return strings.Map(func(r rune) rune {
		if r == '\n' || r == '\t' {
			return r
		}
		if r < 0x20 || r >= 0x7f && r < 0xa0 {
			return -1
		}
		return r
	}, text)
}

// Follow is what the computer hears of a session, from after one that it heard
// before. The channel is closed with the session.
func (s *Service) Follow(ctx context.Context, c Creator, id uuid.UUID, after int64) (<-chan Event, func(), error) {
	if _, err := s.repo.Session(ctx, c.UserID, id, s.now()); err != nil {
		return nil, nil, err
	}
	events, stop := s.sessions.follow(id, after)
	if events == nil {
		return nil, nil, ErrTooMany
	}
	return events, stop, nil
}

// MayFollow says whether a computer that follows a session still may.
func (s *Service) MayFollow(ctx context.Context, header string, c Creator, id uuid.UUID) bool {
	if strings.HasPrefix(header, "Creator ") {
		if _, _, err := s.Authenticate(ctx, header); errors.Is(err, ErrToken) {
			return false
		}
	}
	_, err := s.repo.Session(ctx, c.UserID, id, s.now())
	return !errors.Is(err, ErrNotFound)
}

// CloseSession ends one, from the computer or from the phone. Its files go with
// the next sweep.
func (s *Service) CloseSession(ctx context.Context, user, id uuid.UUID) error {
	if err := s.repo.DropSession(ctx, user, id); err != nil {
		return err
	}
	s.ended(user, id)
	return nil
}

// ── who listens ─────────────────────────────────────────────────────────────

// Event is one thing that happened in a session.
type Event struct {
	ID   int64
	Name string // "log", "turn", "seen" or "closed"
	Data any
}

// sessions carries what a phone says to the computer of the same person. It is
// in memory only. The last lines wait for a computer that lost its connection.
type sessions struct {
	mu  sync.Mutex
	all map[uuid.UUID]*following
}

type following struct {
	last int64
	kept []Event
	ears map[chan Event]struct{}
	at   time.Time
}

const (
	keptEvents = 400
	// mostEars is how many may follow one session: a computer, and the ones that it
	// left behind when its line fell.
	mostEars = 8
)

func newSessions() *sessions { return &sessions{all: map[uuid.UUID]*following{}} }

func (s *sessions) of(id uuid.UUID) *following {
	f := s.all[id]
	if f == nil {
		f = &following{ears: map[chan Event]struct{}{}}
		s.all[id] = f
	}
	f.at = time.Now()
	return f
}

func (s *sessions) publish(id uuid.UUID, e Event) {
	s.mu.Lock()
	defer s.mu.Unlock()
	f := s.of(id)
	f.last++
	e.ID = f.last
	if f.kept = append(f.kept, e); len(f.kept) > keptEvents {
		f.kept = append([]Event(nil), f.kept[len(f.kept)-keptEvents:]...)
	}
	for ear := range f.ears {
		select {
		case ear <- e:
		default:
			// It does not keep up. It comes back and asks for what it missed.
			delete(f.ears, ear)
			close(ear)
		}
	}
}

// follow answers nothing when there are too many already.
func (s *sessions) follow(id uuid.UUID, after int64) (<-chan Event, func()) {
	s.mu.Lock()
	defer s.mu.Unlock()
	f := s.of(id)
	if len(f.ears) >= mostEars {
		return nil, nil
	}
	ear := make(chan Event, keptEvents+64)
	for _, e := range f.kept {
		if e.ID > after {
			ear <- e
		}
	}
	f.ears[ear] = struct{}{}
	return ear, func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		if _, ok := f.ears[ear]; ok {
			delete(f.ears, ear)
			close(ear)
		}
	}
}

func (s *sessions) close(id uuid.UUID) {
	s.publish(id, Event{Name: "closed", Data: map[string]any{}})
	s.mu.Lock()
	defer s.mu.Unlock()
	if f := s.all[id]; f != nil {
		for ear := range f.ears {
			delete(f.ears, ear)
			close(ear)
		}
		delete(s.all, id)
	}
}

// forgetOld drops the ones that nobody spoke in for longer than a session lasts.
func (s *sessions) forgetOld() {
	s.mu.Lock()
	defer s.mu.Unlock()
	for id, f := range s.all {
		if len(f.ears) == 0 && time.Since(f.at) > sessionLasts {
			delete(s.all, id)
		}
	}
}

// ── what is kept ────────────────────────────────────────────────────────────

type session struct {
	Kind      creations.Kind
	Name      string
	Turn      int
	ExpiresAt time.Time
}

func (r *Repository) NewSession(ctx context.Context, creator uuid.UUID, kind creations.Kind, name string, until time.Time) (id uuid.UUID, closed []uuid.UUID, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		var ok int
		if err := tx.QueryRow(ctx, `SELECT 1 FROM creators WHERE id = $1 AND closed_at IS NULL FOR UPDATE`, creator).Scan(&ok); err != nil {
			return missing(err, "creator of a session")
		}
		rows, err := tx.Query(ctx, `
			SELECT id FROM creation_sessions WHERE creator_id = $1 AND expires_at > NOW() ORDER BY created_at DESC, id OFFSET $2`, creator, maxSessions-1)
		if closed, err = collect(rows, err, "open sessions", func(rows pgx.Rows) (id uuid.UUID, err error) { return id, rows.Scan(&id) }); err != nil {
			return err
		}
		if err := dropSessions(ctx, tx, closed); err != nil {
			return err
		}
		return missing(tx.QueryRow(ctx, `INSERT INTO creation_sessions (creator_id, kind, name, expires_at) VALUES ($1, $2, $3, $4) RETURNING id`,
			creator, string(kind), name, until).Scan(&id), "new session")
	})
	return id, closed, err
}

func dropSessions(ctx context.Context, q querier, ids []uuid.UUID) error {
	if len(ids) == 0 {
		return nil
	}
	if _, err := q.Exec(ctx, `DELETE FROM creation_versions WHERE session_id = ANY($1::uuid[])`, texts(ids)); err != nil {
		return missing(err, "versions of a session")
	}
	_, err := q.Exec(ctx, `DELETE FROM creation_sessions WHERE id = ANY($1::uuid[])`, texts(ids))
	return missing(err, "drop session")
}

func (r *Repository) Sessions(ctx context.Context, creator uuid.UUID, now time.Time) ([]Sitting, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id, kind, name, turn, created_at, expires_at FROM creation_sessions WHERE creator_id = $1 AND expires_at > $2 ORDER BY created_at DESC, id`, creator, now)
	return collect(rows, err, "open sessions", func(rows pgx.Rows) (s Sitting, err error) {
		err = rows.Scan(&s.Session, &s.Kind, &s.Name, &s.Turn, &s.CreatedAt, &s.ExpiresAt)
		s.CreatedAt, s.ExpiresAt = s.CreatedAt.UTC(), s.ExpiresAt.UTC()
		return s, err
	})
}

// Session is one of this account's. Anybody else's is not there.
func (r *Repository) Session(ctx context.Context, user, id uuid.UUID, now time.Time) (session, error) {
	var d session
	err := r.db.QueryRow(ctx, `
		SELECT s.kind, s.name, s.turn, s.expires_at FROM creation_sessions s JOIN creators c ON c.id = s.creator_id
		WHERE s.id = $1 AND c.user_id = $2 AND c.closed_at IS NULL AND s.expires_at > $3`, id, user, now).Scan(&d.Kind, &d.Name, &d.Turn, &d.ExpiresAt)
	return d, missing(err, "session")
}

func (r *Repository) DropSession(ctx context.Context, user, id uuid.UUID) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		var ok int
		if err := tx.QueryRow(ctx, `
			SELECT 1 FROM creation_sessions s JOIN creators c ON c.id = s.creator_id WHERE s.id = $1 AND c.user_id = $2 FOR UPDATE OF s`, id, user).Scan(&ok); err != nil {
			return missing(err, "session to close")
		}
		return dropSessions(ctx, tx, []uuid.UUID{id})
	})
}

func (r *Repository) LastTurn(ctx context.Context, id uuid.UUID) (version, error) {
	return withFindings(r.db.QueryRow(ctx, `SELECT `+versionColumns+`, v.findings FROM creation_versions v WHERE v.session_id = $1 ORDER BY v.created_at DESC LIMIT 1`, id))
}

// AddTurn puts one more version in a session. The one before stays for whoever is
// still opening it, and older ones go.
func (r *Repository) AddTurn(ctx context.Context, v *version, files []creations.Entry, seal func(until time.Time) error, gone []byte) (turn int, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		var kind creations.Kind
		var until time.Time
		if err := tx.QueryRow(ctx, `UPDATE creation_sessions SET turn = turn + 1 WHERE id = $1 AND creator_id = $2 AND expires_at > $3 RETURNING turn, kind, expires_at`,
			*v.SessionID, *v.CreatorID, v.CreatedAt).Scan(&turn, &kind, &until); err != nil {
			return missing(err, "turn of a session")
		}
		if kind != v.Kind {
			return ErrKind
		}
		// Trying it gives nobody the id. What belongs to somebody else is theirs even here:
		// a phone keeps what a creation saves by its id.
		var others bool
		if err := tx.QueryRow(ctx, `
			SELECT EXISTS (SELECT 1 FROM creations WHERE id = $1 AND creator_id IS DISTINCT FROM $2)
			    OR EXISTS (SELECT 1 FROM creator_names_gone WHERE name_hash = $3)`, v.Creation, *v.CreatorID, gone).Scan(&others); err != nil {
			return missing(err, "id of a session")
		}
		if others {
			return ErrTaken
		}
		if err := seal(until); err != nil {
			return err
		}
		if err := insertVersion(ctx, tx, *v, files); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `
			DELETE FROM creation_versions WHERE session_id = $1 AND build NOT IN (
				SELECT build FROM creation_versions WHERE session_id = $1 ORDER BY created_at DESC, build LIMIT 2)`, *v.SessionID)
		return missing(err, "old turns")
	})
	return turn, err
}
