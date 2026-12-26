package videoprep

import (
	"fmt"
	"image/png"
	"math"
	"os"
	"strconv"
	"strings"
	"time"
)

// An effect is drawn over a finished layout while it plays: pictures that
// move, and a camera that closes in on them and darkens what is behind. What
// it looks like is up to the app, which draws the pictures and sends where
// each one is and when; the same numbers move the preview on the phone.

// Effect limits.
const (
	MaxEffectSheets = 4
	MaxEffectLayers = 24
	// MaxEffectLength is the longest video that can carry one. It takes about
	// twice the work of a plain one.
	MaxEffectLength = 2 * time.Minute
	maxTrackKeys    = 64
	maxEffectKeys   = 1200
	maxEffectZoom   = 3
	// maxSheetPixels bounds what one picture takes once decoded.
	maxSheetPixels = 24_000_000
)

// Key is a value and the moment it is reached.
type Key struct {
	At    time.Duration
	Value float64
}

// Track is a value that changes over time: it eases from each key to the next,
// and stays still before the first and after the last. A key may lie before
// the start, when the beginning of the video was cut.
type Track []Key

// Layer is a part of one of the effect's pictures. X, Y, W and H are fractions
// of the frame, Y being the top edge; Crop* is the part of the picture shown.
type Layer struct {
	Sheet        int
	X, W, H      float64
	Y            Track
	CropX, CropY float64
	CropW, CropH float64
	From, Fade   time.Duration
}

// Effect is drawn over the whole frame.
type Effect struct {
	// Sheets are PNG files.
	Sheets []string
	Layers []Layer
	// Zoom is how close the camera is, 1 being the whole frame. FocusX and
	// FocusY are the point it closes in on, which stays where it is.
	Zoom           Track
	FocusX, FocusY float64
	// Dim is how dark the video is, from 0 to 1. The layers stay as they are.
	Dim Track
}

func (t Track) within(low, high float64) bool {
	if len(t) == 0 || len(t) > maxTrackKeys {
		return false
	}
	for i, k := range t {
		if !finite(k.Value) || k.Value < low || k.Value > high || k.At < -MaxComposeLength || k.At > MaxComposeLength {
			return false
		}
		if i > 0 && k.At <= t[i-1].At {
			return false
		}
	}
	return true
}

func (t Track) highest() float64 {
	top := math.Inf(-1)
	for _, k := range t {
		top = math.Max(top, k.Value)
	}
	return top
}

// expr is the track times scale as an ffmpeg expression of the time in clock.
func (t Track) expr(clock string, scale float64) string {
	var b strings.Builder
	b.WriteString("(" + num(t[0].Value*scale))
	for i := 1; i < len(t); i++ {
		from, to := t[i-1], t[i]
		change := (to.Value - from.Value) * scale
		if math.Abs(change) < 0.0001 {
			continue
		}
		// Smoothstep: 3u²-2u³, u going from 0 to 1 between the two keys.
		fmt.Fprintf(&b, "+(%s)*st(0,clip((%s-(%s))/%s,0,1))*ld(0)*(3-2*ld(0))",
			num(change), clock, num(from.At.Seconds()), num((to.At - from.At).Seconds()))
	}
	b.WriteString(")")
	return b.String()
}

func (e Effect) validate(length time.Duration) error {
	bad := func(what string) error { return fmt.Errorf("%w: effect %s", ErrInvalidLayout, what) }
	if length > MaxEffectLength {
		return bad("duration")
	}
	if len(e.Sheets) == 0 || len(e.Sheets) > MaxEffectSheets || len(e.Layers) == 0 || len(e.Layers) > MaxEffectLayers {
		return bad("layers")
	}
	if !e.Zoom.within(1, maxEffectZoom) || !e.Dim.within(0, 1) {
		return bad("camera")
	}
	if !finite(e.FocusX, e.FocusY) || e.FocusX < 0 || e.FocusX > 1 || e.FocusY < 0 || e.FocusY > 1 {
		return bad("focus")
	}
	keys := len(e.Zoom) + len(e.Dim)
	for _, l := range e.Layers {
		if l.Sheet < 0 || l.Sheet >= len(e.Sheets) {
			return bad("sheet")
		}
		if !finite(l.X, l.W, l.H, l.CropX, l.CropY, l.CropW, l.CropH) {
			return bad("number")
		}
		// A sheet that scrolls is several frames tall; the area is what costs.
		if l.W < 0.005 || l.H < 0.002 || l.W > 2 || l.H > 12 || l.W*l.H > 12 || l.X < -2 || l.X > 2 {
			return bad("size")
		}
		if !l.Y.within(-20, 20) {
			return bad("track")
		}
		const eps = 0.001
		if l.CropX < -eps || l.CropY < -eps || l.CropW < 0.001 || l.CropH < 0.001 ||
			l.CropX+l.CropW > 1+eps || l.CropY+l.CropH > 1+eps {
			return bad("crop")
		}
		if l.From < -MaxComposeLength || l.From > MaxComposeLength || l.Fade < 0 || l.Fade > 10*time.Second {
			return bad("time")
		}
		keys += len(l.Y)
	}
	if keys > maxEffectKeys {
		return bad("keys")
	}
	for _, s := range e.Sheets {
		if err := checkSheet(s); err != nil {
			return bad("sheet")
		}
	}
	return nil
}

// checkSheet looks at what is in the file before ffmpeg opens it: that it is a
// PNG, and how large it becomes.
func checkSheet(path string) error {
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	c, err := png.DecodeConfig(f)
	if err != nil {
		return err
	}
	if c.Width < 1 || c.Height < 1 || c.Width > 8192 || c.Height > 16384 || c.Width*c.Height > maxSheetPixels {
		return ErrFormat
	}
	return nil
}

// gone is when the layer has left through the top for good, and whether it
// does. The camera closing in only takes it further away.
func (l Layer) gone() (time.Duration, bool) {
	at, left := time.Duration(0), false
	for i := len(l.Y) - 1; i >= 0 && l.Y[i].Value+l.H < -0.01; i-- {
		at, left = l.Y[i].At, true
	}
	return at, left && at > 0
}

// graph draws the effect over [in] and leaves [out], both w by h. first is the
// input the sheets start at.
//
// The camera closes in on the video and on each layer apart, not on the
// finished frame: words enlarged with it would be soft, or the whole frame
// would have to be drawn larger, which took four times as long.
func (e Effect) graph(in, out string, first, w, h int) string {
	var g strings.Builder
	fw, fh := float64(w), float64(h)
	near := e.Zoom.highest()

	// Only the video darkens: the words over it are what is being read. Every
	// channel goes towards black, which is 16 for light and 128 for colour.
	last := in
	if e.Dim.highest() > 0 {
		d := "(1-" + e.Dim.expr("t", 1) + ")"
		fmt.Fprintf(&g, "[%s]eq=eval=frame:contrast='%s':brightness='(%s-1)/2':saturation='%s'[fxd];", last, d, d, d)
		last = "fxd"
	}
	if near > 1 {
		// The part of the frame the camera sees, its corners sent to the
		// corners of the picture. The point it looks at does not move.
		z := e.Zoom.expr(fmt.Sprintf("on/%d", composeFPS), 1)
		x0 := fmt.Sprintf("W*%s*(1-1/%s)", num(e.FocusX), z)
		y0 := fmt.Sprintf("H*%s*(1-1/%s)", num(e.FocusY), z)
		x1, y1 := fmt.Sprintf("%s+W/%s", x0, z), fmt.Sprintf("%s+H/%s", y0, z)
		fmt.Fprintf(&g, "[%s]perspective=x0='%s':y0='%s':x1='%s':y1='%s':x2='%s':y2='%s':x3='%s':y3='%s':interpolation=linear:eval=frame:enable='gt(%s,1.0001)'[fxz];",
			last, x0, y0, x1, y0, x0, y1, x1, y1, e.Zoom.expr("t", 1))
		last = "fxz"
	}

	uses := make([]int, len(e.Sheets))
	for _, l := range e.Layers {
		uses[l.Sheet]++
	}
	for i, n := range uses {
		if n == 0 {
			continue
		}
		fmt.Fprintf(&g, "[%d:v:0]format=rgba,split=%d", first+i, n)
		for k := range n {
			fmt.Fprintf(&g, "[fxs%d_%d]", i, k)
		}
		g.WriteString(";")
	}
	zoom := e.Zoom.expr("t", 1)
	seen := make([]int, len(e.Sheets))
	for i, l := range e.Layers {
		// Kept as large as it gets, so that it is sharp there, and made
		// smaller from that.
		lw, lh := evenPx(l.W*fw*near), evenPx(l.H*fh*near)
		fmt.Fprintf(&g, "[fxs%d_%d]crop=w=iw*%s:h=ih*%s:x=iw*%s:y=ih*%s,scale=%d:%d:flags=bicubic:%s,format=yuva420p,setsar=1",
			l.Sheet, seen[l.Sheet], num6(math.Min(1, l.CropW)), num6(math.Min(1, l.CropH)), num6(math.Max(0, l.CropX)), num6(math.Max(0, l.CropY)),
			lw, lh, sameColour)
		seen[l.Sheet]++

		// One frame held, from when it appears to when it is gone. It counts in
		// whole frames, as the video does: in the 1/25 of a still picture some
		// came one late, and a layer and what it lies on moved apart.
		from := math.Round(math.Max(0, l.From.Seconds())*composeFPS) / composeFPS
		fmt.Fprintf(&g, ",loop=loop=-1:size=1:start=0,settb=1/%d,setpts=N+%d", composeFPS, int(math.Round(from*composeFPS)))
		if end, ok := l.gone(); ok {
			fmt.Fprintf(&g, ",trim=end=%s", num(math.Max(from+0.1, end.Seconds())))
		}
		y := l.Y.expr("t", fh)
		if lh > evenPx(fh*near) {
			// Of a line several frames tall, only what is in this one.
			top := fmt.Sprintf("clip(-%s*%s,0,%d)", y, num(near), lh-evenPx(fh*near))
			lh = evenPx(fh * near)
			fmt.Fprintf(&g, ",crop=w=%d:h=%d:x=0:y='%s'", lw, lh, top)
			y = fmt.Sprintf("(%s+%s/%s)", y, top, num(near))
		}
		if l.From+l.Fade > 0 && l.Fade > 0 {
			fmt.Fprintf(&g, ",fade=t=in:st=%s:d=%s:alpha=1", num(from), num(math.Min(l.Fade.Seconds(), (l.From+l.Fade).Seconds())))
		}
		x := num(l.X * fw)
		if near > 1 {
			fmt.Fprintf(&g, ",scale=eval=frame:w='2*round(%d*%s/%s/2)':h='2*round(%d*%s/%s/2)':flags=bicubic", lw, zoom, num(near), lh, zoom, num(near))
			x = fmt.Sprintf("%s+(%s-%s)*%s", num(e.FocusX*fw), x, num(e.FocusX*fw), zoom)
			y = fmt.Sprintf("%s+(%s-%s)*%s", num(e.FocusY*fh), y, num(e.FocusY*fh), zoom)
		}
		fmt.Fprintf(&g, "[fxl%d];[%s][fxl%d]overlay=eof_action=pass:x='%s':y='%s'[fxo%d];", i, last, i, x, y, i)
		last = fmt.Sprintf("fxo%d", i)
	}
	fmt.Fprintf(&g, "[%s]null[%s];", last, out)
	return g.String()
}

// num6 is for a share of a tall picture, where four decimals are a whole line.
func num6(v float64) string { return strconv.FormatFloat(v, 'f', 6, 64) }
