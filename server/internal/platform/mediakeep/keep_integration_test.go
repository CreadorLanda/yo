package mediakeep

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func testPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test")
	}
	pool, err := pgxpool.New(context.Background(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func TestKeepTakesOnlyTheActorsLiveUploadsOffTheDeadline(t *testing.T) {
	pool := testPool(t)
	ctx := context.Background()

	var me, other uuid.UUID
	for i, dst := range []*uuid.UUID{&me, &other} {
		name := "k" + uuid.NewString()[:8] + string(rune('a'+i))
		if err := pool.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, $1) RETURNING id`, name).Scan(dst); err != nil {
			t.Fatal(err)
		}
		owner := *dst
		t.Cleanup(func() { pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, owner) })
	}
	upload := func(owner uuid.UUID, purged bool) uuid.UUID {
		var id uuid.UUID
		if err := pool.QueryRow(ctx, `
			INSERT INTO media_objects (owner_id, kind, mime_type, storage_path, expires_at, purged_at)
			VALUES ($1, 'image', 'image/jpeg', 'x', NOW() + interval '30 days', CASE WHEN $2 THEN NOW() END)
			RETURNING id`, owner, purged).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	mine, theirs, gone := upload(me, false), upload(other, false), upload(me, true)

	if err := Keep(ctx, pool, me,
		"/api/media/"+mine.String()+"/file",
		"/api/media/"+theirs.String()+"/file",
		"/api/media/"+gone.String()+"/file",
		"https://cdn.example.com/a.jpg"); err != nil {
		t.Fatal(err)
	}

	kept := func(id uuid.UUID) (bool, bool) {
		var keep bool
		var noExpiry bool
		if err := pool.QueryRow(ctx, `SELECT keep_forever, expires_at IS NULL FROM media_objects WHERE id = $1`, id).Scan(&keep, &noExpiry); err != nil {
			t.Fatal(err)
		}
		return keep, noExpiry
	}
	if k, n := kept(mine); !k || !n {
		t.Fatalf("own upload not kept: keep=%v noExpiry=%v", k, n)
	}
	if k, _ := kept(theirs); k {
		t.Fatal("someone else's upload was kept by naming it")
	}
	if k, _ := kept(gone); k {
		t.Fatal("an already purged file cannot be revived")
	}
}
