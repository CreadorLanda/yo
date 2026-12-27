package creations

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
)

// marks says for each letter of a script what it was taken for.
func marks(src string) (string, bool) {
	out := bytes.Repeat([]byte{' '}, len(src))
	ok := lexJS([]byte(src), func(what stretch, from, to int) {
		for i := from; i < to; i++ {
			out[i] = "ctxr"[what]
		}
	})
	return string(out), ok
}

func TestLexer(t *testing.T) {
	for _, c := range []struct{ src, want string }{
		{`a("b")`, `cc t c`},
		{`a('\'b')`, `cc ttt c`},
		{"a//b\nc", "cxxxcc"},
		{"a/*b*/c", "cxxxxxc"},
		{"`a${b}c`", " t  c t "},
		{"`${`a${b}`}`", "    t  c    "},
		{"`${ {a:1} }`", "   ccccccc  "},
		{`a/b/c`, `ccccc`},
		{`x=/b"/g`, `ccrrrrr`},
		{`if(a)/b"/.test(c)`, `cccccrrrrccccccccc`[:17]},
		{`(a)/b/c`, `ccccccc`},
		{`return/["'/]/`, `ccccccrrrrrrr`},
		{`a[0]/2/b`, `cccccccc`},
	} {
		got, ok := marks(c.src)
		if !ok || got != c.want {
			t.Errorf("%s\n%s (want)\n%s %v", c.src, c.want, got, ok)
		}
	}
	for _, broken := range []string{"`a", "/* a", "`${a", `"a`} {
		if _, ok := marks(broken); ok {
			t.Errorf("%q ended well", broken)
		}
	}
}

// Whatever comes in, it ends, stays inside the text and covers each letter once.
func FuzzLexer(f *testing.F) {
	for _, s := range []string{`a("b")`, "`a${b}c`", `x=/b"/g`, "/*", "//", "`${`${`", `"\`, `/[/`, "a}`", `)/`, "\xff\xfe"} {
		f.Add([]byte(s))
	}
	f.Fuzz(func(t *testing.T, src []byte) {
		at := 0
		lexJS(src, func(what stretch, from, to int) {
			if from < at || to < from || to > len(src) {
				t.Fatalf("%q: %d to %d after %d", src, from, to, at)
			}
			at = to
		})
		c := &checker{kind: Mod, hosts: map[string]bool{}}
		c.look("main.js", script, src)
		c.kind = Game
		c.look("index.html", page, src)
		InlineScripts(src)
	})
}

func TestElements(t *testing.T) {
	type seen struct{ name, src, inside string }
	read := func(src string) (out []seen) {
		elements([]byte(src), func(e element) { out = append(out, seen{e.name, e.attributes["src"], src[e.begin:e.end]}) })
		return out
	}
	for _, c := range []struct {
		src  string
		want []seen
	}{
		{`<script src="a.js"></script>`, []seen{{"script", "a.js", ""}}},
		{`<SCRIPT SRC=a.js>`, []seen{{"script", "a.js", ""}}},
		{`<script/src='a.js'/x>1</script >`, []seen{{"script", "a.js", "1"}}},
		{`<script src=a.js src=b.js></script>`, []seen{{"script", "a.js", ""}}},
		{`<script data-x=">" src="a.js"></script>`, []seen{{"script", "a.js", ""}}},
		{`<!-- <script src=a.js></script> --><p>`, []seen{{"p", "", ""}}},
		{`<!--><script>1</script>-->`, []seen{{"script", "", "1"}}},
		{`<!--x--!><script>1</script>`, []seen{{"script", "", "1"}}},
		{`<title><script>1</script></title><b>`, []seen{{"title", "", "<script>1</script>"}, {"b", "", ""}}},
		{`<script>"</scriptx>"</script><b>`, []seen{{"script", "", `"</scriptx>"`}, {"b", "", ""}}},
		{`<script><!--<script></script>--></script><b>`, []seen{{"script", "", `<!--<script></script>-->`}, {"b", "", ""}}},
		{`<script><!--1--></script><b>`, []seen{{"script", "", `<!--1-->`}, {"b", "", ""}}},
		{`a < b <c`, []seen{{"c", "", ""}}},
		{`<`, nil}, {`<!--`, nil}, {`</p`, nil}, {`<!doctype html`, nil},
	} {
		if got := read(c.src); !slices.Equal(got, c.want) {
			t.Errorf("%s\ngot  %q\nwant %q", c.src, got, c.want)
		}
	}
	got := InlineScripts([]byte("<script>a\r\nb\rc</script><script src=x>no</script><script type=\"text/plain\">d</script><script></script>"))
	if len(got) != 1 || string(got[0]) != "a\nb\nc" {
		t.Errorf("%q", got)
	}
	// These would fetch pages before anybody asks for them.
	if got := InlineScripts([]byte(`<script type="speculationrules">{}</script><script type="importmap">{}</script>`)); len(got) != 1 {
		t.Errorf("%q", got)
	}
	if got := InlineScripts(bytes.Repeat([]byte("<script>1</script>"), MaxInline+5)); len(got) != MaxInline {
		t.Errorf("%d scripts", len(got))
	}
}

func TestOpenErrors(t *testing.T) {
	for src, want := range map[string]string{
		`<script src="a.js"></script><script>1</script><SCRIPT type=module src=b.js>`: `<script crossorigin src="a.js"></script><script>1</script><SCRIPT crossorigin type=module src=b.js>`,
		`<script src="a.js" crossorigin="anonymous"></script>`:                        `<script src="a.js" crossorigin="anonymous"></script>`,
		`<!-- <script src="a.js"> --><p>`:                                             `<!-- <script src="a.js"> --><p>`,
		`<script>"<script src=a.js>"</script>`:                                        `<script>"<script src=a.js>"</script>`,
		``:                                                                            ``,
	} {
		if got := string(OpenErrors([]byte(src))); got != want {
			t.Errorf("%s\ngot  %s\nwant %s", src, got, want)
		}
	}
}

func TestPictures(t *testing.T) {
	for _, c := range []struct {
		src  []byte
		want Picture
	}{
		{pngOf(300, 200), Picture{"png", 300, 200}},
		{jpegOf(300, 200), Picture{"jpeg", 300, 200}},
		{webpOf(300, 200), Picture{"webp", 300, 200}},
		{[]byte("RIFF\x00\x00\x00\x00WEBPVP8 \x00\x00\x00\x00\x00\x00\x00\x9d\x01\x2a\x2c\x01\xc8\x00"), Picture{"webp", 300, 200}},
		{[]byte("RIFF\x00\x00\x00\x00WEBPVP8L\x00\x00\x00\x00\x2f\x2b\xc1\x31\x00\x00\x00\x00\x00\x00"), Picture{"webp", 300, 200}},
	} {
		if p, err := ReadPicture(bytes.NewReader(c.src)); err != nil || p != c.want {
			t.Errorf("%+v %v, want %+v", p, err, c.want)
		}
	}
	// A photo brings its story before its size.
	b := jpegOf(30, 20)
	story := append([]byte{0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff}, make([]byte, 0xfffd)...)
	if p, err := ReadPicture(bytes.NewReader(append(story, b[2:]...))); err != nil || p.Width != 30 {
		t.Errorf("%+v %v", p, err)
	}
	for _, bad := range [][]byte{nil, []byte("GIF89a"), []byte("<svg/>"), b[:20], {0xff, 0xd8, 0xff}, []byte("\x89PNG\r\n\x1a\n"), pngOf(1, 1)[:20],
		[]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR\x00\x00\x00\x00\x00\x00\x00\x01"), []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR\xff\xff\xff\xff\x00\x00\x00\x01")} {
		if p, err := ReadPicture(bytes.NewReader(bad)); err == nil {
			t.Errorf("%q is %+v", bad, p)
		}
	}
}

// The app refuses a theme by lists of its own. The day one changes, so does the other.
func TestThemesAreThoseOfTheApp(t *testing.T) {
	read := func(name string) string {
		b, err := os.ReadFile(filepath.Join("../../../../mobile/data", name))
		if err != nil {
			t.Skip("the app is not beside the server")
		}
		return string(b)
	}
	quoted := func(src, after, before string) []string {
		_, rest, ok := strings.Cut(src, after)
		part, _, _ := strings.Cut(rest, before)
		if !ok {
			t.Fatalf("%q is no longer in the app", after)
		}
		var out []string
		for _, m := range regexp.MustCompile(`'([^']*)'`).FindAllStringSubmatch(part, -1) {
			out = append(out, m[1])
		}
		return out
	}
	same := func(what string, ours, theirs []string) {
		t.Helper()
		a, b := slices.Sorted(slices.Values(ours)), slices.Sorted(slices.Values(theirs))
		if !slices.Equal(a, b) {
			t.Errorf("%s: here %v, in the app %v", what, a, b)
		}
	}
	sdk := read("theme-sdk.ts")
	same("colours", themeColors, quoted(sdk, "const COLOR_KEYS = new Set([", "]"))
	same("colours of the chat", chatColors, quoted(sdk, "const CHAT_COLOR_KEYS = new Set([", "]"))
	same("categories", designCategories, quoted(sdk, "const CATEGORIES = new Set([", "]"))
	same("icons", iconSlots, quoted(read("theme-icons.ts"), "export const ICON_SLOTS: IconSlot[] = [", "]"))
	same("sets of icons", layoutChoices["iconSet"], quoted(read("theme-icons.ts"), "export const ICON_SETS: IconSet[] = [", "]"))
	same("letters", layoutChoices["fontFamily"], quoted(read("theme-fonts.ts"), "export type FontFamilyId =", ";"))
	enums, _, _ := strings.Cut(strings.SplitAfter(sdk, "const LAYOUT_ENUMS")[1], "};")
	for _, m := range regexp.MustCompile(`(\w+): \[([^\]]*)\]`).FindAllStringSubmatch(enums, -1) {
		same(m[1], layoutChoices[m[1]], quoted(m[2]+"]", "", "]"))
	}
	model := read("theme-model.ts")
	ranges, _, _ := strings.Cut(strings.SplitAfter(model, "export const THEME_LAYOUT_RANGES")[1], "};")
	n := 0
	for _, m := range regexp.MustCompile(`(\w+): \[([-\d.]+), ([-\d.]+)\]`).FindAllStringSubmatch(ranges, -1) {
		n++
		if r, ok := layoutRanges[m[1]]; !ok || fmt.Sprint(r[0]) != m[2] || fmt.Sprint(r[1]) != m[3] {
			t.Errorf("%s: here %v, in the app %s to %s", m[1], r, m[2], m[3])
		}
	}
	if n != len(layoutRanges) {
		t.Errorf("%d ranges here, %d in the app", len(layoutRanges), n)
	}
	layout, _, _ := strings.Cut(strings.SplitAfter(model, "export const DEFAULT_LAYOUT: ThemeLayout = {")[1], "};")
	var all []string
	for _, m := range regexp.MustCompile(`(?m)^  (\w+):`).FindAllStringSubmatch(layout, -1) {
		all = append(all, m[1])
	}
	ours := slices.Clone(layoutSwitches)
	for k := range layoutChoices {
		ours = append(ours, k)
	}
	for k := range layoutRanges {
		ours = append(ours, k)
	}
	same("shapes", ours, all)
}
