package play

import (
	"context"
	"errors"
	"time"

	"github.com/rs/zerolog/log"
)

// Sweeper keeps tables honest when a phone does not: it plays for whoever let
// the clock run out and stands up whoever disappeared.
type Sweeper struct {
	svc *Service
	// tick is how late a turn can end. It is seen by the people waiting.
	tick time.Duration
	// gone is how long someone may be silent. The app speaks every 15 s.
	gone time.Duration

	cancel context.CancelFunc
	done   chan struct{}
}

func NewSweeper(svc *Service, tick, gone time.Duration) *Sweeper {
	return &Sweeper{svc: svc, tick: tick, gone: gone}
}

func (w *Sweeper) Start() {
	ctx, cancel := context.WithCancel(context.Background())
	w.cancel, w.done = cancel, make(chan struct{})
	go func() {
		defer close(w.done)
		w.run(ctx)
	}()
}

// Stop waits for the sweep in progress to finish.
func (w *Sweeper) Stop() {
	if w.cancel == nil {
		return
	}
	w.cancel()
	<-w.done
}

func (w *Sweeper) run(ctx context.Context) {
	turns := time.NewTicker(w.tick)
	people := time.NewTicker(10 * time.Second)
	prune := time.NewTicker(5 * time.Minute)
	defer turns.Stop()
	defer people.Stop()
	defer prune.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-turns.C:
			w.turns(ctx)
		case <-people.C:
			w.people(ctx)
		case <-prune.C:
			if err := w.svc.repo.Prune(ctx); err != nil {
				log.Warn().Err(err).Msg("play: prune failed")
			}
		}
	}
}

func (w *Sweeper) turns(ctx context.Context) {
	ids, err := w.svc.repo.Late(ctx)
	if err != nil {
		if ctx.Err() == nil {
			log.Warn().Err(err).Msg("play: late turns not read")
		}
		return
	}
	for _, id := range ids {
		if err := w.svc.timeout(ctx, id); err != nil {
			log.Warn().Err(err).Str("table", id.String()).Msg("play: turn not ended")
		}
	}
}

func (w *Sweeper) people(ctx context.Context) {
	stale, err := w.svc.repo.Stale(ctx, w.gone)
	if err != nil {
		if ctx.Err() == nil {
			log.Warn().Err(err).Msg("play: absent people not read")
		}
		return
	}
	for _, s := range stale {
		err := w.svc.Leave(ctx, s.TableID, s.UserID)
		if err != nil && !errors.Is(err, ErrNotAtTable) && !errors.Is(err, ErrNoTable) {
			log.Warn().Err(err).Str("table", s.TableID.String()).Msg("play: absent person still seated")
		}
	}
}
