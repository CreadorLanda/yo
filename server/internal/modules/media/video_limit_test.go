package media

import (
	"bytes"
	"context"
	"errors"
	"os"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestVideoLimitIsSeparateFromTheGeneralOne(t *testing.T) {
	svc := NewService(nil, t.TempDir(), 1000, 0).WithVideoLimit(5000)
	if got := svc.limitFor(KindVideo); got != 5000 {
		t.Fatalf("video limit = %d, want 5000", got)
	}
	for _, k := range []Kind{KindImage, KindAudio, KindDocument, KindOther} {
		if got := svc.limitFor(k); got != 1000 {
			t.Fatalf("limit for %s = %d, want 1000", k, got)
		}
	}
	// The request body may be as large as the largest file plus the envelope.
	if got := svc.MaxRequestBytes(); got != 5000+1<<20 {
		t.Fatalf("MaxRequestBytes = %d", got)
	}
	// A smaller video limit is ignored; it can only raise, never lower.
	if got := NewService(nil, t.TempDir(), 1000, 0).WithVideoLimit(10).limitFor(KindVideo); got != 1000 {
		t.Fatalf("lowered video limit = %d, want 1000", got)
	}
}

// #535: a video may be larger than a document, and anything over its own
// limit is still refused.
func TestUploadAppliesTheLimitOfItsKind(t *testing.T) {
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
	owner := seedAccessUser(t, pool)
	svc := NewService(NewRepository(pool), t.TempDir(), 1000, 0).WithVideoLimit(5000)

	big := bytes.Repeat([]byte{1}, 3000)
	if _, err := svc.Upload(ctx, owner, "clip.mp4", "video/mp4", bytes.NewReader(big), 0, nil, nil, nil); err != nil {
		t.Fatalf("3000 byte video under a 5000 limit: %v", err)
	}
	if _, err := svc.Upload(ctx, owner, "clip.mp4", "video/mp4", bytes.NewReader(bytes.Repeat([]byte{1}, 6000)), 0, nil, nil, nil); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("6000 byte video = %v, want ErrTooLarge", err)
	}
	if _, err := svc.Upload(ctx, owner, "doc.pdf", "application/pdf", bytes.NewReader(big), 0, nil, nil, nil); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("3000 byte document = %v, want ErrTooLarge", err)
	}
}
