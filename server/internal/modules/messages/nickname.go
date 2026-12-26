package messages

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

const (
	nicknameNoticeRateLimit = 5
	nicknameNoticeWindow    = time.Minute
)

var ErrNicknameNoticeRateLimited = errors.New("nickname_notice_rate_limited")

// NicknameNoticeCounter atomically increments a key and gives it a TTL.
type NicknameNoticeCounter interface {
	IncrementWithExpiry(ctx context.Context, key string, window time.Duration) (int64, error)
}

// NicknameNoticeRateLimiter prevents repeated nickname changes from spamming
// the other participant with push notifications.
type NicknameNoticeRateLimiter interface {
	Allow(ctx context.Context, userID uuid.UUID) error
}

type nicknameNoticeRateLimiter struct {
	counter NicknameNoticeCounter
}

func NewNicknameNoticeRateLimiter(counter NicknameNoticeCounter) NicknameNoticeRateLimiter {
	return nicknameNoticeRateLimiter{counter: counter}
}

func (l nicknameNoticeRateLimiter) Allow(ctx context.Context, userID uuid.UUID) error {
	count, err := l.counter.IncrementWithExpiry(
		ctx,
		"rl:messages:nickname-notice:"+userID.String(),
		nicknameNoticeWindow,
	)
	if err != nil {
		return fmt.Errorf("rate limit nickname notices: %w", err)
	}
	if count > nicknameNoticeRateLimit {
		return ErrNicknameNoticeRateLimited
	}
	return nil
}

// NotifyNicknameChanged writes a notice without storing the nickname itself.
// Nicknames belong to one device, so the other participant only learns that
// a local label was changed; their username and profile remain untouched.
func (s *Service) NotifyNicknameChanged(ctx context.Context, chatID, userID uuid.UUID) error {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return err
	}
	chat, err := s.repo.ChatForUser(ctx, chatID, userID)
	if err != nil {
		return err
	}
	if chat.Type != ChatDirect {
		return ErrInvalidMessageType
	}
	if s.nicknameNoticeRateLimit != nil {
		if err := s.nicknameNoticeRateLimit.Allow(ctx, userID); err != nil {
			return err
		}
	}

	notice := "nickname:" + userID.String()
	id, err := s.repo.InsertMessage(ctx, chatID, userID, notice, MsgSystem, nil, nil, Origin{}, nil)
	if err != nil {
		return err
	}
	ctx = context.WithoutCancel(ctx) // stored: everyone has to hear of it
	msg, err := s.getMessage(ctx, chatID, id)
	if err != nil {
		return err
	}
	// No push: the stored text is a marker the app renders, not a sentence,
	// and like the disappearing-timer notice it is not worth waking a phone.
	s.broadcast(ctx, chatID, "message.new", msg)
	return nil
}
