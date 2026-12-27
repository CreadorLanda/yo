package shared

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// Chats is what the messages module knows.
type Chats interface {
	// MayWrite is nil when somebody may write in the chat now and what they write
	// is sealed for it, by the rules of messages. If not, it is one of the errors
	// of this package.
	MayWrite(ctx context.Context, chat, sender uuid.UUID, sealed string) error
	Members(ctx context.Context, chat uuid.UUID) ([]uuid.UUID, error)
}

// Live reaches people's open apps.
type Live interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
}

// Counter counts what was done in a while, and forgets by itself.
type Counter interface {
	Count(ctx context.Context, mark string, while time.Duration) (int64, error)
}

type Service struct {
	repo    *Repository
	chats   Chats
	live    Live
	counter Counter
}

func NewService(repo *Repository, chats Chats, live Live, counter Counter) *Service {
	return &Service{repo: repo, chats: chats, live: live, counter: counter}
}

// Add writes an entry for everybody in the chat, and tells the phones that are
// open, the other ones of whoever wrote it too.
func (s *Service) Add(ctx context.Context, chat, sender uuid.UUID, body string) (Entry, error) {
	if len(body) > maxBody {
		return Entry{}, ErrTooBig
	}
	if err := s.chats.MayWrite(ctx, chat, sender, body); err != nil {
		return Entry{}, err
	}
	// Without a counter it goes through: losing Redis does not stop a chat.
	if n, err := s.counter.Count(ctx, "shared:"+chat.String()+":"+sender.String(), time.Minute); err == nil && n > perMinute {
		return Entry{}, ErrLimited
	}
	e, err := s.repo.Add(ctx, chat, sender, body)
	if err != nil {
		return Entry{}, err
	}
	// Whoever does not hear it asks for it later.
	if ids, err := s.chats.Members(ctx, chat); err == nil {
		s.live.PublishJSON(ids, "chat.shared", chat.String(), e)
	}
	return e, nil
}

// After is what came after an entry that somebody has.
func (s *Service) After(ctx context.Context, chat, user uuid.UUID, after int64, limit int) (Part, error) {
	if limit <= 0 || limit > maxPage {
		limit = maxPage
	}
	return s.repo.After(ctx, chat, user, max(after, 0), limit)
}
