package media

import (
	"context"
	"errors"
	"fmt"
	"image/color"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/videoprep"
)

// Several photos and videos, or one shrunk over a blurred background, made
// into a single video for a story. The app sends the files as ordinary
// uploads and then where each one goes. An effect of the camera is drawn into
// the video here too: the phone records the plain clip. The work is slow for a
// request, so it is a job the app asks about until it is done.
//
// Jobs live in memory: after a restart the app gets a 404 and asks again.

var (
	ErrComposeUnavailable = errors.New("media_compose_unavailable")
	ErrComposeInvalid     = errors.New("media_compose_invalid")
	ErrComposeBusy        = errors.New("media_compose_busy")
	ErrComposeNotFound    = errors.New("media_compose_not_found")
)

const (
	// One long video is cut into parts, each its own story and its own job.
	maxComposePerUser = 6
	maxComposePending = 24
	// How long a finished job can still be asked about.
	composeKept = 30 * time.Minute
)

type ComposeCrop struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
	W float64 `json:"w"`
	H float64 `json:"h"`
}

type ComposeItem struct {
	MediaID  uuid.UUID   `json:"media_id"`
	CX       float64     `json:"cx"`
	CY       float64     `json:"cy"`
	W        float64     `json:"w"`
	H        float64     `json:"h"`
	Rotation float64     `json:"rotation"`
	Radius   float64     `json:"radius"`
	Crop     ComposeCrop `json:"crop"`
}

type ComposeRequest struct {
	Width      int `json:"width"`
	Height     int `json:"height"`
	DurationMs int `json:"duration_ms"`
	// Blur is the item the background is made of. Absent: Color.
	Blur  *int   `json:"blur"`
	Color string `json:"color"`
	// Audio is the item heard. Absent: no sound.
	Audio *int          `json:"audio"`
	Items []ComposeItem `json:"items"`
	// Effect is drawn over all of it while it plays. Absent: none.
	Effect *ComposeEffect `json:"effect"`
	// Clips makes one video of takes, one after the other, in place of all of
	// the above but the size.
	Clips []ComposeClip `json:"clips"`
}

// ComposeClip is one take of a video filmed in parts, and how fast it plays.
type ComposeClip struct {
	MediaID uuid.UUID `json:"media_id"`
	Speed   float64   `json:"speed"`
}

// ComposeTrack is a value over time: pairs of milliseconds and value.
type ComposeTrack [][2]float64

// ComposeLayer is a part of one of the effect's pictures and where it is. All
// but the times are fractions, of the frame or of the picture.
type ComposeLayer struct {
	Sheet  int          `json:"sheet"`
	X      float64      `json:"x"`
	W      float64      `json:"w"`
	H      float64      `json:"h"`
	Y      ComposeTrack `json:"y"`
	Crop   ComposeCrop  `json:"crop"`
	FromMs int          `json:"from_ms"`
	FadeMs int          `json:"fade_ms"`
}

type ComposeFocus struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

// ComposeEffect is an effect of the camera: see videoprep.Effect.
type ComposeEffect struct {
	// Sheets are PNG files, uploaded like the rest.
	Sheets []uuid.UUID    `json:"sheets"`
	Layers []ComposeLayer `json:"layers"`
	Zoom   ComposeTrack   `json:"zoom"`
	Focus  ComposeFocus   `json:"focus"`
	Dim    ComposeTrack   `json:"dim"`
}

type ComposeState string

const (
	ComposeQueued  ComposeState = "queued"
	ComposeWorking ComposeState = "working"
	ComposeDone    ComposeState = "done"
	ComposeFailed  ComposeState = "failed"
)

type ComposeJob struct {
	ID    uuid.UUID    `json:"id"`
	State ComposeState `json:"state"`
	Media *Object      `json:"media,omitempty"`

	owner uuid.UUID
	ended time.Time
}

func (j *ComposeJob) pending() bool { return j.State == ComposeQueued || j.State == ComposeWorking }

// CanCompose says whether this server can put videos together.
func (s *Service) CanCompose() bool { return s.prep.Available() }

func parseColor(s string) (color.RGBA, bool) {
	if len(s) != 7 || s[0] != '#' {
		return color.RGBA{}, false
	}
	n, err := strconv.ParseUint(s[1:], 16, 32)
	if err != nil {
		return color.RGBA{}, false
	}
	return color.RGBA{R: uint8(n >> 16), G: uint8(n >> 8), B: uint8(n), A: 255}, true
}

func indexOr(i *int) int {
	if i == nil {
		return -1
	}
	return *i
}

func (t ComposeTrack) track() videoprep.Track {
	out := make(videoprep.Track, 0, len(t))
	for _, k := range t {
		// Kept inside what a duration holds; Validate has the real limit.
		ms := math.Max(-1e9, math.Min(1e9, k[0]))
		out = append(out, videoprep.Key{At: time.Duration(ms * float64(time.Millisecond)), Value: k[1]})
	}
	return out
}

// effectFor is the effect with the files of its pictures, the person's own too.
func (s *Service) effectFor(ctx context.Context, owner uuid.UUID, req ComposeEffect) (*videoprep.Effect, error) {
	if len(req.Sheets) == 0 || len(req.Sheets) > videoprep.MaxEffectSheets || len(req.Layers) > videoprep.MaxEffectLayers {
		return nil, ErrComposeInvalid
	}
	e := &videoprep.Effect{Zoom: req.Zoom.track(), Dim: req.Dim.track(), FocusX: req.Focus.X, FocusY: req.Focus.Y}
	for _, id := range req.Sheets {
		row, path, err := s.ownFile(ctx, owner, id)
		if err != nil {
			return nil, err
		}
		if row.MimeType != "image/png" {
			return nil, ErrUnsupported
		}
		e.Sheets = append(e.Sheets, path)
	}
	const longest = int(24 * time.Hour / time.Millisecond)
	for _, l := range req.Layers {
		if max(l.FromMs, -l.FromMs, l.FadeMs, -l.FadeMs) > longest {
			return nil, ErrComposeInvalid
		}
		e.Layers = append(e.Layers, videoprep.Layer{
			Sheet: l.Sheet, X: l.X, W: l.W, H: l.H, Y: l.Y.track(),
			CropX: l.Crop.X, CropY: l.Crop.Y, CropW: l.Crop.W, CropH: l.Crop.H,
			From: time.Duration(l.FromMs) * time.Millisecond, Fade: time.Duration(l.FadeMs) * time.Millisecond,
		})
	}
	return e, nil
}

// layoutFor turns a request into what gets drawn, with the files behind it.
// Only the person's own files, and only the two kinds the app sends.
func (s *Service) layoutFor(ctx context.Context, owner uuid.UUID, req ComposeRequest) (videoprep.Layout, error) {
	l := videoprep.Layout{
		Width: req.Width, Height: req.Height,
		Blur: indexOr(req.Blur), Audio: indexOr(req.Audio),
		Duration: time.Duration(req.DurationMs) * time.Millisecond,
	}
	if l.Blur < 0 {
		c, ok := parseColor(req.Color)
		if !ok {
			return l, ErrComposeInvalid
		}
		l.Color = c
	}
	// Before looking anything up: a request may name any number of files.
	if len(req.Items) == 0 || len(req.Items) > videoprep.MaxComposeItems {
		return l, ErrComposeInvalid
	}
	for _, it := range req.Items {
		row, path, err := s.ownFile(ctx, owner, it.MediaID)
		if err != nil {
			return l, err
		}
		src := videoprep.Source{
			Path: path,
			CX:   it.CX, CY: it.CY, W: it.W, H: it.H, Rotation: it.Rotation, Radius: it.Radius,
			CropX: it.Crop.X, CropY: it.Crop.Y, CropW: it.Crop.W, CropH: it.Crop.H,
		}
		switch row.MimeType {
		case "video/mp4", "video/quicktime":
			src.Video = true
		case "image/jpeg":
		default:
			return l, ErrUnsupported
		}
		l.Items = append(l.Items, src)
	}
	if req.Effect != nil {
		e, err := s.effectFor(ctx, owner, *req.Effect)
		if err != nil {
			return l, err
		}
		l.Effect = e
	}
	if err := l.Validate(); err != nil {
		return l, fmt.Errorf("%w: %w", ErrComposeInvalid, err)
	}
	return l, nil
}

// reelFor is the takes of a video filmed in parts, with the files behind them.
func (s *Service) reelFor(ctx context.Context, owner uuid.UUID, req ComposeRequest) (videoprep.Reel, error) {
	r := videoprep.Reel{Width: req.Width, Height: req.Height}
	if len(req.Clips) > videoprep.MaxClips || len(req.Items) > 0 || req.Effect != nil {
		return r, ErrComposeInvalid
	}
	for _, c := range req.Clips {
		row, path, err := s.ownFile(ctx, owner, c.MediaID)
		if err != nil {
			return r, err
		}
		if row.MimeType != "video/mp4" && row.MimeType != "video/quicktime" {
			return r, ErrUnsupported
		}
		r.Clips = append(r.Clips, videoprep.Clip{Path: path, Speed: c.Speed})
	}
	if err := r.Validate(); err != nil {
		return r, fmt.Errorf("%w: %w", ErrComposeInvalid, err)
	}
	return r, nil
}

// maker writes the finished video at out and says how long it is.
type maker struct {
	width, height int
	name          string
	make          func(ctx context.Context, work, out string) (time.Duration, error)
}

func (s *Service) makerFor(ctx context.Context, owner uuid.UUID, req ComposeRequest) (maker, error) {
	if len(req.Clips) > 0 {
		r, err := s.reelFor(ctx, owner, req)
		return maker{r.Width, r.Height, "reel.mp4", func(ctx context.Context, work, out string) (time.Duration, error) {
			return s.prep.Join(ctx, r, work, out)
		}}, err
	}
	l, err := s.layoutFor(ctx, owner, req)
	return maker{l.Width, l.Height, "story.mp4", func(ctx context.Context, work, out string) (time.Duration, error) {
		return l.Duration, s.prep.Compose(ctx, l, work, out)
	}}, err
}

// StartCompose checks the request and queues it.
func (s *Service) StartCompose(ctx context.Context, owner uuid.UUID, req ComposeRequest) (ComposeJob, error) {
	if !s.CanCompose() {
		return ComposeJob{}, ErrComposeUnavailable
	}
	m, err := s.makerFor(ctx, owner, req)
	if err != nil {
		return ComposeJob{}, err
	}

	s.composeMu.Lock()
	defer s.composeMu.Unlock()
	mine, all := 0, 0
	for id, j := range s.composeJobs {
		switch {
		case !j.pending() && time.Since(j.ended) > composeKept:
			delete(s.composeJobs, id)
		case j.pending():
			all++
			if j.owner == owner {
				mine++
			}
		}
	}
	if mine >= maxComposePerUser || all >= maxComposePending {
		return ComposeJob{}, ErrComposeBusy
	}
	job := &ComposeJob{ID: uuid.New(), State: ComposeQueued, owner: owner}
	if s.composeJobs == nil {
		s.composeJobs = map[uuid.UUID]*ComposeJob{}
	}
	s.composeJobs[job.ID] = job

	s.prepWG.Add(1)
	go func() {
		defer s.prepWG.Done()
		// One at a time, so a busy moment does not take the machine from calls.
		s.composeSem <- struct{}{}
		defer func() { <-s.composeSem }()
		s.setCompose(job, ComposeWorking, nil)
		obj, err := s.compose(context.Background(), owner, m)
		if err != nil {
			log.Warn().Err(err).Str("job", job.ID.String()).Msg("media: compose")
			s.setCompose(job, ComposeFailed, nil)
			return
		}
		s.setCompose(job, ComposeDone, &obj)
	}()
	return *job, nil
}

func (s *Service) setCompose(job *ComposeJob, state ComposeState, obj *Object) {
	s.composeMu.Lock()
	defer s.composeMu.Unlock()
	job.State, job.Media = state, obj
	if !job.pending() {
		job.ended = time.Now()
	}
}

// ComposeStatus is how far a job got. Someone else's job does not exist.
func (s *Service) ComposeStatus(id, owner uuid.UUID) (ComposeJob, error) {
	s.composeMu.Lock()
	defer s.composeMu.Unlock()
	job, ok := s.composeJobs[id]
	if !ok || job.owner != owner {
		return ComposeJob{}, ErrComposeNotFound
	}
	return *job, nil
}

// compose makes the video and stores it as if the person had uploaded it.
func (s *Service) compose(ctx context.Context, owner uuid.UUID, m maker) (Object, error) {
	if err := os.MkdirAll(s.userDir(owner), 0o750); err != nil {
		return Object{}, fmt.Errorf("mkdir: %w", err)
	}
	work, err := os.MkdirTemp("", "yo-compose-")
	if err != nil {
		return Object{}, fmt.Errorf("compose dir: %w", err)
	}
	defer os.RemoveAll(work)

	rel := filepath.ToSlash(filepath.Join(owner.String(), uuid.New().String()+".mp4"))
	abs := filepath.Join(s.rootDir, filepath.FromSlash(rel))
	long, err := m.make(ctx, work, abs)
	if err != nil {
		return Object{}, err
	}
	st, err := os.Stat(abs)
	if err != nil {
		return Object{}, fmt.Errorf("compose stat: %w", err)
	}
	ms := int(long.Milliseconds())
	row, err := s.repo.Insert(ctx, owner, KindVideo, "video/mp4", st.Size(), rel, m.name, &m.width, &m.height, &ms)
	if err != nil {
		_ = os.Remove(abs)
		return Object{}, err
	}
	if err := s.repo.SetExpiry(ctx, row.ID, time.Now().Add(s.ttl), 0); err != nil {
		log.Warn().Err(err).Msg("media: set expiry")
	}
	s.queuePrep(row.ID, abs, "video/mp4")
	return s.toObject(row), nil
}
