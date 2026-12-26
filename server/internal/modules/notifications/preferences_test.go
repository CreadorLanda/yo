package notifications

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func preferencesDB(t *testing.T) *pgxpool.Pool {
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

func TestNotificationPreferencesPersistPerUser(t *testing.T) {
	ctx := context.Background()
	pool := preferencesDB(t)
	var userID uuid.UUID
	name := "notif_" + uuid.NewString()[:8]
	if err := pool.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, name).Scan(&userID); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, userID) })

	repo := NewRepository(pool)
	prefs, err := repo.EnsurePrefs(ctx, userID)
	if err != nil {
		t.Fatalf("load defaults: %v", err)
	}
	if !prefs.Messages || !prefs.Groups || !prefs.Calls || !prefs.Stories {
		t.Fatalf("unexpected defaults: %+v", prefs)
	}

	prefs.Groups = false
	prefs.Calls = false
	if _, err := repo.UpsertPrefs(ctx, prefs); err != nil {
		t.Fatalf("save preferences: %v", err)
	}
	loaded, err := repo.GetPrefs(ctx, userID)
	if err != nil {
		t.Fatalf("reload preferences: %v", err)
	}
	if !loaded.Messages || loaded.Groups || loaded.Calls || !loaded.Stories {
		t.Fatalf("saved category switches changed after reload: %+v", loaded)
	}
}
