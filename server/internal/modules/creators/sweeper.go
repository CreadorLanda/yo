package creators

import (
	"context"
	"errors"
	"slices"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── what goes, and when ─────────────────────────────────────────────────────

const (
	// How long the files stay of a version that nobody can get any more. Somebody may
	// still have it open, or go back to it.
	oldFiles = 30 * 24 * time.Hour
	// And of one that was in the gallery, before the releases that can be gone back to.
	lateFiles = 7 * 24 * time.Hour
	// What was switched off stays longer: it may have to be looked at, or come back.
	offFiles = 180 * 24 * time.Hour
	// How a version ran for a tester. The numbers go back as far.
	runsLast     = 90 * 24 * time.Hour
	errorsLast   = 180 * 24 * time.Hour
	feedbackLast = 365 * 24 * time.Hour
	reportsLast  = 365 * 24 * time.Hour
	savesLast    = 2 * 365 * 24 * time.Hour
	// A file that just came, and is not written down yet, is not one that nobody wants.
	freshFiles = time.Hour
)

// Erase is for an account that is about to be erased. What it made goes from the
// gallery, the lists and the disk; the rows of it go with the account. A version
// that other people are playing right now stays until they are done.
func (s *Service) Erase(ctx context.Context, user uuid.UUID) error {
	if err := s.repo.DropSaves(ctx, s.secrets.mark("save-person", user.String())); err != nil {
		return err
	}
	c, err := s.repo.CreatorOf(ctx, user)
	if errors.Is(err, ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	builds, err := s.repo.BuildsOf(ctx, &c.ID)
	if err != nil {
		return err
	}
	testers, err := s.repo.TestersOf(ctx, c.ID)
	if err != nil {
		return err
	}
	hashes, err := s.dropVersions(ctx, builds)
	if err != nil {
		return err
	}
	s.folders.forgetAll()
	for _, t := range testers {
		s.testOver(t.user, t.id)
	}
	_, err = s.files.Forget(ctx, hashes, s.repo.WantedFiles)
	return err
}

// dropVersions takes versions away with the list of their files, and says which
// files those were. The ones that somebody is playing stay.
func (s *Service) dropVersions(ctx context.Context, builds []uuid.UUID) ([]string, error) {
	playing, err := s.playing(ctx, builds)
	if err != nil {
		return nil, err
	}
	return s.repo.DropVersions(ctx, slices.DeleteFunc(builds, func(b uuid.UUID) bool { return playing[b] }))
}

func (s *Service) playing(ctx context.Context, builds []uuid.UUID) (map[uuid.UUID]bool, error) {
	if s.tables == nil || len(builds) == 0 {
		return nil, nil
	}
	return s.tables.Playing(ctx, builds)
}

// Tidy does everything that only time brings.
func (s *Service) Tidy(ctx context.Context) error {
	now := s.now()
	var all []error
	fail := func(err error) {
		if err != nil {
			all = append(all, err)
		}
	}
	over, err := s.repo.OverSessions(ctx, now)
	fail(err)
	for _, o := range over {
		s.ended(o.user, o.session)
	}
	gone, err := s.repo.OverUploads(ctx, now)
	fail(err)
	for _, id := range gone {
		fail(s.files.Drop(id.String()))
	}
	fail(s.repo.Expire(ctx, now))
	fail(s.repo.DropOld(ctx, now))
	fail(s.letGo(ctx, now))
	fail(s.signAgain(ctx))
	s.sessions.forgetOld()
	return errors.Join(all...)
}

// letGo gives up the files of versions that nobody can go back to, and the
// versions of whoever left.
func (s *Service) letGo(ctx context.Context, now time.Time) error {
	left, err := s.repo.BuildsOf(ctx, nil)
	if err != nil {
		return err
	}
	if _, err := s.dropVersions(ctx, left); err != nil {
		return err
	}
	old, err := s.repo.OldVersions(ctx, now)
	if err != nil {
		return err
	}
	playing, err := s.playing(ctx, old)
	if err != nil {
		return err
	}
	return s.repo.LetGo(ctx, slices.DeleteFunc(old, func(b uuid.UUID) bool { return playing[b] }))
}

// signAgain puts the signature of the key of now on what one before it signed. A
// signature that does not hold is not taken for anything: that seal stays as it
// is, and no phone opens it.
func (s *Service) signAgain(ctx context.Context) error {
	if s.key == nil || len(s.oldKeys) == 0 {
		return nil
	}
	list, err := s.repo.SignedBefore(ctx, s.key.ID())
	if err != nil {
		return err
	}
	for _, v := range list {
		if _, err := creations.OpenSeal(v.Seal, v.Signature, s.oldKeys); err != nil {
			log.Warn().Str("build", v.build.String()).Str("key", v.Key).Msg("creators: a seal that no key of ours made")
			continue
		}
		if err := s.repo.SignAgain(ctx, v.build, v.Sealed, Sealed{Seal: v.Seal, Signature: s.key.SignSeal(v.Seal), Key: s.key.ID()}); err != nil {
			return err
		}
	}
	return nil
}

// Sweep takes off the disk what nothing here speaks of any more.
func (s *Service) Sweep(ctx context.Context) error {
	n, bytes, err := s.files.Sweep(ctx, freshFiles, s.repo.WantedFiles)
	if n > 0 {
		log.Info().Int("files", n).Int64("bytes", bytes).Msg("creators: packages swept")
	}
	_, _, shots := s.shots.Sweep(ctx, freshFiles, s.repo.WantedShots)
	err = errors.Join(err, shots, s.shots.DropOlder(freshFiles))
	sessions, listed := s.files.Sessions()
	if err = errors.Join(err, listed); listed != nil || len(sessions) == 0 {
		return err
	}
	alive, asked := s.repo.AliveUploads(ctx, sessions)
	if err = errors.Join(err, asked); asked != nil {
		return err
	}
	for _, id := range sessions {
		if !alive[id] {
			err = errors.Join(err, s.files.Drop(id))
		}
	}
	return err
}

// Sweeper does both by the clock.
type Sweeper struct {
	svc  *Service
	stop chan struct{}
	once sync.Once
	wg   sync.WaitGroup
}

func NewSweeper(svc *Service) *Sweeper { return &Sweeper{svc: svc, stop: make(chan struct{})} }

func (w *Sweeper) Start() {
	w.wg.Add(1)
	go func() {
		defer w.wg.Done()
		// A minute after the start, so that a server that keeps falling does not begin with this each time.
		tidy, sweep := time.NewTimer(time.Minute), time.NewTimer(10*time.Minute)
		defer tidy.Stop()
		defer sweep.Stop()
		for {
			select {
			case <-w.stop:
				return
			case <-tidy.C:
				w.run("tidy", 5*time.Minute, w.svc.Tidy)
				tidy.Reset(5 * time.Minute)
			case <-sweep.C:
				w.run("sweep", 30*time.Minute, w.svc.Sweep)
				sweep.Reset(6 * time.Hour)
			}
		}
	}()
}

// Once does both now.
func (w *Sweeper) Once(ctx context.Context) error {
	return errors.Join(w.svc.Tidy(ctx), w.svc.Sweep(ctx))
}

func (w *Sweeper) run(what string, most time.Duration, f func(context.Context) error) {
	ctx, cancel := context.WithTimeout(context.Background(), most)
	defer cancel()
	// Closing the server does not wait for the end of it.
	go func() {
		select {
		case <-w.stop:
			cancel()
		case <-ctx.Done():
		}
	}()
	if err := f(ctx); err != nil && ctx.Err() == nil {
		log.Warn().Err(err).Str("what", what).Msg("creators: not everything was cleaned")
	}
}

// Stop is safe to call more than once.
func (w *Sweeper) Stop() {
	w.once.Do(func() { close(w.stop) })
	w.wg.Wait()
}

// ── what is kept ────────────────────────────────────────────────────────────

// BuildsOf are the versions of a creator, or without one, of those who left.
func (r *Repository) BuildsOf(ctx context.Context, creator *uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `SELECT build FROM creation_versions WHERE creator_id IS NOT DISTINCT FROM $1`, creator)
	return collect(rows, err, "versions of a creator", scanID)
}

func scanID(rows pgx.Rows) (id uuid.UUID, err error) { return id, rows.Scan(&id) }

func (r *Repository) DropVersions(ctx context.Context, builds []uuid.UUID) ([]string, error) {
	if len(builds) == 0 {
		return nil, nil
	}
	rows, err := r.db.Query(ctx, `SELECT DISTINCT sha256 FROM creation_files WHERE build = ANY($1::uuid[])`, texts(builds))
	hashes, err := collect(rows, err, "files of versions", func(rows pgx.Rows) (h string, err error) { return h, rows.Scan(&h) })
	if err != nil {
		return nil, err
	}
	_, err = r.db.Exec(ctx, `DELETE FROM creation_versions WHERE build = ANY($1::uuid[])`, texts(builds))
	return hashes, missing(err, "drop versions")
}

func (r *Repository) wanted(ctx context.Context, what, q string, names []string) (map[string]bool, error) {
	rows, err := r.db.Query(ctx, q, names)
	list, err := collect(rows, err, what, func(rows pgx.Rows) (h string, err error) { return h, rows.Scan(&h) })
	out := make(map[string]bool, len(list))
	for _, h := range list {
		out[h] = true
	}
	return out, err
}

// WantedFiles are the ones of these that a version has, or that one on its way in will.
func (r *Repository) WantedFiles(ctx context.Context, hashes []string) (map[string]bool, error) {
	return r.wanted(ctx, "wanted files", `
		SELECT h FROM unnest($1::text[]) AS h
		WHERE EXISTS (SELECT 1 FROM creation_files WHERE sha256 = h) OR EXISTS (SELECT 1 FROM creation_upload_files WHERE sha256 = h)`, hashes)
}

func (r *Repository) WantedShots(ctx context.Context, hashes []string) (map[string]bool, error) {
	return r.wanted(ctx, "wanted pictures", `SELECT h FROM unnest($1::text[]) AS h WHERE EXISTS (SELECT 1 FROM creation_feedback WHERE picture = h)`, hashes)
}

func (r *Repository) AliveUploads(ctx context.Context, ids []string) (map[string]bool, error) {
	return r.wanted(ctx, "uploads", `SELECT id::text FROM creation_uploads WHERE id::text = ANY($1::text[])`, ids)
}

type overSession struct{ session, user uuid.UUID }

// OverSessions ends the sessions whose day is over, and says whose they were.
func (r *Repository) OverSessions(ctx context.Context, now time.Time) (list []overSession, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		rows, err := tx.Query(ctx, `
			SELECT s.id, c.user_id FROM creation_sessions s JOIN creators c ON c.id = s.creator_id WHERE s.expires_at <= $1 FOR UPDATE OF s`, now)
		if list, err = collect(rows, err, "sessions that are over", func(rows pgx.Rows) (o overSession, err error) { return o, rows.Scan(&o.session, &o.user) }); err != nil {
			return err
		}
		ids := make([]uuid.UUID, len(list))
		for i, o := range list {
			ids[i] = o.session
		}
		if err := dropSessions(ctx, tx, ids); err != nil {
			return err
		}
		// A turn whose session is gone in another way.
		_, err = tx.Exec(ctx, `DELETE FROM creation_versions v WHERE v.channel = 'dev' AND v.expires_at <= $1`, now)
		return missing(err, "old turns")
	})
	return list, err
}

func (r *Repository) OverUploads(ctx context.Context, now time.Time) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `DELETE FROM creation_uploads WHERE expires_at <= $1 RETURNING id`, now)
	return collect(rows, err, "uploads that are over", scanID)
}

// Expire ends the tests whose time is over. Their seals ended with them.
func (r *Repository) Expire(ctx context.Context, now time.Time) error {
	_, err := r.db.Exec(ctx, `UPDATE creation_versions SET state = 'expired' WHERE state = 'testing' AND expires_at <= $1`, now)
	return missing(err, "tests that are over")
}

func (r *Repository) DropOld(ctx context.Context, now time.Time) error {
	for _, d := range []struct {
		what, sql string
		older     time.Duration
	}{
		{"logins", `DELETE FROM creator_logins WHERE expires_at <= $1`, 0},
		{"invites", `DELETE FROM creation_invites WHERE expires_at <= $1`, 0},
		{"runs", `DELETE FROM creation_runs WHERE day < ($1::timestamptz AT TIME ZONE 'UTC')::date`, runsLast},
		{"errors", `DELETE FROM creation_errors WHERE last_at <= $1`, errorsLast},
		{"feedback", `DELETE FROM creation_feedback WHERE created_at <= $1`, feedbackLast},
		{"reports", `DELETE FROM creation_reports WHERE closed_at <= $1`, reportsLast},
		{"answers", `DELETE FROM creator_answers WHERE closed_at <= $1`, reportsLast},
		{"saves", `DELETE FROM creation_saves WHERE updated_at <= $1`, savesLast},
		{"tests that were taken back", `DELETE FROM creation_off WHERE reason = '` + takenBack + `' AND created_at <= $1`, betaLasts},
	} {
		if _, err := r.db.Exec(ctx, d.sql, now.Add(-d.older)); err != nil {
			return missing(err, "old "+d.what)
		}
	}
	// Whoever left a group is off its boards at once. Here what they had there goes too.
	_, err := r.db.Exec(ctx, `
		DELETE FROM creation_scores s WHERE s.chat_id IS NOT NULL
		  AND NOT EXISTS (SELECT 1 FROM chat_participants p WHERE p.chat_id = s.chat_id AND p.user_id = s.user_id)`)
	return missing(err, "results of who left")
}

// OldVersions are the ones whose files nobody gets any more: what is before the
// releases that can be gone back to, and what was refused, taken back, passed over,
// switched off or is over. Each stays for a while, from when that happened.
func (r *Repository) OldVersions(ctx context.Context, now time.Time) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT v.build FROM (
			SELECT build, state, channel, seal, state_at AS at, expires_at,
			       ROW_NUMBER() OVER (PARTITION BY creation_id, channel = 'public' AND published_at IS NOT NULL ORDER BY published_at DESC, build) AS place
			FROM creation_versions WHERE kept AND channel <> 'dev'
		) v
		WHERE v.at < $4 AND v.state = 'replaced' AND v.channel = 'public' AND v.seal IS NOT NULL AND v.place > $3
		   OR v.at < $1 AND (v.state IN ('refused', 'withdrawn') OR v.state = 'expired' AND v.expires_at < $1
		                     OR v.state = 'replaced' AND (v.channel = 'beta' OR v.seal IS NULL))
		   OR v.at < $2 AND v.state = 'off'
		LIMIT 1000`, now.Add(-oldFiles), now.Add(-offFiles), keptReleases, now.Add(-lateFiles))
	return collect(rows, err, "old versions", scanID)
}

// LetGo keeps a version in the list of its creator without its files.
func (r *Repository) LetGo(ctx context.Context, builds []uuid.UUID) error {
	if len(builds) == 0 {
		return nil
	}
	return r.in(ctx, func(tx pgx.Tx) error {
		// One that came back to the gallery since it was looked for stays whole.
		rows, err := tx.Query(ctx, `
			UPDATE creation_versions SET kept = FALSE WHERE build = ANY($1::uuid[]) AND state NOT IN ('public', 'approved', 'review', 'testing') RETURNING build`, texts(builds))
		gone, err := collect(rows, err, "let go of versions", scanID)
		if err != nil || len(gone) == 0 {
			return err
		}
		_, err = tx.Exec(ctx, `DELETE FROM creation_files WHERE build = ANY($1::uuid[])`, texts(gone))
		return missing(err, "let go of files")
	})
}

type signedBefore struct {
	build uuid.UUID
	Sealed
}

func (r *Repository) SignedBefore(ctx context.Context, key string) ([]signedBefore, error) {
	rows, err := r.db.Query(ctx, `
		SELECT build, seal, signature, key FROM creation_versions
		WHERE seal IS NOT NULL AND kept AND key <> $1 AND state IN ('public', 'approved', 'replaced', 'testing') LIMIT 500`, key)
	return collect(rows, err, "seals of another key", func(rows pgx.Rows) (v signedBefore, err error) {
		return v, rows.Scan(&v.build, &v.Seal, &v.Signature, &v.Key)
	})
}

func (r *Repository) SignAgain(ctx context.Context, build uuid.UUID, was, now Sealed) error {
	_, err := r.db.Exec(ctx, `UPDATE creation_versions SET signature = $2, key = $3 WHERE build = $1 AND seal = $4 AND signature = $5`, build, now.Signature, now.Key, was.Seal, was.Signature)
	return missing(err, "sign again")
}
