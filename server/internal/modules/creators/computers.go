package creators

import (
	"context"
	"encoding/base64"
	"errors"
	"net/netip"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── a computer signs in ─────────────────────────────────────────────────────
//
// The command line shows a short code, and the person who is a creator types it
// in the app, where they are signed in already. Nothing secret is ever typed: the
// code is worth nothing to whoever sees it, and what gets the token is a long
// secret that never leaves the computer.

// Asked is what a computer gets when it asks to be let in.
type Asked struct {
	Code      string `json:"code"`
	Secret    string `json:"secret"`
	Link      string `json:"link"`
	ExpiresIn int    `json:"expires_in"`
	Interval  int    `json:"interval"`
}

// Asking is what the person sees of it before they say yes.
type Asking struct {
	Name    string    `json:"name"`
	AskedAt time.Time `json:"asked_at"`
	// SameNetwork is true when it asks from the network that this phone is in. A
	// code that somebody else sent comes from another one.
	SameNetwork bool `json:"same_network"`
}

// LetIn is what a computer has from then on.
type LetIn struct {
	Token   string  `json:"token"`
	Creator Profile `json:"creator"`
}

// Computer is one that is signed in.
type Computer struct {
	ID         uuid.UUID  `json:"id"`
	Name       string     `json:"name"`
	CreatedAt  time.Time  `json:"created_at"`
	LastUsedAt *time.Time `json:"last_used_at"`
	// This is the one that is asking.
	This bool `json:"this,omitempty"`
}

var errWaiting = errors.New("waiting")

// network is what an address has in common with the others in the same house.
func network(ip string) string {
	addr, err := netip.ParseAddr(ip)
	if err != nil {
		return ""
	}
	bits := 64
	if addr = addr.Unmap(); addr.Is4() {
		bits = 24
	}
	p, err := addr.Prefix(bits)
	if err != nil {
		return ""
	}
	return p.String()
}

// Ask begins a login.
func (s *Service) Ask(ctx context.Context, name, ip string) (Asked, error) {
	name = computerName(name)
	secret := base64.RawURLEncoding.EncodeToString(random(32))
	for range 5 {
		code := newCode()
		l := login{First: code[:4], Second: s.secrets.mark("login", code[4:]), Secret: hashOf(secret), Name: name, Network: s.secrets.mark("network", network(ip))}
		err := s.repo.NewLogin(ctx, l, s.now().Add(loginLasts))
		if errors.Is(err, ErrBusy) {
			continue // another one has the same first half, at this very moment
		}
		if err != nil {
			return Asked{}, err
		}
		return Asked{Code: spoken(code), Secret: secret, Link: s.cfg.Links + "/z/login/" + spoken(code), ExpiresIn: int(loginLasts.Seconds()), Interval: 2}, nil
	}
	return Asked{}, ErrBusy
}

// computerName is how a computer calls itself, as far as it can be shown.
func computerName(raw string) string {
	name := strings.Join(strings.Fields(strings.Map(func(r rune) rune {
		if creations.Hidden(string(r), false) {
			return ' '
		}
		return r
	}, raw)), " ")
	if r := []rune(name); len(r) > 60 {
		name = string(r[:60])
	}
	if name == "" {
		return "zwo"
	}
	return name
}

// Poll is the computer asking whether somebody said yes. errWaiting is for not
// yet. The token is made here, once, and nobody has it but whoever asked.
func (s *Service) Poll(ctx context.Context, secret string) (LetIn, error) {
	if len(secret) != 43 {
		return LetIn{}, ErrExpired
	}
	token := newToken()
	c, err := s.repo.TakeLogin(ctx, hashOf(secret), hashOf(token), s.now())
	if err != nil {
		return LetIn{}, err
	}
	return LetIn{Token: token, Creator: c.profile()}, nil
}

// Asking is what stands behind a code that somebody typed.
func (s *Service) Asking(ctx context.Context, user uuid.UUID, code, ip string) (Asking, error) {
	l, err := s.typed(ctx, user, code)
	if err != nil {
		return Asking{}, err
	}
	mine := network(ip)
	return Asking{Name: l.Name, AskedAt: l.CreatedAt.UTC(), SameNetwork: mine != "" && same(l.Network, s.secrets.mark("network", mine))}, nil
}

// typed finds a login by its code. The first half finds it, and the second has to
// be right: a wrong one counts against that login, which dies with the fifth. A
// person who goes through many codes is stopped as well.
func (s *Service) typed(ctx context.Context, user uuid.UUID, code string) (login, error) {
	first, second, ok := readCode(code)
	if !ok {
		return login{}, ErrNotFound
	}
	if s.memory != nil {
		if n, err := s.memory.Count(ctx, "login-seen:"+user.String(), loginLasts); err == nil && n > 60 {
			return login{}, ErrLimited
		}
	}
	l, err := s.repo.TypedLogin(ctx, first, s.now(), func(kept []byte) bool { return same(kept, s.secrets.mark("login", second)) })
	if errors.Is(err, ErrNotFound) && s.limited(ctx, "login-wrong:"+user.String(), 10, loginLasts) {
		return login{}, ErrLimited
	}
	return l, err
}

// Answer lets a computer in as this creator, or sends it away.
func (s *Service) Answer(ctx context.Context, user uuid.UUID, code string, allow bool) error {
	l, err := s.typed(ctx, user, code)
	if err != nil {
		return err
	}
	c, err := s.repo.CreatorOf(ctx, user)
	if errors.Is(err, ErrNotFound) {
		return ErrNotCreator
	}
	if err != nil {
		return err
	}
	if c.ClosedAt != nil {
		return ErrClosed
	}
	return s.repo.AnswerLogin(ctx, l.ID, c.ID, allow, s.now())
}

// Computers are the ones that are signed in.
func (s *Service) Computers(ctx context.Context, creator uuid.UUID) ([]Computer, error) {
	return s.repo.Computers(ctx, creator)
}

// SignOut makes the token of a computer worth nothing.
func (s *Service) SignOut(ctx context.Context, creator, id uuid.UUID) error {
	return s.repo.DropComputer(ctx, creator, id)
}

// Authenticate is who a token of a computer stands for.
func (s *Service) Authenticate(ctx context.Context, header string) (Creator, uuid.UUID, error) {
	token, ok := strings.CutPrefix(header, "Creator ")
	if token = strings.TrimSpace(token); !ok || !tokenShape.MatchString(token) {
		return Creator{}, uuid.Nil, ErrToken
	}
	c, computer, err := s.repo.ByToken(ctx, hashOf(token), s.now())
	if errors.Is(err, ErrNotFound) {
		return Creator{}, uuid.Nil, ErrToken
	}
	return c, computer, err
}

// ── what is kept ────────────────────────────────────────────────────────────

type login struct {
	ID        uuid.UUID
	First     string
	Second    []byte
	Secret    []byte
	Name      string
	Network   []byte
	CreatedAt time.Time
}

func (r *Repository) NewLogin(ctx context.Context, l login, until time.Time) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		// The first half is free again as soon as a login is over.
		if _, err := tx.Exec(ctx, `DELETE FROM creator_logins WHERE first_half = $1 AND expires_at <= NOW()`, l.First); err != nil {
			return missing(err, "old login")
		}
		tag, err := tx.Exec(ctx, `
			INSERT INTO creator_logins (first_half, second_hash, secret_hash, name, network_hash, expires_at)
			VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (first_half) DO NOTHING`, l.First, l.Second, l.Secret, l.Name, l.Network, until)
		if err != nil {
			return missing(err, "new login")
		}
		if tag.RowsAffected() == 0 {
			return ErrBusy
		}
		return nil
	})
}

// TypedLogin finds one that waits by the first half of its code. right says
// whether the second half is the one, and a wrong one is counted before anybody
// hears of it, so that many at once are not one try.
func (r *Repository) TypedLogin(ctx context.Context, first string, now time.Time, right func([]byte) bool) (login, error) {
	var l login
	found := false
	err := r.in(ctx, func(tx pgx.Tx) error {
		var wrong int
		err := tx.QueryRow(ctx, `
			SELECT id, second_hash, name, network_hash, created_at, wrong FROM creator_logins
			WHERE first_half = $1 AND state = 'waiting' AND expires_at > $2 FOR UPDATE`, first, now).
			Scan(&l.ID, &l.Second, &l.Name, &l.Network, &l.CreatedAt, &wrong)
		if err != nil {
			return missing(err, "typed login")
		}
		if wrong >= loginTries {
			return ErrNotFound
		}
		if found = right(l.Second); found {
			return nil
		}
		_, err = tx.Exec(ctx, `UPDATE creator_logins SET wrong = wrong + 1 WHERE id = $1`, l.ID)
		return missing(err, "wrong code")
	})
	if err != nil {
		return login{}, err
	}
	if !found {
		return login{}, ErrNotFound
	}
	return l, nil
}

func (r *Repository) AnswerLogin(ctx context.Context, id, creator uuid.UUID, allow bool, now time.Time) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		state := "denied"
		if allow {
			state = "allowed"
			var n int
			// Held by the creator, so that two yeses at once do not both fit in the last place.
			if err := tx.QueryRow(ctx, `SELECT 1 FROM creators WHERE id = $1 FOR UPDATE`, creator).Scan(&n); err != nil {
				return missing(err, "creator of a login")
			}
			if err := tx.QueryRow(ctx, `
				SELECT (SELECT COUNT(*) FROM creator_computers WHERE creator_id = $1)
				     + (SELECT COUNT(*) FROM creator_logins WHERE creator_id = $1 AND state = 'allowed' AND expires_at > $2)`, creator, now).Scan(&n); err != nil {
				return missing(err, "count computers")
			}
			if n >= maxComputers {
				return ErrTooMany
			}
		}
		tag, err := tx.Exec(ctx, `
			UPDATE creator_logins SET state = $3, creator_id = $2 WHERE id = $1 AND state = 'waiting' AND expires_at > $4`, id, creator, state, now)
		if err != nil {
			return missing(err, "answer login")
		}
		if tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		return nil
	})
}

// TakeLogin turns a yes into a computer. The login is gone with it: a second
// poll, even at the same moment, finds nothing.
func (r *Repository) TakeLogin(ctx context.Context, secret, token []byte, now time.Time) (Creator, error) {
	var creator uuid.UUID
	err := r.in(ctx, func(tx pgx.Tx) error {
		var (
			id      uuid.UUID
			state   string
			name    string
			wrong   int
			of      *uuid.UUID
			expires time.Time
		)
		err := tx.QueryRow(ctx, `SELECT id, state, name, wrong, creator_id, expires_at FROM creator_logins WHERE secret_hash = $1 FOR UPDATE`, secret).
			Scan(&id, &state, &name, &wrong, &of, &expires)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrExpired
		}
		if err != nil {
			return missing(err, "poll login")
		}
		switch {
		case !expires.After(now), state == "waiting" && wrong >= loginTries, state == "allowed" && of == nil:
			return ErrExpired
		case state == "denied":
			return ErrDenied
		case state == "waiting":
			return errWaiting
		}
		creator = *of
		if _, err := tx.Exec(ctx, `INSERT INTO creator_computers (creator_id, name, token_hash) VALUES ($1, $2, $3)`, creator, name, token); err != nil {
			return missing(err, "new computer")
		}
		_, err = tx.Exec(ctx, `DELETE FROM creator_logins WHERE id = $1`, id)
		return missing(err, "end login")
	})
	if err != nil {
		return Creator{}, err
	}
	return r.CreatorByID(ctx, creator)
}

func (r *Repository) Computers(ctx context.Context, creator uuid.UUID) ([]Computer, error) {
	rows, err := r.db.Query(ctx, `SELECT id, name, created_at, last_used_at FROM creator_computers WHERE creator_id = $1 ORDER BY COALESCE(last_used_at, created_at) DESC, id`, creator)
	return collect(rows, err, "computers", func(rows pgx.Rows) (Computer, error) {
		var c Computer
		err := rows.Scan(&c.ID, &c.Name, &c.CreatedAt, &c.LastUsedAt)
		return c, err
	})
}

func (r *Repository) DropComputer(ctx context.Context, creator, id uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM creator_computers WHERE id = $1 AND creator_id = $2`, id, creator)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return missing(err, "sign out computer")
}

// ByToken finds the computer of a token, and notes that it was used, at most once a minute.
func (r *Repository) ByToken(ctx context.Context, hash []byte, now time.Time) (Creator, uuid.UUID, error) {
	var computer uuid.UUID
	var used *time.Time
	row := r.db.QueryRow(ctx, `
		SELECT p.id, p.last_used_at, `+creatorColumns+`
		FROM creator_computers p JOIN creators c ON c.id = p.creator_id JOIN users u ON u.id = c.user_id
		WHERE p.token_hash = $1`, hash)
	c, err := scanCreator(ahead{row, []any{&computer, &used}})
	if err != nil {
		return Creator{}, uuid.Nil, err
	}
	if used == nil || now.Sub(*used) > time.Minute {
		_, _ = r.db.Exec(ctx, `UPDATE creator_computers SET last_used_at = $2 WHERE id = $1`, computer, now)
	}
	return c, computer, nil
}

// ahead is a row with some columns before the ones that a scan knows.
type ahead struct {
	row   pgx.Row
	first []any
}

func (a ahead) Scan(dest ...any) error { return a.row.Scan(append(a.first, dest...)...) }
