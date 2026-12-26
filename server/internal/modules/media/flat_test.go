package media

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Asking for a file to be made ready, or to go later, is only for whoever it
// belongs to, whatever id they send.
func TestOnlyOnesOwnFilesAreTouched(t *testing.T) {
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
	repo := NewRepository(pool)
	svc := NewService(repo, t.TempDir(), 1<<20, 0)
	owner, other := seedAccessUser(t, pool), seedAccessUser(t, pool)
	mine := seedAccessMedia(t, ctx, pool, repo, owner)
	gone := seedAccessMedia(t, ctx, pool, repo, owner)
	if err := repo.MarkPurged(ctx, gone); err != nil {
		t.Fatal(err)
	}

	expires := func(id uuid.UUID) *time.Time {
		t.Helper()
		var at *time.Time
		if err := pool.QueryRow(ctx, `SELECT expires_at FROM media_objects WHERE id = $1`, id).Scan(&at); err != nil {
			t.Fatal(err)
		}
		return at
	}
	before := expires(mine)
	at := time.Now().Add(48 * time.Hour)
	for name, try := range map[string]error{
		"someone else's": svc.DropAt(ctx, other, mine, at),
		"one gone":       svc.DropAt(ctx, owner, gone, at),
		"none at all":    svc.DropAt(ctx, owner, uuid.New(), at),
	} {
		if !errors.Is(try, ErrNotFound) {
			t.Errorf("%s: %v", name, try)
		}
	}
	if _, _, err := svc.Own(ctx, other, mine); !errors.Is(err, ErrNotFound) {
		t.Errorf("someone else's, described: %v", err)
	}
	if after := expires(mine); (before == nil) != (after == nil) || (before != nil && !before.Equal(*after)) {
		t.Fatalf("someone else moved its end: %v to %v", before, after)
	}
	if err := svc.DropAt(ctx, owner, mine, at); err != nil {
		t.Fatal(err)
	}
	if after := expires(mine); after == nil || after.Sub(at).Abs() > time.Second {
		t.Fatalf("goes at %v, want %v", after, at)
	}
}
