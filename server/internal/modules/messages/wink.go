package messages

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

// Winks (#126) and the winks people make themselves (#680).
//
// A wink is a short animation that plays over the other person's
// conversation. The six built-in ones are a word in the encrypted body; a
// wink someone made from a photo, a GIF or a video also carries one encrypted
// file, referenced like any media. The server cannot see which is which, so
// the rules here hold for both:
//
//   - One every WinkCooldown in a conversation, and at most WinkHourlyLimit an
//     hour, per sender. A wink takes over the other person's screen for a
//     couple of seconds; a stream of them is not fun, it is noise.
//   - At most one file, of at most WinkMediaMaxBytes. The app makes winks far
//     smaller than that; this is the line for a client that does not.
//
// Someone who does not want winks at all turns them off for the chat in its
// privacy settings, like any other message type, and anyone can stop them
// playing by themselves in Settings > Appearance.
const (
	WinkCooldown      = 3 * time.Second
	WinkHourlyLimit   = 30
	WinkMediaMaxBytes = 3 << 20
	winkMaxMedia      = 1
)

var (
	ErrWinkRateLimited = errors.New("wink_rate_limited")
	ErrWinkTooLarge    = errors.New("wink_too_large")
)

// MediaSizer tells the stored size of a media object. The media service
// satisfies it; a server wired without it does not check a wink's size.
type MediaSizer interface {
	SizeOf(ctx context.Context, mediaID uuid.UUID) (int64, error)
}

func NewWinkRateLimiter(counter NudgeCounter) NudgeRateLimiter {
	return effectRateLimiter{
		counter: counter, name: "wink", cooldown: WinkCooldown,
		hourly: WinkHourlyLimit, limited: ErrWinkRateLimited,
	}
}

// WithWinkRateLimiter wires the cooldown between winks. Without it winks are
// not throttled.
func (s *Service) WithWinkRateLimiter(limiter NudgeRateLimiter) *Service {
	s.winkRateLimit = limiter
	return s
}

// checkEffectMedia is the file rule for nudges and winks, applied after the
// sender's right to every referenced file was checked: a nudge carries none,
// a wink at most one, and not a large one.
func (s *Service) checkEffectMedia(ctx context.Context, msgType MessageType, mediaIDs []uuid.UUID) error {
	switch msgType {
	case MsgNudge, MsgImportRequest:
		if len(mediaIDs) > 0 {
			return ErrInvalidMediaReference
		}
	case MsgWink:
		if len(mediaIDs) > winkMaxMedia {
			return ErrInvalidMediaReference
		}
		sizer, ok := s.media.(MediaSizer)
		if !ok {
			return nil
		}
		for _, id := range mediaIDs {
			size, err := sizer.SizeOf(ctx, id)
			if err != nil {
				return fmt.Errorf("wink media size: %w", err)
			}
			if size > WinkMediaMaxBytes {
				return ErrWinkTooLarge
			}
		}
	}
	return nil
}

// allowWink spends one of the sender's winks in this conversation.
func (s *Service) allowWink(ctx context.Context, chat *Chat, senderID uuid.UUID) error {
	if s.winkRateLimit == nil || chat == nil {
		return nil
	}
	return s.winkRateLimit.Allow(ctx, chat.ID, senderID)
}
