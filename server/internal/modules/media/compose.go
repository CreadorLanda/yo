package media

import (
	"context"
	"errors"
	"fmt"
	"image/color"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/videoprep"
)

// Several photos and videos, or one shrunk over a blurred background, made
// into a single video for a story. The app sends the files as ordinary
// uploads and then where each one goes. The work is slow for a request, so it
// is a job the app asks about until it is done.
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
		row, err := s.repo.Get(ctx, it.MediaID)
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && row.OwnerID != owner) {
			return l, ErrNotFound
		}
		if err != nil {
			return l, err
		}
		if live, err := s.repo.IsLive(ctx, row.ID); err != nil {
			return l, err
		} else if !live {
			return l, ErrNotFound
		}
		path, ok := mediaPath(s.rootDir, row.StoragePath)
		if !ok {
			return l, ErrNotFound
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
	if err := l.Validate(); err != nil {
		return l, fmt.Errorf("%w: %w", ErrComposeInvalid, err)
	}
	return l, nil
}

// StartCompose checks the request and queues it.
func (s *Service) StartCompose(ctx context.Context, owner uuid.UUID, req ComposeRequest) (ComposeJob, error) {
	if !s.CanCompose() {
		return ComposeJob{}, ErrComposeUnavailable
	}
	l, err := s.layoutFor(ctx, owner, req)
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
		obj, err := s.compose(context.Background(), owner, l)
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
func (s *Service) compose(ctx context.Context, owner uuid.UUID, l videoprep.Layout) (Object, error) {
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
	if err := s.prep.Compose(ctx, l, work, abs); err != nil {
		return Object{}, err
	}
	st, err := os.Stat(abs)
	if err != nil {
		return Object{}, fmt.Errorf("compose stat: %w", err)
	}
	ms := int(l.Duration.Milliseconds())
	row, err := s.repo.Insert(ctx, owner, KindVideo, "video/mp4", st.Size(), rel, "story.mp4", &l.Width, &l.Height, &ms)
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
