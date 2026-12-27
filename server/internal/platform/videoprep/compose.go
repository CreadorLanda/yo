package videoprep

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// Compose limits. They bound the memory and the time of one run whatever the
// request says.
const (
	MaxComposeItems  = 6
	MaxComposeLength = 5 * time.Minute
	composeFPS       = 30
	// composeTimeout is for the longest story; most take a few seconds.
	composeTimeout = 6 * time.Minute
)

// ErrInvalidLayout is returned for numbers that make no picture.
var ErrInvalidLayout = errors.New("videoprep: invalid layout")

// Source is one photo or video placed on the canvas. Sizes are canvas pixels,
// Crop* the part of the file shown, as fractions of it.
type Source struct {
	Path  string
	Video bool
	// CX and CY are the middle of the item.
	CX, CY, W, H float64
	// Rotation is in degrees, clockwise.
	Rotation float64
	Radius   float64
	CropX    float64
	CropY    float64
	CropW    float64
	CropH    float64
}

// Layout is a story made of several files, drawn in order over a background:
// a colour, or one of the items blurred.
type Layout struct {
	Width, Height int
	// Blur is the item the background is made of, or -1 for Color.
	Blur  int
	Color color.RGBA
	Items []Source
	// Audio is the item heard, or -1 for none.
	Audio    int
	Duration time.Duration
	// Effect is drawn over all of it while it plays. Nil: none.
	Effect *Effect
}

func finite(v ...float64) bool {
	for _, x := range v {
		if math.IsNaN(x) || math.IsInf(x, 0) {
			return false
		}
	}
	return true
}

// Validate refuses anything outside what the editor can make. Every number
// goes into a command line, so none is passed on unchecked.
func (l Layout) Validate() error {
	bad := func(what string) error { return fmt.Errorf("%w: %s", ErrInvalidLayout, what) }
	if l.Width < 240 || l.Width > 1080 || l.Height < 240 || l.Height > 2640 || l.Width%2 != 0 || l.Height%2 != 0 {
		return bad("size")
	}
	if len(l.Items) == 0 || len(l.Items) > MaxComposeItems {
		return bad("items")
	}
	if l.Blur < -1 || l.Blur >= len(l.Items) || l.Audio < -1 || l.Audio >= len(l.Items) {
		return bad("index")
	}
	if l.Audio >= 0 && !l.Items[l.Audio].Video {
		return bad("audio")
	}
	if l.Duration < 500*time.Millisecond || l.Duration > MaxComposeLength {
		return bad("duration")
	}
	cw, ch := float64(l.Width), float64(l.Height)
	for _, it := range l.Items {
		if !finite(it.CX, it.CY, it.W, it.H, it.Rotation, it.Radius, it.CropX, it.CropY, it.CropW, it.CropH) {
			return bad("number")
		}
		// A turned item may be larger than the canvas; the area is what costs.
		if it.W < 2 || it.H < 2 || it.W > 12*cw || it.H > 12*ch || it.W*it.H > 12*cw*ch {
			return bad("item size")
		}
		if it.CX < -cw || it.CX > 2*cw || it.CY < -ch || it.CY > 2*ch || math.Abs(it.Rotation) > 360 {
			return bad("item place")
		}
		if it.Radius < 0 || it.Radius > cw/2 {
			return bad("radius")
		}
		const eps = 0.001
		if it.CropX < -eps || it.CropY < -eps || it.CropW < 0.01 || it.CropH < 0.01 ||
			it.CropX+it.CropW > 1+eps || it.CropY+it.CropH > 1+eps {
			return bad("crop")
		}
	}
	if l.Effect != nil {
		return l.Effect.validate(l.Duration)
	}
	return nil
}

func evenPx(v float64) int { return max(2, 2*int(math.Round(v/2))) }

func num(v float64) string { return strconv.FormatFloat(v, 'f', 4, 64) }

// Compose draws the layout into a single MP4 at out. work is an empty folder
// for what it needs on the way.
func (t Tool) Compose(ctx context.Context, l Layout, work, out string) error {
	if !t.Available() {
		return ErrUnavailable
	}
	if err := l.Validate(); err != nil {
		return err
	}
	hdr := make([]bool, len(l.Items))
	for i, it := range l.Items {
		hdr[i] = it.Video && t.isHDR(ctx, it.Path)
	}
	args, err := l.args(work, out, hdr)
	if err != nil {
		return err
	}
	t.Timeout = composeTimeout
	if err := t.run(ctx, args); err != nil {
		_ = os.Remove(out)
		return err
	}
	if st, err := os.Stat(out); err != nil || st.Size() == 0 {
		_ = os.Remove(out)
		return errors.New("videoprep: nothing composed")
	}
	return nil
}

// isHDR says whether a video was filmed in HDR, as iPhones do unless told not
// to. Put on the canvas as it is, it comes out pale.
func (t Tool) isHDR(ctx context.Context, path string) bool {
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	// With no output named, ffmpeg describes the input and stops with an error.
	desc, _ := exec.CommandContext(ctx, t.path, "-nostdin", "-hide_banner", "-protocol_whitelist", "file", "-f", "mov", "-i", path).CombinedOutput()
	if !bytes.Contains(desc, []byte("arib-std-b67")) && !bytes.Contains(desc, []byte("smpte2084")) {
		return false
	}
	// Not every ffmpeg is built with the filter that converts it.
	filters, _ := exec.CommandContext(ctx, t.path, "-hide_banner", "-filters").Output()
	return bytes.Contains(filters, []byte(" zscale "))
}

const (
	// sameColour brings every file to one range and matrix. A photo is full
	// range and a video is not: left alone, the first item decided for the
	// whole file, and players that ignore the mark showed other colours.
	sameColour = "out_range=tv:out_color_matrix=bt709"
	// fromHDR brings HDR to ordinary colour: white at 203 nits, what is
	// brighter pressed under it instead of cut off.
	fromHDR = "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:param=0.6:desat=0," +
		"zscale=t=bt709:m=bt709:r=tv,format=yuv420p,"
)

// args writes the corner masks into work and builds the command. hdr marks the
// items that need their colours converted.
func (l Layout) args(work, out string, hdr []bool) ([]string, error) {
	args := []string{"-nostdin", "-hide_banner", "-loglevel", "error", "-filter_complex_threads", "2"}
	for _, it := range l.Items {
		args = append(args, "-protocol_whitelist", "file")
		if it.Video {
			// Shorter clips start over until the story ends.
			args = append(args, "-stream_loop", "-1", "-f", "mov", "-i", it.Path)
		} else {
			args = append(args, "-f", "image2", "-pattern_type", "none", "-c:v", "mjpeg", "-i", it.Path)
		}
	}

	var g strings.Builder
	inputs := len(l.Items)
	for i, it := range l.Items {
		w, h := evenPx(it.W), evenPx(it.H)
		from := fmt.Sprintf("[%d:v:0]", i)
		if l.Blur == i {
			// The background shows the whole item, so it is taken before the crop.
			fmt.Fprintf(&g, "%ssplit[b%d][f%d];", from, i, i)
			from = fmt.Sprintf("[f%d]", i)
		}
		fmt.Fprintf(&g, "%scrop=w=iw*%s:h=ih*%s:x=iw*%s:y=ih*%s,", from,
			num(math.Min(1, it.CropW)), num(math.Min(1, it.CropH)), num(math.Max(0, it.CropX)), num(math.Max(0, it.CropY)))
		// Made small first: converting HDR takes far longer than scaling.
		if hdr[i] {
			fmt.Fprintf(&g, "scale=%d:%d:flags=bicubic,%ssetsar=1,", w, h, fromHDR)
		} else {
			fmt.Fprintf(&g, "scale=%d:%d:flags=bicubic:%s,format=yuv420p,setsar=1,", w, h, sameColour)
		}
		if it.Video {
			fmt.Fprintf(&g, "fps=%d,", composeFPS)
		}
		margin := 0
		if it.Rotation != 0 {
			// A turned edge mixes with what is just outside it. Its own last
			// pixels are repeated there, so it does not mix with black and end
			// in a dark line; the mask hides them.
			margin = 2
			fmt.Fprintf(&g, "pad=iw+%d:ih+%d:%d:%d,fillborders=%d:%d:%d:%d:smear,",
				2*margin, 2*margin, margin, margin, margin, margin, margin, margin)
		}
		if it.Radius >= 1 || margin > 0 {
			mask := filepath.Join(work, fmt.Sprintf("mask-%d.png", i))
			if err := writeMask(mask, w, h, it.Radius, margin); err != nil {
				return nil, err
			}
			args = append(args, "-protocol_whitelist", "file", "-f", "image2", "-pattern_type", "none", "-i", mask)
			fmt.Fprintf(&g, "format=yuva420p[p%d];[%d:v:0]format=gray[m%d];[p%d][m%d]alphamerge,", i, inputs, i, i, i)
			inputs++
		}
		if it.Rotation != 0 {
			a := num(it.Rotation * math.Pi / 180)
			// The empty corners need a see-through colour.
			fmt.Fprintf(&g, "rotate=%s:c=black@0:ow=rotw(%s):oh=roth(%s),", a, a, a)
		}
		if !it.Video {
			// Drawn once and held, not decoded again for every frame.
			fmt.Fprintf(&g, "loop=loop=-1:size=1:start=0,setpts=N/%d/TB,", composeFPS)
		}
		fmt.Fprintf(&g, "null[v%d];", i)
	}

	if l.Blur >= 0 {
		// Blurred small and then enlarged: the same look for a fraction of the work.
		sw, sh := evenPx(float64(l.Width)/8), evenPx(float64(l.Height)/8)
		hold := fmt.Sprintf("fps=%d", composeFPS)
		if !l.Items[l.Blur].Video {
			hold = fmt.Sprintf("loop=loop=-1:size=1:start=0,setpts=N/%d/TB", composeFPS)
		}
		colour := ":" + sameColour + ",format=yuv420p,"
		if hdr[l.Blur] {
			colour = "," + fromHDR
		}
		// As a sheet of black over it would: every channel towards black, which
		// is 16 for light and 128 for colour.
		dark := num(1 - BackdropShade)
		fmt.Fprintf(&g, "[b%d]scale=%d:%d:force_original_aspect_ratio=increase:flags=area%scrop=%d:%d,gblur=sigma=%s,"+
			"lutyuv=y='(val-16)*%s+16':u='(val-128)*%s+128':v='(val-128)*%s+128',scale=%d:%d:flags=bilinear,setsar=1,%s[bg];",
			l.Blur, sw, sh, colour, sw, sh, num(float64(sw)*BackdropBlur), dark, dark, dark, l.Width, l.Height, hold)
	} else {
		fmt.Fprintf(&g, "color=c=0x%02x%02x%02x:s=%dx%d:r=%d,format=gbrp,scale=%s,format=yuv420p[bg];",
			l.Color.R, l.Color.G, l.Color.B, l.Width, l.Height, composeFPS, sameColour)
	}
	last := "bg"
	for i, it := range l.Items {
		fmt.Fprintf(&g, "[%s][v%d]overlay=x=%s-w/2:y=%s-h/2[o%d];", last, i, num(it.CX), num(it.CY), i)
		last = fmt.Sprintf("o%d", i)
	}
	if l.Effect != nil {
		for _, sheet := range l.Effect.Sheets {
			args = append(args, "-protocol_whitelist", "file", "-f", "image2", "-pattern_type", "none", "-c:v", "png", "-i", sheet)
		}
		g.WriteString(l.Effect.graph(last, "fx", inputs, l.Width, l.Height))
		last = "fx"
	}
	fmt.Fprintf(&g, "[%s]setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,format=yuv420p[out]", last)

	args = append(args, "-filter_complex", g.String(), "-map", "[out]")
	if l.Audio >= 0 {
		args = append(args, "-map", fmt.Sprintf("%d:a:0?", l.Audio), "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000")
	}
	// No metadata: a phone writes where it was filmed into the file.
	return append(args, "-map_metadata", "-1", "-map_chapters", "-1",
		"-t", num(l.Duration.Seconds()), "-r", strconv.Itoa(composeFPS),
		"-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-maxrate", "3500k", "-bufsize", "7000k",
		"-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
		"-threads", "4", "-movflags", "+faststart", "-f", "mp4", "-n", out), nil
}

// The background of the editor's own preview: how far it is blurred, as a
// share of its width, and how much darker it is than the item.
const (
	BackdropBlur  = 0.06
	BackdropShade = 0.18
)

// writeMask draws a rounded rectangle, white on black, with soft edges and a
// black margin around it.
func writeMask(path string, w, h int, radius float64, margin int) error {
	r := math.Min(math.Max(0, radius), math.Min(float64(w), float64(h))/2)
	img := image.NewGray(image.Rect(0, 0, w+2*margin, h+2*margin))
	for y := 0; y < h; y++ {
		// How far into a corner's band this row is.
		dy := math.Max(r-(float64(y)+0.5), (float64(y)+0.5)-(float64(h)-r))
		start := (y+margin)*img.Stride + margin
		row := img.Pix[start : start+w]
		for x := range row {
			dx := math.Max(r-(float64(x)+0.5), (float64(x)+0.5)-(float64(w)-r))
			v := 255.0
			if dx > 0 && dy > 0 {
				v = 255 * math.Max(0, math.Min(1, r-math.Hypot(dx, dy)+0.5))
			}
			row[x] = uint8(v)
		}
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o600)
	if err != nil {
		return fmt.Errorf("mask: %w", err)
	}
	if err := png.Encode(f, img); err != nil {
		_ = f.Close()
		return fmt.Errorf("mask: %w", err)
	}
	return f.Close()
}
