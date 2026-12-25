package media

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// A file forwarded on its last day has to last in the new chat as long as one
// that was just sent, without bringing back what is already gone.
func TestRenewGivesAFileItsFullTimeAgain(t *testing.T) {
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
	owner := seedAccessUser(t, pool)

	deadline := func(id uuid.UUID) time.Duration {
		t.Helper()
		var at *time.Time
		if err := pool.QueryRow(ctx, `SELECT expires_at FROM media_objects WHERE id = $1`, id).Scan(&at); err != nil {
			t.Fatal(err)
		}
		if at == nil {
			return 0
		}
		return time.Until(*at)
	}

	// Each has an hour left.
	last := seedAccessMedia(t, ctx, pool, repo, owner)
	other := seedAccessMedia(t, ctx, pool, repo, owner)
	kept := seedAccessMedia(t, ctx, pool, repo, owner)
	longer := seedAccessMedia(t, ctx, pool, repo, owner)
	gone := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `UPDATE media_objects SET keep_forever = TRUE, expires_at = NULL WHERE id = $1`, kept); err != nil {
		t.Fatal(err)
	}
	if err := repo.SetExpiry(ctx, longer, time.Now().Add(90*24*time.Hour), 0); err != nil {
		t.Fatal(err)
	}
	if err := repo.MarkPurged(ctx, gone); err != nil {
		t.Fatal(err)
	}

	if err := svc.Renew(ctx, []uuid.UUID{last, kept, longer, gone}); err != nil {
		t.Fatal(err)
	}
	if left := deadline(last); left < 29*24*time.Hour || left > 31*24*time.Hour {
		t.Fatalf("renewed file has %v left, want the full time", left)
	}
	if left := deadline(other); left > time.Hour {
		t.Fatalf("a file that was not named has %v left", left)
	}
	if left := deadline(kept); left != 0 {
		t.Fatalf("a file kept for good got a deadline: %v", left)
	}
	if left := deadline(longer); left < 89*24*time.Hour {
		t.Fatalf("renewing made a deadline shorter: %v", left)
	}
	if live, err := repo.IsLive(ctx, gone); err != nil || live {
		t.Fatalf("a file already gone is live again: %v, %v", live, err)
	}
	if err := svc.Renew(ctx, nil); err != nil {
		t.Fatal(err)
	}
}
