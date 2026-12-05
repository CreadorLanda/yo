package messages

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
)

type nicknameNoticeCounterStub struct {
	count  int64
	key    string
	window time.Duration
	err    error
}

func (c *nicknameNoticeCounterStub) IncrementWithExpiry(_ context.Context, key string, window time.Duration) (int64, error) {
	c.key = key
	c.window = window
	c.count++
	return c.count, c.err
}

func TestNicknameNoticeRateLimiterAllowsFiveNoticesThenRejects(t *testing.T) {
	counter := &nicknameNoticeCounterStub{}
	limiter := NewNicknameNoticeRateLimiter(counter)
	userID := uuid.New()

	for i := 0; i < nicknameNoticeRateLimit; i++ {
		if err := limiter.Allow(context.Background(), userID); err != nil {
			t.Fatalf("notice %d: %v", i+1, err)
		}
	}
	if err := limiter.Allow(context.Background(), userID); !errors.Is(err, ErrNicknameNoticeRateLimited) {
		t.Fatalf("sixth notice = %v, want rate limit", err)
	}
	if counter.key != "rl:messages:nickname-notice:"+userID.String() {
		t.Fatalf("rate-limit key = %q", counter.key)
	}
	if counter.window != time.Minute {
		t.Fatalf("rate-limit window = %s, want 1m", counter.window)
	}
}

func TestNicknameNoticeRateLimiterPropagatesCounterFailures(t *testing.T) {
	want := errors.New("redis unavailable")
	limiter := NewNicknameNoticeRateLimiter(&nicknameNoticeCounterStub{err: want})
	if err := limiter.Allow(context.Background(), uuid.New()); !errors.Is(err, want) {
		t.Fatalf("counter error = %v, want wrapped %v", err, want)
	}
}
