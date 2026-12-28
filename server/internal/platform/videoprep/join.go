package videoprep

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// Join limits. A reel is a minute; the rest is room for what a phone counts
// differently.
const (
	MaxClips      = 30
	MaxJoinLength = 3 * time.Minute
	MinClipSpeed  = 0.25
	MaxClipSpeed  = 4
	// shortestClip is under what the camera lets anybody film.
	shortestClip = 100 * time.Millisecond
)

// Clip is one take of a video filmed in parts. Speed is how fast it plays: 2
// is twice as fast as it was filmed, 0.5 is slow motion.
type Clip struct {
	Path  string
	Speed float64
}

// Reel is clips one after the other, each filling the frame.
type Reel struct {
	Width, Height int
	Clips         []Clip
}

// Validate refuses anything outside what the camera can make.
func (r Reel) Validate() error {
	bad := func(what string) error { return fmt.Errorf("%w: %s", ErrInvalidLayout, what) }
	if r.Width < 240 || r.Width > 1080 || r.Height < 240 || r.Height > 1920 || r.Width%2 != 0 || r.Height%2 != 0 {
		return bad("size")
	}
	if len(r.Clips) == 0 || len(r.Clips) > MaxClips {
		return bad("clips")
	}
	for _, c := range r.Clips {
		if !finite(c.Speed) || c.Speed < MinClipSpeed || c.Speed > MaxClipSpeed {
			return bad("speed")
		}
	}
	return nil
}

// Join makes one MP4 of the clips at out, and says how long it is. work is an
// empty folder for what it needs on the way.
//
// Each clip is made alone, to the same size, rate and kind of sound, and then
// they are put one after the other without touching the picture again: only
// one is open at a time, however many there are. The sound waits as plain
// samples until the end, since each piece of AAC begins with a little silence
// that would be heard at every cut.
func (t Tool) Join(ctx context.Context, r Reel, work, out string) (time.Duration, error) {
	if !t.Available() {
		return 0, ErrUnavailable
	}
	if err := r.Validate(); err != nil {
		return 0, err
	}
	t.Timeout = composeTimeout
	ctx, cancel := context.WithTimeout(ctx, composeTimeout)
	defer cancel()
	var total time.Duration
	var list strings.Builder
	for i, c := range r.Clips {
		filmed, sound := t.about(ctx, c.Path)
		long := time.Duration(float64(filmed) / c.Speed)
		if long < shortestClip {
			return 0, fmt.Errorf("%w: a clip with nothing in it", ErrInvalidLayout)
		}
		// Whole frames, so that picture and sound end together at each cut.
		frames := max(1, int(math.Round(long.Seconds()*composeFPS)))
		long = time.Duration(frames) * time.Second / composeFPS
		if total += long; total > MaxJoinLength {
			return 0, fmt.Errorf("%w: too long", ErrInvalidLayout)
		}
		name := fmt.Sprintf("part-%d.mov", i)
		if err := t.run(ctx, c.args(r.Width, r.Height, frames, long, sound, t.isHDR(ctx, c.Path), filepath.Join(work, name))); err != nil {
			return 0, err
		}
		fmt.Fprintf(&list, "file '%s'\n", name)
	}
	parts := filepath.Join(work, "parts.txt")
	if err := os.WriteFile(parts, []byte(list.String()), 0o600); err != nil {
		return 0, fmt.Errorf("parts: %w", err)
	}
	if err := t.run(ctx, []string{"-nostdin", "-hide_banner", "-loglevel", "error", "-protocol_whitelist", "file",
		"-f", "concat", "-i", parts, "-map", "0:v:0", "-map", "0:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k",
		"-map_metadata", "-1", "-movflags", "+faststart", "-f", "mp4", "-n", out}); err != nil {
		_ = os.Remove(out)
		return 0, err
	}
	if st, err := os.Stat(out); err != nil || st.Size() == 0 {
		_ = os.Remove(out)
		return 0, errors.New("videoprep: nothing joined")
	}
	return total, nil
}

func (c Clip) args(w, h, frames int, long time.Duration, sound, hdr bool, out string) []string {
	args := []string{"-nostdin", "-hide_banner", "-loglevel", "error", "-protocol_whitelist", "file", "-f", "mov", "-i", c.Path}
	from := "[0:a:0]"
	if !sound {
		// Filmed without the microphone. A cut to it must not end the sound of the rest.
		args = append(args, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo")
		from = "[1:a:0]"
	}
	colour := ":" + sameColour + ",format=yuv420p,"
	if hdr {
		colour = "," + fromHDR
	}
	// The last picture and the silence are held up to the end, and no further:
	// held for ever, ffmpeg goes on with some files after both have ended.
	picture := fmt.Sprintf("[0:v:0]setpts=(PTS-STARTPTS)/%s,scale=%d:%d:force_original_aspect_ratio=increase:flags=bicubic%scrop=%d:%d,setsar=1,"+
		"fps=%d,tpad=stop=%d:stop_mode=clone,trim=end_frame=%d,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,format=yuv420p[v]",
		num(c.Speed), w, h, colour, w, h, composeFPS, frames, frames)
	voice := fmt.Sprintf("%sasetpts=PTS-STARTPTS,%saresample=48000,aformat=sample_fmts=s16:channel_layouts=stereo,apad=whole_dur=%s,atrim=0:%s[a]", from, tempo(c.Speed), num(long.Seconds()), num(long.Seconds()))
	return append(args, "-filter_complex", picture+";"+voice, "-map", "[v]", "-map", "[a]", "-map_metadata", "-1", "-map_chapters", "-1",
		"-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-maxrate", "4500k", "-bufsize", "9000k", "-g", strconv.Itoa(2*composeFPS),
		"-video_track_timescale", "30000", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
		"-threads", "4", "-c:a", "pcm_s16le", "-f", "mov", "-n", out)
}

// tempo keeps voices as high as they were at another speed. One filter does
// half as fast at the least, so slower than that takes two.
func tempo(speed float64) string {
	var f string
	for ; speed < 0.5; speed /= 0.5 {
		f += "atempo=0.5,"
	}
	if speed == 1 {
		return f
	}
	return f + "atempo=" + num(speed) + ","
}

// about says how long a video is and whether it has sound.
func (t Tool) about(ctx context.Context, path string) (time.Duration, bool) {
	c, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	desc, _ := exec.CommandContext(c, t.path, "-nostdin", "-hide_banner", "-protocol_whitelist", "file", "-f", "mov", "-i", path).CombinedOutput()
	return t.Length(ctx, path), bytes.Contains(desc, []byte(": Audio: "))
}
