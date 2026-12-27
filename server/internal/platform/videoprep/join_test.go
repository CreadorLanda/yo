package videoprep

import (
	"context"
	"errors"
	"math"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestReelRefusesWhatTheCameraCannotMake(t *testing.T) {
	good := func() Reel {
		return Reel{Width: 720, Height: 1280, Clips: []Clip{{Path: "a.mp4", Speed: 1}}}
	}
	if err := good().Validate(); err != nil {
		t.Fatalf("an ordinary one was refused: %v", err)
	}
	for name, change := range map[string]func(*Reel){
		"no clips":     func(r *Reel) { r.Clips = nil },
		"too many":     func(r *Reel) { r.Clips = make([]Clip, MaxClips+1) },
		"odd size":     func(r *Reel) { r.Width = 721 },
		"huge":         func(r *Reel) { r.Height = 9000 },
		"stopped":      func(r *Reel) { r.Clips[0].Speed = 0 },
		"backwards":    func(r *Reel) { r.Clips[0].Speed = -1 },
		"far too fast": func(r *Reel) { r.Clips[0].Speed = 100 },
		"not a number": func(r *Reel) { r.Clips[0].Speed = math.NaN() },
	} {
		r := good()
		change(&r)
		if err := r.Validate(); !errors.Is(err, ErrInvalidLayout) {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

func TestTempoStaysWithinWhatTheFilterDoes(t *testing.T) {
	for speed, want := range map[float64]string{1: "", 2: "atempo=2.0000,", 3: "atempo=3.0000,", 0.5: "atempo=0.5000,", 0.3: "atempo=0.5,atempo=0.6000,", 0.25: "atempo=0.5,atempo=0.5000,"} {
		if got := tempo(speed); got != want {
			t.Errorf("%v: got %q, want %q", speed, got, want)
		}
	}
}

func TestJoinPutsTheClipsOneAfterTheOther(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir, work := t.TempDir(), t.TempDir()
	red, blue, green := filepath.Join(dir, "red.mp4"), filepath.Join(dir, "blue.mov"), filepath.Join(dir, "green.mp4")
	// Three that have nothing in common: size, rate, sound.
	run(t, "-f", "lavfi", "-i", "color=c=red:s=360x640:r=30:d=2", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", red)
	run(t, "-f", "lavfi", "-i", "color=c=blue:s=640x360:r=24:d=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", blue)
	run(t, "-f", "lavfi", "-i", "color=c=green:s=720x1280:r=60:d=1", "-f", "lavfi", "-i", "sine=frequency=880:sample_rate=44100:duration=1", "-ac", "1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", green)
	out := filepath.Join(dir, "out.mp4")
	// 2 s as it was, 3 s in one, and 1 s that takes two.
	long, err := tool.Join(context.Background(), Reel{Width: 360, Height: 640, Clips: []Clip{{red, 1}, {blue, 3}, {green, 0.5}}}, work, out)
	if err != nil {
		t.Fatal(err)
	}
	if d := (long - 5*time.Second).Abs(); d > 150*time.Millisecond {
		t.Errorf("it says %v, and is of 5s", long)
	}
	if d := (tool.Length(context.Background(), out) - long).Abs(); d > 100*time.Millisecond {
		t.Errorf("the file is %v long, and %v was said", tool.Length(context.Background(), out), long)
	}
	for at, want := range map[string][3]uint8{"1.0": {255, 0, 0}, "2.5": {0, 0, 255}, "3.5": {0, 128, 0}, "4.7": {0, 128, 0}} {
		img := frame(t, out, at)
		if b := img.Bounds(); b.Dx() != 360 || b.Dy() != 640 {
			t.Fatalf("size %v", b)
		}
		for _, p := range [][2]int{{180, 320}, {4, 4}, {355, 635}} {
			if c := img.At(p[0], p[1]); !near(c, want[0], want[1], want[2]) {
				t.Errorf("at %s, %v is %v, want %v", at, p, c, want)
			}
		}
	}
	// The second was silent, and the third is heard after it.
	for from, loud := range map[string]bool{"0.5": true, "2.3": false, "4": true} {
		b, err := exec.Command("ffmpeg", "-nostdin", "-ss", from, "-t", "0.4", "-i", out, "-af", "volumedetect", "-vn", "-f", "null", "-").CombinedOutput()
		if err != nil {
			t.Fatal(err)
		}
		_, said, _ := strings.Cut(string(b), "max_volume: ")
		db, err := strconv.ParseFloat(strings.Fields(said + " -91")[0], 64)
		if err != nil || (db > -40) != loud {
			t.Errorf("sound at %s: %v dB (%v), want it loud: %v", from, db, err, loud)
		}
	}
}

func TestJoinRefusesOneThatIsTooLongAndOneWithNothing(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	clip := filepath.Join(dir, "a.mp4")
	run(t, "-f", "lavfi", "-i", "color=c=red:s=240x240:r=2:d=50", "-c:v", "libx264", "-pix_fmt", "yuv420p", clip)
	if _, err := tool.Join(context.Background(), Reel{Width: 240, Height: 240, Clips: []Clip{{clip, 0.25}}}, t.TempDir(), filepath.Join(dir, "o.mp4")); !errors.Is(err, ErrInvalidLayout) {
		t.Errorf("200 s of slow motion: %v", err)
	}
	if _, err := tool.Join(context.Background(), Reel{Width: 240, Height: 240, Clips: []Clip{{filepath.Join(dir, "none.mp4"), 1}}}, t.TempDir(), filepath.Join(dir, "p.mp4")); err == nil {
		t.Error("a file that is not there was joined")
	}
}

// A phone does not film at an even pace, and what it says of the length of a
// file is not where the last picture is. Padded without an end, one like that
// never finished.
func TestJoinEndsWithAVideoOfAnUnevenPace(t *testing.T) {
	tool := Find("")
	if !tool.Available() {
		t.Skip("no ffmpeg on this machine")
	}
	dir := t.TempDir()
	clip := filepath.Join(dir, "a.mp4")
	run(t, "-f", "lavfi", "-i", "testsrc=s=360x640:r=30:d=3", "-f", "lavfi", "-i", "sine=duration=3.4",
		"-vf", "select='lt(mod(n,7),2)*lt(n,80)'", "-fps_mode", "vfr", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", clip)
	for _, speed := range []float64{1, 3, 0.3} {
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		out := filepath.Join(dir, num(speed)+".mp4")
		long, err := tool.Join(ctx, Reel{Width: 360, Height: 640, Clips: []Clip{{clip, speed}, {clip, 1}}}, t.TempDir(), out)
		cancel()
		if err != nil {
			t.Fatalf("at %v: %v", speed, err)
		}
		if d := (tool.Length(context.Background(), out) - long).Abs(); d > 100*time.Millisecond {
			t.Errorf("at %v the file is %v long, and %v was said", speed, tool.Length(context.Background(), out), long)
		}
	}
}
