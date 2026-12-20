package anon

import (
	"context"
	"time"

	"github.com/rs/zerolog/log"
)

// Sweeper deletes messages past their deadline. Reads already hide them the
// moment they expire; this is what makes them actually gone.
type Sweeper struct {
	svc    *Service
	every  time.Duration
	cancel context.CancelFunc
}

func NewSweeper(svc *Service, every time.Duration) *Sweeper {
	if every <= 0 {
		every = time.Minute
	}
	return &Sweeper{svc: svc, every: every}
}

func (s *Sweeper) Start() {
	ctx, cancel := context.WithCancel(context.Background())
	s.cancel = cancel
	go func() {
		t := time.NewTicker(s.every)
		defer t.Stop()
		for {
			s.run(ctx)
			select {
			case <-ctx.Done():
				return
			case <-t.C:
			}
		}
	}()
}

func (s *Sweeper) Stop() {
	if s.cancel != nil {
		s.cancel()
	}
}

func (s *Sweeper) run(ctx context.Context) {
	n, err := s.svc.PurgeExpired(ctx)
	if err != nil {
		if ctx.Err() == nil {
			log.Error().Err(err).Msg("anon sweep")
		}
		return
	}
	if n > 0 {
		log.Info().Int64("deleted", n).Msg("anon sweep")
	}
}
