package lives

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// AlertKind is why a phone is woken about a live.
type AlertKind string

const (
	// AlertStarted: someone in your chats is on air.
	AlertStarted AlertKind = "live.started"
	// AlertCohost: you are asked to host it with them.
	AlertCohost AlertKind = "live.cohost_invite"
	// AlertInvite: a host asks you in.
	AlertInvite AlertKind = "live.invite"
)

// Alerter reaches people whose app is closed. The websocket events of
// Announcer only reach an open one.
//
// actor is who did it, and by their name: the host, or the moderator who asked
// someone in.
type Alerter interface {
	Alert(ctx context.Context, users []uuid.UUID, kind AlertKind, live Live, actor uuid.UUID, by string)
}

// WithAlerts wires the pushes. Without it a live is only seen by whoever has
// the app open.
func (s *Service) WithAlerts(a Alerter) *Service {
	s.alerts = a
	return s
}

// alertQuiet is how long after one live its host can start another in the same
// place without waking everyone again: a restart after a crash or a wrong
// setting is the same event to the people being told.
const alertQuiet = 10 * time.Minute

// alertStarted tells the audience of a new live. A channel's followers are told
// through their activity, by the Announcer, which knows who follows with
// notifications on.
func (s *Service) alertStarted(ctx context.Context, live Live, audience []uuid.UUID, cohost *uuid.UUID) {
	if s.alerts == nil {
		return
	}
	if cohost != nil {
		s.alerts.Alert(ctx, []uuid.UUID{*cohost}, AlertCohost, live, live.HostID, live.HostName)
		audience = without(audience, *cohost)
	}
	if live.ChannelID != nil || len(audience) == 0 {
		return
	}
	if again, err := s.repo.StartedSince(ctx, live, time.Now().Add(-alertQuiet)); err != nil || again {
		return
	}
	s.alerts.Alert(ctx, audience, AlertStarted, live, live.HostID, live.HostName)
}

// alertInvited tells people a host asked in. Only once per live, and only
// people the host already talks to or who could watch anyway: an invitation
// must not be a way to ring strangers.
func (s *Service) alertInvited(ctx context.Context, live Live, actor uuid.UUID, fresh []uuid.UUID, by string) {
	if s.alerts == nil {
		return
	}
	reach := make([]uuid.UUID, 0, len(fresh))
	for _, id := range fresh {
		ok, _ := s.audience.IsContact(ctx, actor, id)
		if !ok && live.ChatID != nil {
			ok, _ = s.audience.InChat(ctx, *live.ChatID, id)
		}
		if ok {
			reach = append(reach, id)
		}
	}
	if len(reach) > 0 {
		s.alerts.Alert(ctx, reach, AlertInvite, live, actor, by)
	}
}

// StartedSince says whether this host had another live in the same place after
// `since`.
func (r *Repo) StartedSince(ctx context.Context, live Live, since time.Time) (bool, error) {
	var again bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM lives
			WHERE host_id = $1 AND id <> $2 AND started_at > $3
			  AND chat_id IS NOT DISTINCT FROM $4 AND channel_id IS NOT DISTINCT FROM $5
		)
	`, live.HostID, live.ID, since, live.ChatID, live.ChannelID).Scan(&again)
	return again, err
}
