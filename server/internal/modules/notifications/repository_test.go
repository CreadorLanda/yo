package notifications

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func devicesDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func mkDeviceUser(t *testing.T, pool *pgxpool.Pool) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	name := "push_" + uuid.NewString()[:8]
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, name).Scan(&id); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() { pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func owners(t *testing.T, pool *pgxpool.Pool, token string) []string {
	t.Helper()
	rows, err := pool.Query(context.Background(),
		`SELECT user_id::text || '/' || device_id::text FROM push_devices WHERE token = $1`, token)
	if err != nil {
		t.Fatalf("owners: %v", err)
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var s string
		if err := rows.Scan(&s); err != nil {
			t.Fatal(err)
		}
		out = append(out, s)
	}
	return out
}

// TestPushTokenMovesToTheNewestSignIn is the 500 on PUT /notifications/devices:
// the same phone signing in again (a new device id), or another account
// signing in on it, hit the unique index on token.
func TestPushTokenMovesToTheNewestSignIn(t *testing.T) {
	pool := devicesDB(t)
	repo := NewRepository(pool)
	ctx := context.Background()
	ana, bia := mkDeviceUser(t, pool), mkDeviceUser(t, pool)
	token := "fcm-" + uuid.NewString()
	first, second := uuid.New(), uuid.New()

	if _, err := repo.UpsertDevice(ctx, ana, first, PlatformAndroid, token, "pt"); err != nil {
		t.Fatalf("first registration: %v", err)
	}
	// Same device again: an update, not a second row.
	if _, err := repo.UpsertDevice(ctx, ana, first, PlatformAndroid, token, ""); err != nil {
		t.Fatalf("same device again: %v", err)
	}
	// Ana signs in again on the same phone: a new device id, same token.
	if _, err := repo.UpsertDevice(ctx, ana, second, PlatformAndroid, token, "pt"); err != nil {
		t.Fatalf("new session, same phone: %v", err)
	}
	if got := owners(t, pool, token); len(got) != 1 || got[0] != ana.String()+"/"+second.String() {
		t.Fatalf("token owners after re-sign-in = %v, want only ana's new session", got)
	}
	// Bia signs in on Ana's phone: the token is hers now, not Ana's.
	if _, err := repo.UpsertDevice(ctx, bia, uuid.New(), PlatformAndroid, token, "en"); err != nil {
		t.Fatalf("another account on the phone: %v", err)
	}
	got := owners(t, pool, token)
	if len(got) != 1 || got[0][:36] != bia.String() {
		t.Fatalf("token owners after account switch = %v, want only bia", got)
	}
}
