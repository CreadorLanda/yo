package videoprep

import (
	"bytes"
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestWithoutFfmpegItDoesNothing(t *testing.T) {
	tool := Find("/definitely/not/ffmpeg")
	if tool.Available() {
		t.Fatal("found an ffmpeg that is not there")
	}
	if err := tool.Faststart(context.Background(), "in.mp4", filepath.Join(t.TempDir(), "o.mp4")); err != ErrUnavailable {
		t.Fatalf("Faststart = %v, want ErrUnavailable", err)
	}
	if err := tool.Poster(context.Background(), "in.mp4", filepath.Join(t.TempDir(), "o.jpg"), 1); err != ErrUnavailable {
		t.Fatalf("Poster = %v, want ErrUnavailable", err)
	}
}

// makeVideo writes a tiny MP4 with the index at the end, as a phone does.
func makeVideo(t *testing.T, ffmpeg string) string {
	t.Helper()
	out := filepath.Join(t.TempDir(), "in.mp4")
	cmd := exec.Command(ffmpeg, "-nostdin", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=10:duration=2",
		"-c:v", "libx264", "-pix_fmt", "yuv420p", "-y", out)
	if b, err := cmd.CombinedOutput(); err != nil {
		t.Skipf("cannot make a test video here: %v %s", err, b)
	}
	return out
}

// indexFirst reports whether the moov box comes before the media data.
func indexFirst(t *testing.T, path string) bool {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	moov, mdat := bytes.Index(b, []byte("moov")), bytes.Index(b, []byte("mdat"))
	return moov >= 0 && mdat >= 0 && moov < mdat
}

func TestFaststartMovesTheIndexFirstAndPosterIsAnImage(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	in := makeVideo(t, tool.path)
	dir := t.TempDir()

	out := filepath.Join(dir, "fast.mp4")
	if err := tool.Faststart(context.Background(), in, out); err != nil {
		t.Fatalf("Faststart: %v", err)
	}
	if !indexFirst(t, out) {
		t.Fatal("the index is not first after Faststart")
	}
	// Refuses to overwrite: out must not exist.
	if err := tool.Faststart(context.Background(), in, out); err == nil {
		t.Fatal("Faststart overwrote an existing file")
	}

	jpg := filepath.Join(dir, "p.jpg")
	if err := tool.Poster(context.Background(), out, jpg, 0.5); err != nil {
		t.Fatalf("Poster: %v", err)
	}
	b, _ := os.ReadFile(jpg)
	if len(b) < 3 || b[0] != 0xFF || b[1] != 0xD8 {
		t.Fatal("poster is not a JPEG")
	}
}

// A phone writes where it was, turns the picture with a flag, and adds data
// tracks an MP4 has no room for.
func TestFaststartDropsThePlaceAndKeepsThePicture(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	run := func(args ...string) {
		t.Helper()
		if b, err := exec.Command(tool.path, append([]string{"-nostdin", "-loglevel", "error"}, args...)...).CombinedOutput(); err != nil {
			t.Skipf("cannot make a test video here: %v %s", err, b)
		}
	}
	flat, in, out := filepath.Join(dir, "flat.mov"), filepath.Join(dir, "in.mov"), filepath.Join(dir, "out.mp4")
	run("-f", "lavfi", "-i", "testsrc=size=320x240:rate=10:duration=1", "-f", "lavfi", "-i", "sine=duration=1",
		"-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-timecode", "00:00:00:00",
		"-metadata", "location=+38.7223-009.1393/", flat)
	run("-display_rotation:v:0", "90", "-i", flat, "-map", "0", "-c", "copy", "-movflags", "use_metadata_tags", in)
	const place = "38.7223"
	if b, _ := os.ReadFile(in); !bytes.Contains(b, []byte(place)) {
		t.Fatal("the test video does not say where it was made")
	}

	if err := tool.Faststart(context.Background(), in, out); err != nil {
		t.Fatalf("Faststart: %v", err)
	}
	if b, _ := os.ReadFile(out); bytes.Contains(b, []byte(place)) {
		t.Fatal("the place is still in the file")
	}
	info, _ := exec.Command(tool.path, "-hide_banner", "-i", out).CombinedOutput()
	for _, want := range []string{"Video: h264", "Audio: aac", "rotation of"} {
		if !bytes.Contains(info, []byte(want)) {
			t.Errorf("%q is gone:\n%s", want, info)
		}
	}
	if bytes.Contains(info, []byte("Data:")) {
		t.Errorf("a data track went along:\n%s", info)
	}
}

// A playlist-like file must not be followed: the input is held to one local
// MP4 demuxer, so a text file that names another file produces an error, not
// that other file's content.
func TestAnInputThatIsNotAnMp4IsRefused(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	bad := filepath.Join(dir, "evil.mp4")
	if err := os.WriteFile(bad, []byte("#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:1,\nfile:///etc/passwd\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := tool.Poster(context.Background(), bad, filepath.Join(dir, "p.jpg"), 0); err == nil {
		t.Fatal("a playlist was processed as a video")
	}
	if err := tool.Faststart(context.Background(), bad, filepath.Join(dir, "o.mp4")); err == nil {
		t.Fatal("a playlist was processed as a video")
	}
}
