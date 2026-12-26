package videoprep

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

// overlay is a see-through screen with a red square, side wide, in its middle.
func overlay(t *testing.T, w, h, side int) string {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	c := image.Rect(-side/2, -side/2, side/2, side/2).Add(image.Pt(w/2, h/2))
	draw.Draw(img, c, image.NewUniform(color.NRGBA{R: 255, A: 255}), image.Point{}, draw.Src)
	path := filepath.Join(t.TempDir(), "over.png")
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, b.Bytes(), 0o600); err != nil {
		t.Fatal(err)
	}
	return path
}

// photo is green on the left and blue on the right.
func photo(t *testing.T, w, h int, exif byte) string {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.Draw(img, image.Rect(0, 0, w/2, h), image.NewUniform(color.RGBA{G: 200, A: 255}), image.Point{}, draw.Src)
	draw.Draw(img, image.Rect(w/2, 0, w, h), image.NewUniform(color.RGBA{B: 200, A: 255}), image.Point{}, draw.Src)
	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, &jpeg.Options{Quality: 95}); err != nil {
		t.Fatal(err)
	}
	raw := b.Bytes()
	if exif != 0 {
		body := []byte("Exif\x00\x00II*\x00\x08\x00\x00\x00\x01\x00\x12\x01\x03\x00\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00")
		body[6+8+2+8] = exif
		seg := binary.BigEndian.AppendUint16([]byte{0xff, 0xe1}, uint16(len(body)+2))
		raw = append(append(append([]byte{}, raw[:2]...), append(seg, body...)...), raw[2:]...)
	}
	path := filepath.Join(t.TempDir(), "photo.jpg")
	if err := os.WriteFile(path, raw, 0o600); err != nil {
		t.Fatal(err)
	}
	return path
}

func flat(t *testing.T, p Picture) image.Image {
	t.Helper()
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg here")
	}
	out := filepath.Join(t.TempDir(), "out.jpg")
	if err := tool.Flat(context.Background(), p, out); err != nil {
		t.Fatal(err)
	}
	f, err := os.Open(out)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	img, format, err := image.Decode(f)
	if err != nil || format != "jpeg" {
		t.Fatalf("not a JPEG: %s %v", format, err)
	}
	return img
}

func wantSize(t *testing.T, img image.Image, w, h int) {
	t.Helper()
	if b := img.Bounds(); b.Dx() != w || b.Dy() != h {
		t.Fatalf("%dx%d, want %dx%d", b.Dx(), b.Dy(), w, h)
	}
}

func wantColour(t *testing.T, img image.Image, x, y int, r, g, b uint8) {
	t.Helper()
	if got := img.At(x, y); !near(got, r, g, b) {
		t.Errorf("at %d,%d: %v, want %d %d %d", x, y, got, r, g, b)
	}
}

// A story made on a tall phone: the words keep their place over the picture,
// and what goes is the same at the top and at the bottom.
func TestAStoryBecomesOnePicture(t *testing.T) {
	img := flat(t, Picture{Path: photo(t, 900, 900, 0), Mime: "image/jpeg", Overlay: overlay(t, 780, 1688, 200), Story: true})
	wantSize(t, img, 1080, 1920)
	wantColour(t, img, 540, 960, 255, 0, 0)
	wantColour(t, img, 540, 960-130, 255, 0, 0)
	wantColour(t, img, 540-150, 960, 0, 200, 0)
	wantColour(t, img, 540+150, 960, 0, 0, 200)

	// With nothing drawn over it, it fills the same frame.
	wantSize(t, flat(t, Picture{Path: photo(t, 900, 900, 0), Mime: "image/jpeg", Story: true}), 1080, 1920)
	// A screenshot is a PNG, whatever the phone called it.
	wantSize(t, flat(t, Picture{Path: overlay(t, 780, 1688, 200), Mime: "image/jpeg", Overlay: overlay(t, 780, 1688, 200), Story: true}), 1080, 1920)
	// And words alone are a picture too.
	img = flat(t, Picture{Overlay: overlay(t, 780, 1688, 200), Story: true})
	wantSize(t, img, 1080, 1920)
	wantColour(t, img, 540, 960, 255, 0, 0)
	wantColour(t, img, 40, 40, 0, 0, 0)
}

func TestAPhotoOfAPostKeepsItsShapeWithinWhatIsAllowed(t *testing.T) {
	for _, c := range []struct{ w, h, wantW int }{
		{1000, 1000, 1000}, {3000, 2000, 1440}, {900, 1600, 900}, {1079, 1919, 1079}, {2000, 500, 950},
	} {
		img := flat(t, Picture{Path: photo(t, c.w, c.h, 0), Mime: "image/jpeg"})
		b := img.Bounds()
		if shape := float64(b.Dx()) / float64(b.Dy()); c.wantW-b.Dx() > 1 || b.Dx() > c.wantW || shape < 0.8 || shape > 1.91 {
			t.Errorf("%dx%d came out %dx%d", c.w, c.h, b.Dx(), b.Dy())
		}
		wantColour(t, img, 20, 20, 0, 200, 0)
	}
}

func TestAPhotoForAMessageKeepsItsShape(t *testing.T) {
	for _, c := range []struct{ w, h, wantW, wantH int }{{2000, 500, 1440, 360}, {400, 1600, 400, 1600}} {
		b := flat(t, Picture{Path: photo(t, c.w, c.h, 0), Mime: "image/jpeg", Whole: true}).Bounds()
		if b.Dx() != c.wantW || b.Dy() != c.wantH {
			t.Errorf("%dx%d came out %dx%d", c.w, c.h, b.Dx(), b.Dy())
		}
	}
}

func TestAPhotoTakenSidewaysComesOutUpright(t *testing.T) {
	// Turned a quarter clockwise: what was on the left is at the top.
	img := flat(t, Picture{Path: photo(t, 1000, 800, 6), Mime: "image/jpeg"})
	wantSize(t, img, 800, 996)
	wantColour(t, img, 400, 100, 0, 200, 0)
	wantColour(t, img, 400, 900, 0, 0, 200)
}

func TestAVideoStoryCarriesItsWordsAndIsLongEnough(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg here")
	}
	dir := t.TempDir()
	in := filepath.Join(dir, "in.mp4")
	run(t, "-f", "lavfi", "-i", "color=c=0x00c800:s=360x640:r=30:d=1", "-f", "lavfi", "-i", "sine=d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-c:a", "aac", in)
	if got := tool.Length(context.Background(), in); got < 900*time.Millisecond || got > 1200*time.Millisecond {
		t.Fatalf("length %v", got)
	}
	out := filepath.Join(dir, "out.mp4")
	if err := tool.Flat(context.Background(), Picture{Path: in, Mime: "video/mp4", Overlay: overlay(t, 780, 1688, 200), Story: true}, out); err != nil {
		t.Fatal(err)
	}
	if got := tool.Length(context.Background(), out); got < minClip-100*time.Millisecond || got > minClip+200*time.Millisecond {
		t.Errorf("length %v, want %v", got, minClip)
	}
	img := frame(t, out, "2.5")
	wantSize(t, img, 1080, 1920)
	wantColour(t, img, 540, 960, 255, 0, 0)
	wantColour(t, img, 540-200, 960, 0, 200, 0)
	if desc, _ := exec.Command("ffmpeg", "-hide_banner", "-i", out).CombinedOutput(); !bytes.Contains(desc, []byte("Audio: aac")) {
		t.Errorf("the sound is gone: %s", desc)
	}

	// A part of it, in the shape it has.
	part := filepath.Join(dir, "part.mp4")
	if err := tool.Flat(context.Background(), Picture{Path: out, Mime: "video/mp4", From: time.Second, Length: 4 * time.Second}, part); err != nil {
		t.Fatal(err)
	}
	wantSize(t, frame(t, part, "1"), 1080, 1920)

	// And among photos, in a shape that they can have.
	among := filepath.Join(dir, "among.mp4")
	if err := tool.Flat(context.Background(), Picture{Path: in, Mime: "video/mp4", Among: true}, among); err != nil {
		t.Fatal(err)
	}
	if b := frame(t, among, "1").Bounds(); float64(b.Dx())/float64(b.Dy()) < 0.8 {
		t.Errorf("%dx%d is too tall", b.Dx(), b.Dy())
	}
}

func TestWhatCannotBeReadIsRefused(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg here")
	}
	out := filepath.Join(t.TempDir(), "out.jpg")
	heic := filepath.Join(t.TempDir(), "photo.jpg")
	if err := os.WriteFile(heic, []byte("\x00\x00\x00\x18ftypheic\x00\x00\x00\x00heicmif1"), 0o600); err != nil {
		t.Fatal(err)
	}
	for name, p := range map[string]Picture{
		"a format of no use":    {Path: heic, Mime: "image/jpeg"},
		"an overlay not a PNG":  {Path: photo(t, 100, 100, 0), Mime: "image/jpeg", Overlay: photo(t, 780, 1688, 0), Story: true},
		"an overlay of no size": {Path: photo(t, 100, 100, 0), Mime: "image/jpeg", Overlay: overlay(t, 900, 300, 10), Story: true},
		"nothing at all":        {Story: true},
	} {
		if err := tool.Flat(context.Background(), p, out); !errors.Is(err, ErrFormat) && !errors.Is(err, ErrInvalidLayout) {
			t.Errorf("%s: %v", name, err)
		}
		if _, err := os.Stat(out); err == nil {
			t.Errorf("%s: something was written", name)
		}
	}
}
