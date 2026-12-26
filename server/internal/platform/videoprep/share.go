package videoprep

import (
	"bufio"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"image/png"
	"io"
	"math"
	"net/http"
	"os"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Photos and videos made ready for another social app: a story becomes one
// flat picture, or one flat video, with its words and stickers in it, because
// only Yo can draw those over it.

const (
	// The size of a story everywhere else.
	storyWidth, storyHeight = 1080, 1920
	// postWidth is the widest a photo of a post is kept.
	postWidth = 1440
	// The shapes a photo of a post may have, as width over height: 4:5 to
	// 1.91:1, and a little inside, since pixels are whole. Anything longer is
	// cut to the nearest one.
	minPostShape, maxPostShape = 0.803, 1.90
	// minClip is the shortest video the other apps take. A shorter one starts
	// over until it is that long.
	minClip      = 3 * time.Second
	maxShareKbit = 270 * 8 * 1000
	// shareTimeout is for the longest video.
	shareTimeout = 8 * time.Minute
)

// ErrFormat is a file in a format this cannot read.
var ErrFormat = errors.New("videoprep: format not supported")

// decoders are the photo formats read here, and what reads each.
var decoders = map[string]string{"image/jpeg": "mjpeg", "image/png": "png", "image/webp": "webp"}

// photoType is the format of a photo by what is in the file. The name it was
// sent with is often another: a screenshot arrives as a JPEG and is a PNG.
func photoType(path string) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()
	head := make([]byte, 512)
	n, _ := io.ReadFull(f, head)
	return http.DetectContentType(head[:n])
}

// Picture is what a flat photo or video is made of.
type Picture struct {
	// Path and Mime are the photo or the video. Empty: only the overlay. Of a
	// photo, Mime only says that it is one.
	Path, Mime string
	// Overlay is a PNG drawn over all of it, the shape of the screen the story
	// was made on. Empty: none.
	Overlay string
	// Story fills 9:16. Otherwise the shape is kept, within what a post allows.
	Story bool
	// Among cuts a video of a post to the shapes a photo may have.
	Among bool
	// Whole keeps a photo's shape, however long or wide: it is not for a post.
	Whole bool
	// From and Length are the part of a video to take. Zero Length: all of it.
	From, Length time.Duration
}

func (p Picture) video() bool { return p.Mime == "video/mp4" || p.Mime == "video/quicktime" }

// Flat writes the picture at out: a JPEG for a photo or for words alone, an
// MP4 for a video. out must not exist.
func (t Tool) Flat(ctx context.Context, p Picture, out string) error {
	if !t.Available() {
		return ErrUnavailable
	}
	args, err := t.flatArgs(ctx, p, out)
	if err != nil {
		return err
	}
	t.Timeout = shareTimeout
	if err := t.run(ctx, args); err != nil {
		_ = os.Remove(out)
		return err
	}
	if st, err := os.Stat(out); err != nil || st.Size() == 0 {
		_ = os.Remove(out)
		return errors.New("videoprep: nothing written")
	}
	return nil
}

func (t Tool) flatArgs(ctx context.Context, p Picture, out string) ([]string, error) {
	args := []string{"-nostdin", "-hide_banner", "-loglevel", "error", "-filter_complex_threads", "2"}
	video := p.video()
	var turn string
	switch {
	case p.Path == "":
		if p.Overlay == "" {
			return nil, ErrInvalidLayout
		}
		args = append(args, "-f", "lavfi", "-i", "color=c=black:s=16x16:r=1")
	case video:
		args = append(args, "-protocol_whitelist", "file", "-stream_loop", "-1", "-f", "mov")
		if p.From > 0 {
			args = append(args, "-ss", num(p.From.Seconds()))
		}
		args = append(args, "-i", p.Path)
	default:
		kind := photoType(p.Path)
		dec, ok := decoders[kind]
		if !ok {
			return nil, ErrFormat
		}
		if kind == "image/jpeg" {
			turn = turns[orientation(p.Path)]
		}
		args = append(args, "-protocol_whitelist", "file", "-noautorotate", "-f", "image2", "-pattern_type", "none", "-c:v", dec, "-i", p.Path)
	}

	colour := ":" + sameColour + ",format=yuv420p"
	if video && t.isHDR(ctx, p.Path) {
		colour = "," + strings.TrimSuffix(fromHDR, ",")
	}
	if !video {
		// A photo is kept as sharp in colour as it came, and full range.
		colour = ",format=gbrp"
	}
	var g strings.Builder
	switch {
	case p.Overlay != "":
		w, h, err := overlaySize(p.Overlay)
		if err != nil {
			return nil, err
		}
		args = append(args, "-protocol_whitelist", "file", "-f", "image2", "-pattern_type", "none", "-c:v", "png", "-i", p.Overlay)
		// On the screen it was made on, the picture covers everything. That is
		// drawn first, so that the words stay where they were put on it, and
		// then the top and the bottom, where nothing can be put, are left out.
		fmt.Fprintf(&g, "[0:v:0]%sscale=%d:%d:force_original_aspect_ratio=increase:flags=bicubic%s,crop=%d:%d,setsar=1[p];", turn, w, h, colour, w, h)
		over := ",format=gbrap"
		if video {
			over = ":" + sameColour + ",format=yuva420p"
		}
		fmt.Fprintf(&g, "[1:v:0]scale=%d:%d:flags=bicubic%s[o];[p][o]overlay=0:0:format=auto,", w, h, over)
		fmt.Fprintf(&g, "crop=%d:%d", storyWidth, min(h, storyHeight))
		if h < storyHeight {
			fmt.Fprintf(&g, ",pad=%d:%d:0:(oh-ih)/2:black", storyWidth, storyHeight)
		}
	case p.Story:
		fmt.Fprintf(&g, "[0:v:0]%sscale=%d:%d:force_original_aspect_ratio=increase:flags=bicubic%s,crop=%d:%d,setsar=1",
			turn, storyWidth, storyHeight, colour, storyWidth, storyHeight)
	case video:
		// A video of a post keeps its shape, no larger than it needs to be.
		if p.Among {
			turn = fmt.Sprintf("crop=w='min(iw,ih*%s)':h='min(ih,iw/%s)',", num(maxPostShape), num(minPostShape))
		}
		fmt.Fprintf(&g, "[0:v:0]%sscale=w='min(iw,%d)':h='min(ih,%d)':force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bicubic%s,setsar=1",
			turn, storyHeight, storyHeight, colour)
	case p.Whole:
		fmt.Fprintf(&g, "[0:v:0]%sscale=w='min(iw,%d)':h=-2:flags=bicubic%s,setsar=1", turn, postWidth, colour)
	default:
		fmt.Fprintf(&g, "[0:v:0]%scrop=w='min(iw,ih*%s)':h='min(ih,iw/%s)',scale=w='min(iw,%d)':h=-2:flags=bicubic%s,setsar=1",
			turn, num(maxPostShape), num(minPostShape), postWidth, colour)
	}

	if !video {
		// The other apps read a JPEG as full range, in the usual colours.
		g.WriteString(",scale=out_range=pc:out_color_matrix=bt601,format=yuvj420p[out]")
		return append(args, "-filter_complex", g.String(), "-map", "[out]", "-frames:v", "1", "-map_metadata", "-1",
			"-q:v", "2", "-f", "image2", "-update", "1", "-n", out), nil
	}
	length := p.Length
	if length <= 0 {
		length = t.Length(ctx, p.Path) - p.From
	}
	length = max(length, minClip)
	// 6 Mbit/s is plenty for a phone. A long one gets less, to stay under the
	// 300 MB that the other apps take.
	rate := min(6000, int(maxShareKbit/length.Seconds())-128)
	fmt.Fprintf(&g, ",fps=%d,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,format=yuv420p[out]", composeFPS)
	return append(args, "-filter_complex", g.String(), "-map", "[out]", "-map", "0:a:0?",
		"-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000",
		// No metadata: a phone writes where it was filmed into the file.
		"-map_metadata", "-1", "-map_chapters", "-1", "-t", num(length.Seconds()),
		"-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-maxrate", strconv.Itoa(rate)+"k", "-bufsize", strconv.Itoa(2*rate)+"k", "-g", strconv.Itoa(2*composeFPS),
		"-pix_fmt", "yuv420p", "-threads", "4", "-movflags", "+faststart", "-f", "mp4", "-n", out), nil
}

// overlaySize is the canvas an overlay is drawn on: as wide as a story, and as
// tall as the screen it came from.
func overlaySize(path string) (w, h int, err error) {
	f, err := os.Open(path)
	if err != nil {
		return 0, 0, fmt.Errorf("overlay: %w", err)
	}
	defer f.Close()
	c, err := png.DecodeConfig(f)
	if err != nil {
		return 0, 0, ErrFormat
	}
	shape := float64(c.Height) / float64(c.Width)
	// A phone, or a tablet. Anything else is not the screen of either.
	if c.Width < 200 || c.Width > 4000 || shape < 1 || shape > 3 {
		return 0, 0, ErrInvalidLayout
	}
	return storyWidth, evenPx(storyWidth * shape), nil
}

var lengthLine = regexp.MustCompile(`Duration: (\d+):(\d\d):(\d\d(?:\.\d+)?)`)

// Length is how long a video is, or 0 when the file does not say.
func (t Tool) Length(ctx context.Context, path string) time.Duration {
	if !t.Available() {
		return 0
	}
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	// With no output named, ffmpeg describes the input and stops with an error.
	desc, _ := exec.CommandContext(ctx, t.path, "-nostdin", "-hide_banner", "-protocol_whitelist", "file", "-f", "mov", "-i", path).CombinedOutput()
	m := lengthLine.FindSubmatch(desc)
	if m == nil {
		return 0
	}
	hours, _ := strconv.Atoi(string(m[1]))
	minutes, _ := strconv.Atoi(string(m[2]))
	seconds, _ := strconv.ParseFloat(string(m[3]), 64)
	return time.Duration(math.Round((float64(hours*3600+minutes*60) + seconds) * float64(time.Second)))
}

// turns is the filter that puts a photo upright, by what the camera wrote in
// it. ffmpeg only does it by itself for videos.
var turns = map[int]string{
	2: "hflip,", 3: "hflip,vflip,", 4: "vflip,", 5: "transpose=0,", 6: "transpose=1,", 7: "transpose=3,", 8: "transpose=2,",
}

// orientation reads how the camera was held, 1 when the photo does not say.
func orientation(path string) int {
	f, err := os.Open(path)
	if err != nil {
		return 1
	}
	defer f.Close()
	r := bufio.NewReader(io.LimitReader(f, 1<<20))
	var head [2]byte
	if _, err := io.ReadFull(r, head[:]); err != nil || head != [2]byte{0xff, 0xd8} {
		return 1
	}
	for {
		var seg [4]byte
		if _, err := io.ReadFull(r, seg[:]); err != nil || seg[0] != 0xff || seg[1] == 0xda {
			return 1
		}
		size := int(binary.BigEndian.Uint16(seg[2:])) - 2
		if size < 0 {
			return 1
		}
		body := make([]byte, size)
		if _, err := io.ReadFull(r, body); err != nil {
			return 1
		}
		if seg[1] == 0xe1 && size > 14 && string(body[:6]) == "Exif\x00\x00" {
			return exifOrientation(body[6:])
		}
	}
}

func exifOrientation(b []byte) int {
	var order binary.ByteOrder = binary.BigEndian
	if string(b[:2]) == "II" {
		order = binary.LittleEndian
	}
	at := int(order.Uint32(b[4:]))
	if at < 8 || at+2 > len(b) {
		return 1
	}
	n := int(order.Uint16(b[at:]))
	for i := 0; i < n; i++ {
		e := at + 2 + 12*i
		if e+12 > len(b) {
			return 1
		}
		if order.Uint16(b[e:]) == 0x0112 {
			if v := int(order.Uint16(b[e+8:])); v >= 1 && v <= 8 {
				return v
			}
			return 1
		}
	}
	return 1
}
