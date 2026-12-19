package media

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// #349: the cover of a running live is readable by someone who was given its
// id, not by default, and closes when the live ends or the person is banned.
func TestLiveCoverIsReadableOnlyWhileTheLiveRuns(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	host := seedAccessUser(t, pool)
	viewer := seedAccessUser(t, pool)
	banned := seedAccessUser(t, pool)
	repo := NewRepository(pool)

	var cover uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path)
		VALUES ($1, 'image', 'image/jpeg', 1, $2) RETURNING id`, host, uuid.NewString()).Scan(&cover); err != nil {
		t.Fatal(err)
	}
	if ok, _ := repo.CanRead(ctx, cover, viewer); ok {
		t.Fatal("a viewer read a cover that no live uses")
	}

	var live uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO lives (host_id, title, audience, cover_media_id) VALUES ($1, 'x', 'public', $2) RETURNING id`,
		host, cover).Scan(&live); err != nil {
		t.Fatalf("live: %v", err)
	}
	if ok, err := repo.CanRead(ctx, cover, viewer); err != nil || !ok {
		t.Fatalf("viewer of a running live = %v, %v", ok, err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO live_bans (live_id, user_id, banned_by) VALUES ($1, $2, $3)`, live, banned, host); err != nil {
		t.Fatalf("ban: %v", err)
	}
	if ok, _ := repo.CanRead(ctx, cover, banned); ok {
		t.Fatal("a banned person read the cover")
	}
	if _, err := pool.Exec(ctx, `UPDATE lives SET ended_at = NOW() WHERE id = $1`, live); err != nil {
		t.Fatal(err)
	}
	if ok, _ := repo.CanRead(ctx, cover, viewer); ok {
		t.Fatal("a viewer read the cover after the live ended")
	}
	if ok, _ := repo.CanRead(ctx, cover, host); !ok {
		t.Fatal("the host lost their own cover")
	}
}
