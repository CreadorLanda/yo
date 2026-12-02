package rooms

import (
	"context"
	"time"
)

// Sweeper takes dead phones out of rooms and ends the rooms left empty.
//
// Start/Stop, to match the call, live and message sweepers.
type Sweeper struct {
	svc    *Service
	every  time.Duration
	stale  time.Duration
	maxAge time.Duration
	cancel context.CancelFunc
}

// NewSweeper checks every `every`, takes out anyone silent for `stale`, and
// ends any room open longer than maxAge.
//
// stale must outlast a few missed heartbeats (the app sends one every 15s), or
// a phone on a slow network would be dropped from a room it is still in.
func NewSweeper(svc *Service, every, stale, maxAge time.Duration) *Sweeper {
	if every <= 0 {
		every = 15 * time.Second
	}
	if stale <= 0 {
		stale = 45 * time.Second
	}
	if maxAge <= 0 {
		// A hangout can run all evening, but not all week.
		maxAge = 12 * time.Hour
	}
	return &Sweeper{svc: svc, every: every, stale: stale, maxAge: maxAge}
}

func (s *Sweeper) Start() {
	ctx, cancel := context.WithCancel(context.Background())
	s.cancel = cancel
	go func() {
		// One pass at boot: a restart would otherwise leave everyone who was in
		// a room "in" it until the first tick.
		s.sweep(ctx)
		t := time.NewTicker(s.every)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				s.sweep(ctx)
			}
		}
	}()
}

func (s *Sweeper) Stop() {
	if s.cancel != nil {
		s.cancel()
	}
}

func (s *Sweeper) sweep(ctx context.Context) {
	if s.svc == nil {
		return
	}
	_ = s.svc.Sweep(ctx, s.stale, s.maxAge)
}
