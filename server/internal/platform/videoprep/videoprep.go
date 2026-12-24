// Package videoprep gets an uploaded video ready to be watched (#535): the
// index moved to the front of the file so playback starts at once instead of
// after the whole file is fetched, and a still to show while it loads.
//
// It needs ffmpeg and does nothing without it: a server that has none keeps
// serving the file as uploaded.
//
// The input is a file a stranger sent. ffmpeg can be made to read other files
// or addresses through playlist-like inputs, so it is held to a single local
// MP4/MOV demuxer, with every network protocol off and a time limit.
package videoprep

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"time"
)

// Tool runs ffmpeg. The zero value is unavailable.
type Tool struct {
	path string
	// Timeout bounds one run.
	Timeout time.Duration
}

// Find looks for ffmpeg: the given path if there is one, else the PATH.
func Find(path string) Tool {
	if path == "" {
		path = "ffmpeg"
	}
	p, err := exec.LookPath(path)
	if err != nil {
		return Tool{}
	}
	return Tool{path: p, Timeout: 2 * time.Minute}
}

// Available says whether ffmpeg was found.
func (t Tool) Available() bool { return t.path != "" }

// ErrUnavailable is returned when there is no ffmpeg.
var ErrUnavailable = errors.New("videoprep: ffmpeg not available")

// safeInput is placed before -i: a local MP4/MOV only, no network or
// playlist protocols.
func safeInput(in string) []string {
	return []string{"-nostdin", "-hide_banner", "-loglevel", "error", "-protocol_whitelist", "file", "-f", "mov", "-i", in}
}

func (t Tool) run(ctx context.Context, args []string) error {
	if !t.Available() {
		return ErrUnavailable
	}
	to := t.Timeout
	if to <= 0 {
		to = 2 * time.Minute
	}
	ctx, cancel := context.WithTimeout(ctx, to)
	defer cancel()
	cmd := exec.CommandContext(ctx, t.path, args...)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("ffmpeg: %w: %s", err, truncate(stderr.String(), 300))
	}
	return nil
}

func truncate(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}

// Faststart copies in to out with the index first. The streams are copied, not
// re-encoded, so it is quick and the picture loses nothing. Only picture and
// sound go along: the tags a phone writes say where the video was filmed, and
// its extra data tracks do not fit in an MP4. out must not exist.
func (t Tool) Faststart(ctx context.Context, in, out string) error {
	if _, err := os.Stat(out); err == nil {
		return errors.New("videoprep: output exists")
	}
	args := append(safeInput(in), "-map", "0:V", "-map", "0:a?", "-map_metadata", "-1", "-c", "copy", "-movflags", "+faststart", "-f", "mp4", out)
	if err := t.run(ctx, args); err != nil {
		_ = os.Remove(out)
		return err
	}
	return nil
}

// Poster writes one frame of the video as a JPEG, at most 720 px wide.
func (t Tool) Poster(ctx context.Context, in, out string, atSec float64) error {
	if _, err := os.Stat(out); err == nil {
		return errors.New("videoprep: output exists")
	}
	args := append(safeInput(in),
		"-ss", fmt.Sprintf("%.2f", atSec), "-frames:v", "1",
		"-vf", "scale='min(720,iw)':-2", "-q:v", "4", "-f", "image2", "-n", out)
	if err := t.run(ctx, args); err != nil {
		_ = os.Remove(out)
		return err
	}
	st, err := os.Stat(out)
	if err != nil || st.Size() == 0 {
		_ = os.Remove(out)
		return errors.New("videoprep: no frame")
	}
	return nil
}
