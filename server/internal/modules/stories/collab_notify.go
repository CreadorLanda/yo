package stories

import (
	"context"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// Broadcaster reaches people's open apps.
type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
}

// Locales says which language someone's app is in ("pt", "en").
type Locales interface {
	UserLocale(ctx context.Context, userID uuid.UUID) string
}

// WithBroadcaster lets the people in a collaborative story see it change
// while their screen is open (#654).
func (s *Service) WithBroadcaster(b Broadcaster) *Service {
	s.broadcaster = b
	return s
}

// WithLocales lets the pushes written here read in each person's language.
func (s *Service) WithLocales(l Locales) *Service {
	s.locales = l
	return s
}

// CollabEventType is the realtime event a collab's people get when it changes.
const CollabEventType = "story.collab"

// collabChanged tells everyone in a collab, invites included, and anyone in
// extra (someone just removed), that it changed, so their list refreshes.
// members is the roster as it stood when the change was decided.
func (s *Service) collabChanged(collab uuid.UUID, event string, members []rosterMember, extra ...uuid.UUID) {
	if s.broadcaster == nil {
		return
	}
	seen := map[uuid.UUID]bool{}
	var ids []uuid.UUID
	for _, m := range members {
		if !seen[m.UserID] {
			seen[m.UserID] = true
			ids = append(ids, m.UserID)
		}
	}
	for _, id := range extra {
		if !seen[id] {
			seen[id] = true
			ids = append(ids, id)
		}
	}
	if len(ids) == 0 {
		return
	}
	s.broadcaster.PublishJSON(ids, CollabEventType, "", map[string]any{
		"type":      CollabEventType,
		"collab_id": collab.String(),
		"event":     event,
	})
}

// collabNotice is one thing that happened to a collab, for some people.
type collabNotice struct {
	Kind   activityfeed.Kind
	Actor  uuid.UUID
	Collab uuid.UUID
	Title  string
	Story  *uuid.UUID
	Silent bool
	To     []uuid.UUID
}

// tellCollab records the notice in each person's activity tab, which also
// pushes it unless it is silent. Never the actor: nobody is told what they
// did themselves.
func (s *Service) tellCollab(ctx context.Context, n collabNotice) {
	if s.activity == nil {
		return
	}
	actor := n.Actor
	collab := n.Collab
	items := make([]activityfeed.Item, 0, len(n.To))
	seen := map[uuid.UUID]bool{}
	for _, uid := range n.To {
		if uid == actor || seen[uid] {
			continue
		}
		seen[uid] = true
		items = append(items, activityfeed.Item{
			UserID:   uid,
			ActorID:  &actor,
			Kind:     n.Kind,
			StoryID:  n.Story,
			CollabID: &collab,
			Silent:   n.Silent,
			Preview:  n.Title,
		})
	}
	if len(items) > 0 {
		s.activity.Record(ctx, items...)
	}
}

// accepted is who has said yes, the owner included.
func accepted(members []rosterMember) []uuid.UUID {
	var out []uuid.UUID
	for _, m := range members {
		if m.Accepted {
			out = append(out, m.UserID)
		}
	}
	return out
}

// memberState is whether user is in members, and whether they accepted.
func memberState(members []rosterMember, user uuid.UUID) (in, acceptedInvite bool) {
	for _, m := range members {
		if m.UserID == user {
			return true, m.Accepted
		}
	}
	return false, false
}

// collabInvited tells the people just invited. With the activity tab the
// invite is an entry there, which pushes; without it, a plain push.
func (s *Service) collabInvited(ctx context.Context, owner, collab uuid.UUID, title string, invited []uuid.UUID) {
	if len(invited) == 0 {
		return
	}
	if s.activity != nil {
		s.tellCollab(ctx, collabNotice{
			Kind: activityfeed.StoryCollabInvite, Actor: owner, Collab: collab, Title: title, To: invited,
		})
		return
	}
	s.notifyCollabInvite(ctx, owner, collab, title, invited)
}

// collabTold runs notices after the request is answered: a slow push must
// not hold up the change, nor fail it.
func (s *Service) collabTold(ctx context.Context, fn func(ctx context.Context)) {
	if s.activity == nil && s.push == nil && s.broadcaster == nil {
		return
	}
	go fn(context.WithoutCancel(ctx))
}

// CollabReminderLead is how long before a collab ends someone who accepted
// and added nothing is reminded.
const CollabReminderLead = 2 * time.Hour

// RemindEndingCollabs pushes once to everyone who accepted a collab ending
// within CollabReminderLead and has not added to it (#654). An entry in the
// activity tab too, like everything else that is pushed.
func (s *Service) RemindEndingCollabs(ctx context.Context) (int, error) {
	if s.push == nil && s.activity == nil {
		return 0, nil
	}
	due, err := s.repo.ClaimCollabReminders(ctx, CollabReminderLead)
	if err != nil {
		return 0, err
	}
	for _, r := range due {
		locale := ""
		if s.locales != nil {
			locale = s.locales.UserLocale(ctx, r.UserID)
		}
		title, body := collabReminderText(r.Title, locale)
		data := map[string]string{
			"type":         "story.collab_expiring",
			"collab_id":    r.CollabID.String(),
			"collab_title": r.Title,
		}
		if s.activity != nil {
			s.activity.Record(ctx, activityfeed.Item{
				UserID: r.UserID, Kind: activityfeed.StoryCollabExpiring, CollabID: &r.CollabID, Preview: r.Title,
				Push: &activityfeed.Push{Category: "stories", Title: title, Body: body, Data: data},
			})
			continue
		}
		_ = s.push.NotifyUser(ctx, r.UserID, "stories", title, body, data)
	}
	return len(due), nil
}

func collabReminderText(name, locale string) (string, string) {
	pt := strings.HasPrefix(strings.ToLower(strings.TrimSpace(locale)), "pt")
	if name == "" {
		name = "Collaborative story"
		if pt {
			name = "Story colaborativa"
		}
	}
	if pt {
		return name, "Termina em breve e ainda não acrescentaste a tua parte"
	}
	return name, "Ends soon and you have not added yours yet"
}

// CollabReminders runs RemindEndingCollabs and SummariseEnded on a timer.
type CollabReminders struct {
	svc   *Service
	every time.Duration
	stop  chan struct{}
	once  sync.Once
	wg    sync.WaitGroup
}

func NewCollabReminders(svc *Service, every time.Duration) *CollabReminders {
	return &CollabReminders{svc: svc, every: every, stop: make(chan struct{})}
}

func (c *CollabReminders) Start() {
	c.wg.Add(1)
	go func() {
		defer c.wg.Done()
		ticker := time.NewTicker(c.every)
		defer ticker.Stop()
		for {
			select {
			case <-c.stop:
				return
			case <-ticker.C:
				ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
				if n, err := c.svc.RemindEndingCollabs(ctx); err != nil {
					log.Warn().Err(err).Msg("collab reminders failed")
				} else if n > 0 {
					log.Info().Int("reminded", n).Msg("collab reminders")
				}
				if n, err := c.svc.SummariseEnded(ctx); err != nil {
					log.Warn().Err(err).Msg("story recaps failed")
				} else if n > 0 {
					log.Info().Int("recaps", n).Msg("story recaps")
				}
				cancel()
			}
		}
	}()
}

func (c *CollabReminders) Stop() {
	c.once.Do(func() { close(c.stop) })
	c.wg.Wait()
}
