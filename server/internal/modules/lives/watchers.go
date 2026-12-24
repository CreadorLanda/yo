package lives

import (
	"context"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

// Watcher is a face at the top of the live.
type Watcher struct {
	UserID    uuid.UUID `json:"user_id"`
	Name      string    `json:"name"`
	AvatarURL string    `json:"avatar_url,omitempty"`
}

// maxWatchers is how many faces the screen has room for.
const maxWatchers = 3

// seesWatchers says who is told who is watching, by name. In a group everyone
// knows everyone. Elsewhere the audience are strangers to each other, so only
// the people running the live are told; the rest see how many.
func seesWatchers(live Live, moderator bool) bool {
	return live.ChatID != nil && live.Audience == AudiencePlace || moderator
}

// arrived tells the room someone came in. `first` is false when they are only
// coming back, which is a face again and not news.
func (s *Service) arrived(ctx context.Context, live Live, userID uuid.UUID, first bool) {
	if s.announce == nil {
		return
	}
	who, err := s.watcherReaders(ctx, live)
	if err != nil {
		return
	}
	w, err := s.repo.Watcher(ctx, userID)
	if err != nil {
		return
	}
	s.announce.Notify(ctx, without(who, userID), "live.joined", live.ID, map[string]any{"viewer": w, "first": first})
}

// left takes the face away.
func (s *Service) left(ctx context.Context, live Live, userID uuid.UUID) {
	if s.announce == nil {
		return
	}
	who, err := s.watcherReaders(ctx, live)
	if err != nil {
		return
	}
	s.announce.Notify(ctx, without(who, userID), "live.left", live.ID, map[string]any{"user_id": userID})
}

func (s *Service) watcherReaders(ctx context.Context, live Live) ([]uuid.UUID, error) {
	if seesWatchers(live, false) {
		return s.roomUsers(ctx, live)
	}
	hosts, err := s.hostIDs(ctx, live)
	if err != nil {
		return nil, err
	}
	mods, err := s.repo.ModeratorIDs(ctx, live.ID)
	if err != nil {
		return nil, err
	}
	return union(hosts, mods), nil
}

// Watcher is one person as the top of the live shows them.
func (r *Repo) Watcher(ctx context.Context, userID uuid.UUID) (Watcher, error) {
	w := Watcher{UserID: userID}
	err := r.db.QueryRow(ctx, `
		SELECT COALESCE(u.display_name, ''), `+contacts.PublicAvatar("u")+` FROM users u WHERE u.id = $1
	`, userID).Scan(&w.Name, &w.AvatarURL)
	return w, err
}

// Watchers is the last people to come in who are still there.
func (r *Repo) Watchers(ctx context.Context, liveID uuid.UUID, limit int) ([]Watcher, error) {
	rows, err := r.db.Query(ctx, `
		SELECT v.user_id, COALESCE(u.display_name, ''), `+contacts.PublicAvatar("u")+`
		FROM live_viewers v JOIN users u ON u.id = v.user_id
		WHERE v.live_id = $1 AND v.left_at IS NULL
		ORDER BY v.joined_at DESC LIMIT $2
	`, liveID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Watcher{}
	for rows.Next() {
		var w Watcher
		if err := rows.Scan(&w.UserID, &w.Name, &w.AvatarURL); err != nil {
			return nil, err
		}
		out = append(out, w)
	}
	return out, rows.Err()
}

// Arrival is what coming in means: how many are watching, and whether this
// person was already there.
type Arrival struct {
	Viewers int
	// First is their first time in this live, Back a return after leaving.
	First, Back bool
}
