package media

import (
	"bytes"
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func resumableSvc(t *testing.T) (*Service, *pgxpool.Pool, uuid.UUID) {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set")
	}
	pool, err := pgxpool.New(context.Background(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	owner := seedAccessUser(t, pool)
	svc := NewService(NewRepository(pool), t.TempDir(), 1000, 0).WithVideoLimit(5000)
	return svc, pool, owner
}

// #535: a file sent in blocks, interrupted, and continued from where it got.
func TestResumableUploadContinuesAfterABreak(t *testing.T) {
	svc, _, owner := resumableSvc(t)
	ctx := context.Background()
	data := bytes.Repeat([]byte("0123456789"), 300) // 3000 bytes, a video above the 1000 general limit

	s, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", int64(len(data)), nil, nil, nil)
	if err != nil {
		t.Fatalf("StartUpload: %v", err)
	}
	if _, err := svc.AppendUpload(ctx, s.ID, owner, 0, bytes.NewReader(data[:1000])); err != nil {
		t.Fatalf("block 1: %v", err)
	}

	// The phone loses signal: it asks where it got, and continues from there.
	st, err := svc.UploadStatus(ctx, s.ID, owner)
	if err != nil || st.Offset != 1000 {
		t.Fatalf("status = %+v, %v", st, err)
	}

	// A block sent twice (the answer was lost) is refused with the real offset.
	if got, err := svc.AppendUpload(ctx, s.ID, owner, 0, bytes.NewReader(data[:1000])); !errors.Is(err, ErrOffsetMismatch) || got.Offset != 1000 {
		t.Fatalf("repeat block = %+v, %v", got, err)
	}

	// Completing early is refused.
	if _, err := svc.CompleteUpload(ctx, s.ID, owner); !errors.Is(err, ErrIncomplete) {
		t.Fatalf("early complete = %v, want ErrIncomplete", err)
	}

	if _, err := svc.AppendUpload(ctx, s.ID, owner, 1000, bytes.NewReader(data[1000:2000])); err != nil {
		t.Fatalf("block 2: %v", err)
	}
	if _, err := svc.AppendUpload(ctx, s.ID, owner, 2000, bytes.NewReader(data[2000:])); err != nil {
		t.Fatalf("block 3: %v", err)
	}
	obj, err := svc.CompleteUpload(ctx, s.ID, owner)
	if err != nil {
		t.Fatalf("CompleteUpload: %v", err)
	}
	if obj.SizeBytes != 3000 || obj.Kind != KindVideo {
		t.Fatalf("object = %+v", obj)
	}
	// The staging file and the session are gone.
	if _, err := os.Stat(svc.partPath(s.ID)); !os.IsNotExist(err) {
		t.Fatalf("part file left behind: %v", err)
	}
	if _, err := svc.UploadStatus(ctx, s.ID, owner); !errors.Is(err, ErrUploadNotFound) {
		t.Fatalf("session after complete = %v", err)
	}
}

func TestResumableUploadRefusesWhatCouldNeverBeAccepted(t *testing.T) {
	svc, _, owner := resumableSvc(t)
	ctx := context.Background()

	if _, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", 6000, nil, nil, nil); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("video above its limit = %v, want ErrTooLarge", err)
	}
	if _, err := svc.StartUpload(ctx, owner, "doc.pdf", "application/pdf", 3000, nil, nil, nil); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("document above the general limit = %v, want ErrTooLarge", err)
	}
	if _, err := svc.StartUpload(ctx, owner, "x.mp4", "video/mp4", 0, nil, nil, nil); !errors.Is(err, ErrInvalidFile) {
		t.Fatalf("empty = %v, want ErrInvalidFile", err)
	}

	// More bytes than declared are cut, not kept.
	s, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", 100, nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AppendUpload(ctx, s.ID, owner, 0, bytes.NewReader(make([]byte, 150))); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("surplus = %v, want ErrTooLarge", err)
	}
	if st, _ := svc.UploadStatus(ctx, s.ID, owner); st.Offset != 0 {
		t.Fatalf("offset after a refused block = %d, want 0", st.Offset)
	}
}

func TestResumableUploadBelongsToItsOwnerAndIsLimited(t *testing.T) {
	svc, pool, owner := resumableSvc(t)
	ctx := context.Background()
	stranger := seedAccessUser(t, pool)

	s, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", 100, nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.UploadStatus(ctx, s.ID, stranger); !errors.Is(err, ErrUploadNotFound) {
		t.Fatalf("stranger status = %v, want ErrUploadNotFound", err)
	}
	if _, err := svc.AppendUpload(ctx, s.ID, stranger, 0, bytes.NewReader([]byte("x"))); !errors.Is(err, ErrUploadNotFound) {
		t.Fatalf("stranger append = %v, want ErrUploadNotFound", err)
	}
	if err := svc.CancelUpload(ctx, s.ID, stranger); !errors.Is(err, ErrUploadNotFound) {
		t.Fatalf("stranger cancel = %v", err)
	}

	for i := 1; i < maxOpenUploads; i++ {
		if _, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", 100, nil, nil, nil); err != nil {
			t.Fatalf("start %d: %v", i, err)
		}
	}
	if _, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", 100, nil, nil, nil); !errors.Is(err, ErrTooManyUploads) {
		t.Fatalf("beyond the open limit = %v, want ErrTooManyUploads", err)
	}
	if err := svc.CancelUpload(ctx, s.ID, owner); err != nil {
		t.Fatalf("cancel: %v", err)
	}
	if _, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", 100, nil, nil, nil); err != nil {
		t.Fatalf("after cancelling one: %v", err)
	}
}

// An upload left behind by an app that was closed never says it gave up. It
// must not keep the person from sending anything else for a day.
func TestAbandonedUploadsGiveWay(t *testing.T) {
	svc, pool, owner := resumableSvc(t)
	ctx := context.Background()
	stranger := seedAccessUser(t, pool)
	start := func(who uuid.UUID) (UploadSession, error) {
		return svc.StartUpload(ctx, who, "clip.mp4", "video/mp4", 100, nil, nil, nil)
	}
	age := func(id uuid.UUID, by time.Duration) {
		t.Helper()
		if _, err := pool.Exec(ctx, `UPDATE media_uploads SET created_at = NOW() - $2::interval WHERE id = $1`, id, by.String()); err != nil {
			t.Fatal(err)
		}
	}

	var mine []UploadSession
	for range maxOpenUploads {
		s, err := start(owner)
		if err != nil {
			t.Fatal(err)
		}
		mine = append(mine, s)
	}
	theirs, err := start(stranger)
	if err != nil {
		t.Fatal(err)
	}
	age(theirs.ID, 2*uploadIdleAfter)

	// All opened long ago, but only one is dead: the second had a block just
	// now, the third is receiving one, and the rest were only just opened.
	dead, sending, receiving := mine[0], mine[1], mine[2]
	for _, s := range mine[:3] {
		age(s.ID, 2*uploadIdleAfter)
	}
	for _, s := range mine[:2] {
		if _, err := svc.AppendUpload(ctx, s.ID, owner, 0, bytes.NewReader([]byte("0123"))); err != nil {
			t.Fatal(err)
		}
	}
	old := time.Now().Add(-2 * uploadIdleAfter)
	if err := os.Chtimes(svc.partPath(dead.ID), old, old); err != nil {
		t.Fatal(err)
	}
	mu := svc.uploadLock(receiving.ID)
	mu.Lock()

	if _, err := start(owner); err != nil {
		t.Fatalf("start with an abandoned one = %v", err)
	}
	if _, err := svc.UploadStatus(ctx, dead.ID, owner); !errors.Is(err, ErrUploadNotFound) {
		t.Fatalf("the abandoned one is still there: %v", err)
	}
	if _, err := os.Stat(svc.partPath(dead.ID)); !os.IsNotExist(err) {
		t.Fatalf("its file is still there: %v", err)
	}
	// Everything alive is untouched, so the limit still holds.
	if _, err := start(owner); !errors.Is(err, ErrTooManyUploads) {
		t.Fatalf("beyond the limit = %v, want ErrTooManyUploads", err)
	}
	mu.Unlock()
	if st, err := svc.UploadStatus(ctx, sending.ID, owner); err != nil || st.Offset != 4 {
		t.Fatalf("one being sent = %+v, %v", st, err)
	}
	if _, err := svc.UploadStatus(ctx, receiving.ID, owner); err != nil {
		t.Fatalf("one receiving a block = %v", err)
	}
	if _, err := svc.UploadStatus(ctx, theirs.ID, stranger); err != nil {
		t.Fatalf("someone else's = %v", err)
	}
}

func TestExpiredUploadsAreCleared(t *testing.T) {
	svc, pool, owner := resumableSvc(t)
	ctx := context.Background()
	s, err := svc.StartUpload(ctx, owner, "clip.mp4", "video/mp4", 100, nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AppendUpload(ctx, s.ID, owner, 0, bytes.NewReader(make([]byte, 40))); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE media_uploads SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, s.ID); err != nil {
		t.Fatal(err)
	}
	if n := svc.PurgeExpiredUploads(ctx); n < 1 {
		t.Fatalf("purged %d, want at least 1", n)
	}
	if _, err := os.Stat(svc.partPath(s.ID)); !os.IsNotExist(err) {
		t.Fatalf("expired part file still there: %v", err)
	}
}
