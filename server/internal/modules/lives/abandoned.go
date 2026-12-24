package lives

import (
	"context"
	"sync"
	"time"

	"github.com/google/uuid"
)

// hostGrace is how long a live waits for a host to come back. Long enough for
// a tunnel, a phone call or an app that restarts; short enough that nobody
// keeps looking at a frozen picture.
const hostGrace = 2 * time.Minute

// OpenLive is a running live and everyone who may host it.
type OpenLive struct {
	ID    uuid.UUID
	Hosts []uuid.UUID
}

// hostWatch remembers since when each live has had no host in the room. Kept
// in memory: a restart only gives an abandoned live another grace period.
type hostWatch struct {
	mu   sync.Mutex
	gone map[uuid.UUID]time.Time
}

// EndAbandoned ends the lives whose hosts are gone.
//
// The phone is not asked. One that crashed, ran out of battery or was closed
// from the app switcher has nothing to say, and the live used to stay on air
// with an empty room until the age sweep, six hours later. The SFU knows who
// is in the room, whatever version of the app they have.
func (s *Service) EndAbandoned(ctx context.Context, now time.Time) error {
	if s.room == nil {
		return nil
	}
	open, err := s.repo.OpenLives(ctx)
	if err != nil {
		return err
	}
	s.hosts.mu.Lock()
	defer s.hosts.mu.Unlock()

	gone := make(map[uuid.UUID]time.Time, len(open))
	for _, l := range open {
		present, err := s.room.Present(ctx, l.ID.String())
		if err != nil {
			// The SFU not answering says nothing about the host: the clock
			// starts again rather than ending everybody's live.
			continue
		}
		if anyPresent(l.Hosts, present) {
			continue
		}
		since, known := s.hosts.gone[l.ID]
		if !known {
			since = now
		}
		if now.Sub(since) < hostGrace {
			gone[l.ID] = since
			continue
		}
		live, err := s.repo.Get(ctx, l.ID)
		if err != nil {
			continue
		}
		if err := s.finish(ctx, live, uuid.Nil); err != nil {
			gone[l.ID] = since // tried again on the next pass
		}
	}
	s.hosts.gone = gone
	return nil
}

func anyPresent(hosts []uuid.UUID, present map[string]bool) bool {
	for _, h := range hosts {
		if present[h.String()] {
			return true
		}
	}
	return false
}
