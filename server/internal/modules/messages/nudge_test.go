package messages

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
)

// memoryCounter keeps one count per key and ignores windows: enough to test
// what the limiter does with the numbers it gets back.
type memoryCounter struct {
	counts  map[string]int64
	windows map[string]time.Duration
	err     error
}

func newMemoryCounter() *memoryCounter {
	return &memoryCounter{counts: map[string]int64{}, windows: map[string]time.Duration{}}
}

func (c *memoryCounter) IncrementWithExpiry(_ context.Context, key string, window time.Duration) (int64, error) {
	if c.err != nil {
		return 0, c.err
	}
	c.counts[key]++
	c.windows[key] = window
	return c.counts[key], nil
}

func TestNudgeRateLimiterOnePerCooldown(t *testing.T) {
	counter := newMemoryCounter()
	limiter := NewNudgeRateLimiter(counter)
	chatID, sender := uuid.New(), uuid.New()

	if err := limiter.Allow(context.Background(), chatID, sender); err != nil {
		t.Fatalf("first nudge: %v", err)
	}
	if err := limiter.Allow(context.Background(), chatID, sender); !errors.Is(err, ErrNudgeRateLimited) {
		t.Fatalf("second nudge inside the cooldown = %v, want rate limit", err)
	}
	// Another conversation, and the other person, have allowances of their own.
	if err := limiter.Allow(context.Background(), uuid.New(), sender); err != nil {
		t.Fatalf("nudge in another chat: %v", err)
	}
	if err := limiter.Allow(context.Background(), chatID, uuid.New()); err != nil {
		t.Fatalf("nudge back from the other person: %v", err)
	}

	burst := "rl:messages:nudge:burst:" + chatID.String() + ":" + sender.String()
	hour := "rl:messages:nudge:hour:" + chatID.String() + ":" + sender.String()
	if counter.windows[burst] != NudgeCooldown || counter.windows[hour] != time.Hour {
		t.Fatalf("windows = %v", counter.windows)
	}
	// The refused tap did not count against the hour.
	if counter.counts[hour] != 1 {
		t.Fatalf("hourly count = %d, want 1", counter.counts[hour])
	}
}

func TestNudgeRateLimiterHourlyCap(t *testing.T) {
	counter := newMemoryCounter()
	limiter := NewNudgeRateLimiter(counter)
	chatID, sender := uuid.New(), uuid.New()
	burst := "rl:messages:nudge:burst:" + chatID.String() + ":" + sender.String()

	for i := 0; i < NudgeHourlyLimit; i++ {
		delete(counter.counts, burst) // the cooldown has passed
		if err := limiter.Allow(context.Background(), chatID, sender); err != nil {
			t.Fatalf("nudge %d: %v", i+1, err)
		}
	}
	delete(counter.counts, burst)
	if err := limiter.Allow(context.Background(), chatID, sender); !errors.Is(err, ErrNudgeRateLimited) {
		t.Fatalf("nudge over the hourly cap = %v, want rate limit", err)
	}
}

func TestNudgeRateLimiterPropagatesCounterFailures(t *testing.T) {
	want := errors.New("redis unavailable")
	counter := newMemoryCounter()
	counter.err = want
	if err := NewNudgeRateLimiter(counter).Allow(context.Background(), uuid.New(), uuid.New()); !errors.Is(err, want) {
		t.Fatalf("counter error = %v, want wrapped %v", err, want)
	}
}

func TestAllowNudgeOnlyInAcceptedDirectChats(t *testing.T) {
	svc := &Service{}
	sender := uuid.New()
	cases := []struct {
		name   string
		chat   *Chat
		status ChatStatus
		ok     bool
	}{
		{"accepted direct chat", &Chat{ID: uuid.New(), Type: ChatDirect}, ChatStatusActive, true},
		{"message request", &Chat{ID: uuid.New(), Type: ChatDirect}, ChatStatusPending, false},
		{"group", &Chat{ID: uuid.New(), Type: ChatGroup}, ChatStatusActive, false},
		{"notes to self", &Chat{ID: uuid.New(), Type: ChatDirect, IsSelf: true}, ChatStatusActive, false},
		{"no chat", nil, ChatStatusActive, false},
	}
	for _, tc := range cases {
		err := svc.allowNudge(context.Background(), tc.chat, tc.status, sender)
		if tc.ok && err != nil {
			t.Errorf("%s: %v", tc.name, err)
		}
		if !tc.ok && !errors.Is(err, ErrNudgeNotAllowed) {
			t.Errorf("%s: err = %v, want ErrNudgeNotAllowed", tc.name, err)
		}
	}
}

// TestSendNudgeAndWink runs the whole send path against Postgres: the new
// types pass the schema, a message request cannot be a nudge, and the
// cooldown holds.
func TestSendNudgeAndWink(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool).WithNudgeRateLimiter(NewNudgeRateLimiter(newMemoryCounter()))

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}

	nudge := SendMessageRequest{Content: testDirectEnvelope(`{"kind":"nudge"}`), MessageType: MsgNudge}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, nudge); !errors.Is(err, ErrNudgeNotAllowed) {
		t.Fatalf("nudge before the chat is accepted = %v, want ErrNudgeNotAllowed", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	msg, err := svc.SendMessage(ctx, chat.ID, alice, nudge)
	if err != nil || msg.MessageType != MsgNudge {
		t.Fatalf("SendMessage(nudge): message=%+v err=%v", msg, err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, nudge); !errors.Is(err, ErrNudgeRateLimited) {
		t.Fatalf("second nudge = %v, want ErrNudgeRateLimited", err)
	}

	wink, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content:     testDirectEnvelope(`{"kind":"wink","wink":"kiss"}`),
		MessageType: MsgWink,
	})
	if err != nil || wink.MessageType != MsgWink {
		t.Fatalf("SendMessage(wink): message=%+v err=%v", wink, err)
	}
}
