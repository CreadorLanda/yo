package auth

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

type refreshFixture struct {
	t            *testing.T
	pool         *pgxpool.Pool
	svc          *Service
	user, device uuid.UUID
}

func newRefreshFixture(t *testing.T) (*refreshFixture, *Tokens) {
	t.Helper()
	pool := testDB(t)
	repo := NewRepository(pool)
	svc := NewService(repo, nil, config.JWTConfig{
		Secret: "test-secret", AccessTokenTTL: 15 * time.Minute, RefreshTokenTTL: 720 * time.Hour,
	})
	user := createTestUser(t, pool)
	device, err := repo.RegisterDevice(context.Background(), user, "iPhone", "ios", "refresh-"+uuid.NewString(), []byte{})
	if err != nil {
		t.Fatal(err)
	}
	first, err := svc.issueTokens(user, device)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := repo.CreateSession(context.Background(), user, device,
		sha256Bytes(first.AccessToken), sha256Bytes(first.RefreshToken)); err != nil {
		t.Fatal(err)
	}
	return &refreshFixture{t: t, pool: pool, svc: svc, user: user, device: device}, first
}

func (f *refreshFixture) refresh(token string) *Tokens {
	f.t.Helper()
	out, err := f.svc.Refresh(context.Background(), token)
	if err != nil {
		f.t.Fatalf("Refresh: %v", err)
	}
	return out
}

func (f *refreshFixture) refused(what, token string) {
	f.t.Helper()
	if _, err := f.svc.Refresh(context.Background(), token); !errors.Is(err, ErrInvalidRefresh) {
		f.t.Fatalf("%s: err = %v, want ErrInvalidRefresh", what, err)
	}
}

func (f *refreshFixture) connectSocket() {
	f.t.Helper()
	ok, err := f.svc.DeviceHasSession(context.Background(), f.user, f.device)
	if err != nil || !ok {
		f.t.Fatalf("DeviceHasSession = %v, %v; want true", ok, err)
	}
}

func (f *refreshFixture) live() int {
	f.t.Helper()
	rows, err := f.svc.repo.ActiveSessions(context.Background(), f.user)
	if err != nil {
		f.t.Fatal(err)
	}
	return len(rows)
}

// The phone asked for new tokens and closed before the answer arrived. It still
// has the old one, and that has to work, however late and however many times.
func TestRefreshCanBeRetriedWhenTheAnswerWasLost(t *testing.T) {
	f, first := newRefreshFixture(t)
	f.refresh(first.RefreshToken) // lost
	// Hours later: the lost session is not kept alive beside the new one.
	if _, err := f.pool.Exec(context.Background(), `
		UPDATE sessions SET created_at = created_at - INTERVAL '9 hours', last_used_at = last_used_at - INTERVAL '9 hours'
		WHERE user_id = $1`, f.user); err != nil {
		t.Fatal(err)
	}
	f.refresh(first.RefreshToken) // lost again
	got := f.refresh(first.RefreshToken)
	f.connectSocket()
	next := f.refresh(got.RefreshToken)
	if n := f.live(); n != 1 {
		t.Fatalf("live sessions = %d, want only the one in use", n)
	}
	f.refresh(next.RefreshToken)
}

// Once the new session was seen in use, the old token can only be a copy.
func TestRefreshReuseAfterUseBurnsTheFamily(t *testing.T) {
	t.Run("a socket was opened with it", func(t *testing.T) {
		f, first := newRefreshFixture(t)
		second := f.refresh(first.RefreshToken)
		f.connectSocket()
		f.refused("old token", first.RefreshToken)
		f.refused("the device's token, after the reuse", second.RefreshToken)
	})
	t.Run("it was refreshed in turn", func(t *testing.T) {
		f, first := newRefreshFixture(t)
		second := f.refresh(first.RefreshToken)
		third := f.refresh(second.RefreshToken)
		f.refused("old token", first.RefreshToken)
		f.refused("the device's token, after the reuse", third.RefreshToken)
	})
}

// A thief who retries before the device used its session gets tokens, and is
// found out as soon as the device refreshes.
func TestRefreshThiefIsFoundOutByTheDevice(t *testing.T) {
	f, first := newRefreshFixture(t)
	device := f.refresh(first.RefreshToken)
	thief := f.refresh(first.RefreshToken)
	f.refresh(thief.RefreshToken)
	f.refused("the device's token", device.RefreshToken)
	if n := f.live(); n != 0 {
		t.Fatalf("live sessions = %d, want 0", n)
	}
}

// Signing out is final, also for a token that was waiting to be retried.
func TestRefreshRetryDoesNotOutliveLogout(t *testing.T) {
	f, first := newRefreshFixture(t)
	second := f.refresh(first.RefreshToken)
	if err := f.svc.Logout(context.Background(), second.RefreshToken); err != nil {
		t.Fatal(err)
	}
	f.refused("old token after logout", first.RefreshToken)
}

// The app and a notification handler can refresh at the same moment. Whichever
// answer the phone stored last has to keep working.
func TestRefreshAtTheSameTimeKeepsBothAnswers(t *testing.T) {
	for _, keep := range []int{0, 1} {
		f, first := newRefreshFixture(t)
		var got [2]*Tokens
		var errs [2]error
		var wg sync.WaitGroup
		for i := range got {
			wg.Add(1)
			go func() {
				defer wg.Done()
				got[i], errs[i] = f.svc.Refresh(context.Background(), first.RefreshToken)
			}()
		}
		wg.Wait()
		if errs[0] != nil || errs[1] != nil {
			t.Fatalf("concurrent refresh: %v, %v", errs[0], errs[1])
		}
		// One phone, one line in the list of sessions.
		views, err := f.svc.ListSessions(context.Background(), f.user, f.device, got[keep].AccessToken)
		if err != nil || len(views) != 1 || !views[0].Current {
			t.Fatalf("ListSessions = %+v, %v; want one, current", views, err)
		}
		f.connectSocket()
		f.refresh(got[keep].RefreshToken)
		if n := f.live(); n != 1 {
			t.Fatalf("live sessions = %d, want 1", n)
		}
	}
}
