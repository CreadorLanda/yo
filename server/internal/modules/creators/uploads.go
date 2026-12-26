package creators

import (
	"context"
	"errors"
	"fmt"
	"io"
	"path"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/packstore"
)

// ── sending a version ───────────────────────────────────────────────────────
//
// It goes file by file, by hash: first the list, then what the server does not
// have, and then the whole is looked at. So a second version only sends what
// changed, and a break costs one block.

// Start is what somebody says before they send a version.
type Start struct {
	Channel creations.Channel `json:"channel"`
	Files   []creations.Entry `json:"files"`
	Notes   string            `json:"notes"`
	Session *uuid.UUID        `json:"session"`
}

// Started says what is still to come.
type Started struct {
	ID      uuid.UUID `json:"id"`
	Missing []string  `json:"missing"`
	Block   int64     `json:"block"`
}

// Block is the most that one request may bring of a file.
const Block int64 = 8 << 20

// Incomplete is the files that did not arrive.
type Incomplete struct{ Missing []string }

func (e *Incomplete) Error() string { return ErrIncomplete.Error() }
func (e *Incomplete) Unwrap() error { return ErrIncomplete }

// RefusedByChecks is what was found, when it is enough to send the version back.
type RefusedByChecks struct{ Findings []creations.Finding }

func (e *RefusedByChecks) Error() string { return ErrRefused.Error() }
func (e *RefusedByChecks) Unwrap() error { return ErrRefused }

// TooLow is the release that has to be passed.
type TooLow struct{ Last string }

func (e *TooLow) Error() string { return ErrRelease.Error() }
func (e *TooLow) Unwrap() error { return ErrRelease }

// Begin takes the list of a version. What this creator already sent, or anybody
// can fetch, does not come again. A file that somebody else has and nobody may
// see is asked for as if it were not here: a hash is not a way to get it, or to
// know that it exists.
func (s *Service) Begin(ctx context.Context, c Creator, req Start) (Started, error) {
	if !req.Channel.Valid() || (req.Channel == creations.Dev) != (req.Session != nil) {
		return Started{}, ErrInvalid
	}
	notes, err := short(req.Notes, maxNote, true)
	if err != nil {
		return Started{}, err
	}
	size, err := weigh(req.Files)
	if err != nil {
		return Started{}, err
	}
	hashes := make([]string, len(req.Files))
	for i, f := range req.Files {
		hashes[i] = f.SHA256
	}
	slices.Sort(hashes)
	hashes = slices.Compact(hashes)
	known, err := s.repo.Known(ctx, c.ID, hashes)
	if err != nil {
		return Started{}, err
	}
	u := upload{CreatorID: c.ID, Channel: req.Channel, SessionID: req.Session, Notes: notes, Size: size, Files: make([]uploadFile, len(req.Files)), ExpiresAt: s.now().Add(uploadLasts)}
	for i, f := range req.Files {
		u.Files[i] = uploadFile{f, known[f.SHA256]}
	}
	id, dropped, err := s.repo.NewUpload(ctx, u, s.cfg.MaxBytes)
	if err != nil {
		return Started{}, err
	}
	for _, old := range dropped {
		_ = s.files.Drop(old.String())
	}
	// Asked after it is written down that they are wanted, so that a sweep that is
	// going on now cannot take one between the two.
	out := Started{ID: id, Missing: []string{}, Block: Block}
	var gone []string
	seen := map[string]bool{}
	for _, f := range req.Files {
		if seen[f.SHA256] {
			continue
		}
		seen[f.SHA256] = true
		if known[f.SHA256] {
			if n, here := s.files.Size(f.SHA256); here && n == f.Size {
				continue
			}
			gone = append(gone, f.SHA256)
		}
		if f.Size == 0 {
			if _, err := s.files.Append(id.String(), f.SHA256, 0, 0, strings.NewReader("")); err != nil {
				return Started{}, ErrInvalid
			}
			if err := s.repo.Arrived(ctx, id, f.SHA256); err != nil {
				return Started{}, err
			}
			continue
		}
		out.Missing = append(out.Missing, f.SHA256)
	}
	if len(gone) > 0 {
		if err := s.repo.Unsent(ctx, id, gone); err != nil {
			return Started{}, err
		}
	}
	return out, nil
}

// weigh holds the list to the limits before anything comes. What kind it is, is
// known only by its manifest, and by then the bytes are here.
func weigh(files []creations.Entry) (int64, error) {
	most := creations.LimitsOf(creations.Game)
	paths := map[string]bool{}
	sizes := map[string]int64{}
	all := int64(0)
	for _, f := range files {
		if f.Path == creations.ModManifest {
			most = creations.LimitsOf(creations.Filter)
			most.Files = creations.LimitsOf(creations.Mod).Files
		}
	}
	if len(files) == 0 {
		return 0, ErrInvalid
	}
	if len(files) > most.Files {
		return 0, ErrTooBig
	}
	for _, f := range files {
		low := strings.ToLower(f.Path)
		if !creations.ValidPath(f.Path) || !creations.ValidHash(f.SHA256) || f.Size < 0 || paths[low] {
			return 0, ErrInvalid
		}
		if n, twice := sizes[f.SHA256]; twice && n != f.Size {
			return 0, ErrInvalid
		}
		paths[low], sizes[f.SHA256] = true, f.Size
		if all += f.Size; f.Size > most.One || all > most.All {
			return 0, ErrTooBig
		}
	}
	return all, nil
}

// Put takes a block of a file. It answers with how much of it is here, also when
// the block was for another place.
func (s *Service) Put(ctx context.Context, c Creator, id uuid.UUID, hash string, offset int64, from io.Reader) (received, size int64, err error) {
	size, sent, err := s.repo.Expected(ctx, c.ID, id, hash)
	if err != nil {
		return 0, 0, err
	}
	if sent {
		return size, size, nil
	}
	received, err = s.files.Append(id.String(), hash, size, offset, from)
	if errors.Is(err, packstore.ErrOffset) && received == 0 {
		// The block before this one may have ended the file while this one waited, for
		// somebody whose line fell before they were told.
		if _, sent, err := s.repo.Expected(ctx, c.ID, id, hash); err == nil && sent {
			return size, size, nil
		}
	}
	if err != nil {
		return received, size, err
	}
	if received == size {
		// It is here even if whoever sent it is already gone. Were that not written
		// down, they would come back and have to send all of it again.
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		defer cancel()
		err = s.repo.Arrived(ctx, id, hash)
	}
	return received, size, err
}

// Finish looks at a version that arrived whole, and puts it where it goes.
func (s *Service) Finish(ctx context.Context, c Creator, id uuid.UUID) (Version, error) {
	u, err := s.repo.Take(ctx, c.ID, id, s.now())
	if err != nil {
		return Version{}, err
	}
	kept := false
	defer func() {
		// Whatever went wrong, it can be tried again: with the same files, or with
		// a new list that only sends what was wrong.
		if !kept {
			ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
			defer cancel()
			if err := s.repo.GiveBack(ctx, id); err != nil {
				log.Warn().Err(err).Msg("creators: an upload stays locked for a while")
			}
		}
	}()
	missing := []string{}
	for _, f := range u.Files {
		if n, here := s.files.Size(f.SHA256); !f.Sent || !here || n != f.Size {
			missing = append(missing, f.SHA256)
		}
	}
	if len(missing) > 0 {
		slices.Sort(missing)
		missing = slices.Compact(missing)
		if err := s.repo.Unsent(ctx, id, missing); err != nil {
			return Version{}, err
		}
		return Version{}, &Incomplete{missing}
	}
	if s.limited(ctx, "looks:"+c.ID.String(), looksPerHour, time.Hour) {
		return Version{}, ErrLimited
	}
	report, err := s.look(ctx, c, u)
	if err != nil {
		return Version{}, err
	}
	if creations.HasErrors(report.Findings) {
		return Version{}, &RefusedByChecks{report.Findings}
	}
	v, err := s.accept(ctx, c, u, report)
	if err != nil {
		return Version{}, err
	}
	kept = true
	if err := s.repo.DropUpload(ctx, id); err != nil {
		log.Warn().Err(err).Msg("creators: a finished upload was not cleared")
	}
	_ = s.files.Drop(id.String())
	return v.Version, nil
}

// look runs the checks on what is on the disk, and adds what only the server knows.
// It reads a hundred megabytes for a big game, so only so many go on at a time: the
// others wait, and the server has the rest of it for everybody else.
func (s *Service) look(ctx context.Context, c Creator, u upload) (creations.Report, error) {
	select {
	case s.looking <- struct{}{}:
		defer func() { <-s.looking }()
	case <-ctx.Done():
		return creations.Report{}, ctx.Err()
	}
	files := make([]creations.File, len(u.Files))
	for i, f := range u.Files {
		// The hash of each was taken when it arrived.
		files[i] = creations.File{Path: f.Path, Size: f.Size, SHA256: f.SHA256, Open: func() (io.ReadCloser, error) { return s.file(f.SHA256) }}
	}
	report, err := creations.Check(u.Kind, files, creations.Options{Team: c.Staff, Public: u.Channel == creations.Public, Hosts: s.cfg.Hosts})
	if err != nil {
		return creations.Report{}, fmt.Errorf("look at a version: %w", err)
	}
	if m := report.Manifest; m != nil && m.Bot != "" {
		theirs, err := s.repo.OwnsBot(ctx, c.UserID, m.Bot)
		if err != nil {
			return creations.Report{}, err
		}
		if !theirs {
			report.Findings = append([]creations.Finding{{
				Rule: "manifest.bot", Level: creations.Error, Path: m.Kind.ManifestPath(),
				Message: Words{PT: fmt.Sprintf("O bot %q não é teu.", m.Bot), EN: fmt.Sprintf("The bot %q is not yours.", m.Bot)},
				Fix:     Words{PT: "Usa um bot criado com esta conta, ou deixa \"bot\": null.", EN: "Use a bot made with this account, or leave \"bot\": null."},
			}}, report.Findings...)
		}
	}
	return report, nil
}

// known is what is there of a creation when a version of it comes in.
type known struct {
	strikes int
	// public is the one in the gallery, and seen the last one that a person said yes to.
	public, seen *version
	// no is true when the last thing that a person said of it was no: they sent one
	// back, or switched one off.
	no bool
}

// needsPerson says why somebody has to look at a version before it is out, or
// nothing when it may go by the checks alone: when the last word of a person about
// this creation was a yes, the creator has no strikes, and it asks for nothing new.
func needsPerson(k known, now creations.Report) string {
	m, public, seen := now.Manifest, k.public, k.seen
	switch {
	case public == nil || seen == nil:
		return "first"
	case k.strikes > 0:
		return "strikes"
	case k.no:
		return "refused"
	case !within(m.Permissions, public.Permissions) || !within(m.Permissions, seen.Permissions):
		return "permissions"
	case !within(m.Network, public.Network) || !within(m.Network, seen.Network):
		return "network"
	case m.AgeRating != seen.AgeRating || m.AgeRating != public.AgeRating:
		// For younger people it was not looked at. And what is now for older ones has
		// something in it that nobody of the team saw, and that people who have it are
		// too young for.
		return "age"
	case m.Name != seen.Manifest.Name || m.Bot != seen.Manifest.Bot:
		return "name"
	case moreWarnings(seen.Findings, now.Findings):
		return "warnings"
	}
	return ""
}

func within(some, all []string) bool {
	return !slices.ContainsFunc(some, func(s string) bool { return !slices.Contains(all, s) })
}

// moreWarnings says whether there is something to look at that was not there
// before. Bundlers change the names of files at each build, so it goes by rule,
// folder and kind of file, and by how many.
func moreWarnings(was, now []creations.Finding) bool {
	count := func(list []creations.Finding) map[string]int {
		out := map[string]int{}
		for _, f := range list {
			if f.Level == creations.Warning {
				out[f.Rule+"\n"+path.Dir(f.Path)+"\n"+path.Ext(f.Path)]++
			}
		}
		return out
	}
	before := count(was)
	for k, n := range count(now) {
		if n > before[k] {
			return true
		}
	}
	return false
}

// accept writes a version down, in the state that it begins with.
func (s *Service) accept(ctx context.Context, c Creator, u upload, report creations.Report) (version, error) {
	now := s.now()
	m := report.Manifest
	number, _ := creations.ReleaseNumber(m.Release)
	v := version{
		Version: Version{
			Build: uuid.New(), Creation: m.ID, Kind: m.Kind, Channel: u.Channel, Release: m.Release, State: Testing, Hash: report.Hash, Size: report.Size,
			Permissions: m.Permissions, Network: m.Network, AgeRating: m.AgeRating, Notes: u.Notes, Findings: report.Findings, CreatedAt: now, Kept: true,
		},
		CreatorID: &c.ID, Number: number, Manifest: m, SessionID: u.SessionID,
	}
	var err error
	if u.Channel == creations.Dev {
		var turn int
		if turn, err = s.repo.AddTurn(ctx, &v, report.Files, func(until time.Time) error { v.ExpiresAt = &until; return s.seal(&v, c.Handle, report.Files) }, nameGone("id", m.ID)); err == nil {
			s.folders.forget(m.ID)
			s.tell(c.UserID, "creators.dev", map[string]any{"type": "creators.dev", "session": u.SessionID, "turn": turn, "kind": m.Kind, "name": m.Name})
			s.sessions.publish(*u.SessionID, "turn", map[string]any{"turn": turn})
		}
		return v, err
	}
	if v.Channel == creations.Beta {
		until := now.Add(betaLasts)
		v.ExpiresAt = &until
	}
	err = s.repo.AddVersion(ctx, &v, report.Files, arriving{
		gone: nameGone("id", m.ID), now: now,
		decide: func(k known) error {
			if v.Channel == creations.Public {
				if v.State = InReview; needsPerson(k, report) == "" {
					v.State, v.Sample, v.PublishedAt = Public, "due", &now
				}
			}
			if v.State == InReview {
				return nil
			}
			return s.seal(&v, c.Handle, report.Files)
		},
		card: func() (card, string) { return cardOf(m, report.Hash, report.Size), searchOf(m, c) },
	})
	s.folders.forget(m.ID)
	return v, err
}

// seal signs a version. After this, phones run it.
func (s *Service) seal(v *version, handle string, files []creations.Entry) error {
	if s.key == nil {
		return ErrOff
	}
	text, err := creations.NewSeal(v.Manifest, files, v.Size, v.Build.String(), v.Channel, handle, s.now(), v.ExpiresAt).Text()
	if err != nil {
		return err
	}
	v.Sealed = Sealed{Seal: text, Signature: s.key.SignSeal(text), Key: s.key.ID()}
	return nil
}

// ── what is kept ────────────────────────────────────────────────────────────

type uploadFile struct {
	creations.Entry
	Sent bool
}

type upload struct {
	ID        uuid.UUID
	CreatorID uuid.UUID
	Channel   creations.Channel
	SessionID *uuid.UUID
	// Kind is the one of the session, for what is only tried.
	Kind      creations.Kind
	Notes     string
	Size      int64
	Files     []uploadFile
	ExpiresAt time.Time
}

// Known are the hashes of these that a creator has shown the bytes of, or that
// are in the gallery for anybody to fetch.
func (r *Repository) Known(ctx context.Context, creator uuid.UUID, hashes []string) (map[string]bool, error) {
	rows, err := r.db.Query(ctx, `
		SELECT h FROM unnest($2::text[]) AS h
		WHERE EXISTS (SELECT 1 FROM creation_files f JOIN creation_versions v ON v.build = f.build
		              WHERE f.sha256 = h AND (v.creator_id = $1 OR v.state = 'public'))
		   OR EXISTS (SELECT 1 FROM creation_upload_files f JOIN creation_uploads u ON u.id = f.upload_id
		              WHERE f.sha256 = h AND f.sent AND u.creator_id = $1)`, creator, hashes)
	list, err := collect(rows, err, "known files", func(rows pgx.Rows) (h string, err error) { return h, rows.Scan(&h) })
	out := make(map[string]bool, len(list))
	for _, h := range list {
		out[h] = true
	}
	return out, err
}

// used is what the files of a creator weigh, each one counted once.
const used = `
	SELECT COALESCE(SUM(size), 0) FROM (
		SELECT f.sha256, f.size FROM creation_files f JOIN creation_versions v ON v.build = f.build WHERE v.creator_id = $1
		UNION
		SELECT f.sha256, f.size FROM creation_upload_files f JOIN creation_uploads u ON u.id = f.upload_id WHERE u.creator_id = $1
	) AS each`

// NewUpload writes down what is to come. The oldest unfinished ones make room.
func (r *Repository) NewUpload(ctx context.Context, u upload, most int64) (id uuid.UUID, dropped []uuid.UUID, err error) {
	paths, hashes, sizes, sent := make([]string, len(u.Files)), make([]string, len(u.Files)), make([]int64, len(u.Files)), make([]bool, len(u.Files))
	for i, f := range u.Files {
		paths[i], hashes[i], sizes[i], sent[i] = f.Path, f.SHA256, f.Size, f.Sent
	}
	err = r.in(ctx, func(tx pgx.Tx) error {
		var one int
		if err := tx.QueryRow(ctx, `SELECT 1 FROM creators WHERE id = $1 AND closed_at IS NULL FOR UPDATE`, u.CreatorID).Scan(&one); err != nil {
			return missing(err, "creator of an upload")
		}
		if u.SessionID != nil {
			if err := tx.QueryRow(ctx, `SELECT 1 FROM creation_sessions WHERE id = $1 AND creator_id = $2 AND expires_at > NOW()`, *u.SessionID, u.CreatorID).Scan(&one); err != nil {
				return missing(err, "session of an upload")
			}
		}
		rows, err := tx.Query(ctx, `
			DELETE FROM creation_uploads WHERE id IN (
				SELECT id FROM creation_uploads WHERE creator_id = $1 AND checking_at IS NULL ORDER BY created_at DESC, id OFFSET $2
			) RETURNING id`, u.CreatorID, maxUploads-1)
		if dropped, err = collect(rows, err, "old uploads", func(rows pgx.Rows) (id uuid.UUID, err error) { return id, rows.Scan(&id) }); err != nil {
			return err
		}
		if err := tx.QueryRow(ctx, `
			INSERT INTO creation_uploads (creator_id, channel, session_id, notes, size, expires_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
			u.CreatorID, string(u.Channel), u.SessionID, u.Notes, u.Size, u.ExpiresAt).Scan(&id); err != nil {
			return missing(err, "new upload")
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO creation_upload_files (upload_id, path, sha256, size, sent)
			SELECT $1, * FROM unnest($2::text[], $3::text[], $4::bigint[], $5::boolean[])`, id, paths, hashes, sizes, sent); err != nil {
			return missing(err, "files of an upload")
		}
		var all int64
		if err := tx.QueryRow(ctx, used, u.CreatorID).Scan(&all); err != nil {
			return missing(err, "weigh a creator")
		}
		if all > most {
			return ErrStorage
		}
		return nil
	})
	return id, dropped, err
}

// Expected is how long a file of an upload is, and whether it is all here.
func (r *Repository) Expected(ctx context.Context, creator, id uuid.UUID, hash string) (size int64, sent bool, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT f.size, f.sent FROM creation_upload_files f JOIN creation_uploads u ON u.id = f.upload_id
		WHERE u.id = $1 AND u.creator_id = $2 AND f.sha256 = $3 AND u.expires_at > NOW() LIMIT 1`, id, creator, hash).Scan(&size, &sent)
	return size, sent, missing(err, "expected file")
}

func (r *Repository) Arrived(ctx context.Context, id uuid.UUID, hash string) error {
	_, err := r.db.Exec(ctx, `UPDATE creation_upload_files SET sent = TRUE WHERE upload_id = $1 AND sha256 = $2`, id, hash)
	return missing(err, "file arrived")
}

func (r *Repository) Unsent(ctx context.Context, id uuid.UUID, hashes []string) error {
	_, err := r.db.Exec(ctx, `UPDATE creation_upload_files SET sent = FALSE WHERE upload_id = $1 AND sha256 = ANY($2::text[])`, id, hashes)
	return missing(err, "file is gone")
}

// Take holds an upload for one look at a time. One that was held for minutes
// belonged to a server that stopped.
func (r *Repository) Take(ctx context.Context, creator, id uuid.UUID, now time.Time) (upload, error) {
	u := upload{ID: id, CreatorID: creator}
	err := r.db.QueryRow(ctx, `
		UPDATE creation_uploads u SET checking_at = $3
		WHERE u.id = $1 AND u.creator_id = $2 AND u.expires_at > $3 AND (u.checking_at IS NULL OR u.checking_at < $3::timestamptz - INTERVAL '5 minutes')
		RETURNING u.channel, u.session_id, u.notes, u.size, u.expires_at,
		          COALESCE((SELECT s.kind FROM creation_sessions s WHERE s.id = u.session_id), '')`, id, creator, now).
		Scan(&u.Channel, &u.SessionID, &u.Notes, &u.Size, &u.ExpiresAt, &u.Kind)
	if errors.Is(err, pgx.ErrNoRows) {
		var there bool
		if err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creation_uploads WHERE id = $1 AND creator_id = $2 AND expires_at > $3)`, id, creator, now).Scan(&there); err != nil {
			return u, missing(err, "upload")
		}
		if there {
			return u, ErrBusy
		}
		return u, ErrNotFound
	}
	if err != nil {
		return u, missing(err, "take upload")
	}
	rows, err := r.db.Query(ctx, `SELECT path, sha256, size, sent FROM creation_upload_files WHERE upload_id = $1 ORDER BY path COLLATE "C"`, id)
	u.Files, err = collect(rows, err, "files of an upload", func(rows pgx.Rows) (f uploadFile, err error) {
		return f, rows.Scan(&f.Path, &f.SHA256, &f.Size, &f.Sent)
	})
	return u, err
}

func (r *Repository) GiveBack(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx, `UPDATE creation_uploads SET checking_at = NULL WHERE id = $1`, id)
	return missing(err, "give back upload")
}

func (r *Repository) DropUpload(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx, `DELETE FROM creation_uploads WHERE id = $1`, id)
	return missing(err, "drop upload")
}

func (r *Repository) OwnsBot(ctx context.Context, user uuid.UUID, username string) (yes bool, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM bots b JOIN users u ON u.id = b.user_id WHERE b.owner_id = $1 AND LOWER(u.username) = LOWER($2))`, user, username).Scan(&yes)
	return yes, missing(err, "bot of a creator")
}

// putReason says to a client what is wrong with a block, or false for something
// that is not the client's to know.
func putReason(err error) (string, bool) {
	for _, known := range []error{packstore.ErrOffset, packstore.ErrTooMuch, packstore.ErrHash, packstore.ErrDisk} {
		if errors.Is(err, known) {
			return known.Error(), true
		}
	}
	return "", false
}
