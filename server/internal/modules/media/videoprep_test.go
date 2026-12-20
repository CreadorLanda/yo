package media

import (
	"bytes"
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/videoprep"
)

// #535: an uploaded video is rewritten with its index first and gets a
// poster, for whoever may read it and nobody else.
func TestUploadedVideoIsPreparedAndPosterFollowsAccess(t *testing.T) {
	tool := videoprep.Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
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
	stranger := seedAccessUser(t, pool)

	src := filepath.Join(t.TempDir(), "in.mp4")
	if b, err := exec.Command("ffmpeg", "-nostdin", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=10:duration=2",
		"-c:v", "libx264", "-pix_fmt", "yuv420p", "-y", src).CombinedOutput(); err != nil {
		t.Skipf("cannot make a test video here: %v %s", err, b)
	}
	data, _ := os.ReadFile(src)

	svc := NewService(NewRepository(pool), t.TempDir(), 1<<20, 0).WithVideoPrep(tool)
	obj, err := svc.Upload(ctx, owner, "clip.mp4", "video/mp4", bytes.NewReader(data), 0, nil, nil, nil)
	if err != nil {
		t.Fatalf("Upload: %v", err)
	}
	svc.WaitPrep()

	row, err := svc.repo.Get(ctx, obj.ID)
	if err != nil {
		t.Fatal(err)
	}
	abs, _ := mediaPath(svc.rootDir, row.StoragePath)
	b, err := os.ReadFile(abs)
	if err != nil {
		t.Fatal(err)
	}
	if moov, mdat := bytes.Index(b, []byte("moov")), bytes.Index(b, []byte("mdat")); !(moov >= 0 && mdat >= 0 && moov < mdat) {
		t.Fatal("the stored video does not have its index first")
	}
	if row.SizeBytes != int64(len(b)) {
		t.Fatalf("recorded size %d, file is %d", row.SizeBytes, len(b))
	}

	f, err := svc.OpenPoster(ctx, obj.ID, owner)
	if err != nil {
		t.Fatalf("OpenPoster(owner): %v", err)
	}
	f.Close()
	if _, err := svc.OpenPoster(ctx, obj.ID, stranger); err == nil {
		t.Fatal("a stranger got the poster of a video they may not read")
	}
}

func TestWithoutFfmpegAnUploadIsLeftAsItIs(t *testing.T) {
	svc := NewService(nil, t.TempDir(), 1<<20, 0).WithVideoPrep(videoprep.Find("/no/such/ffmpeg"))
	svc.queuePrep([16]byte{1}, "/nowhere.mp4", "video/mp4")
	svc.WaitPrep() // nothing was queued, so this returns at once
	if svc.prepN.Load() != 0 {
		t.Fatalf("pending = %d, want 0", svc.prepN.Load())
	}
}
