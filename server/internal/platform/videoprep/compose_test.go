package videoprep

import (
	"context"
	"errors"
	"image"
	"image/color"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func item(path string, video bool) Source {
	return Source{Path: path, Video: video, CX: 180, CY: 390, W: 360, H: 202, CropW: 1, CropH: 1}
}

func TestLayoutRefusesWhatTheEditorCannotMake(t *testing.T) {
	good := func() Layout {
		return Layout{Width: 360, Height: 780, Blur: 0, Audio: 0, Duration: time.Second, Items: []Source{item("a.mp4", true)}}
	}
	if err := good().Validate(); err != nil {
		t.Fatalf("a normal layout was refused: %v", err)
	}
	for name, change := range map[string]func(*Layout){
		"no items":        func(l *Layout) { l.Items = nil },
		"too many":        func(l *Layout) { l.Items = make([]Source, MaxComposeItems+1) },
		"odd size":        func(l *Layout) { l.Width = 361 },
		"huge canvas":     func(l *Layout) { l.Height = 9000 },
		"blur of nothing": func(l *Layout) { l.Blur = 3 },
		"sound of nobody": func(l *Layout) { l.Audio = 1 },
		"sound of a still": func(l *Layout) {
			l.Items = append(l.Items, item("b.jpg", false))
			l.Audio = 1
		},
		"endless":        func(l *Layout) { l.Duration = time.Hour },
		"huge item":      func(l *Layout) { l.Items[0].W = 1e9 },
		"not a number":   func(l *Layout) { l.Items[0].CX = math.NaN() },
		"far away":       func(l *Layout) { l.Items[0].CY = 1e6 },
		"crop past edge": func(l *Layout) { l.Items[0].CropX = 0.5 },
		"empty crop":     func(l *Layout) { l.Items[0].CropW = 0 },
	} {
		l := good()
		change(&l)
		if err := l.Validate(); !errors.Is(err, ErrInvalidLayout) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

func run(t *testing.T, args ...string) {
	t.Helper()
	if b, err := exec.Command("ffmpeg", append([]string{"-nostdin", "-loglevel", "error", "-y"}, args...)...).CombinedOutput(); err != nil {
		t.Skipf("cannot make test files here: %v %s", err, b)
	}
}

func frame(t *testing.T, video, at string) image.Image {
	t.Helper()
	out := filepath.Join(t.TempDir(), "f.png")
	run(t, "-ss", at, "-i", video, "-frames:v", "1", out)
	f, err := os.Open(out)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	img, _, err := image.Decode(f)
	if err != nil {
		t.Fatal(err)
	}
	return img
}

func near(c color.Color, r, g, b uint8) bool {
	cr, cg, cb, _ := c.RGBA()
	d := func(x uint32, y uint8) float64 { return math.Abs(float64(x>>8) - float64(y)) }
	return d(cr, r) < 40 && d(cg, g) < 40 && d(cb, b) < 40
}

func TestComposePutsEverythingInItsPlace(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	red, blue, green := filepath.Join(dir, "red.mp4"), filepath.Join(dir, "blue.mp4"), filepath.Join(dir, "green.jpg")
	run(t, "-f", "lavfi", "-i", "color=c=red:s=320x180:r=10:d=1", "-f", "lavfi", "-i", "sine=frequency=440:duration=1",
		"-metadata", "location=+38.7-009.1/", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", red)
	run(t, "-f", "lavfi", "-i", "color=c=blue:s=180x320:r=10:d=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", blue)
	run(t, "-f", "lavfi", "-i", "color=c=green:s=200x200", "-frames:v", "1", green)

	l := Layout{Width: 360, Height: 780, Blur: -1, Color: color.RGBA{255, 255, 255, 255}, Audio: 0, Duration: 3 * time.Second, Items: []Source{
		{Path: red, Video: true, CX: 180, CY: 130, W: 320, H: 180, Radius: 40, CropW: 1, CropH: 1},
		{Path: blue, Video: true, CX: 180, CY: 390, W: 160, H: 160, Rotation: 45, CropY: 0.2, CropW: 1, CropH: 0.5},
		{Path: green, CX: 180, CY: 650, W: 100, H: 100, CropW: 1, CropH: 1},
	}}
	out := filepath.Join(dir, "out.mp4")
	if err := tool.Compose(context.Background(), l, t.TempDir(), out); err != nil {
		t.Fatalf("Compose: %v", err)
	}
	// Late in the story: the one-second clip has started over twice.
	img := frame(t, out, "2.5")
	if b := img.Bounds(); b.Dx() != 360 || b.Dy() != 780 {
		t.Fatalf("size %v", b)
	}
	for _, c := range []struct {
		what    string
		x, y    int
		r, g, b uint8
	}{
		{"the red clip", 180, 130, 254, 0, 0},
		{"its rounded corner", 23, 43, 255, 255, 255},
		{"the blue clip", 180, 390, 0, 0, 254},
		{"the tip of the turned clip", 180, 290, 0, 0, 254},
		{"beside the turned clip's corner", 110, 320, 255, 255, 255},
		{"the green photo", 180, 650, 0, 128, 0},
		{"the background", 20, 540, 255, 255, 255},
	} {
		if !near(img.At(c.x, c.y), c.r, c.g, c.b) {
			t.Errorf("%s at %d,%d is %v", c.what, c.x, c.y, img.At(c.x, c.y))
		}
	}
	if !indexFirst(t, out) {
		t.Error("the index is not first")
	}
	probe, err := exec.Command("ffprobe", "-loglevel", "error", "-show_entries", "stream=codec_name:format=duration:format_tags", "-of", "default=nw=1", out).CombinedOutput()
	if err != nil {
		t.Skipf("no ffprobe: %v", err)
	}
	s := string(probe)
	if !strings.Contains(s, "codec_name=h264") || !strings.Contains(s, "codec_name=aac") || !strings.Contains(s, "duration=3.0") {
		t.Errorf("unexpected file: %s", s)
	}
	if strings.Contains(s, "location") || strings.Contains(s, "38.7") {
		t.Errorf("the place it was filmed went along: %s", s)
	}
}

func TestComposeBlursTheClipBehindItself(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	in := filepath.Join(dir, "in.mp4")
	run(t, "-f", "lavfi", "-i", "color=c=red:s=320x180:r=10:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", in)
	l := Layout{Width: 360, Height: 780, Blur: 0, Audio: -1, Duration: time.Second, Items: []Source{
		{Path: in, Video: true, CX: 180, CY: 390, W: 360, H: 202, CropW: 1, CropH: 1},
	}}
	out := filepath.Join(dir, "out.mp4")
	if err := tool.Compose(context.Background(), l, t.TempDir(), out); err != nil {
		t.Fatalf("Compose: %v", err)
	}
	img := frame(t, out, "0.5")
	if !near(img.At(180, 390), 254, 0, 0) {
		t.Errorf("the clip is %v", img.At(180, 390))
	}
	r, _, _, _ := img.At(180, 60).RGBA()
	if r>>8 < 150 || r>>8 > 240 {
		t.Errorf("the background should be the same red, darker: %v", img.At(180, 60))
	}
}

// Photos are full range and videos are not, and iPhones film in HDR. All of
// them end as the ordinary colours every player shows alike.
func TestComposeKeepsTheColours(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	photo, sdr, hdr := filepath.Join(dir, "a.jpg"), filepath.Join(dir, "b.mp4"), filepath.Join(dir, "c.mp4")
	const orange, tagged = "color=c=0xd08030:s=200x200:r=10:d=1", "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709"
	run(t, "-f", "lavfi", "-i", orange, "-frames:v", "1", "-q:v", "2", photo)
	run(t, "-f", "lavfi", "-i", orange, "-vf", "format=gbrp,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,"+tagged, "-c:v", "libx264", sdr)
	items := []Source{
		{Path: photo, CX: 180, CY: 130, W: 200, H: 200, Rotation: 8, CropW: 1, CropH: 1},
		{Path: sdr, Video: true, CX: 180, CY: 390, W: 200, H: 200, CropW: 1, CropH: 1},
	}
	if tool.isHDR(context.Background(), sdr) {
		t.Error("an ordinary video was taken for HDR")
	}
	// Not every machine can make the HDR sample.
	if err := exec.Command("ffmpeg", "-loglevel", "error", "-i", sdr, "-vf",
		"zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt2020:m=bt2020nc:t=arib-std-b67:r=tv:npl=203,format=yuv420p10le",
		"-c:v", "libx265", "-x265-params", "log-level=error", hdr).Run(); err == nil {
		if !tool.isHDR(context.Background(), hdr) {
			t.Fatal("the HDR video was not noticed")
		}
		items = append(items, Source{Path: hdr, Video: true, CX: 180, CY: 650, W: 200, H: 200, CropW: 1, CropH: 1})
	}
	out := filepath.Join(dir, "out.mp4")
	l := Layout{Width: 360, Height: 780, Blur: -1, Color: color.RGBA{0xd0, 0x80, 0x30, 255}, Audio: -1, Duration: time.Second, Items: items}
	if err := tool.Compose(context.Background(), l, t.TempDir(), out); err != nil {
		t.Fatalf("Compose: %v", err)
	}
	img := frame(t, out, "0.5")
	close := func(c color.Color) bool {
		r, g, b, _ := c.RGBA()
		return math.Abs(float64(r>>8)-0xd0) < 12 && math.Abs(float64(g>>8)-0x80) < 12 && math.Abs(float64(b>>8)-0x30) < 12
	}
	for _, it := range items {
		if c := img.At(int(it.CX), int(it.CY)); !close(c) {
			t.Errorf("%s is %v", filepath.Base(it.Path), c)
		}
	}
	// The same colour behind and in front: a turned photo leaves no line.
	for x := 60; x < 300; x++ {
		for y := 10; y < 250; y++ {
			if c := img.At(x, y); !close(c) {
				t.Fatalf("a line at %d,%d: %v", x, y, c)
			}
		}
	}
	desc, err := exec.Command("ffprobe", "-loglevel", "error", "-show_entries", "stream=pix_fmt,color_range,color_space", "-of", "csv=p=0", out).Output()
	if err == nil && strings.TrimSpace(string(desc)) != "yuv420p,tv,bt709" {
		t.Errorf("marked as %s", desc)
	}
}

func TestComposeReadsNothingButTheFile(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	list := filepath.Join(dir, "list.mp4")
	if err := os.WriteFile(list, []byte("#EXTM3U\n#EXTINF:1,\nfile:///etc/hostname\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	l := Layout{Width: 360, Height: 780, Blur: 0, Audio: -1, Duration: time.Second, Items: []Source{item(list, true)}}
	if err := tool.Compose(context.Background(), l, t.TempDir(), filepath.Join(dir, "out.mp4")); err == nil {
		t.Fatal("a playlist was read as a video")
	}
}
