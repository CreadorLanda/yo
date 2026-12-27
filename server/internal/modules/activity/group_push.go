package activity

import (
	"context"
	"sync"
	"time"

	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// collapseKey is the push data key the notifications module reads to
// replace an older notification with this one.
const collapseKey = "collapse"

// quietFor is how long a shared entry stays quiet after each push about it:
// the first reaction to a story buzzes at once, and one many people react to
// buzzes less and less instead of once per person. What happens meanwhile is
// told together when the time is up.
func quietFor(sent int) time.Duration {
	switch {
	case sent <= 1:
		return 3 * time.Minute
	case sent == 2:
		return 10 * time.Minute
	case sent == 3:
		return 30 * time.Minute
	default:
		return time.Hour
	}
}

// groupForget is how long after its last push a shared entry starts over.
const groupForget = 12 * time.Hour

// groupPushes is what was pushed about each shared entry. In memory: at worst a
// restart buzzes once more.
type groupPushes struct {
	mu   sync.Mutex
	sent map[groupKey]*groupPush
	// after runs f later. time.AfterFunc, but for tests.
	after func(d time.Duration, f func())
}

type groupPush struct {
	at   time.Time
	sent int
	// waiting: a push for what came since is on its way.
	waiting bool
}

// turn says whether a push about key goes now. When it does not, and none is
// waiting yet, wait is how long until the one that tells it all.
func (g *groupPushes) turn(key groupKey, now time.Time) (send bool, wait time.Duration) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.sent == nil {
		g.sent = map[groupKey]*groupPush{}
	}
	for k, p := range g.sent {
		if !p.waiting && now.Sub(p.at) > groupForget {
			delete(g.sent, k)
		}
	}
	p := g.sent[key]
	if p == nil {
		g.sent[key] = &groupPush{at: now, sent: 1}
		return true, 0
	}
	if p.waiting {
		return false, 0
	}
	if left := quietFor(p.sent) - now.Sub(p.at); left > 0 {
		p.waiting = true
		return false, left
	}
	p.at, p.sent = now, p.sent+1
	return true, 0
}

// restart makes the next push about key the first one again, unless one is on
// its way already.
func (g *groupPushes) restart(key groupKey) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if p := g.sent[key]; p != nil && !p.waiting {
		delete(g.sent, key)
	}
}

// due ends a wait. pushed says whether it ended in a push.
func (g *groupPushes) due(key groupKey, now time.Time, pushed bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if p := g.sent[key]; p != nil {
		p.waiting = false
		if pushed {
			p.at, p.sent = now, p.sent+1
		}
	}
}

func (g *groupPushes) later(d time.Duration, f func()) {
	if g.after != nil {
		g.after(d, f)
		return
	}
	time.AfterFunc(d, f)
}

// recordShared puts someone's part in a shared entry, shows it and, when it is
// news, pushes it in its turn.
func (s *Service) recordShared(ctx context.Context, it activityfeed.Item) {
	_, about := target(it)
	if about == nil {
		return
	}
	id, news, err := s.repo.Join(ctx, it)
	if err != nil {
		log.Warn().Err(err).Str("kind", string(it.Kind)).Msg("activity not recorded")
		return
	}
	if id == 0 {
		return
	}
	full, err := s.repo.One(ctx, id)
	if err != nil {
		log.Warn().Err(err).Str("kind", string(it.Kind)).Msg("activity not read back")
		return
	}
	// A correction has a name of its own: released apps would count it as one
	// more entry.
	typ := "activity.changed"
	if news {
		typ = "activity.new"
	}
	s.publish(it.UserID, typ, full)
	if !news || s.push == nil || it.Silent {
		return
	}
	s.pushInTurn(ctx, groupKey{user: it.UserID, about: *about, kind: it.Kind}, it, full)
}

// pushInTurn pushes an entry now, or together with what else comes while it is
// quiet.
func (s *Service) pushInTurn(ctx context.Context, key groupKey, it activityfeed.Item, full Item) {
	if !s.heard(ctx, it) {
		return
	}
	send, wait := s.groups.turn(key, s.now())
	if send {
		s.pushItem(ctx, it, full)
		return
	}
	if wait > 0 {
		s.groups.later(wait, func() { s.pushWaiting(key, it, full.ID) })
	}
}

// pushWaiting tells together what came while a shared entry was quiet. Nothing
// when it was seen meanwhile, everyone took it back, or it is not wanted anymore.
func (s *Service) pushWaiting(key groupKey, it activityfeed.Item, id int64) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if key.topic != "" {
		// Read meanwhile, what came after it is in a new entry.
		if latest, err := s.repo.UnreadTopic(ctx, it); err == nil {
			id = latest
		}
	}
	full, err := s.repo.One(ctx, id)
	send := err == nil && !full.Read && full.People > 0 && !s.silenced(ctx, it)
	s.groups.due(key, s.now(), send)
	if send {
		s.pushItem(ctx, it, full)
	}
}
