package messages

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// offlineGrace is how long a person has to stay without any open socket
// before they count as gone. The app opens one socket per screen, and moving
// between screens closes one a moment before the next opens; announcing
// "offline" for that gap would make everyone flicker.
const offlineGrace = 8 * time.Second

// presenceFacts is what decides whether one person may see another's
// presence: their own setting, and whether they are in ghost mode.
type presenceFacts struct {
	LastSeenAt *time.Time
	Visibility string // everyone | contacts | nobody
	Ghost      bool
}

// canSeePresence applies the bargain every messenger strikes: you see
// someone's online state and last seen only if you show yours, and a person
// who hides it, or is in ghost mode, shows nothing to anyone. Called for two
// people who share a conversation, so "contacts" is satisfied.
func canSeePresence(viewer, subject presenceFacts) bool {
	return viewer.Visibility != "nobody" && !viewer.Ghost &&
		subject.Visibility != "nobody" && !subject.Ghost
}

// PresenceEvent is what the contacts of someone who connected or left are told.
type PresenceEvent struct {
	UserID     uuid.UUID  `json:"user_id"`
	Online     bool       `json:"online"`
	LastSeenAt *time.Time `json:"last_seen_at,omitempty"`
}

// HandlePresence is the hub's hook. Going online is told straight away;
// going offline waits out offlineGrace and is dropped if the person came
// back. The time they left is recorded either way.
func (s *Service) HandlePresence(userID uuid.UUID, online bool) {
	if online {
		s.announcePresence(userID, true, nil)
		return
	}
	time.AfterFunc(offlineGrace, func() {
		if s.hub != nil && s.hub.Online(userID) {
			return
		}
		now := time.Now().UTC()
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := s.repo.TouchLastSeen(ctx, userID, now); err != nil {
			return
		}
		s.announcePresence(userID, false, &now)
	})
}

func (s *Service) announcePresence(userID uuid.UUID, online bool, at *time.Time) {
	if s.hub == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	peers, err := s.repo.DirectPeerIDs(ctx, userID)
	if err != nil || len(peers) == 0 {
		return
	}
	facts, err := s.repo.PresenceFacts(ctx, append(peers, userID))
	if err != nil {
		return
	}
	subject, ok := facts[userID]
	if !ok {
		return
	}
	var to []uuid.UUID
	for _, p := range peers {
		if f, ok := facts[p]; ok && canSeePresence(f, subject) && s.hub.Online(p) {
			to = append(to, p)
		}
	}
	if len(to) == 0 {
		return
	}
	s.hub.PublishJSON(to, "presence", "", PresenceEvent{UserID: userID, Online: online, LastSeenAt: at})
}

// fillPresence adds, to each direct chat the viewer may see it for, whether
// the other person is online and when they were last seen.
func (s *Service) fillPresence(ctx context.Context, viewerID uuid.UUID, chats []Chat) {
	var peers []uuid.UUID
	for _, c := range chats {
		if c.Type == ChatDirect && c.PeerUserID != nil && !c.IsSelf {
			peers = append(peers, *c.PeerUserID)
		}
	}
	if len(peers) == 0 {
		return
	}
	facts, err := s.repo.PresenceFacts(ctx, append(peers, viewerID))
	if err != nil {
		return
	}
	me, ok := facts[viewerID]
	if !ok {
		return
	}
	for i := range chats {
		c := &chats[i]
		if c.Type != ChatDirect || c.PeerUserID == nil || c.IsSelf {
			continue
		}
		f, ok := facts[*c.PeerUserID]
		if !ok || !canSeePresence(me, f) {
			continue
		}
		online := s.hub != nil && s.hub.Online(*c.PeerUserID)
		c.PeerOnline = &online
		if !online {
			c.PeerLastSeenAt = f.LastSeenAt
		}
	}
}
