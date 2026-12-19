package media

import (
	"context"
	"os"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"
)

// maxPendingPrep bounds the videos waiting for ffmpeg. Past it a video is
// simply served as uploaded: preparing is a nicety, never a reason to hold
// memory or to make an upload wait.
const maxPendingPrep = 32

const posterSuffix = ".poster.jpg"

// queuePrep prepares a video in the background: its index moved to the front
// so playback starts at once, and a poster to show while it loads. One at a
// time, so it cannot starve the API of CPU. Only MP4 and QuickTime are taken;
// everything else, and every encrypted attachment (opaque bytes), is left
// alone.
func (s *Service) queuePrep(id uuid.UUID, abs, mime string) {
	if !s.prep.Available() || (mime != "video/mp4" && mime != "video/quicktime") {
		return
	}
	if s.prepN.Add(1) > maxPendingPrep {
		s.prepN.Add(-1)
		return
	}
	s.prepWG.Add(1)
	go func() {
		defer s.prepWG.Done()
		defer s.prepN.Add(-1)
		s.prepSem <- struct{}{}
		defer func() { <-s.prepSem }()
		s.prepareVideo(context.Background(), id, abs)
	}()
}

func (s *Service) prepareVideo(ctx context.Context, id uuid.UUID, abs string) {
	tmp := abs + ".fs.mp4"
	if err := s.prep.Faststart(ctx, abs, tmp); err != nil {
		log.Warn().Err(err).Str("id", id.String()).Msg("media: faststart")
	} else if err := os.Rename(tmp, abs); err != nil {
		_ = os.Remove(tmp)
		log.Warn().Err(err).Str("id", id.String()).Msg("media: faststart rename")
	} else if st, err := os.Stat(abs); err == nil {
		_ = s.repo.UpdateSize(ctx, id, st.Size())
	}
	poster := abs + posterSuffix
	// A second in, past a black first frame; the very start for a clip shorter than that.
	if err := s.prep.Poster(ctx, abs, poster, 1); err != nil {
		if err := s.prep.Poster(ctx, abs, poster, 0); err != nil {
			log.Warn().Err(err).Str("id", id.String()).Msg("media: poster")
		}
	}
}

// WaitPrep blocks until the videos queued so far are prepared (tests, shutdown).
func (s *Service) WaitPrep() { s.prepWG.Wait() }

// OpenPoster opens the still of a video, for whoever may read the video.
func (s *Service) OpenPoster(ctx context.Context, id, userID uuid.UUID) (*os.File, error) {
	allowed, err := s.repo.CanRead(ctx, id, userID)
	if err != nil {
		return nil, err
	}
	if !allowed {
		return nil, ErrNotFound
	}
	row, err := s.repo.Get(ctx, id)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, ErrNotFound
		}
		return nil, err
	}
	abs, ok := mediaPath(s.rootDir, row.StoragePath)
	if !ok {
		return nil, ErrNotFound
	}
	f, err := os.Open(abs + posterSuffix)
	if err != nil {
		return nil, ErrNotFound
	}
	return f, nil
}
