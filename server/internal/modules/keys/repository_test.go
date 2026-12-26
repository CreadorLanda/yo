package keys

import (
	"bytes"
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func testDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func createTestDevice(t *testing.T, pool *pgxpool.Pool) (user, device uuid.UUID) {
	t.Helper()
	ctx := context.Background()
	name := "keys_" + uuid.NewString()[:8]
	if err := pool.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, name).Scan(&user); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, user)
	})
	return user, addTestDevice(t, pool, user)
}

func addTestDevice(t *testing.T, pool *pgxpool.Pool, user uuid.UUID) (device uuid.UUID) {
	t.Helper()
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO devices (user_id, name, platform, signal_identity)
		VALUES ($1, 'iPhone', 'ios', '') RETURNING id
	`, user).Scan(&device); err != nil {
		t.Fatalf("create device: %v", err)
	}
	return device
}

// testUpload is what a phone publishes: every key is filled with `fill`, so a
// key found later says which upload it came from.
func testUpload(fill byte, signedID int, oneTimeIDs ...int) UploadRequest {
	key := encode(bytes.Repeat([]byte{fill}, 32))
	in := UploadRequest{IdentityKey: key}
	in.SignedPreKey.KeyID = signedID
	in.SignedPreKey.PublicKey = key
	in.SignedPreKey.Signature = key
	for _, id := range oneTimeIDs {
		in.OneTimeKeys = append(in.OneTimeKeys, OneTimePreKey{KeyID: id, PublicKey: key})
	}
	return in
}

func mustUpload(t *testing.T, svc *Service, user, device uuid.UUID, in UploadRequest, wantRemaining int) {
	t.Helper()
	out, err := svc.Upload(context.Background(), user, device, in)
	if err != nil {
		t.Fatalf("Upload: %v", err)
	}
	if out.OneTimeRemaining != wantRemaining {
		t.Fatalf("one-time keys remaining = %d, want %d", out.OneTimeRemaining, wantRemaining)
	}
}

// An iPhone keeps its install id across a reinstall, so the server sees the
// same device, but its private keys are gone. Handing out a one-time key from
// before the reinstall makes a first message that phone can never open.
func TestUploadWithNewIdentityDropsTheOldKeys(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	repo := NewRepository(pool)
	svc := NewService(repo, nil)
	user, device := createTestDevice(t, pool)
	other := addTestDevice(t, pool, user)

	mustUpload(t, svc, user, other, testUpload(0xCC, 1, 1, 2), 2)
	// Signed key 7 has no twin in the second upload: it must go too.
	mustUpload(t, svc, user, device, testUpload(0xAA, 7, 100, 101, 102), 3)
	mustUpload(t, svc, user, device, testUpload(0xBB, 1, 900, 901), 2)

	if _, err := pool.Exec(ctx, `UPDATE devices SET last_seen_at = NOW() + interval '1 minute' WHERE id = $1`, device); err != nil {
		t.Fatal(err)
	}
	want := bytes.Repeat([]byte{0xBB}, 32)
	for _, wantID := range []int{900, 901} {
		got, err := repo.FetchBundle(ctx, user, false)
		if err != nil {
			t.Fatalf("FetchBundle: %v", err)
		}
		if !bytes.Equal(got.Identity, want) || !bytes.Equal(got.SignedPub, want) || !bytes.Equal(got.OTKPub, want) {
			t.Fatalf("bundle mixes keys of two identities: identity %x, signed %x, one-time %x",
				got.Identity[:1], got.SignedPub[:1], got.OTKPub[:1])
		}
		if got.OTKID != wantID {
			t.Fatalf("one-time key id = %d, want %d", got.OTKID, wantID)
		}
	}
	// With none left the bundle goes out without one, not with a dead one.
	got, err := repo.FetchBundle(ctx, user, false)
	if err != nil {
		t.Fatalf("FetchBundle: %v", err)
	}
	if got.HasOTK {
		t.Fatalf("handed out one-time key %d after the last live one", got.OTKID)
	}

	// The person's other device was not touched.
	if n, err := repo.CountOneTime(ctx, user, other); err != nil || n != 2 {
		t.Fatalf("other device has %d one-time keys (err %v), want 2", n, err)
	}
}

// The daily republish and the refill carry the same identity: nothing may be
// thrown away then, or messages already on their way would lose their key.
func TestUploadWithSameIdentityKeepsKeys(t *testing.T) {
	pool := testDB(t)
	svc := NewService(NewRepository(pool), nil)
	user, device := createTestDevice(t, pool)

	mustUpload(t, svc, user, device, testUpload(0xAA, 1, 100, 101), 2)
	mustUpload(t, svc, user, device, testUpload(0xAA, 1, 100, 101), 2)
	mustUpload(t, svc, user, device, testUpload(0xAA, 1, 102, 103), 4)

	got, err := svc.repo.FetchBundle(context.Background(), user, false)
	if err != nil {
		t.Fatalf("FetchBundle: %v", err)
	}
	if got.OTKID != 100 {
		t.Fatalf("one-time key id = %d, want the oldest, 100", got.OTKID)
	}
}
