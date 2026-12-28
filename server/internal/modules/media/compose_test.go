package media

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/videoprep"
)

func TestComposeWithoutFfmpegSaysSo(t *testing.T) {
	svc := NewService(nil, t.TempDir(), 1<<20, 0).WithVideoPrep(videoprep.Find("/no/such/ffmpeg"))
	if svc.CanCompose() {
		t.Fatal("says it can compose without ffmpeg")
	}
	if _, err := svc.StartCompose(context.Background(), uuid.New(), ComposeRequest{}); !errors.Is(err, ErrComposeUnavailable) {
		t.Fatalf("got %v", err)
	}
}

func TestParseColor(t *testing.T) {
	if c, ok := parseColor("#4F46E5"); !ok || c.R != 0x4f || c.G != 0x46 || c.B != 0xe5 {
		t.Fatalf("got %v %v", c, ok)
	}
	for _, s := range []string{"", "red", "4F46E5", "#4F46E", "#zzzzzz", "#4F46E5,drawtext"} {
		if _, ok := parseColor(s); ok {
			t.Errorf("%q was taken for a colour", s)
		}
	}
}

func TestComposeMakesOneVideoOfTheOwnersFiles(t *testing.T) {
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
	owner, stranger := seedAccessUser(t, pool), seedAccessUser(t, pool)

	dir := t.TempDir()
	clip, photo := filepath.Join(dir, "in.mp4"), filepath.Join(dir, "in.jpg")
	for _, args := range [][]string{
		{"-f", "lavfi", "-i", "testsrc=size=320x180:rate=10:duration=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", clip},
		{"-f", "lavfi", "-i", "testsrc=size=200x200", "-frames:v", "1", photo},
	} {
		if b, err := exec.Command("ffmpeg", append([]string{"-nostdin", "-loglevel", "error", "-y"}, args...)...).CombinedOutput(); err != nil {
			t.Skipf("cannot make test files here: %v %s", err, b)
		}
	}
	svc := NewService(NewRepository(pool), t.TempDir(), 1<<20, 0).WithVideoPrep(tool)
	up := func(who uuid.UUID, path, name, mime string) uuid.UUID {
		t.Helper()
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		obj, err := svc.Upload(ctx, who, name, mime, bytes.NewReader(data), 0, nil, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		return obj.ID
	}
	video, still := up(owner, clip, "a.mp4", "video/mp4"), up(owner, photo, "a.jpg", "image/jpeg")
	foreign := up(stranger, photo, "b.jpg", "image/jpeg")
	svc.WaitPrep()

	zero := 0
	req := func(ids ...uuid.UUID) ComposeRequest {
		r := ComposeRequest{Width: 360, Height: 780, DurationMs: 1000, Blur: &zero, Audio: &zero}
		for i, id := range ids {
			r.Items = append(r.Items, ComposeItem{MediaID: id, CX: 180, CY: 200 + 300*float64(i), W: 300, H: 170, Radius: 12, Crop: ComposeCrop{W: 1, H: 1}})
		}
		return r
	}

	if _, err := svc.StartCompose(ctx, owner, req(video, foreign)); !errors.Is(err, ErrNotFound) {
		t.Fatalf("somebody else's photo: got %v", err)
	}
	if _, err := svc.StartCompose(ctx, owner, req(video, uuid.New())); !errors.Is(err, ErrNotFound) {
		t.Fatalf("a file that is not there: got %v", err)
	}
	wrong := req(video)
	wrong.Items[0].W = -1
	if _, err := svc.StartCompose(ctx, owner, wrong); !errors.Is(err, ErrComposeInvalid) {
		t.Fatalf("impossible numbers: got %v", err)
	}

	job, err := svc.StartCompose(ctx, owner, req(video, still))
	if err != nil {
		t.Fatal(err)
	}
	svc.WaitPrep()
	if _, err := svc.ComposeStatus(job.ID, stranger); !errors.Is(err, ErrComposeNotFound) {
		t.Fatalf("somebody else sees the job: %v", err)
	}
	got, err := svc.ComposeStatus(job.ID, owner)
	if err != nil {
		t.Fatal(err)
	}
	if got.State != ComposeDone || got.Media == nil {
		t.Fatalf("job ended as %+v", got)
	}
	m := got.Media
	if m.Kind != KindVideo || m.OwnerID != owner || m.Width == nil || *m.Width != 360 || m.DurationMs == nil || *m.DurationMs != 1000 {
		t.Fatalf("stored as %+v", m)
	}
	if ok, err := svc.CanRead(ctx, m.ID, stranger); err != nil || ok {
		t.Fatalf("a stranger can read it before it is a story: %v %v", ok, err)
	}
	if f, err := svc.OpenPoster(ctx, m.ID, owner); err != nil {
		t.Fatalf("no still for it: %v", err)
	} else {
		_ = f.Close()
	}
}

func TestComposeDrawsAnEffectOfTheOwnersPictures(t *testing.T) {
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
	owner, stranger := seedAccessUser(t, pool), seedAccessUser(t, pool)

	dir := t.TempDir()
	svc := NewService(NewRepository(pool), t.TempDir(), 1<<20, 0).WithVideoPrep(tool)
	up := func(who uuid.UUID, name, mime string, args ...string) uuid.UUID {
		t.Helper()
		path := filepath.Join(dir, name)
		if b, err := exec.Command("ffmpeg", append(append([]string{"-nostdin", "-loglevel", "error", "-y", "-f", "lavfi", "-i"}, args...), path)...).CombinedOutput(); err != nil {
			t.Skipf("cannot make test files here: %v %s", err, b)
		}
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		obj, err := svc.Upload(ctx, who, name, mime, bytes.NewReader(data), 0, nil, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		return obj.ID
	}
	video := up(owner, "a.mp4", "video/mp4", "color=c=black:s=360x640:r=10:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p")
	sheet := up(owner, "a.png", "image/png", "color=c=red:s=40x40", "-frames:v", "1")
	photo := up(owner, "a.jpg", "image/jpeg", "color=c=red:s=40x40", "-frames:v", "1")
	foreign := up(stranger, "b.png", "image/png", "color=c=red:s=40x40", "-frames:v", "1")
	svc.WaitPrep()

	// As the app sends it, so the names in the JSON are looked at too.
	req := func(sheet uuid.UUID) ComposeRequest {
		t.Helper()
		var r ComposeRequest
		if err := json.Unmarshal([]byte(`{"width":360,"height":640,"duration_ms":1000,"color":"#000000",
			"items":[{"media_id":"`+video.String()+`","cx":180,"cy":320,"w":360,"h":640,"rotation":0,"radius":0,"crop":{"x":0,"y":0,"w":1,"h":1}}],
			"effect":{"sheets":["`+sheet.String()+`"],"zoom":[[0,1],[400,1.5]],"focus":{"x":0.3,"y":0.42},"dim":[[0,0]],
				"layers":[{"sheet":0,"x":0.25,"w":0.5,"h":0.2,"y":[[0,0.9],[400,0.4]],"crop":{"x":0,"y":0,"w":1,"h":1},"from_ms":0,"fade_ms":0}]}}`), &r); err != nil {
			t.Fatal(err)
		}
		return r
	}
	if _, err := svc.StartCompose(ctx, owner, req(foreign)); !errors.Is(err, ErrNotFound) {
		t.Fatalf("somebody else's picture: got %v", err)
	}
	if _, err := svc.StartCompose(ctx, owner, req(photo)); !errors.Is(err, ErrUnsupported) {
		t.Fatalf("a picture that cannot be see-through: got %v", err)
	}
	for name, change := range map[string]func(*ComposeEffect){
		"no pictures":      func(e *ComposeEffect) { e.Sheets = nil },
		"no camera":        func(e *ComposeEffect) { e.Zoom = nil },
		"a time of ages":   func(e *ComposeEffect) { e.Layers[0].FromMs = math.MaxInt },
		"a key ages ahead": func(e *ComposeEffect) { e.Zoom[1][0] = 1e300 },
	} {
		wrong := req(sheet)
		change(wrong.Effect)
		if _, err := svc.StartCompose(ctx, owner, wrong); !errors.Is(err, ErrComposeInvalid) {
			t.Errorf("%s: got %v", name, err)
		}
	}

	job, err := svc.StartCompose(ctx, owner, req(sheet))
	if err != nil {
		t.Fatal(err)
	}
	svc.WaitPrep()
	got, err := svc.ComposeStatus(job.ID, owner)
	if err != nil {
		t.Fatal(err)
	}
	if got.State != ComposeDone || got.Media == nil || *got.Media.Width != 360 || *got.Media.Height != 640 {
		t.Fatalf("job ended as %+v", got)
	}
}

func TestComposeJoinsTheOwnersTakes(t *testing.T) {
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
	owner, stranger := seedAccessUser(t, pool), seedAccessUser(t, pool)
	clip, photo := filepath.Join(t.TempDir(), "in.mp4"), filepath.Join(t.TempDir(), "in.jpg")
	for _, args := range [][]string{
		{"-f", "lavfi", "-i", "testsrc=size=360x640:rate=30:duration=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", clip},
		{"-f", "lavfi", "-i", "testsrc=size=200x200", "-frames:v", "1", photo},
	} {
		if b, err := exec.Command("ffmpeg", append([]string{"-nostdin", "-loglevel", "error", "-y"}, args...)...).CombinedOutput(); err != nil {
			t.Skipf("cannot make test files here: %v %s", err, b)
		}
	}
	svc := NewService(NewRepository(pool), t.TempDir(), 1<<20, 0).WithVideoPrep(tool)
	up := func(who uuid.UUID, path, name, mime string) uuid.UUID {
		t.Helper()
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		obj, err := svc.Upload(ctx, who, name, mime, bytes.NewReader(data), 0, nil, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		return obj.ID
	}
	one, two := up(owner, clip, "a.mp4", "video/mp4"), up(owner, clip, "b.mp4", "video/mp4")
	theirs, still := up(stranger, clip, "c.mp4", "video/mp4"), up(owner, photo, "a.jpg", "image/jpeg")
	svc.WaitPrep()
	req := func(clips ...ComposeClip) ComposeRequest {
		return ComposeRequest{Width: 360, Height: 640, Clips: clips}
	}
	for name, c := range map[string]struct {
		req  ComposeRequest
		want error
	}{
		"somebody else's": {req(ComposeClip{one, 1}, ComposeClip{theirs, 1}), ErrNotFound},
		"a photo":         {req(ComposeClip{still, 1}), ErrUnsupported},
		"a speed of none": {req(ComposeClip{one, 0}), ErrComposeInvalid},
		"too many":        {req(make([]ComposeClip, videoprep.MaxClips+1)...), ErrComposeInvalid},
	} {
		if _, err := svc.StartCompose(ctx, owner, c.req); !errors.Is(err, c.want) {
			t.Errorf("%s: got %v, want %v", name, err, c.want)
		}
	}
	job, err := svc.StartCompose(ctx, owner, req(ComposeClip{one, 2}, ComposeClip{two, 0.5}))
	if err != nil {
		t.Fatal(err)
	}
	svc.WaitPrep()
	done, err := svc.ComposeStatus(job.ID, owner)
	if err != nil || done.State != ComposeDone || done.Media == nil {
		t.Fatalf("%+v %v", done, err)
	}
	if m := done.Media; m.DurationMs == nil || *m.DurationMs < 4900 || *m.DurationMs > 5100 {
		t.Errorf("1 s and 4 s make %v", m.DurationMs)
	}
}
