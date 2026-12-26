package events

import (
	"context"
	"sync"
	"time"

	"github.com/rs/zerolog/log"
)

// Sweeper runs Tell on a timer.
type Sweeper struct {
	svc    *Service
	every  time.Duration
	cancel context.CancelFunc
	wg     sync.WaitGroup
}

func NewSweeper(svc *Service, every time.Duration) *Sweeper {
	return &Sweeper{svc: svc, every: every}
}

func (w *Sweeper) Start() {
	ctx, cancel := context.WithCancel(context.Background())
	w.cancel = cancel
	w.wg.Add(1)
	go func() {
		defer w.wg.Done()
		tick := time.NewTicker(w.every)
		defer tick.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
				if _, err := w.svc.Tell(ctx); err != nil && ctx.Err() == nil {
					log.Warn().Err(err).Msg("event reminders failed")
				}
			}
		}
	}()
}

// Stop waits for the round in progress to finish.
func (w *Sweeper) Stop() {
	if w.cancel == nil {
		return
	}
	w.cancel()
	w.wg.Wait()
}
