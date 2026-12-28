package notifications

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
)

func TestAPauseSilencesAllButSecurity(t *testing.T) {
	until := time.Now().Add(time.Hour)
	all := Prefs{Messages: true, Groups: true, Calls: true, Stories: true, Lives: true, Channels: true, Games: true}
	paused := all
	paused.PausedUntil = &until
	for _, category := range []string{"messages", "groups", "calls", "stories", "lives", "games", "channels"} {
		if !wants(all, category) {
			t.Errorf("%s does not go out without a pause", category)
		}
		if wants(paused, category) {
			t.Errorf("%s goes out during a pause", category)
		}
	}
	if !wants(paused, "security") {
		t.Error("a security notice is held back by a pause")
	}
}

func TestPauseIsSetEndedAndRunsOut(t *testing.T) {
	ctx := context.Background()
	pool := devicesDB(t)
	repo := NewRepository(pool)
	svc := NewService(repo, nil)
	user := mkDeviceUser(t, pool)
	pause := func(n int) (Prefs, error) { return svc.PatchPrefs(ctx, user, PatchPrefsRequest{PauseSeconds: &n}) }

	p, err := pause(3600)
	if err != nil || p.PausedUntil == nil {
		t.Fatalf("pause: %+v, %v", p, err)
	}
	if left := time.Until(*p.PausedUntil); left < 59*time.Minute || left > 61*time.Minute {
		t.Fatalf("an hour's pause ends in %s", left)
	}

	// Changing a switch meanwhile keeps the pause, and the pause the switches.
	off := false
	p, err = svc.PatchPrefs(ctx, user, PatchPrefsRequest{Groups: &off})
	if err != nil || p.PausedUntil == nil || p.Groups {
		t.Fatalf("switch during a pause: %+v, %v", p, err)
	}

	for _, bad := range []int{-1, maxPauseSeconds + 1} {
		if _, err := pause(bad); !errors.Is(err, ErrInvalidPause) {
			t.Fatalf("pause of %d s: %v, want ErrInvalidPause", bad, err)
		}
	}

	// It ends by itself, with nothing running for it.
	if _, err := pool.Exec(ctx, `UPDATE notification_prefs SET paused_until = NOW() - INTERVAL '1 second' WHERE user_id = $1`, user); err != nil {
		t.Fatal(err)
	}
	if p, err = svc.GetPrefs(ctx, user); err != nil || p.PausedUntil != nil {
		t.Fatalf("after it ran out: %+v, %v", p, err)
	}

	if _, err := pause(3600); err != nil {
		t.Fatal(err)
	}
	if p, err = pause(0); err != nil || p.PausedUntil != nil || p.Groups || !p.Messages {
		t.Fatalf("ended by hand: %+v, %v", p, err)
	}
}

func TestPausedPushesAreNotQueued(t *testing.T) {
	url := os.Getenv("TEST_REDIS_URL")
	if url == "" {
		t.Skip("TEST_REDIS_URL not set — skipping integration test")
	}
	opt, err := redis.ParseURL(url)
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	rdb := redis.NewClient(opt)
	defer rdb.Close()
	pool := devicesDB(t)
	repo := NewRepository(pool)
	svc := NewService(repo, rdb).WithVoip(true)
	user, device := mkDeviceUser(t, pool), uuid.New()
	if _, err := repo.UpsertDevice(ctx, user, device, PlatformIOS, "ios-"+uuid.NewString(), "pt"); err != nil {
		t.Fatal(err)
	}
	if err := repo.SetVoipToken(ctx, user, device, uuid.NewString()); err != nil {
		t.Fatal(err)
	}
	queued := func(category string) int64 {
		t.Helper()
		before := rdb.LLen(ctx, pushQueueKey).Val()
		if err := svc.NotifyUser(ctx, user, category, "a", "b", nil); err != nil {
			t.Fatal(err)
		}
		return rdb.LLen(ctx, pushQueueKey).Val() - before
	}

	if queued("messages") != 1 || !svc.HasVoipDevice(ctx, user) {
		t.Fatal("without a pause a message is queued and the iPhone rings through CallKit")
	}
	n := 600
	if _, err := svc.PatchPrefs(ctx, user, PatchPrefsRequest{PauseSeconds: &n}); err != nil {
		t.Fatal(err)
	}
	if queued("messages") != 0 || queued("calls") != 0 || svc.HasVoipDevice(ctx, user) {
		t.Fatal("a paused account still gets pushes, or is still expected to ring through CallKit")
	}
	if queued("security") != 1 {
		t.Fatal("a security notice was not queued during a pause")
	}
}
