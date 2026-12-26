package videoprep

import (
	"context"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"math"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// sheet writes a PNG of coloured bands, one above the other.
func sheet(t *testing.T, w, band int, bands ...color.Color) string {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, w, band*len(bands)))
	for i, c := range bands {
		draw.Draw(img, image.Rect(0, i*band, w, (i+1)*band), image.NewUniform(c), image.Point{}, draw.Src)
	}
	path := filepath.Join(t.TempDir(), "sheet.png")
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	if err := png.Encode(f, img); err != nil {
		t.Fatal(err)
	}
	return path
}

func still(v float64) Track { return Track{{0, v}} }

func TestEffectRefusesWhatTheAppCannotMake(t *testing.T) {
	picture := sheet(t, 20, 20, color.White)
	good := func() Layout {
		return Layout{Width: 360, Height: 640, Blur: -1, Audio: -1, Duration: 20 * time.Second, Items: []Source{item("a.mp4", true)}, Effect: &Effect{
			Sheets: []string{picture},
			Layers: []Layer{{W: 1, H: 4, Y: Track{{0, 0.6}, {time.Second, -2}}, CropW: 1, CropH: 1}},
			// The start was cut: its first moments are before zero.
			Zoom: Track{{-2 * time.Second, 1}, {time.Second, 1.6}}, FocusX: 0.4, FocusY: 0.4, Dim: still(0),
		}}
	}
	if err := good().Validate(); err != nil {
		t.Fatalf("a normal effect was refused: %v", err)
	}
	many := make(Track, maxTrackKeys+1)
	for i := range many {
		many[i] = Key{time.Duration(i) * time.Second, 0}
	}
	for name, change := range map[string]func(*Layout){
		"no pictures":            func(l *Layout) { l.Effect.Sheets = nil },
		"no layers":              func(l *Layout) { l.Effect.Layers = nil },
		"too many layers":        func(l *Layout) { l.Effect.Layers = make([]Layer, MaxEffectLayers+1) },
		"a picture not there":    func(l *Layout) { l.Effect.Layers[0].Sheet = 1 },
		"not a picture":          func(l *Layout) { l.Effect.Sheets[0] = "effect_test.go" },
		"no camera":              func(l *Layout) { l.Effect.Zoom = nil },
		"far away":               func(l *Layout) { l.Effect.Zoom = still(0.5) },
		"too close":              func(l *Layout) { l.Effect.Zoom = still(9) },
		"darker than black":      func(l *Layout) { l.Effect.Dim = still(1.1) },
		"looking elsewhere":      func(l *Layout) { l.Effect.FocusX = 2 },
		"not a number":           func(l *Layout) { l.Effect.Layers[0].X = math.NaN() },
		"not a number in a key":  func(l *Layout) { l.Effect.Layers[0].Y[1].Value = math.Inf(1) },
		"back in time":           func(l *Layout) { l.Effect.Layers[0].Y[1].At = 0 },
		"too many keys":          func(l *Layout) { l.Effect.Layers[0].Y = many },
		"a layer of nothing":     func(l *Layout) { l.Effect.Layers[0].H = 0 },
		"a layer as a wall":      func(l *Layout) { l.Effect.Layers[0].W, l.Effect.Layers[0].H = 2, 12 },
		"part of nothing":        func(l *Layout) { l.Effect.Layers[0].CropH = 0 },
		"part past the edge":     func(l *Layout) { l.Effect.Layers[0].CropY = 0.5 },
		"a fade without end":     func(l *Layout) { l.Effect.Layers[0].Fade = time.Hour },
		"a video that is longer": func(l *Layout) { l.Duration = MaxEffectLength + time.Second },
	} {
		l := good()
		change(&l)
		if err := l.Validate(); !errors.Is(err, ErrInvalidLayout) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

func TestEffectRefusesAPictureThatIsHugeInside(t *testing.T) {
	path := filepath.Join(t.TempDir(), "huge.png")
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	// A paletted sheet of one colour: a few kilobytes that open into gigabytes.
	if err := png.Encode(f, image.NewPaletted(image.Rect(0, 0, 8000, 4000), color.Palette{color.White})); err != nil {
		t.Fatal(err)
	}
	if err := checkSheet(path); !errors.Is(err, ErrFormat) {
		t.Fatalf("got %v", err)
	}
}

func TestTrackExpressionIsPlainArithmetic(t *testing.T) {
	if got := still(0.25).expr("t", 640); got != "(160.0000)" {
		t.Errorf("a still value: %s", got)
	}
	got := Track{{-time.Second, 0}, {time.Second, 1}, {2 * time.Second, 1}, {3 * time.Second, 0.5}}.expr("t", 10)
	want := "(0.0000+(10.0000)*st(0,clip((t-(-1.0000))/2.0000,0,1))*ld(0)*(3-2*ld(0))+(-5.0000)*st(0,clip((t-(2.0000))/1.0000,0,1))*ld(0)*(3-2*ld(0)))"
	if got != want {
		t.Errorf("got  %s\nwant %s", got, want)
	}
}

// A line of two bands comes up from the bottom, stops, and the camera closes in
// on it while the video behind darkens; then a word appears beside it.
func TestEffectMovesDarkensAndClosesIn(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	in := filepath.Join(dir, "in.mp4")
	// White on the left half, so that how close the camera is can be read off
	// where the white ends.
	run(t, "-f", "lavfi", "-i", "color=c=black:s=360x640:r=10:d=4", "-vf", "drawbox=x=0:y=0:w=180:h=640:color=white:t=fill,format=yuv420p", "-c:v", "libx264", in)

	red, green, blue := color.NRGBA{255, 0, 0, 255}, color.NRGBA{0, 128, 0, 255}, color.NRGBA{0, 0, 255, 255}
	l := Layout{Width: 360, Height: 640, Blur: -1, Audio: -1, Duration: 4 * time.Second,
		Items: []Source{{Path: in, Video: true, CX: 180, CY: 320, W: 360, H: 640, CropW: 1, CropH: 1}},
		Effect: &Effect{
			Sheets: []string{sheet(t, 30, 100, red, color.Transparent, green), sheet(t, 30, 30, blue)},
			Layers: []Layer{
				// 36 px wide and 192 tall: red, a gap, green.
				{X: 0.45, W: 0.1, H: 0.3, Y: Track{{0, 0.7}, {time.Second, 0.35}}, CropW: 1, CropH: 1},
				{Sheet: 1, X: 0.6, W: 0.1, H: 0.1, Y: still(0.45), CropW: 1, CropH: 1, From: 3 * time.Second, Fade: 200 * time.Millisecond},
			},
			Zoom:   Track{{1500 * time.Millisecond, 1}, {2 * time.Second, 2}},
			FocusX: 0.5, FocusY: 0.5,
			Dim: Track{{1500 * time.Millisecond, 0}, {2 * time.Second, 0.6}},
		}}
	out := filepath.Join(dir, "out.mp4")
	if err := tool.Compose(context.Background(), l, t.TempDir(), out); err != nil {
		t.Fatalf("Compose: %v", err)
	}
	for _, c := range []struct {
		at, what string
		x, y     int
		r, g, b  uint8
	}{
		{"0", "the video before anything", 60, 200, 255, 255, 255},
		{"0", "red at the bottom", 180, 480, 254, 0, 0},
		{"0", "nothing of it in the middle", 175, 300, 255, 255, 255},
		{"1.3", "red once it stopped", 180, 250, 254, 0, 0},
		{"1.3", "green under it", 180, 390, 0, 128, 0},
		{"1.3", "the video through the gap", 175, 320, 255, 255, 255},
		{"2.5", "the video, dark", 60, 200, 102, 102, 102},
		// Twice as close around the middle: what was at 250 is at 180.
		{"2.5", "red, close", 180, 160, 254, 0, 0},
		{"2.5", "red is not darker", 160, 160, 254, 0, 0},
		{"2.5", "twice as wide", 212, 160, 254, 0, 0},
		{"2.5", "but no wider", 225, 160, 0, 0, 0},
		{"2.5", "the word is not there yet", 270, 320, 0, 0, 0},
		{"3.6", "the word", 270, 320, 0, 0, 254},
	} {
		if img := frame(t, out, c.at); !near(img.At(c.x, c.y), c.r, c.g, c.b) {
			t.Errorf("at %s s, %s at %d,%d is %v", c.at, c.what, c.x, c.y, img.At(c.x, c.y))
		}
	}
	if b := frame(t, out, "2").Bounds(); b.Dx() != 360 || b.Dy() != 640 {
		t.Errorf("size %v", b)
	}
}

// What lies on the line has to move with it: a patch covers a mark on a sheet
// three frames tall, and the mark must not show at any moment of the way.
func TestEffectLayersMoveTogether(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	in := filepath.Join(dir, "in.mp4")
	run(t, "-f", "lavfi", "-i", "color=c=black:s=360x640:r=30:d=2", "-pix_fmt", "yuv420p", "-c:v", "libx264", in)
	bands := make([]color.Color, 60)
	for i := range bands {
		bands[i] = color.Transparent
	}
	bands[30] = color.NRGBA{255, 0, 0, 255}
	moves := func(by float64) Track { return Track{{0, by}, {700 * time.Millisecond, by - 1.4}} }
	l := Layout{Width: 360, Height: 640, Blur: -1, Audio: -1, Duration: time.Second,
		Items: []Source{{Path: in, Video: true, CX: 180, CY: 320, W: 360, H: 640, CropW: 1, CropH: 1}},
		Effect: &Effect{
			Sheets: []string{sheet(t, 60, 32, bands...), sheet(t, 60, 60, color.NRGBA{0, 128, 0, 255})},
			Layers: []Layer{
				// Sixty bands of a twentieth of the frame, the thirty-first red.
				{X: 0.2, W: 0.2, H: 3, Y: moves(0), CropW: 1, CropH: 1},
				// The patch, ten pixels larger on every side. It appeared before
				// the start, which was cut.
				{Sheet: 1, X: 0.2 - 10.0/360, W: 0.2 + 20.0/360, H: 0.05 + 20.0/640, Y: moves(1.5 - 10.0/640), CropW: 1, CropH: 1, From: -2 * time.Second, Fade: time.Second},
			},
			Zoom: Track{{0, 1}, {400 * time.Millisecond, 1.5}}, FocusX: 0.3, FocusY: 0.4, Dim: still(0),
		}}
	out := filepath.Join(dir, "out.mp4")
	if err := tool.Compose(context.Background(), l, t.TempDir(), out); err != nil {
		t.Fatalf("Compose: %v", err)
	}
	strip := filepath.Join(dir, "strip.png")
	run(t, "-i", out, "-vf", "scale=180:320:flags=neighbor,tile=30x1", "-frames:v", "1", strip)
	f, err := os.Open(strip)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	img, err := png.Decode(f)
	if err != nil {
		t.Fatal(err)
	}
	patch := 0
	for x := range img.Bounds().Dx() {
		for y := range img.Bounds().Dy() {
			r, g, _, _ := img.At(x, y).RGBA()
			if r>>8 > 120 && g>>8 < 60 {
				t.Fatalf("the mark shows in frame %d at %d,%d", x/180, x%180, y)
			}
			if g>>8 > 90 {
				patch++
			}
		}
	}
	if patch < 10_000 {
		t.Fatalf("the patch was hardly there: %d", patch)
	}
}

func TestNoEffectDrawsNone(t *testing.T) {
	l := Layout{Width: 360, Height: 640, Blur: -1, Audio: -1, Duration: time.Second, Items: []Source{item("a.mp4", true)}}
	args, err := l.args(t.TempDir(), "out.mp4", []bool{false})
	if err != nil {
		t.Fatal(err)
	}
	all := strings.Join(args, " ")
	if strings.Contains(all, "perspective") || strings.Contains(all, "fx") {
		t.Errorf("a plain layout is drawn as before: %s", all)
	}
}
