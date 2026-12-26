package creators

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── what a creator sees and does ────────────────────────────────────────────

// Mine is everything a creator made, the last changed first.
func (s *Service) Mine(ctx context.Context, c Creator) ([]Mine, error) {
	return s.mine(ctx, c, "", 3)
}

// One is one creation with all of its versions, and what was found in each.
func (s *Service) One(ctx context.Context, c Creator, id string) (Mine, error) {
	list, err := s.mine(ctx, c, id, 50)
	if err != nil {
		return Mine{}, err
	}
	if len(list) == 0 {
		return Mine{}, ErrNotFound
	}
	return list[0], nil
}

func (s *Service) mine(ctx context.Context, c Creator, id string, versions int) ([]Mine, error) {
	rows, err := s.repo.Owned(ctx, c.ID, id)
	if err != nil {
		return nil, err
	}
	ids := make([]string, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	list, err := s.repo.VersionsOf(ctx, ids, versions, id != "")
	if err != nil {
		return nil, err
	}
	counts, err := s.repo.CountsOf(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]Mine, len(rows))
	for i, r := range rows {
		m := Mine{ID: r.ID, Kind: r.Kind, Name: r.Name, Listed: r.Listed, Featured: r.FeaturedAt != nil, Off: r.OffAt != nil, OffReason: r.OffReason,
			Versions: []Version{}, Counts: counts[r.ID], CreatedAt: r.CreatedAt.UTC()}
		m.Counts.Users = r.Users
		if r.Build != nil && r.Card != nil {
			it := s.item(r, c.maker())
			m.Item = &it
		}
		for _, v := range list {
			if v.Creation == r.ID {
				m.Versions = append(m.Versions, v.Version)
			}
		}
		out[i] = m
	}
	return out, nil
}

// Withdraw takes back a version that is waiting to be looked at, or that a few
// people are trying: the phones that have that one are told to stop it.
func (s *Service) Withdraw(ctx context.Context, c Creator, build uuid.UUID) error {
	v, err := s.repo.Withdraw(ctx, c.ID, build, s.now())
	if err != nil {
		return err
	}
	s.folders.forget(v.Creation)
	if v.Channel == creations.Beta {
		if testers, err := s.repo.TesterIDs(ctx, v.Creation); err == nil {
			s.listChanged(ctx, testers)
		}
	}
	return nil
}

// Publish puts in the gallery a version that was approved, or one that was there
// before: going back is one step, and at once.
func (s *Service) Publish(ctx context.Context, c Creator, build uuid.UUID) error {
	v, err := s.repo.Publish(ctx, c.ID, build, s.now(), func(v version) (card, string) { return cardOf(v.Manifest, v.Hash, v.Size), searchOf(v.Manifest, c) })
	if err == nil {
		s.folders.forget(v.Creation)
	}
	return err
}

// List puts a creation in the lists of the gallery, or takes it out. Whoever has
// it keeps it.
func (s *Service) List(ctx context.Context, c Creator, id string, listed bool) error {
	return s.repo.SetListed(ctx, c.ID, id, listed)
}

// ── what is kept ────────────────────────────────────────────────────────────

const versionColumns = `v.build, v.creation_id, v.creator_id, v.channel, v.kind, v.release, v.number, v.state, COALESCE(v.state_before, ''), v.manifest,
	v.notes, v.hash, v.size, v.permissions, v.network, v.age_rating, COALESCE(v.seal, ''), COALESCE(v.signature, ''), COALESCE(v.key, ''),
	COALESCE(v.sample, ''), v.session_id, v.kept, v.created_at, v.decided_at, v.seen, v.reason, v.published_at, v.expires_at`

func scanVersion(row pgx.Row, more ...any) (version, error) {
	var v version
	var manifest []byte
	err := row.Scan(append([]any{&v.Build, &v.Creation, &v.CreatorID, &v.Channel, &v.Kind, &v.Release, &v.Number, &v.State, &v.Before, &manifest,
		&v.Notes, &v.Hash, &v.Size, &v.Permissions, &v.Network, &v.AgeRating, &v.Sealed.Seal, &v.Sealed.Signature, &v.Sealed.Key,
		&v.Sample, &v.SessionID, &v.Kept, &v.CreatedAt, &v.DecidedAt, &v.Seen, &v.Reason, &v.PublishedAt, &v.ExpiresAt}, more...)...)
	if err != nil {
		return v, missing(err, "read version")
	}
	v.Manifest = &creations.Manifest{}
	if err := json.Unmarshal(manifest, v.Manifest); err != nil {
		return v, fmt.Errorf("manifest of a version: %w", err)
	}
	v.Findings = []creations.Finding{}
	v.CreatedAt = v.CreatedAt.UTC()
	return v, nil
}

// withFindings is a version with what was found in it, which is long.
func withFindings(row pgx.Row) (version, error) {
	var found []byte
	v, err := scanVersion(row, &found)
	if err != nil {
		return v, err
	}
	if err := json.Unmarshal(found, &v.Findings); err != nil {
		return v, fmt.Errorf("findings of a version: %w", err)
	}
	return v, nil
}

func (r *Repository) Version(ctx context.Context, build uuid.UUID) (version, error) {
	return withFindings(r.db.QueryRow(ctx, `SELECT `+versionColumns+`, v.findings FROM creation_versions v WHERE v.build = $1`, build))
}

func (r *Repository) Files(ctx context.Context, build uuid.UUID) ([]creations.Entry, error) {
	rows, err := r.db.Query(ctx, `SELECT path, sha256, size FROM creation_files WHERE build = $1 ORDER BY path COLLATE "C"`, build)
	return collect(rows, err, "files of a version", func(rows pgx.Rows) (e creations.Entry, err error) {
		return e, rows.Scan(&e.Path, &e.SHA256, &e.Size)
	})
}

// creation is one as it is kept.
type creation struct {
	ID          string
	CreatorID   *uuid.UUID
	Kind        creations.Kind
	Build       *uuid.UUID
	Listed      bool
	OffAt       *time.Time
	OffReason   string
	FeaturedAt  *time.Time
	Users       int64
	Name        string
	Card        *card
	CreatedAt   time.Time
	PublishedAt *time.Time
	UpdatedAt   time.Time
}

const creationColumns = `n.id, n.creator_id, n.kind, n.build, n.listed, n.off_at, n.off_reason, n.featured_at, n.users, n.name, n.card, n.created_at, n.published_at, n.updated_at`

func scanCreation(row pgx.Row, more ...any) (creation, error) {
	var c creation
	var shown []byte
	err := row.Scan(append([]any{&c.ID, &c.CreatorID, &c.Kind, &c.Build, &c.Listed, &c.OffAt, &c.OffReason, &c.FeaturedAt, &c.Users, &c.Name, &shown, &c.CreatedAt, &c.PublishedAt, &c.UpdatedAt}, more...)...)
	if err != nil {
		return c, missing(err, "read creation")
	}
	if shown != nil {
		c.Card = &card{}
		if err := json.Unmarshal(shown, c.Card); err != nil {
			return c, fmt.Errorf("card of a creation: %w", err)
		}
	}
	return c, nil
}

func (r *Repository) Owned(ctx context.Context, creator uuid.UUID, id string) ([]creation, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+creationColumns+` FROM creations n WHERE n.creator_id = $1 AND ($2 = '' OR n.id = $2) ORDER BY n.updated_at DESC, n.id LIMIT $3`, creator, id, maxOwned)
	return collect(rows, err, "own creations", func(rows pgx.Rows) (creation, error) { return scanCreation(rows) })
}

func (r *Repository) VersionsOf(ctx context.Context, ids []string, most int, findings bool) ([]version, error) {
	found := `'[]'::jsonb`
	if findings {
		found = `v.findings`
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+versionColumns+`, `+found+` FROM (
			SELECT *, ROW_NUMBER() OVER (PARTITION BY creation_id ORDER BY created_at DESC, build) AS place
			FROM creation_versions WHERE creation_id = ANY($1::text[]) AND channel <> 'dev'
		) v WHERE v.place <= $2 ORDER BY v.creation_id, v.place`, ids, most)
	return collect(rows, err, "versions", func(rows pgx.Rows) (version, error) { return withFindings(rows) })
}

func (r *Repository) CountsOf(ctx context.Context, ids []string) (map[string]Counts, error) {
	out := map[string]Counts{}
	rows, err := r.db.Query(ctx, `
		SELECT h,
		       (SELECT COUNT(*) FROM creation_testers t WHERE t.creation_id = h AND t.state = 'in'),
		       (SELECT COUNT(*) FROM creation_testers t WHERE t.creation_id = h AND t.state = 'invited'),
		       (SELECT COALESCE(SUM(e.count), 0)::bigint FROM creation_errors e WHERE e.creation_id = h),
		       (SELECT COUNT(*) FROM creation_feedback f WHERE f.creation_id = h)
		FROM unnest($1::text[]) AS h`, ids)
	_, err = collect(rows, err, "counts of creations", func(rows pgx.Rows) (id string, err error) {
		var c Counts
		if err = rows.Scan(&id, &c.Testers, &c.Invited, &c.Errors, &c.Feedback); err == nil {
			out[id] = c
		}
		return id, err
	})
	return out, err
}

// arriving is what has to be known of a version that comes in, and what is
// decided about it while nobody else can change its creation.
type arriving struct {
	// gone is the name as it would be written down if whoever had it left.
	gone   []byte
	now    time.Time
	decide func(known) error
	card   func() (card, string)
}

// hold takes a creation for a change. Whatever is decided about it is decided
// one after the other.
func hold(ctx context.Context, tx pgx.Tx, id string) (creation, error) {
	return scanCreation(tx.QueryRow(ctx, `SELECT `+creationColumns+` FROM creations n WHERE n.id = $1 FOR NO KEY UPDATE`, id))
}

// one is a version that may not be there.
func one(v version, err error) (*version, error) {
	if errors.Is(err, ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &v, nil
}

// AddVersion writes down a version for the gallery or for testers, and gives the
// id to its creator when nobody had it.
func (r *Repository) AddVersion(ctx context.Context, v *version, files []creations.Entry, a arriving) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		var closed *time.Time
		var strikes, sent int
		if err := tx.QueryRow(ctx, `SELECT closed_at, strikes FROM creators WHERE id = $1 FOR UPDATE`, *v.CreatorID).Scan(&closed, &strikes); err != nil {
			return missing(err, "creator of a version")
		}
		if closed != nil {
			return ErrClosed
		}
		if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM creation_versions WHERE creator_id = $1 AND channel <> 'dev' AND created_at > $2`, *v.CreatorID, a.now.Add(-24*time.Hour)).Scan(&sent); err != nil {
			return missing(err, "versions of today")
		}
		if sent >= versionsPerDay {
			return ErrTooMany
		}
		if err := r.claim(ctx, tx, v, a.gone); err != nil {
			return err
		}
		c, err := hold(ctx, tx, v.Creation)
		if err != nil {
			return err
		}
		switch {
		case c.CreatorID == nil || *c.CreatorID != *v.CreatorID:
			return ErrTaken
		case c.Kind != v.Kind:
			return ErrKind
		case c.OffAt != nil:
			return ErrOffForGood
		}
		last, err := one(scanVersion(tx.QueryRow(ctx, `
			SELECT `+versionColumns+` FROM creation_versions v WHERE v.creation_id = $1 AND v.published_at IS NOT NULL ORDER BY v.number DESC LIMIT 1`, v.Creation)))
		if err != nil {
			return err
		}
		if last != nil && v.Number <= last.Number {
			return &TooLow{last.Release}
		}
		if v.Channel == creations.Public {
			// One that waits gives its place only to a later one: with the same release it is as
			// likely another thing with the same id, and nobody would look at the first.
			waiting, err := one(scanVersion(tx.QueryRow(ctx, `SELECT `+versionColumns+` FROM creation_versions v WHERE v.creation_id = $1 AND v.state = 'review'`, v.Creation)))
			if err != nil {
				return err
			}
			if waiting != nil && v.Number <= waiting.Number {
				return &TooLow{waiting.Release}
			}
		}
		public, err := one(withFindings(tx.QueryRow(ctx, `SELECT `+versionColumns+`, v.findings FROM creation_versions v WHERE v.creation_id = $1 AND v.state = 'public'`, v.Creation)))
		if err != nil {
			return err
		}
		seen, err := one(withFindings(tx.QueryRow(ctx, `
			SELECT `+versionColumns+`, v.findings FROM creation_versions v
			WHERE v.creation_id = $1 AND v.seen AND v.state <> 'off' ORDER BY v.decided_at DESC LIMIT 1`, v.Creation)))
		if err != nil {
			return err
		}
		no, err := saidNo(ctx, tx, v.Creation)
		if err != nil {
			return err
		}
		if err := a.decide(known{strikes, public, seen, no}); err != nil {
			return err
		}
		// It takes the place of the one that was where it goes, and of an older one that nobody looked at yet.
		if _, err := tx.Exec(ctx, `
			UPDATE creation_versions SET state = 'replaced' WHERE creation_id = $1
			  AND (state = $2 AND channel = $3 OR state = 'review' AND $3 = 'public')`, v.Creation, string(v.State), string(v.Channel)); err != nil {
			return missing(err, "replace a version")
		}
		if err := insertVersion(ctx, tx, *v, files); err != nil {
			return err
		}
		if v.State == Public {
			shown, words := a.card()
			return r.show(ctx, tx, *v, shown, words, a.now)
		}
		_, err = tx.Exec(ctx, `UPDATE creations SET name = $2, category = $3, updated_at = $4 WHERE id = $1 AND card IS NULL`, v.Creation, v.Manifest.Name, v.Manifest.Category, a.now)
		return missing(err, "name a creation")
	})
}

// saidNo says whether the last word of a person about a creation was no. What went
// off and was put back does not count: that was the no being taken back.
func saidNo(ctx context.Context, tx pgx.Tx, id string) (no bool, err error) {
	err = tx.QueryRow(ctx, `
		WITH yes AS (SELECT COALESCE(MAX(decided_at), '-infinity') AS at FROM creation_versions WHERE creation_id = $1 AND seen AND state <> 'off')
		SELECT EXISTS (SELECT 1 FROM creation_versions v, yes WHERE v.creation_id = $1 AND v.state = 'refused' AND v.decided_at > yes.at)
		    OR EXISTS (SELECT 1 FROM creation_off o, yes WHERE o.creation_id = $1 AND o.lifted_at IS NULL AND o.reason <> $2 AND o.created_at > yes.at)`, id, takenBack).Scan(&no)
	return no, missing(err, "last word about a creation")
}

// claim gives an id to the first creator who uses it.
func (r *Repository) claim(ctx context.Context, tx pgx.Tx, v *version, gone []byte) error {
	var left bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creator_names_gone WHERE name_hash = $1)`, gone).Scan(&left); err != nil {
		return missing(err, "id that is gone")
	}
	if left {
		return ErrTaken
	}
	tag, err := tx.Exec(ctx, `INSERT INTO creations (id, creator_id, kind, name, category) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING`,
		v.Creation, *v.CreatorID, string(v.Kind), v.Manifest.Name, v.Manifest.Category)
	if err != nil {
		return missing(err, "claim an id")
	}
	if tag.RowsAffected() == 0 {
		return nil
	}
	var owned int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM creations WHERE creator_id = $1`, *v.CreatorID).Scan(&owned); err != nil {
		return missing(err, "count creations")
	}
	if owned > maxOwned {
		return ErrTooMany
	}
	return nil
}

func insertVersion(ctx context.Context, tx pgx.Tx, v version, files []creations.Entry) error {
	manifest, err := asJSON(v.Manifest)
	if err != nil {
		return err
	}
	findings, err := asJSON(v.Findings)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO creation_versions (build, creation_id, creator_id, channel, kind, release, number, state, manifest, findings, notes, hash, size,
		                               permissions, network, age_rating, seal, signature, key, sample, session_id, created_at, published_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, $13, $14::text[], $15::text[], $16,
		        NULLIF($17, ''), NULLIF($18, ''), NULLIF($19, ''), NULLIF($20, ''), $21, $22, $23, $24)`,
		v.Build, v.Creation, v.CreatorID, string(v.Channel), string(v.Kind), v.Release, v.Number, string(v.State), manifest, findings, v.Notes, v.Hash, v.Size,
		v.Permissions, v.Network, v.AgeRating, v.Sealed.Seal, v.Sealed.Signature, v.Sealed.Key, v.Sample, v.SessionID, v.CreatedAt, v.PublishedAt, v.ExpiresAt); err != nil {
		return missing(err, "new version")
	}
	paths, hashes, sizes := make([]string, len(files)), make([]string, len(files)), make([]int64, len(files))
	for i, f := range files {
		paths[i], hashes[i], sizes[i] = f.Path, f.SHA256, f.Size
	}
	_, err = tx.Exec(ctx, `INSERT INTO creation_files (build, path, sha256, size) SELECT $1, * FROM unnest($2::text[], $3::text[], $4::bigint[])`, v.Build, paths, hashes, sizes)
	return missing(err, "files of a version")
}

// show makes a version the one that the gallery has.
func (r *Repository) show(ctx context.Context, tx pgx.Tx, v version, shown card, words string, now time.Time) error {
	text, err := asJSON(shown)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `
		UPDATE creations SET build = $2, name = $3, category = $4, card = $5::jsonb, search = $6, updated_at = $7, published_at = COALESCE(published_at, $7)
		WHERE id = $1`, v.Creation, v.Build, v.Manifest.Name, v.Manifest.Category, text, words, now)
	return missing(err, "show a version")
}

// own finds a version of this creator's and holds its creation.
func (r *Repository) own(ctx context.Context, tx pgx.Tx, creator, build uuid.UUID) (version, creation, error) {
	var id string
	if err := tx.QueryRow(ctx, `SELECT creation_id FROM creation_versions WHERE build = $1 AND creator_id = $2 AND channel <> 'dev'`, build, creator).Scan(&id); err != nil {
		return version{}, creation{}, missing(err, "own version")
	}
	c, err := hold(ctx, tx, id)
	if err != nil {
		return version{}, creation{}, err
	}
	v, err := scanVersion(tx.QueryRow(ctx, `SELECT `+versionColumns+` FROM creation_versions v WHERE v.build = $1 FOR UPDATE`, build))
	return v, c, err
}

func (r *Repository) Withdraw(ctx context.Context, creator, build uuid.UUID, now time.Time) (v version, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		if v, _, err = r.own(ctx, tx, creator, build); err != nil {
			return err
		}
		if v.State != InReview && v.State != Testing {
			return ErrState
		}
		if _, err := tx.Exec(ctx, `UPDATE creation_versions SET state = 'withdrawn' WHERE build = $1`, build); err != nil {
			return missing(err, "withdraw")
		}
		if v.State == Testing {
			return r.switchOff(ctx, tx, off{Creation: v.Creation, Build: &build, Reason: takenBack}, now)
		}
		return nil
	})
	return v, err
}

func (r *Repository) Publish(ctx context.Context, creator, build uuid.UUID, now time.Time, look func(version) (card, string)) (v version, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		var c creation
		if v, c, err = r.own(ctx, tx, creator, build); err != nil {
			return err
		}
		switch {
		case v.State == Public:
			return nil
		case c.OffAt != nil || v.State == Off:
			return ErrOffForGood
		// Only what was sealed for everybody: one that was replaced while it waited was seen by nobody.
		case v.Channel != creations.Public || !slices.Contains([]State{Approved, Replaced}, v.State) || v.Sealed.Seal == "":
			return ErrState
		case !v.Kept:
			return ErrFilesGone
		}
		if !v.Seen {
			// It went out by the checks alone. After a person said no to one that came later,
			// what they said it of may be in this one too.
			if no, err := saidNo(ctx, tx, c.ID); err != nil {
				return err
			} else if no {
				return ErrState
			}
		}
		if _, err := tx.Exec(ctx, `UPDATE creation_versions SET state = 'replaced' WHERE creation_id = $1 AND state = 'public'`, v.Creation); err != nil {
			return missing(err, "replace the public one")
		}
		if _, err := tx.Exec(ctx, `UPDATE creation_versions SET state = 'public', published_at = COALESCE(published_at, $2) WHERE build = $1`, build, now); err != nil {
			return missing(err, "publish")
		}
		shown, words := look(v)
		return r.show(ctx, tx, v, shown, words, now)
	})
	return v, err
}

func (r *Repository) SetListed(ctx context.Context, creator uuid.UUID, id string, listed bool) error {
	tag, err := r.db.Exec(ctx, `UPDATE creations SET listed = $3 WHERE id = $1 AND creator_id = $2`, id, creator, listed)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return missing(err, "list a creation")
}
