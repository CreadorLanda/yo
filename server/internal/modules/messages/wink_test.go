package messages

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/media"
	"github.com/google/uuid"
)

// sizedMedia lets the sender read every file and reports one size for all.
type sizedMedia struct {
	size int64
	err  error
}

func (sizedMedia) CanRead(context.Context, uuid.UUID, uuid.UUID) (bool, error) { return true, nil }

func (m sizedMedia) SizeOf(context.Context, uuid.UUID) (int64, error) { return m.size, m.err }

func TestWinkRateLimiterHasItsOwnKeysAndLimits(t *testing.T) {
	counter := newMemoryCounter()
	limiter := NewWinkRateLimiter(counter)
	chatID, sender := uuid.New(), uuid.New()
	burst := "rl:messages:wink:burst:" + chatID.String() + ":" + sender.String()
	hour := "rl:messages:wink:hour:" + chatID.String() + ":" + sender.String()

	if err := limiter.Allow(context.Background(), chatID, sender); err != nil {
		t.Fatalf("first wink: %v", err)
	}
	if err := limiter.Allow(context.Background(), chatID, sender); !errors.Is(err, ErrWinkRateLimited) {
		t.Fatalf("second wink inside the cooldown = %v, want ErrWinkRateLimited", err)
	}
	if counter.windows[burst] != WinkCooldown || counter.windows[hour] != time.Hour {
		t.Fatalf("windows = %v", counter.windows)
	}
	for i := 1; i < WinkHourlyLimit; i++ {
		delete(counter.counts, burst)
		if err := limiter.Allow(context.Background(), chatID, sender); err != nil {
			t.Fatalf("wink %d: %v", i+1, err)
		}
	}
	delete(counter.counts, burst)
	if err := limiter.Allow(context.Background(), chatID, sender); !errors.Is(err, ErrWinkRateLimited) {
		t.Fatalf("wink over the hourly cap = %v, want ErrWinkRateLimited", err)
	}
	// Winks and nudges count apart: a wink does not use up a nudge.
	if err := NewNudgeRateLimiter(counter).Allow(context.Background(), chatID, sender); err != nil {
		t.Fatalf("nudge after winks: %v", err)
	}
}

func TestEffectMediaRules(t *testing.T) {
	ctx := context.Background()
	one := []uuid.UUID{uuid.New()}

	svc := &Service{media: sizedMedia{size: 900 << 10}}
	if err := svc.checkEffectMedia(ctx, MsgWink, nil); err != nil {
		t.Fatalf("built-in wink: %v", err)
	}
	if err := svc.checkEffectMedia(ctx, MsgWink, one); err != nil {
		t.Fatalf("wink with a small file: %v", err)
	}
	if err := svc.checkEffectMedia(ctx, MsgWink, []uuid.UUID{uuid.New(), uuid.New()}); !errors.Is(err, ErrInvalidMediaReference) {
		t.Fatalf("wink with two files = %v, want ErrInvalidMediaReference", err)
	}
	if err := svc.checkEffectMedia(ctx, MsgNudge, one); !errors.Is(err, ErrInvalidMediaReference) {
		t.Fatalf("nudge with a file = %v, want ErrInvalidMediaReference", err)
	}
	// Other messages are not this rule's business.
	if err := svc.checkEffectMedia(ctx, MsgImage, []uuid.UUID{uuid.New(), uuid.New()}); err != nil {
		t.Fatalf("image: %v", err)
	}

	big := &Service{media: sizedMedia{size: WinkMediaMaxBytes + 1}}
	if err := big.checkEffectMedia(ctx, MsgWink, one); !errors.Is(err, ErrWinkTooLarge) {
		t.Fatalf("wink over the size limit = %v, want ErrWinkTooLarge", err)
	}
	exact := &Service{media: sizedMedia{size: WinkMediaMaxBytes}}
	if err := exact.checkEffectMedia(ctx, MsgWink, one); err != nil {
		t.Fatalf("wink at the size limit: %v", err)
	}
	missing := &Service{media: sizedMedia{err: media.ErrNotFound}}
	if err := missing.checkEffectMedia(ctx, MsgWink, one); !errors.Is(err, media.ErrNotFound) {
		t.Fatalf("wink with a missing file = %v, want the lookup error", err)
	}
	// Without a sizer the count still holds and the size is not checked.
	unsized := &Service{media: mediaAccessStub{allowed: true}}
	if err := unsized.checkEffectMedia(ctx, MsgWink, one); err != nil {
		t.Fatalf("wink without a sizer: %v", err)
	}
}

// TestSendCustomWink runs a wink with a file through the whole send path:
// the file is granted to the chat, and the cooldown holds for every wink.
func TestSendCustomWink(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool).WithWinkRateLimiter(NewWinkRateLimiter(newMemoryCounter()))

	alice := createTestUser(t, pool, "wink_a_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "wink_b_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}
	mediaRow, err := media.NewRepository(pool).Insert(ctx, alice, media.KindImage,
		"application/octet-stream", 2048, alice.String()+"/"+uuid.NewString(), "", nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	svc.WithMediaAccess(sizedMedia{size: 2048})

	msg, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content:     testDirectEnvelope(`{"kind":"wink","custom":{}}`),
		MessageType: MsgWink,
		MediaIDs:    []uuid.UUID{mediaRow.ID},
	})
	if err != nil || msg.MessageType != MsgWink {
		t.Fatalf("SendMessage(custom wink): message=%+v err=%v", msg, err)
	}
	var grants int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM chat_media_access WHERE message_id = $1 AND media_id = $2`, msg.ID, mediaRow.ID).Scan(&grants); err != nil {
		t.Fatal(err)
	}
	if grants != 1 {
		t.Fatalf("grants = %d, want 1", grants)
	}

	_, err = svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content:     testDirectEnvelope(`{"kind":"wink","wink":"kiss"}`),
		MessageType: MsgWink,
	})
	if !errors.Is(err, ErrWinkRateLimited) {
		t.Fatalf("second wink inside the cooldown = %v, want ErrWinkRateLimited", err)
	}
	// The other person has a cooldown of their own.
	if _, err := svc.SendMessage(ctx, chat.ID, bob, SendMessageRequest{
		Content:     testDirectEnvelope(`{"kind":"wink","wink":"wave"}`),
		MessageType: MsgWink,
	}); err != nil {
		t.Fatalf("wink back: %v", err)
	}
}
