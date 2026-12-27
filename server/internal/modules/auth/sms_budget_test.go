package auth

import (
	"context"
	"errors"
	"os"
	"strconv"
	"testing"

	"github.com/redis/go-redis/v9"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

func budgetService(t *testing.T) (*Service, *redis.Client) {
	t.Helper()
	url := os.Getenv("TEST_REDIS_URL")
	if url == "" {
		url = os.Getenv("REDIS_URL")
	}
	if url == "" {
		t.Skip("TEST_REDIS_URL or REDIS_URL not set — skipping Redis integration test")
	}
	opt, err := redis.ParseURL(url)
	if err != nil {
		t.Fatal(err)
	}
	client := redis.NewClient(opt)
	t.Cleanup(func() { client.Close() })
	client.FlushDB(context.Background())
	return &Service{rdb: client, cfg: config.JWTConfig{OTPPepper: "p"}, allowDevCodes: func() bool { return true }}, client
}

// One address walking many numbers passes every per-number limit; only the
// global budget stops it.
func TestSMSBudgetStopsAScriptWalkingManyNumbers(t *testing.T) {
	s, _ := budgetService(t)
	s.WithSMSBudget(3)
	ctx := context.Background()
	for i := 0; i < 3; i++ {
		if _, err := s.Start(ctx, "+5511999000"+strconv.Itoa(100+i)); err != nil {
			t.Fatalf("code %d: %v", i, err)
		}
	}
	if _, err := s.Start(ctx, "+5511999000200"); !errors.Is(err, ErrRateLimited) {
		t.Fatalf("over budget: %v, want ErrRateLimited", err)
	}
}

func TestSMSBudgetRaisesItsAlertOncePerHour(t *testing.T) {
	s, client := budgetService(t)
	s.WithSMSBudget(5)
	ctx := context.Background()
	// Exhaust the wallet with new numbers.
	for i := 0; i < 5; i++ {
		if _, err := s.Start(ctx, "+5511999003"+strconv.Itoa(100+i)); err != nil {
			t.Fatalf("code %d: %v", i, err)
		}
	}
	if _, err := s.Start(ctx, "+5511999003200"); !errors.Is(err, ErrRateLimited) {
		t.Fatalf("new number over budget: %v, want ErrRateLimited", err)
	}
	// The trip raised its alert once for the hour.
	if n, _ := client.Keys(ctx, "rl:auth:sms-alert-trip:*").Result(); len(n) != 1 {
		t.Fatalf("trip alert keys: %v", n)
	}
}

func TestSMSBudgetZeroMeansNoCap(t *testing.T) {
	s, _ := budgetService(t)
	s.WithSMSBudget(0)
	for i := 0; i < 20; i++ {
		if _, err := s.Start(context.Background(), "+5511999001"+strconv.Itoa(100+i)); err != nil {
			t.Fatalf("code %d: %v", i, err)
		}
	}
}

func TestOnePhoneIsCappedPerHourNotJustPerMinute(t *testing.T) {
	s, client := budgetService(t)
	ctx := context.Background()
	phone := "+5511999002001"
	var last error
	for i := 0; i < 12; i++ {
		// Clear the per-minute bucket as a minute passing would, so only the hourly cap is in play.
		client.Del(ctx, "rl:auth:start:"+sha256Hex(phone))
		_, last = s.Start(ctx, phone)
		if last != nil {
			if i < 10 {
				t.Fatalf("refused too early at %d: %v", i, last)
			}
			break
		}
	}
	if !errors.Is(last, ErrRateLimited) {
		t.Fatalf("an eleventh code in the hour: %v, want ErrRateLimited", last)
	}
}
