package creators

import (
	"context"
	"errors"
	"net/url"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/mediakeep"
)

// ── the account ─────────────────────────────────────────────────────────────

// Join is what somebody says to become a creator.
type Join struct {
	Handle string `json:"handle"`
	Name   string `json:"name"`
	About  string `json:"about"`
	Site   string `json:"site"`
	Terms  int    `json:"terms"`
}

// Change is what they change after. What is not there stays.
type Change struct {
	Name     *string    `json:"name"`
	About    *string    `json:"about"`
	Site     *string    `json:"site"`
	AvatarID *uuid.UUID `json:"avatar_media_id"`
	// NoAvatar is set when it was there and null.
	NoAvatar bool `json:"-"`
}

var handleShape = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$`)

// Me is the creator that an account is, or nil, and whether it may become one.
func (s *Service) Me(ctx context.Context, user uuid.UUID) (*Creator, bool, error) {
	c, err := s.repo.CreatorOf(ctx, user)
	if err == nil {
		return &c, true, nil
	}
	if !errors.Is(err, ErrNotFound) {
		return nil, false, err
	}
	open, err := s.mayJoin(ctx, user)
	return nil, open, err
}

func (s *Service) mayJoin(ctx context.Context, user uuid.UUID) (bool, error) {
	if s.cfg.CreatorsOpen {
		return true, nil
	}
	return s.repo.Invited(ctx, user)
}

// Become makes a creator of an account.
func (s *Service) Become(ctx context.Context, user uuid.UUID, req Join) (Creator, error) {
	if open, err := s.mayJoin(ctx, user); err != nil {
		return Creator{}, err
	} else if !open {
		return Creator{}, ErrNotOpen
	}
	if req.Terms != Terms {
		return Creator{}, ErrTerms
	}
	staff, err := s.repo.Staff(ctx, user)
	if err != nil {
		return Creator{}, err
	}
	handle := strings.ToLower(strings.TrimSpace(req.Handle))
	if !handleShape.MatchString(handle) || !staff && creations.Borrowed(strings.ReplaceAll(handle, "-", " ")) || !staff && strings.HasPrefix(handle, "zwo") {
		return Creator{}, ErrHandle
	}
	name, err := s.name(req.Name, staff)
	if err != nil {
		return Creator{}, err
	}
	about, err := short(req.About, maxAbout, true)
	if err != nil {
		return Creator{}, err
	}
	site, err := readSite(req.Site)
	if err != nil {
		return Creator{}, err
	}
	return s.repo.NewCreator(ctx, Creator{UserID: user, Handle: handle, Name: name, About: about, Site: site}, s.secrets.nameGone("handle", handle))
}

// nameGone is how the name of somebody who left is written down.
func (s secrets) nameGone(what, name string) []byte { return hashOf(what + "\n" + name) }

func (s *Service) name(raw string, staff bool) (string, error) {
	name, err := short(raw, maxName, false)
	if err != nil || name == "" || !staff && creations.Borrowed(name) {
		return "", ErrInvalid
	}
	return name, nil
}

// short is a text that somebody wrote, when it can be shown as it is.
func short(raw string, most int, lines bool) (string, error) {
	s := strings.TrimSpace(raw)
	if utf8.RuneCountInString(s) > most || creations.Hidden(s, lines) {
		return "", ErrInvalid
	}
	return s, nil
}

// readSite takes an address of the open internet, over https, or nothing.
func readSite(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", nil
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || len(raw) > maxSite || creations.Hidden(raw, false) {
		return "", ErrInvalid
	}
	if _, why := creations.CheckHost(u.Host); why != nil && u.Host != "zwosocial.com" {
		return "", ErrInvalid
	}
	return u.String(), nil
}

// Update changes what is said of a creator.
func (s *Service) Update(ctx context.Context, c Creator, ch Change) (Creator, error) {
	var err error
	if ch.Name != nil {
		if c.Name, err = s.name(*ch.Name, c.Staff); err != nil {
			return Creator{}, err
		}
	}
	if ch.About != nil {
		if c.About, err = short(*ch.About, maxAbout, true); err != nil {
			return Creator{}, err
		}
	}
	if ch.Site != nil {
		if c.Site, err = readSite(*ch.Site); err != nil {
			return Creator{}, err
		}
	}
	if ch.NoAvatar {
		c.AvatarID = nil
	} else if ch.AvatarID != nil {
		c.AvatarID = ch.AvatarID
	}
	if err := s.repo.SaveCreator(ctx, c, ch.AvatarID != nil); err != nil {
		return Creator{}, err
	}
	return c, nil
}

// ByHandle is a creator as anybody sees them. One that was closed is not there.
func (s *Service) ByHandle(ctx context.Context, handle string) (Creator, error) {
	c, err := s.repo.CreatorByHandle(ctx, strings.ToLower(strings.TrimPrefix(handle, "@")))
	if err == nil && c.ClosedAt != nil {
		return Creator{}, ErrNotFound
	}
	return c, err
}

// BlockCreator hides everything of a creator from somebody, or shows it again.
func (s *Service) BlockCreator(ctx context.Context, user uuid.UUID, handle string, on bool) error {
	c, err := s.repo.CreatorByHandle(ctx, strings.ToLower(handle))
	if err != nil {
		return err
	}
	return s.repo.SetCreatorBlock(ctx, user, c.ID, on)
}

// ── what is kept ────────────────────────────────────────────────────────────

const creatorColumns = `c.id, c.user_id, c.handle, c.name, c.about, c.site, c.avatar_id, u.verification <> 'none', c.strikes,
	c.closed_at, c.closed_reason, c.created_at, COALESCE(u.staff_role IN ('admin', 'owner'), FALSE)`

func scanCreator(row pgx.Row) (Creator, error) {
	var c Creator
	err := row.Scan(&c.ID, &c.UserID, &c.Handle, &c.Name, &c.About, &c.Site, &c.AvatarID, &c.Verified, &c.Strikes,
		&c.ClosedAt, &c.ClosedReason, &c.CreatedAt, &c.Staff)
	return c, missing(err, "read creator")
}

func (r *Repository) creator(ctx context.Context, where string, arg any) (Creator, error) {
	return scanCreator(r.db.QueryRow(ctx, `SELECT `+creatorColumns+` FROM creators c JOIN users u ON u.id = c.user_id WHERE `+where, arg))
}

func (r *Repository) CreatorOf(ctx context.Context, user uuid.UUID) (Creator, error) {
	return r.creator(ctx, `c.user_id = $1`, user)
}

func (r *Repository) CreatorByHandle(ctx context.Context, handle string) (Creator, error) {
	return r.creator(ctx, `c.handle = $1`, handle)
}

func (r *Repository) CreatorByID(ctx context.Context, id uuid.UUID) (Creator, error) {
	return r.creator(ctx, `c.id = $1`, id)
}

func (r *Repository) Invited(ctx context.Context, user uuid.UUID) (yes bool, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM creators_invited WHERE user_id = $1)
		    OR EXISTS (SELECT 1 FROM users WHERE id = $1 AND staff_role IS NOT NULL)`, user).Scan(&yes)
	return yes, missing(err, "invited creator")
}

func (r *Repository) Staff(ctx context.Context, user uuid.UUID) (yes bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT COALESCE(staff_role IN ('admin', 'owner'), FALSE) FROM users WHERE id = $1`, user).Scan(&yes)
	return yes, missing(err, "staff")
}

func (r *Repository) NewCreator(ctx context.Context, c Creator, gone []byte) (Creator, error) {
	err := r.in(ctx, func(tx pgx.Tx) error {
		var left bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creator_names_gone WHERE name_hash = $1)`, gone).Scan(&left); err != nil {
			return missing(err, "handle that is gone")
		}
		if left {
			return ErrHandleTaken
		}
		_, err := tx.Exec(ctx, `INSERT INTO creators (user_id, handle, name, about, site, terms) VALUES ($1, $2, $3, $4, $5, $6)`,
			c.UserID, c.Handle, c.Name, c.About, c.Site, Terms)
		switch {
		case broke(err, "creators_user_id_key"):
			return ErrAlready
		case broke(err, "creators_handle_key"):
			return ErrHandleTaken
		}
		return missing(err, "new creator")
	})
	if err != nil {
		return Creator{}, err
	}
	return r.CreatorOf(ctx, c.UserID)
}

// SaveCreator writes down what may change. A new picture has to be one that this
// person sent, and stays for as long as they use it.
func (r *Repository) SaveCreator(ctx context.Context, c Creator, newAvatar bool) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		if newAvatar && c.AvatarID != nil {
			var theirs bool
			// The one of the account would say which account it is: the address is the same.
			if err := tx.QueryRow(ctx, `
				SELECT EXISTS (SELECT 1 FROM media_objects WHERE id = $1 AND owner_id = $2 AND kind = 'image' AND purged_at IS NULL
				               AND (expires_at IS NULL OR expires_at > NOW()))
				   AND NOT EXISTS (SELECT 1 FROM users WHERE id = $2 AND avatar_uri LIKE '%' || $1::text || '%')`, *c.AvatarID, c.UserID).Scan(&theirs); err != nil {
				return missing(err, "picture of a creator")
			}
			if !theirs {
				return ErrAvatar
			}
			if err := mediakeep.Keep(ctx, tx, c.UserID, c.profile().Avatar); err != nil {
				return err
			}
		}
		_, err := tx.Exec(ctx, `UPDATE creators SET name = $2, about = $3, site = $4, avatar_id = $5 WHERE id = $1`, c.ID, c.Name, c.About, c.Site, c.AvatarID)
		return missing(err, "save creator")
	})
}

func (r *Repository) SetCreatorBlock(ctx context.Context, user, creator uuid.UUID, on bool) error {
	q := `DELETE FROM creator_blocks WHERE user_id = $1 AND creator_id = $2`
	if on {
		q = `INSERT INTO creator_blocks (user_id, creator_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`
	}
	_, err := r.db.Exec(ctx, q, user, creator)
	return missing(err, "block creator")
}
