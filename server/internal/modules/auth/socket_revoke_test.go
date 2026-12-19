package auth

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

type fakeSockets struct {
	calls []map[uuid.UUID]bool
}

func (f *fakeSockets) KeepOnly(_ uuid.UUID, devices map[uuid.UUID]bool) int {
	f.calls = append(f.calls, devices)
	return 0
}

// #590: revoking a session tells the realtime hub which devices still hold
// one, so the revoked device's socket is closed at once instead of living on
// until its access token expires; and a socket from a revoked device is
// refused when it tries to reconnect.
func TestRevokingASessionClosesItsSocket(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	repo := NewRepository(pool)
	sockets := &fakeSockets{}
	svc := NewService(repo, nil, config.JWTConfig{Secret: "test-secret"}).WithSocketCloser(sockets)
	user := createTestUser(t, pool)

	keep, err := repo.RegisterDevice(ctx, user, "phone", "android", "keep-"+uuid.NewString(), []byte{})
	if err != nil {
		t.Fatal(err)
	}
	drop, err := repo.RegisterDevice(ctx, user, "tablet", "android", "drop-"+uuid.NewString(), []byte{})
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := repo.CreateSession(ctx, user, keep, []byte("a1"), []byte("r1")); err != nil {
		t.Fatal(err)
	}
	dropSession, _, err := repo.CreateSession(ctx, user, drop, []byte("a2"), []byte("r2"))
	if err != nil {
		t.Fatal(err)
	}

	for _, d := range []uuid.UUID{keep, drop} {
		if ok, err := svc.DeviceHasSession(ctx, user, d); err != nil || !ok {
			t.Fatalf("device %s before revoking = %v, %v; want a live session", d, ok, err)
		}
	}

	if err := svc.RevokeSession(ctx, user, dropSession, ""); err != nil {
		t.Fatalf("RevokeSession: %v", err)
	}
	if len(sockets.calls) != 1 {
		t.Fatalf("hub told %d times, want once", len(sockets.calls))
	}
	live := sockets.calls[0]
	if !live[keep] || live[drop] || len(live) != 1 {
		t.Fatalf("live devices = %v, want only the one that was kept", live)
	}
	if ok, _ := svc.DeviceHasSession(ctx, user, drop); ok {
		t.Fatal("the revoked device must be refused when it reconnects")
	}
	if ok, _ := svc.DeviceHasSession(ctx, user, keep); !ok {
		t.Fatal("the other device must still connect")
	}

}
