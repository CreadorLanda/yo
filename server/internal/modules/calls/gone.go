package calls

import (
	"context"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"
)

// RoomControl asks the SFU who is in the room of a call. Without one, whoever
// loses their phone in the middle of a call is in it until the age sweep.
type RoomControl interface {
	Present(ctx context.Context, room string) (map[string]bool, error)
}

const (
	// awayFor is how long somebody may be out of the room and still be in the
	// call: a tunnel, or going from Wi-Fi to mobile data. Longer than an app
	// waits for them (ALONE_MS in mobile/data/call-alone.ts), so that two people
	// decide it before the server does.
	awayFor = 45 * time.Second
	// arriving is how long it may take from answering to being in the room.
	arriving = 20 * time.Second
	// ringsFor is a little more than a phone rings.
	ringsFor = time.Minute
	// askFor is the most that one look at every open call takes.
	askFor = 20 * time.Second
)

// WithRoom wires the SFU. Separate from NewService so existing call sites and
// tests keep working unchanged.
func (s *Service) WithRoom(r RoomControl) *Service {
	s.room = r
	return s
}

// Part is somebody in a call that is on, as the log has it.
type Part struct {
	User   uuid.UUID
	Joined time.Time
}

// OpenCall is a call that is on, and who is in it.
type OpenCall struct {
	ID, Chat uuid.UUID
	Started  time.Time
	In       []Part
}

// missing is since when each person of each call has not been in its room. Kept
// in memory: a restart only gives them the time again.
type missing struct {
	mu    sync.Mutex
	since map[[2]uuid.UUID]time.Time
	// came is when each was last given the key to the room, which is a moment
	// before they are in it: also of somebody who comes back.
	came map[[2]uuid.UUID]time.Time
}

func (m *missing) comes(call, user uuid.UUID, now time.Time) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.came == nil {
		m.came = map[[2]uuid.UUID]time.Time{}
	}
	m.came[[2]uuid.UUID{call, user}] = now
}

// arrived is when somebody came to a call, or came back to it.
func (m *missing) arrived(call, user uuid.UUID, joined time.Time) time.Time {
	m.mu.Lock()
	defer m.mu.Unlock()
	if last := m.came[[2]uuid.UUID{call, user}]; last.After(joined) {
		return last
	}
	return joined
}

// DropGone takes out of their calls the people who are no longer there.
//
// The phone is not asked. One that crashed, ran out of battery or lost its
// signal has nothing to say, and the call stayed open around it for four hours:
// the next one in that chat was folded into it, so cancelling did not stop the
// ring, declining told nobody and no missed call was left (#812).
func (s *Service) DropGone(ctx context.Context, now time.Time) error {
	if s.room == nil || s.log == nil {
		return nil
	}
	open, err := s.log.Open(ctx, uuid.Nil)
	if err != nil {
		return err
	}
	s.away.mu.Lock()
	was := s.away.since
	for k, at := range s.away.came {
		if now.Sub(at) >= awayFor {
			delete(s.away.came, k)
		}
	}
	s.away.mu.Unlock()
	away := map[[2]uuid.UUID]time.Time{}
	// One time for all of them: with many calls on and an SFU that does not
	// answer, each one's own would hold the sweep for minutes.
	asking, cancel := context.WithTimeout(ctx, askFor)
	defer cancel()
	for _, c := range open {
		if asking.Err() != nil {
			break
		}
		present, err := s.room.Present(asking, c.ID.String())
		if err != nil {
			// The SFU not answering says nothing about anybody: their time
			// starts again rather than ending every call there is.
			continue
		}
		for _, p := range c.In {
			if present[p.User.String()] {
				continue
			}
			k := [2]uuid.UUID{c.ID, p.User}
			since, known := was[k]
			if !known {
				since = now
			}
			since = s.away.arrived(c.ID, p.User, since)
			if now.Sub(since) >= awayFor {
				err := s.leave(ctx, c.Chat, c.ID, p.User)
				if err == nil {
					continue
				}
				log.Warn().Err(err).Str("call", c.ID.String()).Msg("calls: somebody who is gone not taken out")
			}
			away[k] = since
		}
	}
	s.away.mu.Lock()
	s.away.since = away
	s.away.mu.Unlock()
	return nil
}

// closeIfOver ends a call that was left open by people who are not there any
// more, so that the one somebody is starting now is a call of its own: it rings,
// it can be cancelled and declined, and it leaves its line in the chat.
func (s *Service) closeIfOver(ctx context.Context, callID, caller uuid.UUID, now time.Time) {
	if s.room == nil {
		return
	}
	found, err := s.log.Open(ctx, callID)
	if err != nil || len(found) == 0 {
		return
	}
	c := found[0]
	// The person is waiting for their call to begin.
	soon, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	present, err := s.room.Present(soon, callID.String())
	if err != nil {
		return
	}
	var others []uuid.UUID
	for _, p := range c.In {
		if p.User == caller {
			continue
		}
		if present[p.User.String()] || now.Sub(s.away.arrived(callID, p.User, p.Joined)) < arriving {
			return
		}
		others = append(others, p.User)
	}
	// Nobody answered yet: it is still ringing, and this is the same caller
	// asking twice, or the two calling each other at the same moment.
	if len(others) == 0 && now.Sub(c.Started) < ringsFor {
		return
	}
	if err := s.log.End(ctx, callID); err != nil {
		log.Warn().Err(err).Str("call", callID.String()).Msg("calls: an old call not closed")
		return
	}
	if s.ring != nil && len(others) > 0 {
		s.ring.Ended(ctx, c.Chat, others)
	}
}
