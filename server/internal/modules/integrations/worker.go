package integrations

import (
	"context"
	"sync"
	"time"

	"github.com/rs/zerolog/log"
)

// Worker publishes what is queued for social apps, and looks for the messages
// people send there. Any number of servers can run one.
type Worker struct {
	svc    *Service
	cancel context.CancelFunc
	wg     sync.WaitGroup
}

func NewWorker(svc *Service) *Worker { return &Worker{svc: svc} }

func (w *Worker) Start() {
	ctx, cancel := context.WithCancel(context.Background())
	w.cancel = cancel
	w.loop(ctx, 5*time.Second, w.svc.kick, w.svc.publishDue)
	w.loop(ctx, 15*time.Second, nil, w.svc.lookDue)
	w.loop(ctx, time.Hour, nil, w.svc.tidyShares)
	w.loop(ctx, time.Hour, nil, w.svc.forgetThreads)
}

// Stop waits for what is being done to be put down where it can be taken up
// again.
func (w *Worker) Stop() {
	if w.cancel != nil {
		w.cancel()
		w.wg.Wait()
	}
}

func (w *Worker) loop(ctx context.Context, every time.Duration, kick <-chan struct{}, do func(context.Context)) {
	w.wg.Add(1)
	go func() {
		defer w.wg.Done()
		t := time.NewTicker(every)
		defer t.Stop()
		for {
			do(ctx)
			select {
			case <-ctx.Done():
				return
			case <-t.C:
			case <-kick:
			}
		}
	}()
}

const (
	sharesAtOnce = 4
	looksAtOnce  = 8
	// threadsAtOnce is how many conversations of one account are asked for
	// together.
	threadsAtOnce = 4
)

// publishDue takes every share that is due one step further.
func (s *Service) publishDue(ctx context.Context) {
	for ctx.Err() == nil {
		due, err := s.repo.DueShares(ctx, sharesAtOnce, shareLease)
		if err != nil {
			if ctx.Err() == nil {
				log.Error().Err(err).Msg("shares not taken")
			}
			return
		}
		each(due, func(sh shareRow) { s.step(ctx, sh) })
		if len(due) == 0 {
			return
		}
	}
}

// lookDue looks at every account whose turn it is.
func (s *Service) lookDue(ctx context.Context) {
	for ctx.Err() == nil {
		due, err := s.repo.DueLooks(ctx, looksAtOnce, lookLease)
		if err != nil {
			if ctx.Err() == nil {
				log.Error().Err(err).Msg("accounts to look at not taken")
			}
			return
		}
		each(due, func(r socialRow) { s.look(ctx, r) })
		if len(due) < looksAtOnce {
			return
		}
	}
}

func each[T any](all []T, do func(T)) {
	var wg sync.WaitGroup
	for _, x := range all {
		wg.Add(1)
		go func() {
			defer wg.Done()
			do(x)
		}()
	}
	wg.Wait()
}
