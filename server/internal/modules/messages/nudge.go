package messages

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

// A nudge shakes the other person's screen and plays a sound (#126). The
// whole charm is that it is slightly rude, so the rules around it are what
// keep it a joke between two people rather than a way to harass someone:
//
//   - Direct conversations only. Shaking every phone in a group of two hundred
//     is not a nudge, it is an alarm.
//   - Not before the other person has accepted the conversation. A stranger's
//     first contact cannot be a buzzing phone.
//   - One every NudgeCooldown in a conversation, and at most NudgeHourlyLimit
//     an hour. The client greys the button out for the cooldown too, but the
//     server is the one that has to mean it.
//
// Someone who does not want them at all turns nudges off for the chat in its
// privacy settings, like any other message type.
const (
	NudgeCooldown    = 15 * time.Second
	NudgeHourlyLimit = 12
	nudgeHourWindow  = time.Hour
)

var (
	ErrNudgeRateLimited = errors.New("nudge_rate_limited")
	ErrNudgeNotAllowed  = errors.New("nudge_not_allowed")
)

// NudgeCounter atomically increments a key and gives it a TTL. The Redis
// counter that throttles nickname notices satisfies it as it is.
type NudgeCounter interface {
	IncrementWithExpiry(ctx context.Context, key string, window time.Duration) (int64, error)
}

// NudgeRateLimiter decides whether one more nudge may go into a conversation.
type NudgeRateLimiter interface {
	Allow(ctx context.Context, chatID, senderID uuid.UUID) error
}

// effectRateLimiter is the cooldown-and-hour rule shared by nudges and winks:
// one every `cooldown` in a conversation, and at most `hourly` an hour, per
// conversation and sender.
type effectRateLimiter struct {
	counter  NudgeCounter
	name     string
	cooldown time.Duration
	hourly   int64
	limited  error
}

func NewNudgeRateLimiter(counter NudgeCounter) NudgeRateLimiter {
	return effectRateLimiter{
		counter: counter, name: "nudge", cooldown: NudgeCooldown,
		hourly: NudgeHourlyLimit, limited: ErrNudgeRateLimited,
	}
}

func (l effectRateLimiter) Allow(ctx context.Context, chatID, senderID uuid.UUID) error {
	scope := chatID.String() + ":" + senderID.String()
	// The cooldown first, so a tap that comes too soon does not also eat
	// into the hour.
	burst, err := l.counter.IncrementWithExpiry(ctx, "rl:messages:"+l.name+":burst:"+scope, l.cooldown)
	if err != nil {
		return fmt.Errorf("rate limit %ss: %w", l.name, err)
	}
	if burst > 1 {
		return l.limited
	}
	hour, err := l.counter.IncrementWithExpiry(ctx, "rl:messages:"+l.name+":hour:"+scope, nudgeHourWindow)
	if err != nil {
		return fmt.Errorf("rate limit %ss: %w", l.name, err)
	}
	if hour > l.hourly {
		return l.limited
	}
	return nil
}

// allowNudge applies the rules above to a send that has passed every other
// check.
func (s *Service) allowNudge(ctx context.Context, chat *Chat, status ChatStatus, senderID uuid.UUID) error {
	if chat == nil || chat.Type != ChatDirect || chat.IsSelf || status != ChatStatusActive {
		return ErrNudgeNotAllowed
	}
	if s.nudgeRateLimit == nil {
		return nil
	}
	return s.nudgeRateLimit.Allow(ctx, chat.ID, senderID)
}
