package creators

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── what a tester sees ──────────────────────────────────────────────────────

// Tested is something that somebody was invited to try, or is trying.
type Tested struct {
	Creation  Item       `json:"creation"`
	Version   string     `json:"version"`
	Build     uuid.UUID  `json:"build"`
	ExpiresAt *time.Time `json:"expires_at"`
	State     string     `json:"state"` // "invited" or "in"
	// Notes is what the creator asks of whoever tries it.
	Notes string `json:"notes,omitempty"`
}

// Invited is what stands behind a link, before anybody says yes to it.
type Invited struct {
	Creation Item `json:"creation"`
	// Sees is what the creator will know of whoever says yes.
	Sees      []string   `json:"sees"`
	In        bool       `json:"in"`
	ExpiresAt *time.Time `json:"expires_at"`
	Notes     string     `json:"notes,omitempty"`
}

// sees is what a tester agrees to show. It is a list of words that the app has
// sentences for, and the privacy policy says the same.
var sees = []string{"name", "version", "runs", "errors"}

// TestingVersion is a creation as whoever tests it opens it.
type TestingVersion struct {
	Creation
	Build     uuid.UUID  `json:"build"`
	ExpiresAt *time.Time `json:"expires_at"`
	State     string     `json:"state"`
	Notes     string     `json:"notes,omitempty"`
}

// Tests are what somebody was invited to try and what they are trying.
func (s *Service) Tests(ctx context.Context, user uuid.UUID) ([]Tested, error) {
	list, err := s.repo.Tests(ctx, user, "", s.now())
	if err != nil {
		return nil, err
	}
	out := make([]Tested, len(list))
	for i, t := range list {
		out[i] = Tested{Creation: s.versionItem(t.version, t.by, true), Version: t.version.Release, Build: t.version.Build, ExpiresAt: t.version.ExpiresAt, State: t.state, Notes: t.version.Notes}
	}
	return out, nil
}

// Test is one of them with its seal. Only whoever said yes gets that.
func (s *Service) Test(ctx context.Context, user uuid.UUID, id string) (TestingVersion, error) {
	list, err := s.repo.Tests(ctx, user, id, s.now())
	if err != nil {
		return TestingVersion{}, err
	}
	if len(list) == 0 {
		return TestingVersion{}, ErrNotFound
	}
	t := list[0]
	out := TestingVersion{Creation: Creation{Item: s.versionItem(t.version, t.by, true), Versions: []Past{}}, Build: t.version.Build, ExpiresAt: t.version.ExpiresAt, State: t.state, Notes: t.version.Notes}
	s.fill(&out.Creation, t.version, true)
	if t.state != "in" {
		out.Sealed, out.URL, out.URLClosed = Sealed{}, "", ""
	}
	return out, nil
}

// Invitation says what a link is for. Any link that does not work any more is
// the same as one that never was.
func (s *Service) Invitation(ctx context.Context, user uuid.UUID, code string) (Invited, error) {
	id, err := s.invitation(ctx, user, code)
	if err != nil {
		return Invited{}, err
	}
	t, state, err := s.repo.TestOf(ctx, user, id, s.now())
	if err != nil {
		return Invited{}, err
	}
	return Invited{Creation: s.versionItem(t.version, t.by, true), Sees: sees, In: state == "in", ExpiresAt: t.version.ExpiresAt, Notes: t.version.Notes}, nil
}

func (s *Service) invitation(ctx context.Context, user uuid.UUID, code string) (string, error) {
	if s.limited(ctx, "invites:"+user.String(), 60, 10*time.Minute) {
		return "", ErrLimited
	}
	if !inviteShape.MatchString(code) {
		return "", ErrNotFound
	}
	return s.repo.InviteFor(ctx, hashOf(code), s.now())
}

// JoinByLink is somebody saying yes to a link.
func (s *Service) JoinByLink(ctx context.Context, user uuid.UUID, code string) error {
	if _, err := s.invitation(ctx, user, code); err != nil {
		return err
	}
	return s.repo.JoinByLink(ctx, user, hashOf(code), s.now())
}

// Accept is somebody saying yes to an invitation by name.
func (s *Service) Accept(ctx context.Context, user uuid.UUID, id string) error {
	return s.repo.AcceptTest(ctx, user, id, s.now())
}

// Leave ends it. What they told the creator until then stays, but their name on
// how it ran goes.
func (s *Service) Leave(ctx context.Context, user uuid.UUID, id string) error {
	if err := s.repo.LeaveTest(ctx, user, id); err != nil {
		return err
	}
	s.testOver(user, id)
	return nil
}

// testOver tells the phones of somebody that they are no longer in a test. The seal
// they have holds for weeks, and a page has nobody to ask, so it is for the app to stop
// it. One that was not open finds nothing when it asks for the test.
func (s *Service) testOver(user uuid.UUID, id string) {
	s.tell(user, "testing.over", map[string]any{"type": "testing.over", "creation": id})
}

// Device is what a phone says it is.
type Device struct {
	Model string `json:"model"`
	OS    string `json:"os"`
	App   string `json:"app"`
}

func (d Device) line() string {
	parts := slices.DeleteFunc([]string{oneLine(d.Model, 60), oneLine(d.OS, 40), oneLine(d.App, 40)}, func(p string) bool { return p == "" })
	return strings.Join(parts, " · ")
}

// oneLine is a text from a phone as far as it can be shown in a list.
func oneLine(text string, most int) string {
	text = strings.Join(strings.Fields(printable(text)), " ")
	if r := []rune(text); len(r) > most {
		return string(r[:most])
	}
	return text
}

// Broken is an error as a phone saw it.
type Broken struct {
	Message string `json:"message"`
	Stack   string `json:"stack"`
	Count   int    `json:"count"`
}

// Ran is how a version ran since it was last told.
type Ran struct {
	Build   uuid.UUID `json:"build"`
	Device  Device    `json:"device"`
	Opened  int       `json:"opened"`
	Seconds int       `json:"seconds"`
	FPS     *float64  `json:"fps"`
	Errors  []Broken  `json:"errors"`
}

// TellRun writes down how a test version ran for one tester, who said yes to that.
func (s *Service) TellRun(ctx context.Context, user uuid.UUID, id string, r Ran) error {
	c, err := s.repo.TesterOf(ctx, user, id, r.Build)
	if err != nil {
		return err
	}
	if s.limited(ctx, "runs:"+user.String()+":"+id, 60, time.Hour) {
		return ErrLimited
	}
	if r.FPS != nil && (*r.FPS < 0 || *r.FPS > 1000) {
		r.FPS = nil
	}
	r.Opened, r.Seconds = min(max(r.Opened, 0), 1000), min(max(r.Seconds, 0), 24*3600)
	if err := s.repo.AddRun(ctx, user, r, s.now()); err != nil {
		return err
	}
	return s.broke(ctx, c, id, r.Build, r.Device, r.Errors)
}

// TellError is for a version in the gallery: somebody touched "Send to whoever
// made it". It says what broke and on what phone, and nothing of who.
func (s *Service) TellError(ctx context.Context, user uuid.UUID, id string, r Ran) error {
	l, err := s.find(ctx, user, id)
	if err != nil {
		return err
	}
	if l.CreatorID == nil {
		return ErrNotFound
	}
	v, err := s.repo.Version(ctx, r.Build)
	if err != nil {
		return err
	}
	if v.Creation != id || v.PublishedAt == nil {
		return ErrNotFound
	}
	if s.limited(ctx, "errors:"+user.String(), 20, time.Hour) {
		return ErrLimited
	}
	c, err := s.repo.CreatorByID(ctx, *l.CreatorID)
	if err != nil {
		return err
	}
	return s.broke(ctx, c, id, r.Build, r.Device, r.Errors)
}

const (
	maxErrors   = 20
	mostMarks   = 200
	errorLetter = 500
)

func (s *Service) broke(ctx context.Context, c Creator, id string, build uuid.UUID, on Device, list []Broken) error {
	for _, e := range list[:min(len(list), maxErrors)] {
		message, stack := oneLine(e.Message, errorLetter), printable(e.Stack)
		if message == "" {
			continue
		}
		first, err := s.repo.AddError(ctx, id, build, markOf(message, stack), message, stack, on.line(), min(max(e.Count, 1), 10_000), s.now())
		if err != nil {
			return err
		}
		if first {
			s.notify(ctx, c, noticeError, id, message)
		}
	}
	return nil
}

var places = regexp.MustCompile(`(?:https?://[^\s)]*/g/[^/\s]+/[^/\s]+/|:\d+)`)

// markOf is the same for the same error of a version, wherever it was seen: the
// first lines of the stack, without the addresses and columns that change.
func markOf(message, stack string) []byte {
	lines := strings.Split(places.ReplaceAllString(stack, ""), "\n")
	sum := sha256.Sum256([]byte(message + "\n" + strings.Join(lines[:min(len(lines), 6)], "\n")))
	return sum[:]
}

const (
	maxShot = 2 << 20
	// A few bytes can be a picture that fills the memory of the phone that opens it.
	mostPixels = 16 << 20
)

// Feedback is what a tester writes to the creator, with a picture or without.
func (s *Service) Feedback(ctx context.Context, user uuid.UUID, id string, build uuid.UUID, text string, on Device, shot io.Reader) error {
	c, err := s.repo.TesterOf(ctx, user, id, build)
	if err != nil {
		return err
	}
	text, err = short(text, maxNote, true)
	if err != nil || text == "" {
		return ErrInvalid
	}
	if s.limited(ctx, "feedback:"+user.String(), 20, time.Hour) || s.limited(ctx, "feedback-day:"+user.String(), 60, 24*time.Hour) {
		return ErrLimited
	}
	f := feedback{ID: uuid.New(), Creation: id, Build: build, UserID: user, Text: text, Device: on.line()}
	if shot != nil {
		if f.Picture, f.PictureType, err = s.keepShot(f.ID, shot); err != nil {
			return err
		}
	}
	if err := s.repo.AddFeedback(ctx, f); err != nil {
		return err
	}
	s.notify(ctx, c, noticeFeedback, id, text)
	return nil
}

// keepShot puts a picture beside the packages, in a place that nobody can fetch from.
func (s *Service) keepShot(id uuid.UUID, from io.Reader) (hash, kind string, err error) {
	b, err := io.ReadAll(io.LimitReader(from, maxShot+1))
	if err != nil {
		return "", "", ErrInvalid
	}
	if len(b) > maxShot {
		return "", "", ErrTooBig
	}
	p, err := creations.ReadPicture(strings.NewReader(string(b)))
	if err != nil || p.Width < 1 || p.Height < 1 || p.Width > 8192 || p.Height > 8192 || p.Width*p.Height > mostPixels {
		return "", "", ErrInvalid
	}
	sum := sha256.Sum256(b)
	hash = hex.EncodeToString(sum[:])
	defer s.shots.Drop(id.String()) //nolint:errcheck
	if _, err := s.shots.Append(id.String(), hash, int64(len(b)), 0, strings.NewReader(string(b))); err != nil {
		return "", "", fmt.Errorf("keep a picture: %w", err)
	}
	return hash, "image/" + p.Type, nil
}

// ── what the creator does ───────────────────────────────────────────────────

// Tester is somebody who tries a creation, as its creator sees them.
type Tester struct {
	UserID   uuid.UUID `json:"user_id"`
	Username string    `json:"username"`
	Name     string    `json:"name"`
	Avatar   string    `json:"avatar"`
	State    string    `json:"state"`
	// The rest is there once they said yes and opened it.
	Release    string     `json:"release,omitempty"`
	Opened     int        `json:"opened"`
	Seconds    int        `json:"seconds"`
	FPS        *float64   `json:"fps"`
	Device     string     `json:"device,omitempty"`
	LastSeenAt *time.Time `json:"last_seen_at"`
	CreatedAt  time.Time  `json:"created_at"`
}

// Testers are the people of a creation's test.
func (s *Service) Testers(ctx context.Context, c Creator, id string) ([]Tester, error) {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return nil, err
	}
	return s.repo.Testers(ctx, c.UserID, id)
}

// Invite asks somebody by name. They hear of it, and nothing happens until they
// say yes.
func (s *Service) Invite(ctx context.Context, c Creator, id, username string) error {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return err
	}
	if s.limited(ctx, "ask-testers:"+c.ID.String(), 100, 24*time.Hour) {
		return ErrLimited
	}
	user, fresh, err := s.repo.InviteByName(ctx, c.UserID, id, strings.ToLower(strings.TrimPrefix(strings.TrimSpace(username), "@")))
	if err != nil {
		return err
	}
	if fresh && s.mayTell(ctx, c, user) {
		s.invited(ctx, c, user, id)
	}
	return nil
}

// mayTell keeps a creator from ringing somebody by asking them, taking it back and
// asking again. The invite is in their list all the same.
func (s *Service) mayTell(ctx context.Context, c Creator, user uuid.UUID) bool {
	if s.memory == nil {
		return true
	}
	first, err := s.memory.First(ctx, "asked:"+hex.EncodeToString(s.secrets.mark("asked", c.ID.String(), user.String())), 7*24*time.Hour)
	return err == nil && first
}

// Remove takes somebody out of a test, or takes an invitation back.
func (s *Service) Remove(ctx context.Context, c Creator, id string, user uuid.UUID) error {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return err
	}
	return s.Leave(ctx, user, id)
}

// Link is an invitation for whoever has it.
type Link struct {
	Code      string    `json:"code"`
	Link      string    `json:"link"`
	Uses      int       `json:"uses"`
	Used      int       `json:"used"`
	ExpiresAt time.Time `json:"expires_at"`
	CreatedAt time.Time `json:"created_at"`
}

// NewLink makes one, for some people and some days.
func (s *Service) NewLink(ctx context.Context, c Creator, id string, uses, days int) (Link, error) {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return Link{}, err
	}
	if uses == 0 {
		uses = 25
	}
	if days == 0 {
		days = 7
	}
	if uses < 1 || uses > maxTesters || days < 1 || days > 90 {
		return Link{}, ErrInvalid
	}
	i := invite{ID: uuid.New(), Creation: id, Uses: uses, ExpiresAt: s.now().Add(time.Duration(days) * 24 * time.Hour).UTC().Truncate(time.Second), CreatedAt: s.now().UTC()}
	code := s.secrets.inviteCode(i.ID)
	i.Hash = hashOf(code)
	if err := s.repo.AddInvite(ctx, i, s.now()); err != nil {
		return Link{}, err
	}
	return s.link(i, code), nil
}

func (s *Service) link(i invite, code string) Link {
	return Link{Code: code, Link: s.cfg.Links + "/z/test/" + code, Uses: i.Uses, Used: i.Used, ExpiresAt: i.ExpiresAt.UTC(), CreatedAt: i.CreatedAt.UTC()}
}

// Invites are the ones that still work. One made with another key cannot be read
// again, though it still lets people in.
func (s *Service) Invites(ctx context.Context, c Creator, id string) ([]Link, error) {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return nil, err
	}
	list, err := s.repo.Invites(ctx, id, s.now())
	if err != nil {
		return nil, err
	}
	out := []Link{}
	for _, i := range list {
		if code := s.secrets.inviteCode(i.ID); same(hashOf(code), i.Hash) {
			out = append(out, s.link(i, code))
		}
	}
	return out, nil
}

// DropLink ends one. Whoever came in by it stays.
func (s *Service) DropLink(ctx context.Context, c Creator, id, code string) error {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return err
	}
	if !inviteShape.MatchString(code) {
		return ErrNotFound
	}
	return s.repo.DropInvite(ctx, id, hashOf(code))
}

// Fault is an error of a creation, with how many times it was seen.
type Fault struct {
	ID      int64     `json:"id"`
	Release string    `json:"release"`
	Build   uuid.UUID `json:"build"`
	Channel string    `json:"channel"`
	Message string    `json:"message"`
	Stack   string    `json:"stack"`
	Device  string    `json:"device"`
	Count   int64     `json:"count"`
	FirstAt time.Time `json:"first_at"`
	LastAt  time.Time `json:"last_at"`
}

func (s *Service) Faults(ctx context.Context, c Creator, id, before string) (Page[Fault], error) {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return Page[Fault]{}, err
	}
	at, err := readMoment(before, isNumber)
	if err != nil {
		return Page[Fault]{}, err
	}
	list, err := s.repo.Faults(ctx, id, at, pageLong+1)
	return paged(list, err, func(f Fault) string { return moment{f.LastAt, fmt.Sprint(f.ID)}.String() })
}

// Comment is what a tester wrote.
type Comment struct {
	ID       uuid.UUID `json:"id"`
	UserID   uuid.UUID `json:"user_id"`
	Username string    `json:"username"`
	Name     string    `json:"name"`
	Release  string    `json:"release"`
	Build    uuid.UUID `json:"build"`
	Text     string    `json:"text"`
	// Picture is an address, for the creator alone.
	Picture   string    `json:"picture,omitempty"`
	Device    string    `json:"device"`
	CreatedAt time.Time `json:"created_at"`
}

func (s *Service) Comments(ctx context.Context, c Creator, id, before string) (Page[Comment], error) {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return Page[Comment]{}, err
	}
	at, err := readMoment(before, isUUID)
	if err != nil {
		return Page[Comment]{}, err
	}
	list, err := s.repo.Comments(ctx, c.UserID, id, at, pageLong+1)
	for i := range list {
		if list[i].Picture != "" {
			list[i].Picture = "/api/creators/creations/" + id + "/feedback/" + list[i].ID.String() + "/picture"
		}
	}
	return paged(list, err, func(f Comment) string { return moment{f.CreatedAt, f.ID.String()}.String() })
}

// Shot is the picture of a comment, for the creator it was sent to.
func (s *Service) Shot(ctx context.Context, c Creator, id string, comment uuid.UUID) (*os.File, string, error) {
	hash, kind, err := s.repo.Shot(ctx, c.ID, id, comment)
	if err != nil {
		return nil, "", err
	}
	f, _, err := s.shots.Open(hash, false)
	if errors.Is(err, os.ErrNotExist) {
		return nil, "", ErrNotFound
	}
	return f, kind, err
}

// Stats is every number there is. Of the gallery it is one: how many people said
// yes. The rest is only of whoever agreed to test.
type Stats struct {
	Users    int64          `json:"users"`
	Testers  int            `json:"testers"`
	Versions []VersionStats `json:"versions"`
	Days     []DayStats     `json:"days"`
}

type VersionStats struct {
	Build   uuid.UUID `json:"build"`
	Release string    `json:"release"`
	Testers int       `json:"testers"`
	Opened  int64     `json:"opened"`
	Seconds int64     `json:"seconds"`
	FPS     *float64  `json:"fps"`
	Errors  int64     `json:"errors"`
}

type DayStats struct {
	Day     string `json:"day"`
	Testers int    `json:"testers"`
	Opened  int64  `json:"opened"`
	Seconds int64  `json:"seconds"`
}

func (s *Service) Stats(ctx context.Context, c Creator, id string, days int) (Stats, error) {
	if err := s.repo.Owns(ctx, c.ID, id); err != nil {
		return Stats{}, err
	}
	if days < 1 || days > 90 {
		days = 30
	}
	return s.repo.Stats(ctx, id, s.now().UTC().AddDate(0, 0, 1-days))
}

// moment is where a list by time goes on from.
type moment struct {
	at time.Time
	id string
}

func (m moment) String() string { return m.at.UTC().Format(time.RFC3339Nano) + "_" + m.id }

// readMoment takes one that this server said, whose id is one of these.
func readMoment(raw string, isID func(string) bool) (*moment, error) {
	if raw == "" {
		return nil, nil
	}
	at, id, ok := strings.Cut(raw, "_")
	t, err := time.Parse(time.RFC3339Nano, at)
	if !ok || err != nil || t.Year() < 2000 || t.Year() > 3000 || !isID(id) {
		return nil, ErrInvalid
	}
	return &moment{t, id}, nil
}

func isUUID(id string) bool { return len(id) == 36 && uuid.Validate(id) == nil }

func isNumber(id string) bool { _, err := strconv.ParseInt(id, 10, 64); return err == nil }

// paged cuts the one that is there only to know whether there are more.
func paged[T any](list []T, err error, next func(T) string) (Page[T], error) {
	if err != nil {
		return Page[T]{}, err
	}
	p := Page[T]{Items: list}
	if len(list) > pageLong {
		p.Items = list[:pageLong]
		at := next(p.Items[pageLong-1])
		p.Next = &at
	}
	return p, nil
}

// ── what is kept ────────────────────────────────────────────────────────────

type tested struct {
	version version
	by      Creator
	state   string
}

const testedColumns = versionColumns + `, c.id, c.handle, c.name, c.avatar_id, u.verification <> 'none'`

func scanTested(row pgx.Row, more ...any) (tested, error) {
	var t tested
	var err error
	t.version, err = scanVersion(row, append([]any{&t.by.ID, &t.by.Handle, &t.by.Name, &t.by.AvatarID, &t.by.Verified}, more...)...)
	return t, err
}

// aTest is the version that is out to testers, and nothing that was switched off.
const aTest = ` FROM creation_versions v JOIN creations n ON n.id = v.creation_id JOIN creators c ON c.id = n.creator_id JOIN users u ON u.id = c.user_id
	%s WHERE v.state = 'testing' AND v.channel = 'beta' AND n.off_at IS NULL AND c.closed_at IS NULL AND (v.expires_at IS NULL OR v.expires_at > $2)`

func (r *Repository) Tests(ctx context.Context, user uuid.UUID, id string, now time.Time) ([]tested, error) {
	rows, err := r.db.Query(ctx, `SELECT `+testedColumns+`, t.state`+fmt.Sprintf(aTest, `JOIN creation_testers t ON t.creation_id = n.id AND t.user_id = $1`)+`
		AND ($3 = '' OR n.id = $3) ORDER BY t.state DESC, v.created_at DESC, v.build LIMIT 100`, user, now, id)
	return collect(rows, err, "tests", func(rows pgx.Rows) (tested, error) {
		var state string
		t, err := scanTested(rows, &state)
		t.state = state
		return t, err
	})
}

// TestOf is the test of a creation for somebody who may not be in it yet.
func (r *Repository) TestOf(ctx context.Context, user uuid.UUID, id string, now time.Time) (t tested, state string, err error) {
	t, err = scanTested(r.db.QueryRow(ctx, `SELECT `+testedColumns+`, COALESCE(t.state, '')`+
		fmt.Sprintf(aTest, `LEFT JOIN creation_testers t ON t.creation_id = n.id AND t.user_id = $1`)+` AND n.id = $3`, user, now, id), &state)
	return t, state, err
}

const aliveInvite = ` FROM creation_invites i JOIN creations n ON n.id = i.creation_id JOIN creators c ON c.id = n.creator_id
	WHERE i.code_hash = $1 AND i.expires_at > $2 AND i.used < i.uses AND n.off_at IS NULL AND c.closed_at IS NULL`

func (r *Repository) InviteFor(ctx context.Context, hash []byte, now time.Time) (id string, err error) {
	err = r.db.QueryRow(ctx, `SELECT i.creation_id`+aliveInvite, hash, now).Scan(&id)
	return id, missing(err, "invite")
}

// seats says whether one more fits in a test. The creation is held, so that two
// at once do not both take the last one.
func seats(ctx context.Context, tx pgx.Tx, id string) error {
	if _, err := hold(ctx, tx, id); err != nil {
		return err
	}
	var n int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM creation_testers WHERE creation_id = $1`, id).Scan(&n); err != nil {
		return missing(err, "count testers")
	}
	if n >= maxTesters {
		return ErrTooMany
	}
	return nil
}

func (r *Repository) JoinByLink(ctx context.Context, user uuid.UUID, hash []byte, now time.Time) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		var id string
		if err := tx.QueryRow(ctx, `SELECT i.creation_id`+aliveInvite, hash, now).Scan(&id); err != nil {
			return missing(err, "invite")
		}
		if err := seats(ctx, tx, id); err != nil && !errors.Is(err, ErrTooMany) {
			return err
		} else if err != nil {
			// Somebody who was invited by name has their place already.
			var has bool
			if e := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creation_testers WHERE creation_id = $1 AND user_id = $2)`, id, user).Scan(&has); e != nil || !has {
				return err
			}
		}
		tag, err := tx.Exec(ctx, `
			INSERT INTO creation_testers (creation_id, user_id, state, joined_at) VALUES ($1, $2, 'in', $3)
			ON CONFLICT (creation_id, user_id) DO UPDATE SET state = 'in', joined_at = EXCLUDED.joined_at WHERE creation_testers.state <> 'in'`, id, user, now)
		if err != nil {
			return missing(err, "join a test")
		}
		if tag.RowsAffected() == 0 {
			return nil // they are in already, and it costs the link nothing
		}
		// Counted under its own row, whatever was read before.
		tag, err = tx.Exec(ctx, `UPDATE creation_invites SET used = used + 1 WHERE code_hash = $1 AND used < uses`, hash)
		if err == nil && tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		return missing(err, "use an invite")
	})
}

func (r *Repository) IsTester(ctx context.Context, user uuid.UUID, id string) (yes bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creation_testers WHERE creation_id = $1 AND user_id = $2 AND state = 'in')`, id, user).Scan(&yes)
	return yes, missing(err, "tester")
}

type trying struct {
	id   string
	user uuid.UUID
}

// TestersOf is everybody who tests something of a creator.
func (r *Repository) TestersOf(ctx context.Context, creator uuid.UUID) ([]trying, error) {
	rows, err := r.db.Query(ctx, `SELECT t.creation_id, t.user_id FROM creation_testers t JOIN creations n ON n.id = t.creation_id WHERE n.creator_id = $1 AND t.state = 'in'`, creator)
	return collect(rows, err, "testers of a creator", func(rows pgx.Rows) (t trying, err error) { return t, rows.Scan(&t.id, &t.user) })
}

func (r *Repository) TesterIDs(ctx context.Context, id string) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `SELECT user_id FROM creation_testers WHERE creation_id = $1 AND state = 'in'`, id)
	return collect(rows, err, "testers", scanID)
}

// Platform is what kind of device somebody asks from.
func (r *Repository) Platform(ctx context.Context, device uuid.UUID) (platform string, err error) {
	err = r.db.QueryRow(ctx, `SELECT platform FROM devices WHERE id = $1`, device).Scan(&platform)
	return platform, missing(err, "device")
}

func (r *Repository) AcceptTest(ctx context.Context, user uuid.UUID, id string, now time.Time) error {
	tag, err := r.db.Exec(ctx, `UPDATE creation_testers SET state = 'in', joined_at = COALESCE(joined_at, $3) WHERE creation_id = $1 AND user_id = $2`, id, user, now)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return missing(err, "accept a test")
}

func (r *Repository) LeaveTest(ctx context.Context, user uuid.UUID, id string) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `DELETE FROM creation_testers WHERE creation_id = $1 AND user_id = $2`, id, user)
		if err != nil {
			return missing(err, "leave a test")
		}
		if tag.RowsAffected() == 0 {
			return ErrNotFound
		}
		_, err = tx.Exec(ctx, `DELETE FROM creation_runs r USING creation_versions v WHERE v.build = r.build AND v.creation_id = $1 AND r.user_id = $2`, id, user)
		return missing(err, "runs of a tester")
	})
}

// TesterOf says who made what this person is testing. Of anything else they say
// they test, it is not there.
func (r *Repository) TesterOf(ctx context.Context, user uuid.UUID, id string, build uuid.UUID) (Creator, error) {
	return scanCreator(r.db.QueryRow(ctx, `
		SELECT `+creatorColumns+` FROM creation_testers t JOIN creations n ON n.id = t.creation_id
		JOIN creation_versions v ON v.creation_id = n.id AND v.build = $3 AND v.channel = 'beta'
		JOIN creators c ON c.id = n.creator_id JOIN users u ON u.id = c.user_id
		WHERE t.user_id = $1 AND t.creation_id = $2 AND t.state = 'in'`, user, id, build))
}

func (r *Repository) AddRun(ctx context.Context, user uuid.UUID, ran Ran, now time.Time) error {
	device, err := asJSON(Device{oneLine(ran.Device.Model, 60), oneLine(ran.Device.OS, 40), oneLine(ran.Device.App, 40)})
	if err != nil {
		return err
	}
	_, err = r.db.Exec(ctx, `
		INSERT INTO creation_runs AS r (build, user_id, day, opened, seconds, fps, device, updated_at)
		VALUES ($1, $2, ($7::timestamptz AT TIME ZONE 'UTC')::date, $3, $4, $5::real, $6::jsonb, $7)
		ON CONFLICT (build, user_id, day) DO UPDATE SET
			opened = LEAST(r.opened + EXCLUDED.opened, 100000), seconds = LEAST(r.seconds + EXCLUDED.seconds, 86400),
			fps = CASE WHEN EXCLUDED.fps IS NULL THEN r.fps WHEN r.fps IS NULL OR r.seconds + EXCLUDED.seconds = 0 THEN EXCLUDED.fps
			           ELSE (r.fps * r.seconds + EXCLUDED.fps * EXCLUDED.seconds) / (r.seconds + EXCLUDED.seconds) END,
			device = EXCLUDED.device, updated_at = EXCLUDED.updated_at`,
		ran.Build, user, ran.Opened, ran.Seconds, ran.FPS, device, now)
	return missing(err, "run of a tester")
}

// AddError counts an error of a version. It is true for the first of that version,
// which is when its creator hears of it. A version that breaks in too many ways is
// not told about each one.
func (r *Repository) AddError(ctx context.Context, id string, build uuid.UUID, mark []byte, message, stack, device string, count int, now time.Time) (first bool, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE creation_errors SET count = count + $3, last_at = $4 WHERE build = $1 AND mark = $2`, build, mark, count, now)
		if err != nil || tag.RowsAffected() > 0 {
			return missing(err, "count an error")
		}
		var ways int
		if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM creation_errors WHERE build = $1`, build).Scan(&ways); err != nil {
			return missing(err, "count errors")
		}
		if ways >= mostMarks {
			return nil
		}
		tag, err = tx.Exec(ctx, `
			INSERT INTO creation_errors (creation_id, build, mark, message, stack, device, count, first_at, last_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
			ON CONFLICT (build, mark) DO UPDATE SET count = creation_errors.count + EXCLUDED.count, last_at = EXCLUDED.last_at`,
			id, build, mark, message, stack, device, count, now)
		first = ways == 0 && err == nil && tag.RowsAffected() == 1
		return missing(err, "new error")
	})
	return first, err
}

type feedback struct {
	ID          uuid.UUID
	Creation    string
	Build       uuid.UUID
	UserID      uuid.UUID
	Text        string
	Picture     string
	PictureType string
	Device      string
}

func (r *Repository) AddFeedback(ctx context.Context, f feedback) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO creation_feedback (id, creation_id, build, user_id, text, picture, picture_type, device)
		VALUES ($1, $2, $3, $4, $5, NULLIF($6, ''), NULLIF($7, ''), $8)`, f.ID, f.Creation, f.Build, f.UserID, f.Text, f.Picture, f.PictureType, f.Device)
	return missing(err, "feedback")
}

// Owns answers not found for what is somebody else's.
func (r *Repository) Owns(ctx context.Context, creator uuid.UUID, id string) error {
	var ok int
	return missing(r.db.QueryRow(ctx, `SELECT 1 FROM creations WHERE id = $1 AND creator_id = $2`, id, creator).Scan(&ok), "own creation")
}

func (r *Repository) Testers(ctx context.Context, viewer uuid.UUID, id string) ([]Tester, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id, `+username("u", "$2::uuid")+`, `+name("u")+`, `+contacts.Avatar("u", "$2::uuid")+`, t.state, t.created_at,
		       COALESCE(l.release, ''), COALESCE(a.opened, 0), COALESCE(a.seconds, 0), a.fps, COALESCE(l.device, '{}'), l.updated_at
		FROM creation_testers t JOIN users u ON u.id = t.user_id
		LEFT JOIN LATERAL (
			SELECT SUM(r.opened)::int AS opened, SUM(r.seconds)::int AS seconds,
			       (SUM(r.fps * r.seconds) FILTER (WHERE r.fps IS NOT NULL) / NULLIF(SUM(r.seconds) FILTER (WHERE r.fps IS NOT NULL), 0))::float8 AS fps
			FROM creation_runs r JOIN creation_versions v ON v.build = r.build WHERE v.creation_id = t.creation_id AND r.user_id = t.user_id
		) a ON TRUE
		LEFT JOIN LATERAL (
			SELECT v.release, r.device, r.updated_at FROM creation_runs r JOIN creation_versions v ON v.build = r.build
			WHERE v.creation_id = t.creation_id AND r.user_id = t.user_id ORDER BY r.updated_at DESC LIMIT 1
		) l ON TRUE
		WHERE t.creation_id = $1 ORDER BY t.state, t.created_at, u.id`, id, viewer)
	return collect(rows, err, "testers", func(rows pgx.Rows) (t Tester, err error) {
		var device []byte
		if err = rows.Scan(&t.UserID, &t.Username, &t.Name, &t.Avatar, &t.State, &t.CreatedAt, &t.Release, &t.Opened, &t.Seconds, &t.FPS, &device, &t.LastSeenAt); err != nil {
			return t, err
		}
		var d Device
		if err := json.Unmarshal(device, &d); err != nil {
			log.Warn().Err(err).Msg("creators: a device cannot be read")
		}
		t.Device = d.line()
		return t, nil
	})
}

// InviteByName finds the person and asks them. Somebody who blocked the creator,
// was blocked, or does not show their username to people they do not know, is as
// if they were not there.
func (r *Repository) InviteByName(ctx context.Context, by uuid.UUID, id, username string) (user uuid.UUID, fresh bool, err error) {
	err = r.in(ctx, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `
			SELECT u.id FROM users u WHERE u.username = $1 AND `+chosen("u")+` AND u.kind = 'person' AND u.id <> $2
			  AND (u.username_public OR `+contacts.SharesActiveChat("u.id", "$2::uuid")+`)
			  AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = u.id AND b.blocked_id = $2) OR (b.blocker_id = $2 AND b.blocked_id = u.id))
			  AND NOT EXISTS (SELECT 1 FROM creator_blocks b JOIN creators c ON c.id = b.creator_id WHERE b.user_id = u.id AND c.user_id = $2)`, username, by).Scan(&user); err != nil {
			return missing(err, "tester by name")
		}
		var has bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creation_testers WHERE creation_id = $1 AND user_id = $2)`, id, user).Scan(&has); err != nil || has {
			return missing(err, "tester")
		}
		if err := seats(ctx, tx, id); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `INSERT INTO creation_testers (creation_id, user_id, state) VALUES ($1, $2, 'invited') ON CONFLICT DO NOTHING`, id, user)
		fresh = err == nil && tag.RowsAffected() > 0
		return missing(err, "invite a tester")
	})
	return user, fresh, err
}

type invite struct {
	ID        uuid.UUID
	Creation  string
	Hash      []byte
	Uses      int
	Used      int
	ExpiresAt time.Time
	CreatedAt time.Time
}

func (r *Repository) AddInvite(ctx context.Context, i invite, now time.Time) error {
	return r.in(ctx, func(tx pgx.Tx) error {
		if _, err := hold(ctx, tx, i.Creation); err != nil {
			return err
		}
		var n int
		if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM creation_invites WHERE creation_id = $1 AND expires_at > $2 AND used < uses`, i.Creation, now).Scan(&n); err != nil {
			return missing(err, "count invites")
		}
		if n >= maxInvites {
			return ErrTooMany
		}
		_, err := tx.Exec(ctx, `INSERT INTO creation_invites (id, creation_id, code_hash, uses, expires_at, created_at) VALUES ($1, $2, $3, $4, $5, $6)`,
			i.ID, i.Creation, i.Hash, i.Uses, i.ExpiresAt, i.CreatedAt)
		return missing(err, "new invite")
	})
}

func (r *Repository) Invites(ctx context.Context, id string, now time.Time) ([]invite, error) {
	rows, err := r.db.Query(ctx, `SELECT id, creation_id, code_hash, uses, used, expires_at, created_at FROM creation_invites
		WHERE creation_id = $1 AND expires_at > $2 AND used < uses ORDER BY created_at DESC, id`, id, now)
	return collect(rows, err, "invites", func(rows pgx.Rows) (i invite, err error) {
		return i, rows.Scan(&i.ID, &i.Creation, &i.Hash, &i.Uses, &i.Used, &i.ExpiresAt, &i.CreatedAt)
	})
}

func (r *Repository) DropInvite(ctx context.Context, id string, hash []byte) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM creation_invites WHERE creation_id = $1 AND code_hash = $2`, id, hash)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return missing(err, "drop invite")
}

func (r *Repository) Faults(ctx context.Context, id string, before *moment, limit int) ([]Fault, error) {
	where, args := ``, []any{id, limit}
	if before != nil {
		where, args = ` AND (e.last_at, e.id) < ($3, $4::text::bigint)`, append(args, before.at, before.id)
	}
	rows, err := r.db.Query(ctx, `
		SELECT e.id, v.release, e.build, v.channel, e.message, e.stack, e.device, e.count, e.first_at, e.last_at
		FROM creation_errors e JOIN creation_versions v ON v.build = e.build WHERE e.creation_id = $1`+where+` ORDER BY e.last_at DESC, e.id DESC LIMIT $2`, args...)
	return collect(rows, err, "errors", func(rows pgx.Rows) (f Fault, err error) {
		return f, rows.Scan(&f.ID, &f.Release, &f.Build, &f.Channel, &f.Message, &f.Stack, &f.Device, &f.Count, &f.FirstAt, &f.LastAt)
	})
}

func (r *Repository) Comments(ctx context.Context, viewer uuid.UUID, id string, before *moment, limit int) ([]Comment, error) {
	where, args := ``, []any{id, limit, viewer}
	if before != nil {
		where, args = ` AND (f.created_at, f.id) < ($4, $5::text::uuid)`, append(args, before.at, before.id)
	}
	rows, err := r.db.Query(ctx, `
		SELECT f.id, f.user_id, `+username("u", "$3::uuid")+`, `+name("u")+`, v.release, f.build, f.text, COALESCE(f.picture, ''), f.device, f.created_at
		FROM creation_feedback f JOIN users u ON u.id = f.user_id JOIN creation_versions v ON v.build = f.build
		WHERE f.creation_id = $1`+where+` ORDER BY f.created_at DESC, f.id DESC LIMIT $2`, args...)
	return collect(rows, err, "feedback", func(rows pgx.Rows) (c Comment, err error) {
		return c, rows.Scan(&c.ID, &c.UserID, &c.Username, &c.Name, &c.Release, &c.Build, &c.Text, &c.Picture, &c.Device, &c.CreatedAt)
	})
}

func (r *Repository) Shot(ctx context.Context, creator uuid.UUID, id string, comment uuid.UUID) (hash, kind string, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT f.picture, f.picture_type FROM creation_feedback f JOIN creations n ON n.id = f.creation_id
		WHERE f.id = $1 AND f.creation_id = $2 AND n.creator_id = $3 AND f.picture IS NOT NULL`, comment, id, creator).Scan(&hash, &kind)
	return hash, kind, missing(err, "picture of feedback")
}

func (r *Repository) Stats(ctx context.Context, id string, since time.Time) (Stats, error) {
	var st Stats
	if err := r.db.QueryRow(ctx, `
		SELECT n.users, (SELECT COUNT(*) FROM creation_testers t WHERE t.creation_id = n.id AND t.state = 'in') FROM creations n WHERE n.id = $1`, id).Scan(&st.Users, &st.Testers); err != nil {
		return st, missing(err, "numbers of a creation")
	}
	rows, err := r.db.Query(ctx, `
		SELECT v.build, v.release, COUNT(DISTINCT r.user_id), COALESCE(SUM(r.opened), 0), COALESCE(SUM(r.seconds), 0),
		       (SUM(r.fps * r.seconds) FILTER (WHERE r.fps IS NOT NULL) / NULLIF(SUM(r.seconds) FILTER (WHERE r.fps IS NOT NULL), 0))::float8,
		       (SELECT COALESCE(SUM(e.count), 0)::bigint FROM creation_errors e WHERE e.build = v.build)
		FROM creation_versions v LEFT JOIN creation_runs r ON r.build = v.build AND r.day >= $2::date
		WHERE v.creation_id = $1 AND v.channel = 'beta' GROUP BY v.build ORDER BY v.created_at DESC LIMIT 20`, id, since)
	if st.Versions, err = collect(rows, err, "numbers of versions", func(rows pgx.Rows) (v VersionStats, err error) {
		return v, rows.Scan(&v.Build, &v.Release, &v.Testers, &v.Opened, &v.Seconds, &v.FPS, &v.Errors)
	}); err != nil {
		return st, err
	}
	rows, err = r.db.Query(ctx, `
		SELECT to_char(r.day, 'YYYY-MM-DD'), COUNT(DISTINCT r.user_id), SUM(r.opened), SUM(r.seconds)
		FROM creation_runs r JOIN creation_versions v ON v.build = r.build
		WHERE v.creation_id = $1 AND r.day >= $2::date GROUP BY r.day ORDER BY r.day`, id, since)
	st.Days, err = collect(rows, err, "numbers of days", func(rows pgx.Rows) (d DayStats, err error) {
		return d, rows.Scan(&d.Day, &d.Testers, &d.Opened, &d.Seconds)
	})
	return st, err
}
