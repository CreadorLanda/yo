package integrations

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

// Publishing at Instagram and Facebook what someone published here (#337). It
// is queued, and goes out by itself: the files are made ready, the app is told
// where to fetch them, and they are gone once it has.

const (
	statusQueued = "queued"
	statusDone   = "done"
	statusFailed = "failed"

	maxShareFiles = 10
	maxCaption    = 2200
	// maxQueued is how many one person can have on their way.
	maxQueued = 30
	// shareLease is how long one step of a share may take, before another
	// server takes it over.
	shareLease = 20 * time.Minute
	// shareLife is how long a share is tried for. A story of yesterday is not
	// news.
	shareLife = 6 * time.Hour
	// overlayLife is how long the picture of a story's words is kept.
	overlayLife = 48 * time.Hour
	// maxTries is how many times one step is tried.
	maxTries = 7
	// maxRefusals is how many times something is tried again after the app
	// said no, when that cannot be because it is still reading the files.
	maxRefusals = 2
)

var (
	// ErrFileFormat is a file that cannot be read, and ErrFileGone one that is
	// not there anymore.
	ErrFileFormat = errors.New("file format not supported")
	ErrFileGone   = errors.New("file gone")
)

// shareSpace names shares after what the app calls them.
var shareSpace = uuid.MustParse("6f0b7c1e-3d0c-4c3e-9b1e-0f4b8b6c2a11")

// Share publishes something at each of the apps. The answer has one for each,
// with the ones that cannot be done already failed.
func (s *Service) Share(ctx context.Context, userID uuid.UUID, req ShareRequest) ([]ShareView, error) {
	req.Caption = strings.TrimSpace(req.Caption)
	req.Apps = slices.Compact(slices.Sorted(slices.Values(req.Apps)))
	switch {
	case req.ID == uuid.Nil, len(req.Apps) == 0, len(req.Apps) > len(order),
		len(req.Media) > maxShareFiles, utf8.RuneCountInString(req.Caption) > maxCaption:
		return nil, ErrInvalidShare
	case req.Kind == shareStory && (len(req.Media) > 1 || (len(req.Media) == 0 && req.Overlay == nil)),
		req.Kind == shareReel && len(req.Media) != 1,
		req.Kind != shareStory && req.Overlay != nil,
		req.Kind != shareStory && len(req.Media) == 0 && req.Caption == "",
		!slices.Contains([]string{shareStory, sharePost, shareReel}, req.Kind):
		return nil, ErrInvalidShare
	}
	if !s.canShare() {
		return nil, ErrUnavailable
	}
	for _, slug := range req.Apps {
		if t, err := toolkit(slug); err != nil || !t.social() {
			return nil, ErrUnknownToolkit
		}
	}
	videos := make([]bool, len(req.Media))
	var longest time.Duration
	for i, id := range req.Media {
		video, length, err := s.social.Files.Own(ctx, userID, id)
		if errors.Is(err, ErrFileGone) || errors.Is(err, ErrFileFormat) {
			return nil, ErrInvalidShare
		}
		if err != nil {
			return nil, fmt.Errorf("look at a file to share: %w", err)
		}
		videos[i], longest = video, max(longest, length)
	}
	if req.Kind == shareReel && !videos[0] {
		return nil, ErrInvalidShare
	}
	// A story's words as a picture serve for nothing once it is there.
	if req.Overlay != nil {
		if slices.Contains(req.Media, *req.Overlay) {
			return nil, ErrInvalidShare
		}
		err := s.social.Files.DropAt(ctx, userID, *req.Overlay, time.Now().Add(overlayLife))
		if errors.Is(err, ErrFileGone) {
			return nil, ErrInvalidShare
		}
		if err != nil {
			return nil, fmt.Errorf("let the words of a story go later: %w", err)
		}
	}

	out := make([]ShareView, 0, len(req.Apps))
	for _, slug := range req.Apps {
		token, err := randomToken()
		if err != nil {
			return nil, err
		}
		row, err := s.repo.AddShare(ctx, shareRow{
			ID: uuid.NewSHA1(shareSpace, []byte(userID.String()+":"+slug+":"+req.ID.String())), UserID: userID, Toolkit: slug,
			Kind: req.Kind, Caption: req.Caption, Media: req.Media, Overlay: req.Overlay, Token: token,
		}, maxQueued)
		if err != nil {
			return nil, err
		}
		if row.Status == statusQueued {
			reason := catalog[slug].Network.refuses(req.Kind, videos, longest, req.Caption)
			at, err := s.repo.SocialOf(ctx, userID, slug)
			switch {
			case errors.Is(err, ErrNotConnected):
				reason = reasonOff
			case err != nil:
				return nil, err
			case at.needsPage():
				reason = reasonNeedsPage
			}
			if reason != "" {
				if _, err := s.repo.EndShare(ctx, row.ID, statusFailed, reason); err != nil {
					return nil, err
				}
				row.Status, row.Reason = statusFailed, reason
			}
		}
		out = append(out, row.view())
	}
	select {
	case s.kick <- struct{}{}:
	default:
	}
	return out, nil
}

func (r shareRow) view() ShareView {
	v := ShareView{ID: r.ID, App: r.Toolkit, Kind: r.Kind, Status: r.Status, CreatedAt: r.CreatedAt}
	if r.Status == statusFailed {
		v.Reason = r.Reason
	}
	return v
}

// Shares is what someone published there lately, and what is on its way.
func (s *Service) Shares(ctx context.Context, userID uuid.UUID) ([]ShareView, error) {
	rows, err := s.repo.Shares(ctx, userID, 30)
	if err != nil {
		return nil, err
	}
	out := make([]ShareView, len(rows))
	for i, r := range rows {
		out[i] = r.view()
	}
	return out, nil
}

func randomToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("share token: %w", err)
	}
	return hex.EncodeToString(b), nil
}

// ── One step at a time ──────────────────────────────────────────────────────

// failure is a share that will not go any further.
type failure string

func (f failure) Error() string { return "share: " + string(f) }

// step takes a share as far as it goes now. Every time it is called it has been
// claimed, and nobody else is at it.
func (s *Service) step(ctx context.Context, sh shareRow) {
	err := s.advance(ctx, &sh)
	var end failure
	switch {
	case err == nil && sh.Part >= sh.Parts:
		s.endShare(ctx, sh, statusDone, "")
		return
	case err == nil:
		// The next part of a long video.
		sh.Attempts, sh.Container, sh.Reason = 0, "", ""
	case ctx.Err() != nil:
		// The server is stopping. It goes on where it was.
		ctx = context.WithoutCancel(ctx)
		sh.Attempts--
	case errors.As(err, &end):
		s.endShare(ctx, sh, statusFailed, string(end))
		return
	case sh.Attempts >= maxTries || time.Since(sh.CreatedAt) > shareLife:
		log.Warn().Err(err).Str("toolkit", sh.Toolkit).Str("kind", sh.Kind).Msg("not published")
		reason := reasonRefused
		if sh.Reason != "" {
			reason = sh.Reason
		} else if !errors.Is(err, connectors.ErrAction) {
			reason = reasonExpired
		}
		s.endShare(ctx, sh, statusFailed, reason)
		return
	}
	due := time.Now()
	if err != nil {
		due = due.Add(pause(sh.Attempts))
	}
	if err := s.repo.KeepShare(ctx, sh, due); err != nil {
		log.Error().Err(err).Msg("share not kept")
	}
}

// pause is how long to wait after a number of tries: 10 s, 20 s, and so on to
// five minutes.
func pause(tries int) time.Duration {
	return min(10*time.Second<<max(0, min(tries, 10)-1), 5*time.Minute)
}

// advance publishes one part, or says why not.
func (s *Service) advance(ctx context.Context, sh *shareRow) error {
	t := catalog[sh.Toolkit]
	at, err := s.repo.SocialOf(ctx, sh.UserID, sh.Toolkit)
	if errors.Is(err, ErrNotConnected) {
		return failure(reasonOff)
	}
	if err != nil {
		return err
	}
	if at.needsPage() {
		return failure(reasonNeedsPage)
	}
	if at, err = s.named(ctx, at); err != nil {
		return err
	}
	if sh.Reason == reasonUnknown && !t.Network.again() {
		// This server, or another, stopped while it was being published.
		return failure(reasonUnknown)
	}
	if time.Since(sh.CreatedAt) > shareLife {
		return failure(reasonExpired)
	}
	run, me := s.runner(ctx, at), at.me()
	p, err := s.files(ctx, sh, t.Network)
	if err != nil {
		return err
	}
	if sh.Container == "" {
		c, err := t.Network.prepare(run, me, p)
		if err != nil {
			return s.refusal(ctx, sh, err)
		}
		sh.Container = c
	}

	// From here on it may be out there, whatever we get to hear of it.
	before := sh.Reason
	sh.Reason = reasonUnknown
	if err := s.repo.KeepShare(ctx, *sh, time.Now().Add(shareLease)); err != nil {
		return err
	}
	err = t.Network.publish(run, me, p, sh.Container)
	switch {
	case err == nil:
		sh.Part, sh.Reason = sh.Part+1, ""
		_ = s.repo.Touch(ctx, sh.UserID, sh.Toolkit)
		return nil
	case errors.Is(err, connectors.ErrAction), errors.Is(err, connectors.ErrLater), errors.Is(err, connectors.ErrNotFound):
		sh.Reason = before
		if t.Network.again() && errors.Is(err, connectors.ErrAction) {
			// Most of the time it is still reading the files.
			return err
		}
		return s.refusal(ctx, sh, err)
	case t.Network.again():
		return err
	}
	log.Warn().Err(err).Str("toolkit", sh.Toolkit).Msg("published, or not: no answer")
	return failure(reasonUnknown)
}

// refusal is what to make of an action that did not run.
func (s *Service) refusal(ctx context.Context, sh *shareRow, err error) error {
	switch {
	case errors.Is(err, connectors.ErrNotFound):
		at, gone := s.repo.SocialOf(ctx, sh.UserID, sh.Toolkit)
		if gone == nil {
			gone = s.missing(ctx, sh.UserID, sh.Toolkit, at.AccountID)
		}
		if errors.Is(gone, ErrNotConnected) {
			return failure(reasonOff)
		}
		return failure(reasonRefused)
	case errors.Is(err, connectors.ErrAction) && sh.Attempts > maxRefusals:
		log.Warn().Err(err).Str("toolkit", sh.Toolkit).Str("kind", sh.Kind).Msg("not published")
		return failure(reasonRefused)
	}
	return err
}

// files makes the files of a share's current part, unless they are there.
func (s *Service) files(ctx context.Context, sh *shareRow, n network) (publication, error) {
	p := publication{kind: sh.Kind, caption: sh.Caption}
	dir := s.shareDir(sh.ID)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return p, fmt.Errorf("share folder: %w", err)
	}
	sources := make([]*uuid.UUID, 0, len(sh.Media))
	for _, id := range sh.Media {
		sources = append(sources, &id)
	}
	if len(sources) == 0 && sh.Kind == shareStory {
		sources = append(sources, nil)
	}
	if sh.Parts == 0 {
		sh.Parts = 1
	}
	for i, src := range sources {
		req := FileRequest{Media: src, Overlay: sh.Overlay, Story: sh.Kind == shareStory, Among: len(sources) > 1}
		video := false
		if src != nil {
			v, length, err := s.social.Files.Own(ctx, sh.UserID, *src)
			if err != nil {
				return p, fileFailure(err)
			}
			video = v
			if v && req.Story {
				// Even parts: a second left over is not a story.
				if longest := n.maxStory(); length > longest+500*time.Millisecond {
					sh.Parts = int(math.Ceil(float64(length) / float64(longest)))
					req.Length = length / time.Duration(sh.Parts)
					req.From = req.Length * time.Duration(sh.Part)
				}
			}
		}
		name := fmt.Sprintf("%d-%d.jpg", sh.Part, i)
		if video {
			name = fmt.Sprintf("%d-%d.mp4", sh.Part, i)
		}
		path := filepath.Join(dir, name)
		if _, err := os.Stat(path); err != nil {
			// Written beside it first: a file with this name is whole.
			tmp := filepath.Join(dir, "new-"+name)
			_ = os.Remove(tmp)
			if err := s.social.Files.Flatten(ctx, sh.UserID, req, tmp); err != nil {
				err = fileFailure(err)
				var end failure
				if !errors.As(err, &end) && ctx.Err() == nil && sh.Attempts > maxRefusals {
					log.Warn().Err(err).Str("toolkit", sh.Toolkit).Str("kind", sh.Kind).Msg("file not made ready")
					return p, failure(reasonFormat)
				}
				return p, err
			}
			if err := os.Rename(tmp, path); err != nil {
				return p, fmt.Errorf("share file: %w", err)
			}
		}
		p.files = append(p.files, sharedFile{url: s.social.PublicURL + "/integrations/shared/" + sh.Token + "/" + name, video: video})
	}
	return p, nil
}

func fileFailure(err error) error {
	switch {
	case errors.Is(err, ErrFileGone):
		return failure(reasonGone)
	case errors.Is(err, ErrFileFormat):
		return failure(reasonFormat)
	}
	return fmt.Errorf("share file: %w", err)
}

func (s *Service) shareDir(id uuid.UUID) string { return filepath.Join(s.social.Dir, id.String()) }

func (s *Service) endShare(ctx context.Context, sh shareRow, status, reason string) {
	ended, err := s.repo.EndShare(ctx, sh.ID, status, reason)
	if err != nil {
		log.Error().Err(err).Msg("share not ended")
		return
	}
	_ = os.RemoveAll(s.shareDir(sh.ID))
	if !ended || s.activity == nil {
		return
	}
	t := catalog[sh.Toolkit]
	d := activityfeed.AppDetail{App: t.Slug, Name: t.Name, Event: "shared", What: sh.Kind}
	if at, err := s.repo.SocialOf(ctx, sh.UserID, sh.Toolkit); err == nil {
		d.Where, d.URL = at.me().label, t.link(t.Network.profile(at.me()))
	}
	if status == statusFailed {
		d.Event, d.Reason = "share_failed", reason
	}
	s.activity.Record(ctx, activityfeed.Item{
		UserID: sh.UserID, Kind: activityfeed.AppEvent, Detail: detailOf(d),
		// That it went well is worth finding, not worth a buzz.
		Silent: status == statusDone,
		Topic: &activityfeed.Topic{Text: func(_ int, _, locale string) (string, string) {
			return t.Name, notPublished(sh.Kind, reason, locale)
		}},
	})
}

func notPublished(kind, reason, locale string) string {
	what := map[string][2]string{
		shareStory: {"Your story", "A sua story"}, sharePost: {"Your post", "O seu post"}, shareReel: {"Your reel", "O seu reel"},
	}[kind]
	switch pt := isPT(locale); {
	case pt && reason == reasonUnknown:
		return what[1] + ": não foi possível confirmar a publicação. Verifique na outra app"
	case pt && kind == shareStory:
		return what[1] + " não foi publicada"
	case pt:
		return what[1] + " não foi publicado"
	case reason == reasonUnknown:
		return what[0] + " may not have gone out. Check there"
	}
	return what[0] + " was not published"
}

// ── The files, for whoever was told where they are ──────────────────────────

var sharedName = regexp.MustCompile(`^\d{1,3}-\d{1,2}\.(jpg|mp4)$`)

// SharedFile is where a file is, while its share or its message is on its way.
func (s *Service) SharedFile(ctx context.Context, token, name string) (string, error) {
	if len(token) != 64 || !sharedName.MatchString(name) || s.social.Dir == "" {
		return "", ErrNotFound
	}
	sh, err := s.repo.ShareByToken(ctx, token)
	id := sh.ID
	if errors.Is(err, ErrNotFound) {
		id, err = s.repo.SendByToken(ctx, token)
	}
	if err != nil {
		return "", err
	}
	return filepath.Join(s.shareDir(id), name), nil
}

// tidyShares removes what is left of shares that ended while their files could
// not be deleted, or with the account.
func (s *Service) tidyShares(ctx context.Context) {
	if s.social.Dir == "" {
		return
	}
	if err := s.repo.PurgeShares(ctx); err != nil {
		log.Warn().Err(err).Msg("old shares not forgotten")
	}
	entries, err := os.ReadDir(s.social.Dir)
	if err != nil || len(entries) == 0 {
		return
	}
	queued, err := s.repo.OnTheirWay(ctx)
	if err != nil {
		log.Warn().Err(err).Msg("share files not tidied")
		return
	}
	for _, e := range entries {
		if id, err := uuid.Parse(e.Name()); err == nil && !queued[id] {
			_ = os.RemoveAll(filepath.Join(s.social.Dir, e.Name()))
		}
	}
}
