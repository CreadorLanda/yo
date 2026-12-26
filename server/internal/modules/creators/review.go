package creators

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/adminaudit"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── the review ──────────────────────────────────────────────────────────────
//
// Moderators read, and admins decide. Each decision is taken while its creation
// is held, so one that was taken twice, or while the creator took the version
// back, is taken once; and it is written in the record of the panel with it.

// Member is somebody of the team.
type Member struct {
	ID       uuid.UUID
	Username string
	// Decides is true from admin up. Owner may also decide about what is their own.
	Decides, Owner bool
}

// over says whether somebody of the team may decide about what this creator did or
// made. About their own nobody does but an owner, in whatever way: not to approve it,
// not to switch it on or off, not to answer what is told of it.
func (m Member) over(user uuid.UUID) error {
	if user == m.ID && !m.Owner {
		return ErrForbidden
	}
	return nil
}

func (m Member) record(action, target string, id uuid.UUID, label string, detail map[string]any) adminaudit.Record {
	return adminaudit.Record{Actor: m.ID, ActorUsername: m.Username, Action: action, TargetType: target, TargetID: id, TargetLabel: label, Detail: detail}
}

// auditID stands for a creation in the record, which knows things by a UUID.
func auditID(creation string) uuid.UUID {
	return uuid.NewSHA1(uuid.NameSpaceDNS, []byte("creation:"+creation))
}

// Reviewee is a creator as the team sees them.
type Reviewee struct {
	ID           uuid.UUID  `json:"id"`
	Handle       string     `json:"handle"`
	Name         string     `json:"name"`
	Verified     bool       `json:"verified"`
	Strikes      int        `json:"strikes"`
	ClosedAt     *time.Time `json:"closed_at"`
	ClosedReason string     `json:"closed_reason,omitempty"`
	CreatedAt    time.Time  `json:"created_at"`
	Creations    int        `json:"creations"`
}

func (c Creator) reviewee() Reviewee {
	return Reviewee{ID: c.ID, Handle: c.Handle, Name: c.Name, Verified: c.Verified, Strikes: c.Strikes, ClosedAt: c.ClosedAt, ClosedReason: c.ClosedReason, CreatedAt: c.CreatedAt.UTC()}
}

// Waiting is a version in the queue.
type Waiting struct {
	Version
	Name string `json:"name"`
	Icon string `json:"icon"`
	// Item is the same version as the gallery would show it.
	Item    Item     `json:"item"`
	Creator Reviewee `json:"creator"`
	// First is true when nobody of the team ever looked at one of its versions.
	First bool `json:"first"`
	// Why is what it is here for: "sample", "first", "strikes" or "more".
	Why string `json:"why"`
}

// Queue is what waits for somebody to look, the oldest first: "review" before it
// is out, "sample" after it was let out by the checks alone.
func (s *Service) Queue(ctx context.Context, state string, part Slice) (Counted[Waiting], error) {
	if state != "sample" && state != "review" {
		return Counted[Waiting]{}, ErrInvalid
	}
	part = part.within()
	list, total, err := s.repo.Queue(ctx, state == "sample", part)
	if err != nil {
		return Counted[Waiting]{}, err
	}
	out := Counted[Waiting]{Items: make([]Waiting, len(list)), Total: total, Next: goesOn(list, part.Limit, func(w waiting) moment { return moment{w.version.CreatedAt, w.version.Build.String()} })}
	for i, w := range list {
		why := "more"
		switch {
		case state == "sample":
			why = "sample"
		case w.first:
			why = "first"
		case w.by.Strikes > 0:
			why = "strikes"
		}
		it := s.versionItem(w.version, w.by, true)
		out.Items[i] = Waiting{Version: w.version.Version, Name: it.Name, Icon: it.Icon, Item: it, First: w.first, Why: why, Creator: w.by.reviewee()}
	}
	return out, nil
}

// Review is everything there is to look at in one version.
type Review struct {
	Version  Version             `json:"version"`
	Manifest *creations.Manifest `json:"manifest"`
	Findings []creations.Finding `json:"findings"`
	Creator  Reviewee            `json:"creator"`
	// Sealed lets the phone of whoever reviews run it for a day, as a test.
	Sealed
	URL       string `json:"url"`
	URLClosed string `json:"url_closed,omitempty"`
	// Previous is the last one that was in the gallery, and Changes what is not as
	// it was there. Without one, all of it is new.
	Previous *Version `json:"previous"`
	Changes  Changes  `json:"changes"`
	Reports  int      `json:"reports"`
	// Featured is true when the gallery has it at the top.
	Featured bool `json:"featured"`
}

type Changes struct {
	Files       Diff         `json:"files"`
	Permissions Diff         `json:"permissions"`
	Network     Diff         `json:"network"`
	Fields      []FieldWords `json:"fields"`
}

type Diff struct {
	Added   []string `json:"added"`
	Changed []string `json:"changed"`
	Removed []string `json:"removed"`
}

// FieldWords is something that people read, before and after.
type FieldWords struct {
	Field  string `json:"field"`
	Before string `json:"before"`
	After  string `json:"after"`
}

// Review looks at one version.
func (s *Service) Review(ctx context.Context, build uuid.UUID) (Review, error) {
	v, err := s.repo.Version(ctx, build)
	if err != nil {
		return Review{}, err
	}
	if v.CreatorID == nil || v.Channel == creations.Dev {
		return Review{}, ErrNotFound
	}
	c, err := s.repo.CreatorByID(ctx, *v.CreatorID)
	if err != nil {
		return Review{}, err
	}
	files, err := s.repo.Files(ctx, build)
	if err != nil {
		return Review{}, err
	}
	out := Review{Version: v.Version, Manifest: v.Manifest, Findings: v.Findings, Creator: c.reviewee()}
	if out.Reports, out.Featured, err = s.repo.Standing(ctx, v.Creation); err != nil {
		return Review{}, err
	}
	if v.Kept && v.State != Off {
		// For whoever reviews and for a day, and never for the gallery.
		run, until := v, s.now().Add(reviewLasts)
		run.Channel, run.ExpiresAt = creations.Beta, &until
		if err := s.seal(&run, c.Handle, files); err != nil {
			return Review{}, err
		}
		out.Sealed, out.URL = run.Sealed, s.base(v.Kind, v.Creation, v.Hash, v.Network, true)
		if v.Kind == creations.Game && len(v.Network) > 0 {
			out.URLClosed = s.base(v.Kind, v.Creation, v.Hash, nil, true)
		}
	}
	before, err := one(s.repo.Before(ctx, v))
	if err != nil {
		return Review{}, err
	}
	var was []creations.Entry
	old := &creations.Manifest{}
	if before != nil {
		if was, err = s.repo.Files(ctx, before.Build); err != nil {
			return Review{}, err
		}
		old, out.Previous = before.Manifest, &before.Version
	}
	out.Changes = Changes{Files: diffFiles(was, files), Permissions: diff(old.Permissions, v.Permissions), Network: diff(old.Network, v.Network), Fields: diffFields(old, v.Manifest)}
	return out, nil
}

func diff(was, now []string) Diff {
	d := Diff{Added: []string{}, Changed: []string{}, Removed: []string{}}
	for _, s := range now {
		if !slices.Contains(was, s) {
			d.Added = append(d.Added, s)
		}
	}
	for _, s := range was {
		if !slices.Contains(now, s) {
			d.Removed = append(d.Removed, s)
		}
	}
	return d
}

func diffFiles(was, now []creations.Entry) Diff {
	d := Diff{Added: []string{}, Changed: []string{}, Removed: []string{}}
	before := make(map[string]string, len(was))
	for _, f := range was {
		before[f.Path] = f.SHA256
	}
	for _, f := range now {
		hash, there := before[f.Path]
		if !there {
			d.Added = append(d.Added, f.Path)
		} else if hash != f.SHA256 {
			d.Changed = append(d.Changed, f.Path)
		}
		delete(before, f.Path)
	}
	for _, f := range was {
		if _, gone := before[f.Path]; gone {
			d.Removed = append(d.Removed, f.Path)
		}
	}
	return d
}

func diffFields(was, now *creations.Manifest) []FieldWords {
	out := []FieldWords{}
	for _, f := range []FieldWords{
		{"name", was.Name, now.Name}, {"about.pt", was.About.PT, now.About.PT}, {"about.en", was.About.EN, now.About.EN},
		{"description.pt", was.Description.PT, now.Description.PT}, {"description.en", was.Description.EN, now.Description.EN},
		{"category", was.Category, now.Category}, {"tags", strings.Join(was.Tags, ", "), strings.Join(now.Tags, ", ")}, {"age_rating", was.AgeRating, now.AgeRating}, {"bot", was.Bot, now.Bot},
	} {
		if f.Before != f.After {
			out = append(out, f)
		}
	}
	return out
}

// Decision is what somebody of the team says about a version.
type Decision struct {
	Approve   bool            `json:"approve"`
	Reason    string          `json:"reason"`
	Checklist json.RawMessage `json:"checklist"`
}

// Decide approves a version or sends it back. One that is approved goes to the
// gallery, unless a later one is there already: then its creator publishes it if
// they want to.
func (s *Service) Decide(ctx context.Context, m Member, build uuid.UUID, d Decision) error {
	if !m.Decides {
		return ErrForbidden
	}
	reason, err := short(d.Reason, maxReason, true)
	if err != nil {
		return err
	}
	if !d.Approve && (reason == "" || reason == takenBack) {
		return ErrReasonNeeded
	}
	checklist := ""
	if len(d.Checklist) > 0 && string(d.Checklist) != "null" {
		var known map[string]bool
		if json.Unmarshal(d.Checklist, &known) != nil || len(known) > 40 || len(d.Checklist) > 4096 {
			return ErrInvalid
		}
		checklist = string(d.Checklist)
	}
	var c Creator
	v, err := s.repo.Decide(ctx, build, m, d.Approve, reason, checklist, s.now(), func(v *version, of Creator, files []creations.Entry) error {
		c = of
		if err := m.over(of.UserID); err != nil {
			return err
		}
		if !d.Approve {
			return nil
		}
		if of.ClosedAt != nil {
			return ErrClosed
		}
		return s.seal(v, of.Handle, files)
	}, func(v version, of Creator) (card, string) {
		return cardOf(v.Manifest, v.Hash, v.Size), searchOf(v.Manifest, of)
	})
	if err != nil {
		return err
	}
	s.folders.forget(v.Creation)
	switch {
	case !d.Approve && v.State == Off:
		s.listChanged(ctx, nil)
		s.notify(ctx, c, noticeOff, v.Creation, reason)
	case !d.Approve:
		s.notify(ctx, c, noticeRefused, v.Creation, reason)
	case v.Sample != "":
		// It was in the gallery already, and nothing changes for anybody.
	case v.State == Approved:
		s.notify(ctx, c, noticeWaiting, v.Creation, "")
	default:
		s.notify(ctx, c, noticeApproved, v.Creation, "")
	}
	return nil
}

// SwitchOff stops a creation, or one version of it, on every phone.
func (s *Service) SwitchOff(ctx context.Context, m Member, id string, build *uuid.UUID, reason string) error {
	reason, err := s.serious(m, reason)
	if err != nil {
		return err
	}
	var c *Creator
	err = s.repo.in(ctx, func(tx pgx.Tx) error {
		c, err = s.repo.stop(ctx, tx, m, off{Creation: id, Build: build, Reason: reason}, s.now())
		return err
	})
	if err != nil {
		return err
	}
	s.folders.forget(id)
	s.listChanged(ctx, nil)
	if c != nil {
		s.notify(ctx, *c, noticeOff, id, reason)
	}
	return nil
}

func (s *Service) serious(m Member, reason string) (string, error) {
	if !m.Decides {
		return "", ErrForbidden
	}
	reason, err := short(reason, maxReason, true)
	if err != nil {
		return "", err
	}
	if reason == "" || reason == takenBack {
		return "", ErrReasonNeeded
	}
	return reason, nil
}

// SwitchOn takes it back: it was wrong, or it is no longer true.
func (s *Service) SwitchOn(ctx context.Context, m Member, id string, build *uuid.UUID) error {
	if !m.Decides {
		return ErrForbidden
	}
	if err := s.repo.in(ctx, func(tx pgx.Tx) error { return s.repo.start(ctx, tx, m, id, build, s.now()) }); err != nil {
		return err
	}
	s.folders.forget(id)
	s.listChanged(ctx, nil)
	return nil
}

// Feature points at a creation at the top of the gallery, or stops.
func (s *Service) Feature(ctx context.Context, m Member, id string, on bool) error {
	if !m.Decides {
		return ErrForbidden
	}
	return s.repo.Feature(ctx, m, id, on, s.now())
}

// Strike is a serious fault of a creator. With the third the account closes, and
// what it made is switched off.
func (s *Service) Strike(ctx context.Context, m Member, creator uuid.UUID, reason string) error {
	reason, err := s.serious(m, reason)
	if err != nil {
		return err
	}
	var c Creator
	err = s.repo.in(ctx, func(tx pgx.Tx) error {
		c, err = s.repo.strike(ctx, tx, m, creator, reason, s.now())
		return err
	})
	if err != nil {
		return err
	}
	s.struck(ctx, c, reason)
	return nil
}

func (s *Service) struck(ctx context.Context, c Creator, reason string) {
	s.folders.forgetAll()
	if c.ClosedAt != nil {
		s.listChanged(ctx, nil)
		s.notify(ctx, c, noticeClosed, "", reason)
		return
	}
	s.notify(ctx, c, noticeStrike, "", reason)
}

// CloseCreator closes an account at once.
func (s *Service) CloseCreator(ctx context.Context, m Member, creator uuid.UUID, reason string) error {
	reason, err := s.serious(m, reason)
	if err != nil {
		return err
	}
	var c Creator
	err = s.repo.in(ctx, func(tx pgx.Tx) error {
		if c, err = s.repo.holdCreator(ctx, tx, m, creator); err != nil {
			return err
		}
		if c.ClosedAt != nil {
			return ErrState
		}
		if err := adminaudit.Write(ctx, tx, m.record("creator_closed", "creator", c.ID, "@"+c.Handle, map[string]any{"reason": reason})); err != nil {
			return err
		}
		return s.repo.shut(ctx, tx, &c, reason, s.now())
	})
	if err != nil {
		return err
	}
	s.folders.forgetAll()
	s.listChanged(ctx, nil)
	s.notify(ctx, c, noticeClosed, "", reason)
	return nil
}

// OpenCreator opens an account again, with what was switched off with it.
func (s *Service) OpenCreator(ctx context.Context, m Member, creator uuid.UUID) error {
	if !m.Decides {
		return ErrForbidden
	}
	c, err := s.repo.Reopen(ctx, m, creator, s.now())
	if err != nil {
		return err
	}
	s.folders.forgetAll()
	s.listChanged(ctx, nil)
	s.notify(ctx, c, noticeOpened, "", "")
	return nil
}

// Reported is a report as the team reads it.
type Reported struct {
	ID       uuid.UUID      `json:"id"`
	Creation string         `json:"creation"`
	Kind     creations.Kind `json:"kind"`
	Name     string         `json:"name"`
	Build    *uuid.UUID     `json:"build"`
	Release  string         `json:"release"`
	Off      bool           `json:"off"`
	// Gone is for something whose creator left. Phones still have it.
	Gone bool `json:"gone"`
	// Item is how the gallery shows it, or null when it is not there.
	Item    *Item     `json:"item"`
	Creator *Reviewee `json:"creator"`
	// Others is how many more open ones there are about the same thing.
	Others    int        `json:"others"`
	Reporter  string     `json:"reporter"`
	Reason    string     `json:"reason"`
	Note      string     `json:"note"`
	Outcome   *string    `json:"outcome"`
	Answer    string     `json:"answer"`
	CreatedAt time.Time  `json:"created_at"`
	ClosedAt  *time.Time `json:"closed_at"`
}

// Reports are what people told: the open ones, the oldest first, or the ones that
// were answered, the last one first.
func (s *Service) Reports(ctx context.Context, m Member, open bool, part Slice) (Counted[Reported], error) {
	part = part.within()
	list, total, err := s.repo.Reports(ctx, open, part)
	if err != nil {
		return Counted[Reported]{}, err
	}
	out := Counted[Reported]{Items: make([]Reported, len(list)), Total: total, Next: goesOn(list, part.Limit, func(p reported) moment {
		if p.ClosedAt != nil {
			return moment{*p.ClosedAt, p.ID.String()}
		}
		return moment{p.CreatedAt, p.ID.String()}
	})}
	for i, p := range list {
		out.Items[i] = p.Reported
		if p.of.CreatorID != nil && m.over(p.by.UserID) != nil {
			// Whoever told the team about something does not tell the one who made it.
			out.Items[i].Reporter = ""
		}
		if _, ours := s.houseGame(p.of.ID); p.of.CreatorID == nil && ours || p.of.CreatorID != nil && p.of.Card != nil && p.of.Build != nil {
			it := s.item(p.of, p.by.maker())
			out.Items[i].Item = &it
		}
	}
	return out, nil
}

// CloseReport answers one. When something is switched off for it, the other open
// ones about the same thing are answered too.
func (s *Service) CloseReport(ctx context.Context, m Member, id uuid.UUID, outcome, note string) error {
	if !m.Decides {
		return ErrForbidden
	}
	note, err := short(note, maxReason, true)
	if err != nil || !slices.Contains([]string{"nothing", "off", "strike"}, outcome) {
		return ErrInvalid
	}
	if outcome != "nothing" && (note == "" || note == takenBack) {
		return ErrReasonNeeded
	}
	var c *Creator
	var creation string
	err = s.repo.in(ctx, func(tx pgx.Tx) error {
		creation, c, err = s.repo.closeReport(ctx, tx, m, id, outcome, note, s.now())
		return err
	})
	if err != nil {
		return err
	}
	if outcome == "nothing" {
		return nil
	}
	s.folders.forget(creation)
	s.listChanged(ctx, nil)
	if c == nil {
		return nil
	}
	s.notify(ctx, *c, noticeOff, creation, note)
	if outcome == "strike" {
		s.struck(ctx, *c, note)
	}
	return nil
}

// Creators are the accounts, for the panel.
func (s *Service) Creators(ctx context.Context, q string, part Slice) (Counted[Reviewee], error) {
	part = part.within()
	return s.repo.Creators(ctx, strings.ToLower(strings.TrimPrefix(strings.TrimSpace(q), "@")), part.Limit, part.Offset)
}

// Guest is somebody who may become a creator while that is not for everybody.
type Guest struct {
	UserID    uuid.UUID `json:"user_id"`
	Username  string    `json:"username"`
	Name      string    `json:"name"`
	Handle    string    `json:"handle"` // once they did
	CreatedAt time.Time `json:"created_at"`
}

func (s *Service) Guests(ctx context.Context, part Slice) (Counted[Guest], error) {
	part = part.within()
	return s.repo.Guests(ctx, part.Limit, part.Offset)
}

func (s *Service) AddGuest(ctx context.Context, m Member, username string) error {
	if !m.Decides {
		return ErrForbidden
	}
	return s.repo.AddGuest(ctx, m, strings.ToLower(strings.TrimPrefix(strings.TrimSpace(username), "@")))
}

func (s *Service) DropGuest(ctx context.Context, m Member, user uuid.UUID) error {
	if !m.Decides {
		return ErrForbidden
	}
	return s.repo.DropGuest(ctx, m, user)
}

// ── what is kept ────────────────────────────────────────────────────────────

type waiting struct {
	version version
	by      Creator
	first   bool
}

func (r *Repository) Queue(ctx context.Context, sample bool, part Slice) (list []waiting, total int, err error) {
	where, args := `v.state = 'review'`, []any{part.Limit, part.Offset}
	if sample {
		where = `v.sample = 'due' AND v.state IN ('public', 'replaced')`
	}
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM creation_versions v JOIN creators c ON c.id = v.creator_id WHERE `+where).Scan(&total); err != nil {
		return nil, 0, missing(err, "count the queue")
	}
	if part.After != nil {
		where, args = where+` AND (v.created_at, v.build) > ($3, $4::text::uuid)`, append(args, part.After.at, part.After.id)
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+versionColumns+`, v.findings, c.id, c.handle, c.name, c.strikes, c.created_at, u.verification <> 'none',
		       NOT EXISTS (SELECT 1 FROM creation_versions o WHERE o.creation_id = v.creation_id AND o.seen)
		FROM creation_versions v JOIN creators c ON c.id = v.creator_id JOIN users u ON u.id = c.user_id
		WHERE `+where+` ORDER BY v.created_at, v.build LIMIT $1 OFFSET $2`, args...)
	list, err = collect(rows, err, "queue", func(rows pgx.Rows) (w waiting, err error) {
		var found []byte
		if w.version, err = scanVersion(rows, &found, &w.by.ID, &w.by.Handle, &w.by.Name, &w.by.Strikes, &w.by.CreatedAt, &w.by.Verified, &w.first); err != nil {
			return w, err
		}
		return w, json.Unmarshal(found, &w.version.Findings)
	})
	return list, total, err
}

// Before is the last version of the same creation that was in the gallery, other than this one.
func (r *Repository) Before(ctx context.Context, v version) (version, error) {
	return scanVersion(r.db.QueryRow(ctx, `
		SELECT `+versionColumns+` FROM creation_versions v
		WHERE v.creation_id = $1 AND v.build <> $2 AND v.published_at IS NOT NULL AND v.kept AND v.number < $3 ORDER BY v.number DESC LIMIT 1`, v.Creation, v.Build, v.Number))
}

// Standing is how many open reports there are about a creation, and whether the team
// points at it.
func (r *Repository) Standing(ctx context.Context, id string) (reports int, featured bool, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT (SELECT COUNT(*) FROM creation_reports WHERE creation_id = $1 AND closed_at IS NULL),
		       EXISTS (SELECT 1 FROM creations WHERE id = $1 AND featured_at IS NOT NULL)`, id).Scan(&reports, &featured)
	return reports, featured, missing(err, "standing of a creation")
}

func (r *Repository) Decide(ctx context.Context, build uuid.UUID, m Member, approve bool, reason, checklist string, now time.Time,
	judge func(*version, Creator, []creations.Entry) error, look func(version, Creator) (card, string)) (v version, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		var id string
		var of *uuid.UUID
		if err := tx.QueryRow(ctx, `SELECT creation_id, creator_id FROM creation_versions WHERE build = $1 AND channel = 'public'`, build).Scan(&id, &of); err != nil {
			return missing(err, "version to decide")
		}
		if of == nil {
			return ErrNotFound
		}
		by, err := scanCreator(tx.QueryRow(ctx, `SELECT `+creatorColumns+` FROM creators c JOIN users u ON u.id = c.user_id WHERE c.id = $1`, *of))
		if err != nil {
			return err
		}
		c, err := hold(ctx, tx, id)
		if err != nil {
			return err
		}
		if v, err = scanVersion(tx.QueryRow(ctx, `SELECT `+versionColumns+` FROM creation_versions v WHERE v.build = $1 FOR UPDATE`, build)); err != nil {
			return err
		}
		sample := v.Sample == "due" && (v.State == Public || v.State == Replaced)
		if v.State != InReview && !sample || c.OffAt != nil {
			return ErrState
		}
		files, err := r.filesIn(ctx, tx, build)
		if err != nil {
			return err
		}
		if err := judge(&v, by, files); err != nil {
			return err
		}
		action := "creation_refused"
		switch {
		case approve && sample:
			// Its seal is the one it went out with.
			action = "creation_approved"
			_, err = tx.Exec(ctx, `UPDATE creation_versions SET sample = 'done', seen = TRUE WHERE build = $1`, build)
		case approve:
			action = "creation_approved"
			err = r.approve(ctx, tx, &v, by, look, now)
		case sample:
			if err = r.switchOff(ctx, tx, off{Creation: id, Build: &build, Reason: reason}, now); err == nil {
				v.State = Off
				_, err = tx.Exec(ctx, `UPDATE creation_versions SET sample = 'done' WHERE build = $1`, build)
			}
		default:
			v.State = Refused
			_, err = tx.Exec(ctx, `UPDATE creation_versions SET state = 'refused' WHERE build = $1`, build)
		}
		if err != nil {
			return missing(err, "decide")
		}
		if _, err := tx.Exec(ctx, `
			UPDATE creation_versions SET decided_at = $2, decided_by = $3, reason = $4, checklist = NULLIF($5, '')::jsonb WHERE build = $1`, build, now, m.ID, reason, checklist); err != nil {
			return missing(err, "write a decision")
		}
		return adminaudit.Write(ctx, tx, m.record(action, "creation", auditID(id), id, map[string]any{"release": v.Release, "build": build, "reason": reason, "sample": sample}))
	})
	return v, err
}

func (r *Repository) filesIn(ctx context.Context, tx pgx.Tx, build uuid.UUID) ([]creations.Entry, error) {
	rows, err := tx.Query(ctx, `SELECT path, sha256, size FROM creation_files WHERE build = $1 ORDER BY path COLLATE "C"`, build)
	return collect(rows, err, "files of a version", func(rows pgx.Rows) (e creations.Entry, err error) {
		return e, rows.Scan(&e.Path, &e.SHA256, &e.Size)
	})
}

// approve puts a sealed version in the gallery, or beside it when what is there is later.
func (r *Repository) approve(ctx context.Context, tx pgx.Tx, v *version, by Creator, look func(version, Creator) (card, string), now time.Time) error {
	var later bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creation_versions WHERE creation_id = $1 AND state = 'public' AND number > $2)`, v.Creation, v.Number).Scan(&later); err != nil {
		return missing(err, "a later version")
	}
	v.State = Approved
	if !later {
		v.State, v.PublishedAt = Public, &now
		if _, err := tx.Exec(ctx, `UPDATE creation_versions SET state = 'replaced' WHERE creation_id = $1 AND state = 'public'`, v.Creation); err != nil {
			return missing(err, "replace the public one")
		}
	}
	if _, err := tx.Exec(ctx, `
		UPDATE creation_versions SET state = $2, seen = TRUE, seal = $3, signature = $4, key = $5, published_at = $6 WHERE build = $1`,
		v.Build, string(v.State), v.Sealed.Seal, v.Sealed.Signature, v.Sealed.Key, v.PublishedAt); err != nil {
		return missing(err, "approve")
	}
	if later {
		return nil
	}
	shown, words := look(*v, by)
	return r.show(ctx, tx, *v, shown, words, now)
}

// stop switches something off for the team. The creator is nil when they left: phones
// still have what they made, and leaving is no way to have it run for ever.
func (r *Repository) stop(ctx context.Context, tx pgx.Tx, m Member, o off, now time.Time) (*Creator, error) {
	c, err := hold(ctx, tx, o.Creation)
	left := errors.Is(err, ErrNotFound)
	if left {
		err = r.holdGone(ctx, tx, o.Creation)
	}
	if err != nil {
		return nil, err
	}
	if !left && c.CreatorID == nil {
		// Ours come with the server, and go with the next one.
		return nil, ErrInvalid
	}
	var by *Creator
	if !left {
		who, err := r.maker(ctx, tx, m, *c.CreatorID)
		if err != nil {
			return nil, err
		}
		by = &who
	}
	detail := map[string]any{"reason": o.Reason}
	if o.Build != nil {
		var release string
		if err := tx.QueryRow(ctx, `SELECT release FROM creation_versions WHERE build = $1 AND creation_id = $2 AND channel <> 'dev'`, *o.Build, o.Creation).Scan(&release); err != nil {
			return nil, missing(err, "version to switch off")
		}
		detail["build"], detail["release"] = *o.Build, release
	}
	if err := r.switchOff(ctx, tx, o, now); err != nil {
		return nil, err
	}
	return by, adminaudit.Write(ctx, tx, m.record("creation_off", "creation", auditID(o.Creation), o.Creation, detail))
}

// holdGone takes the id of something whose creator left, for a decision about it. For
// what never was, it is not there.
func (r *Repository) holdGone(ctx context.Context, tx pgx.Tx, id string) error {
	var one int
	return missing(tx.QueryRow(ctx, `SELECT 1 FROM creator_names_gone WHERE name_hash = $1 FOR UPDATE`, nameGone("id", id)).Scan(&one), "what is gone")
}

// start takes something off the list, and gives each version what it was.
func (r *Repository) start(ctx context.Context, tx pgx.Tx, m Member, id string, build *uuid.UUID, now time.Time) error {
	c, err := hold(ctx, tx, id)
	if errors.Is(err, ErrNotFound) {
		err = r.holdGone(ctx, tx, id)
	}
	if err != nil {
		return err
	}
	if c.CreatorID != nil {
		by, err := r.maker(ctx, tx, m, *c.CreatorID)
		if err != nil {
			return err
		}
		if by.ClosedAt != nil {
			return ErrState // it comes back with the account
		}
	}
	var all bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creation_off WHERE creation_id = $1 AND build IS NULL AND lifted_at IS NULL)`, id).Scan(&all); err != nil {
		return missing(err, "what is off")
	}
	if all && build != nil {
		return ErrState // the whole of it is off, and so is each version
	}
	if err := r.lift(ctx, tx, id, build, now); err != nil {
		return err
	}
	detail := map[string]any{}
	if build != nil {
		detail["build"] = *build
	}
	return adminaudit.Write(ctx, tx, m.record("creation_on", "creation", auditID(id), id, detail))
}

func (r *Repository) lift(ctx context.Context, tx pgx.Tx, id string, build *uuid.UUID, now time.Time) error {
	tag, err := tx.Exec(ctx, `UPDATE creation_off SET lifted_at = $3 WHERE creation_id = $1 AND build IS NOT DISTINCT FROM $2 AND lifted_at IS NULL`, id, build, now)
	if err != nil {
		return missing(err, "switch on")
	}
	if tag.RowsAffected() == 0 {
		return ErrState
	}
	if build == nil {
		if _, err := tx.Exec(ctx, `UPDATE creations SET off_at = NULL, off_reason = '' WHERE id = $1`, id); err != nil {
			return missing(err, "switch on a creation")
		}
	}
	// What is off by itself stays off. Only one can be in each place, and time has passed:
	// one whose files are gone does not come back to where people would look for them.
	if _, err := tx.Exec(ctx, `
		UPDATE creation_versions v SET state = CASE
			WHEN v.expires_at IS NOT NULL AND v.expires_at <= $3 THEN 'expired'
			WHEN NOT v.kept THEN 'replaced'
			WHEN v.state_before IN ('public', 'testing', 'review') AND EXISTS (
				SELECT 1 FROM creation_versions o WHERE o.creation_id = v.creation_id AND o.state = v.state_before AND o.channel = v.channel) THEN 'replaced'
			ELSE v.state_before END, state_before = NULL
		WHERE v.creation_id = $1 AND ($2::uuid IS NULL OR v.build = $2) AND v.state = 'off' AND v.state_before IS NOT NULL
		  AND NOT EXISTS (SELECT 1 FROM creation_off o WHERE o.build = v.build AND o.lifted_at IS NULL)`, id, build, now); err != nil {
		return missing(err, "switch on versions")
	}
	if _, err := tx.Exec(ctx, `
		UPDATE creations n SET build = NULL, updated_at = $2
		WHERE n.id = $1 AND n.build IS NOT NULL AND NOT EXISTS (SELECT 1 FROM creation_versions v WHERE v.build = n.build AND v.state = 'public')`, id, now); err != nil {
		return missing(err, "out of the gallery")
	}
	if _, err := tx.Exec(ctx, `
		UPDATE creations n SET build = v.build, updated_at = $2 FROM creation_versions v
		WHERE n.id = $1 AND n.build IS NULL AND v.creation_id = n.id AND v.state = 'public'`, id, now); err != nil {
		return missing(err, "back to the gallery")
	}
	return r.nextList(ctx, tx, now)
}

func (r *Repository) Feature(ctx context.Context, m Member, id string, on bool, now time.Time) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		c, err := hold(ctx, tx, id)
		if err != nil {
			return err
		}
		if c.CreatorID == nil {
			return ErrNotFound
		}
		if _, err := r.maker(ctx, tx, m, *c.CreatorID); err != nil {
			return err
		}
		var at *time.Time
		if on {
			at = &now
		}
		if _, err := tx.Exec(ctx, `UPDATE creations SET featured_at = $2 WHERE id = $1`, id, at); err != nil {
			return missing(err, "feature a creation")
		}
		return adminaudit.Write(ctx, tx, m.record("creation_featured", "creation", auditID(id), id, map[string]any{"featured": on}))
	})
}

// holdCreator takes an account for a decision of this member.
func (r *Repository) holdCreator(ctx context.Context, tx pgx.Tx, m Member, id uuid.UUID) (Creator, error) {
	c, err := scanCreator(tx.QueryRow(ctx, `SELECT `+creatorColumns+` FROM creators c JOIN users u ON u.id = c.user_id WHERE c.id = $1 FOR UPDATE OF c`, id))
	if err != nil {
		return c, err
	}
	return c, m.over(c.UserID)
}

// maker is who made something, when this member may decide about it.
func (r *Repository) maker(ctx context.Context, tx pgx.Tx, m Member, id uuid.UUID) (Creator, error) {
	c, err := scanCreator(tx.QueryRow(ctx, `SELECT `+creatorColumns+` FROM creators c JOIN users u ON u.id = c.user_id WHERE c.id = $1`, id))
	if err != nil {
		return c, err
	}
	return c, m.over(c.UserID)
}

func (r *Repository) strike(ctx context.Context, tx pgx.Tx, m Member, id uuid.UUID, reason string, now time.Time) (Creator, error) {
	c, err := r.holdCreator(ctx, tx, m, id)
	if err != nil {
		return c, err
	}
	if c.ClosedAt != nil {
		return c, ErrState
	}
	c.Strikes++
	if _, err := tx.Exec(ctx, `UPDATE creators SET strikes = $2 WHERE id = $1`, id, c.Strikes); err != nil {
		return c, missing(err, "strike")
	}
	if err := adminaudit.Write(ctx, tx, m.record("creator_strike", "creator", id, "@"+c.Handle, map[string]any{"reason": reason, "strikes": c.Strikes})); err != nil {
		return c, err
	}
	if c.Strikes < strikesToClose {
		return c, nil
	}
	return c, r.shut(ctx, tx, &c, reason, now)
}

// shut closes an account that is held: its computers are out, what it was trying
// is gone, and what it made stops everywhere.
func (r *Repository) shut(ctx context.Context, tx pgx.Tx, c *Creator, reason string, now time.Time) error {
	c.ClosedAt, c.ClosedReason = &now, reason
	if _, err := tx.Exec(ctx, `UPDATE creators SET closed_at = $2, closed_reason = $3 WHERE id = $1`, c.ID, now, reason); err != nil {
		return missing(err, "close a creator")
	}
	for _, q := range []string{
		`DELETE FROM creator_computers WHERE creator_id = $1`,
		`DELETE FROM creation_versions WHERE creator_id = $1 AND channel = 'dev'`,
		`DELETE FROM creation_sessions WHERE creator_id = $1`,
		`DELETE FROM creation_uploads WHERE creator_id = $1`,
	} {
		if _, err := tx.Exec(ctx, q, c.ID); err != nil {
			return missing(err, "close a creator")
		}
	}
	rows, err := tx.Query(ctx, `SELECT id FROM creations WHERE creator_id = $1 AND off_at IS NULL ORDER BY id FOR UPDATE`, c.ID)
	ids, err := collect(rows, err, "creations to switch off", func(rows pgx.Rows) (id string, err error) { return id, rows.Scan(&id) })
	if err != nil {
		return err
	}
	for _, id := range ids {
		if err := r.switchOff(ctx, tx, off{Creation: id, Reason: reason, WithCreator: true}, now); err != nil {
			return err
		}
	}
	return nil
}

func (r *Repository) Reopen(ctx context.Context, m Member, id uuid.UUID, now time.Time) (c Creator, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		if c, err = r.holdCreator(ctx, tx, m, id); err != nil {
			return err
		}
		if c.ClosedAt == nil {
			return ErrState
		}
		// One more, and it closes again.
		c.ClosedAt, c.ClosedReason, c.Strikes = nil, "", min(c.Strikes, strikesToClose-1)
		if _, err := tx.Exec(ctx, `UPDATE creators SET closed_at = NULL, closed_reason = '', strikes = $2 WHERE id = $1`, id, c.Strikes); err != nil {
			return missing(err, "open a creator")
		}
		rows, err := tx.Query(ctx, `
			SELECT n.id FROM creations n WHERE n.creator_id = $1 AND EXISTS (
				SELECT 1 FROM creation_off o WHERE o.creation_id = n.id AND o.build IS NULL AND o.with_creator AND o.lifted_at IS NULL)
			ORDER BY n.id FOR UPDATE OF n`, id)
		ids, err := collect(rows, err, "creations to switch on", func(rows pgx.Rows) (id string, err error) { return id, rows.Scan(&id) })
		if err != nil {
			return err
		}
		for _, creation := range ids {
			if err := r.lift(ctx, tx, creation, nil, now); err != nil {
				return err
			}
		}
		return adminaudit.Write(ctx, tx, m.record("creator_opened", "creator", id, "@"+c.Handle, map[string]any{"strikes": c.Strikes}))
	})
	return c, err
}

// reported is a report with the creation that it is about.
type reported struct {
	Reported
	of creation
	by Creator
}

func (r *Repository) Reports(ctx context.Context, open bool, part Slice) (list []reported, total int, err error) {
	where, after, order := `p.closed_at IS NOT NULL`, ` AND (p.closed_at, p.id) < ($3, $4::text::uuid)`, `p.closed_at DESC, p.id DESC`
	if open {
		where, after, order = `p.closed_at IS NULL`, ` AND (p.created_at, p.id) > ($3, $4::text::uuid)`, `p.created_at, p.id`
	}
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM creation_reports p WHERE `+where).Scan(&total); err != nil {
		return nil, 0, missing(err, "count reports")
	}
	args := []any{part.Limit, part.Offset}
	if part.After != nil {
		where, args = where+after, append(args, part.After.at, part.After.id)
	}
	rows, err := r.db.Query(ctx, `
		SELECT p.creation_id, n.creator_id, COALESCE(n.kind, ''), n.build, COALESCE(n.listed, FALSE), n.off_at, COALESCE(n.off_reason, ''), n.featured_at, COALESCE(n.users, 0),
		       COALESCE(n.name, p.name), n.card, COALESCE(n.created_at, p.created_at), n.published_at, COALESCE(n.updated_at, p.created_at),
		       n.id IS NULL, n.off_at IS NOT NULL OR EXISTS (SELECT 1 FROM creation_off o WHERE o.creation_id = p.creation_id AND o.build IS NULL AND o.lifted_at IS NULL),
		       COALESCE(c.user_id, '00000000-0000-0000-0000-000000000000'), p.id, p.build, COALESCE(v.release, ''), p.reason, p.note, p.outcome, p.answer, p.created_at, p.closed_at, COALESCE(w.username, ''),
		       (SELECT COUNT(*) FROM creation_reports o WHERE o.creation_id = p.creation_id AND o.closed_at IS NULL AND o.id <> p.id),
		       COALESCE(c.handle, ''), COALESCE(c.name, ''), c.avatar_id, COALESCE(c.strikes, 0), c.closed_at, COALESCE(c.created_at, NOW()), COALESCE(u.verification <> 'none', FALSE)
		FROM creation_reports p LEFT JOIN creations n ON n.id = p.creation_id LEFT JOIN creation_versions v ON v.build = p.build
		LEFT JOIN users w ON w.id = p.reporter_id LEFT JOIN creators c ON c.id = n.creator_id LEFT JOIN users u ON u.id = c.user_id
		WHERE `+where+` ORDER BY `+order+` LIMIT $1 OFFSET $2`, args...)
	list, err = collect(rows, err, "reports", func(rows pgx.Rows) (p reported, err error) {
		if p.of, err = scanCreation(rows, &p.Gone, &p.Off, &p.by.UserID, &p.ID, &p.Build, &p.Release, &p.Reason, &p.Note, &p.Outcome, &p.Answer, &p.CreatedAt, &p.ClosedAt, &p.Reporter, &p.Others,
			&p.by.Handle, &p.by.Name, &p.by.AvatarID, &p.by.Strikes, &p.by.ClosedAt, &p.by.CreatedAt, &p.by.Verified); err != nil {
			return p, err
		}
		p.Creation, p.Kind, p.Name = p.of.ID, p.of.Kind, p.of.Name
		if p.of.CreatorID != nil {
			p.by.ID = *p.of.CreatorID
			who := p.by.reviewee()
			p.Creator = &who
		}
		return p, nil
	})
	return list, total, err
}

// closeReport answers a report, and does what the answer says. It gives back the
// creator when something of theirs was switched off.
func (r *Repository) closeReport(ctx context.Context, tx pgx.Tx, m Member, id uuid.UUID, outcome, note string, now time.Time) (string, *Creator, error) {
	var creation string
	var of *uuid.UUID
	if err := tx.QueryRow(ctx, `SELECT p.creation_id, n.creator_id FROM creation_reports p LEFT JOIN creations n ON n.id = p.creation_id WHERE p.id = $1`, id).Scan(&creation, &of); err != nil {
		return "", nil, missing(err, "report")
	}
	var by *Creator
	switch {
	case of != nil && outcome == "strike":
		// The creator comes before the creation, as everywhere.
		c, err := r.strike(ctx, tx, m, *of, note, now)
		if err != nil {
			return "", nil, err
		}
		by = &c
	case of != nil:
		if _, err := r.maker(ctx, tx, m, *of); err != nil {
			return "", nil, err
		}
	case outcome == "strike":
		return "", nil, ErrInvalid // of ours, or of somebody who left
	}
	held, err := hold(ctx, tx, creation)
	if err != nil && !errors.Is(err, ErrNotFound) {
		return "", nil, err
	}
	which := `id = $1`
	args := []any{id, outcome, note, m.ID, now}
	if outcome != "nothing" {
		if held.OffAt != nil {
			// It may have gone off with the account a moment ago, and would come back with it.
			if err := r.switchOff(ctx, tx, off{Creation: creation, Reason: note}, now); err != nil {
				return "", nil, err
			}
		} else if c, err := r.stop(ctx, tx, m, off{Creation: creation, Reason: note}, now); err != nil {
			return "", nil, err
		} else if by == nil {
			by = c
		}
		which, args = `(id = $1 OR creation_id = $6)`, append(args, creation)
	}
	tag, err := tx.Exec(ctx, `UPDATE creation_reports SET outcome = $2, answer = $3, closed_by = $4, closed_at = $5 WHERE closed_at IS NULL AND `+which, args...)
	if err != nil {
		return "", nil, missing(err, "close a report")
	}
	if tag.RowsAffected() == 0 {
		return "", nil, ErrState
	}
	return creation, by, adminaudit.Write(ctx, tx, m.record("creation_report_closed", "creation", auditID(creation), creation, map[string]any{"report": id, "outcome": outcome, "note": note}))
}

func (r *Repository) Creators(ctx context.Context, q string, limit, offset int) (out Counted[Reviewee], err error) {
	like := "%" + literally(q) + "%"
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM creators c WHERE c.handle LIKE $1 OR LOWER(c.name) LIKE $1`, like).Scan(&out.Total); err != nil {
		return out, missing(err, "count creators")
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+creatorColumns+`, (SELECT COUNT(*) FROM creations n WHERE n.creator_id = c.id) FROM creators c JOIN users u ON u.id = c.user_id
		WHERE c.handle LIKE $1 OR LOWER(c.name) LIKE $1 ORDER BY c.strikes DESC, c.created_at DESC, c.id LIMIT $2 OFFSET $3`, like, limit, offset)
	out.Items, err = collect(rows, err, "creators", func(rows pgx.Rows) (Reviewee, error) {
		var n int
		c, err := scanCreator(behind{rows, []any{&n}})
		p := c.reviewee()
		p.Creations = n
		return p, err
	})
	return out, err
}

// behind is a row with some columns after the ones that a scan knows.
type behind struct {
	row  pgx.Row
	last []any
}

func (b behind) Scan(dest ...any) error { return b.row.Scan(append(dest, b.last...)...) }

func (r *Repository) Guests(ctx context.Context, limit, offset int) (out Counted[Guest], err error) {
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM creators_invited`).Scan(&out.Total); err != nil {
		return out, missing(err, "count guests")
	}
	rows, err := r.db.Query(ctx, `
		SELECT u.id, u.username, COALESCE(NULLIF(u.display_name, ''), u.username), COALESCE(c.handle, ''), i.created_at
		FROM creators_invited i JOIN users u ON u.id = i.user_id LEFT JOIN creators c ON c.user_id = u.id ORDER BY i.created_at DESC, u.id LIMIT $1 OFFSET $2`, limit, offset)
	out.Items, err = collect(rows, err, "guests", func(rows pgx.Rows) (g Guest, err error) {
		return g, rows.Scan(&g.UserID, &g.Username, &g.Name, &g.Handle, &g.CreatedAt)
	})
	return out, err
}

func (r *Repository) AddGuest(ctx context.Context, m Member, username string) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		var user uuid.UUID
		if err := tx.QueryRow(ctx, `SELECT id FROM users WHERE LOWER(username) = $1 AND kind = 'person'`, username).Scan(&user); err != nil {
			return missing(err, "guest by name")
		}
		if err := m.over(user); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO creators_invited (user_id, invited_by) VALUES ($1, $2) ON CONFLICT DO NOTHING`, user, m.ID); err != nil {
			return missing(err, "add a guest")
		}
		return adminaudit.Write(ctx, tx, m.record("creator_invited", "user", user, "@"+username, nil))
	})
}

func (r *Repository) DropGuest(ctx context.Context, m Member, user uuid.UUID) error {
	if err := m.over(user); err != nil {
		return err
	}
	return r.in(ctx, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `DELETE FROM creators_invited WHERE user_id = $1`, user)
		if err != nil {
			return missing(err, "drop a guest")
		}
		if tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		return adminaudit.Write(ctx, tx, m.record("creator_uninvited", "user", user, "", nil))
	})
}
