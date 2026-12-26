package closed

import (
	"crypto/sha256"
	"encoding/base64"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

func directives(policy string) map[string]string {
	out := map[string]string{}
	for _, d := range strings.Split(policy, ";") {
		name, value, _ := strings.Cut(strings.TrimSpace(d), " ")
		out[name] = value
	}
	return out
}

func quoted(script string) string {
	sum := sha256.Sum256([]byte(script))
	return "'sha256-" + base64.StdEncoding.EncodeToString(sum[:]) + "'"
}

// A phone keeps a page for a year with the rules it came with.
func TestRulesAreInTheAddress(t *testing.T) {
	seen := map[string]string{}
	add := func(what string, r Rules) {
		t.Helper()
		id := r.ID()
		if !regexp.MustCompile(`^[0-9a-f]{16}$`).MatchString(id) {
			t.Errorf("%s: %q", what, id)
		}
		if other, twice := seen[id]; twice {
			t.Errorf("%s and %s have the same address", what, other)
		}
		seen[id] = what
	}
	add("nothing", Rules{})
	add("an app", Rules{Apps: []string{"https://app.example"}})
	add("a site", Rules{Hosts: []string{"api.exemplo.ao"}})
	add("another site", Rules{Hosts: []string{"api.exemplo.ao", "b.exemplo.ao"}})
	add("a test", Rules{Probe: true})
	add("inside the app", Rules{Inside: true})
	if (Rules{}).ID() != (Rules{Apps: []string{}}).ID() {
		t.Error("the same rules gave two addresses")
	}
	for name, it := range map[string]*string{"policy": &policy, "alone": &alone, "features": &features, "guard": &guard} {
		was := *it
		*it += " "
		add(name, Rules{})
		*it = was
	}
	was := probe
	probe += " "
	add("probe", Rules{Probe: true})
	if seen[(Rules{}).ID()] != "nothing" {
		t.Error("the probe changes the address of what is not tested")
	}
	probe = was
	was = inside
	inside += " "
	add("the door", Rules{Inside: true})
	inside = was
}

// What says where a page opens has to come before everything, and be let run.
func TestThePageOfACreatorOnlyOpensInside(t *testing.T) {
	body, p := Rules{Inside: true, Probe: true}.Page("x/", []byte("<!doctype html><html><head><script src=a.js></script>"))
	html := string(body)
	if !strings.HasPrefix(html, "<!doctype html><html><script>"+inside) || strings.Index(html, inside) > strings.Index(html, guard) || strings.Index(html, guard) > strings.Index(html, probe) {
		t.Errorf("what runs first: %s", html[:200])
	}
	for _, script := range []string{inside, guard, probe} {
		if !strings.Contains(p, quoted(script)) {
			t.Error("a script of ours is not let run")
		}
	}
	if ours, _ := (Rules{}).Page("x/", []byte("<!doctype html>")); strings.Contains(string(ours), inside) {
		t.Error("a page of ours only opens inside")
	}
}

func TestSitesGoIntoThePolicy(t *testing.T) {
	dir := "api.example/g/ao.exemplo.corrida/x/"
	_, p := Rules{Hosts: []string{"api.exemplo.ao"}}.Page(dir, nil)
	d := directives(p)
	if d["connect-src"] != dir+" https://api.exemplo.ao wss://api.exemplo.ao" {
		t.Error(d["connect-src"])
	}
	// Only to talk to: a program never comes from there.
	for name, value := range d {
		if name != "connect-src" && strings.Contains(value, "exemplo.ao w") || name != "connect-src" && strings.Contains(value, "https:") {
			t.Errorf("%s: %s", name, value)
		}
	}
	if strings.Contains(p, "{") {
		t.Errorf("a mark was left in it: %s", p)
	}
}

func TestPage(t *testing.T) {
	first := "<script>" + guard + "</script>"
	for _, c := range []struct{ page, before string }{
		{`<!doctype html><html lang="pt"><title>x`, `<!doctype html><html lang="pt">`},
		{"\n<!DOCTYPE html>\n<html>\n<head>", "\n<!DOCTYPE html>\n<html>"},
		{`<title>x`, ``},
		{"\xef\xbb\xbf<!doctype html><title>x", `<!doctype html>`},
		// Whatever is not plain could be a trap: the guard comes before it.
		{`<!doctype html><html data-x=">"><script src="x.js"></script>`, `<!doctype html>`},
		{`<html data-x=">"><script src="x.js"></script>`, ``},
		{`<html lang=pt><title>`, ``},
		{`<!-- x --><!doctype html>`, ``},
		{`<script src="x.js"></script><!doctype html><html>`, ``},
		{"", ""},
		{"\xff\xfe<\x00s\x00c\x00", ""},
	} {
		body, _ := Rules{}.Page("d/", []byte(c.page))
		if !strings.HasPrefix(string(body), c.before+first) {
			t.Errorf("%q begins with %q", c.page, string(body[:min(len(body), 60)]))
		}
		rest := strings.ReplaceAll(strings.TrimPrefix(string(body), c.before+first), "<script crossorigin ", "<script ")
		if c.before+rest != strings.TrimPrefix(c.page, "\xef\xbb\xbf") {
			t.Errorf("%q came out as something else", c.page)
		}
	}
}

func TestScriptsOfThePageMayRun(t *testing.T) {
	page := "<!doctype html><script>const a = 1;\r\nstart(a);</script><script src=\"x.js\"></script>"
	_, p := Rules{}.Page("d/", []byte(page))
	runs := directives(p)["script-src"]
	want := "d/ " + quoted(guard) + " " + quoted("const a = 1;\nstart(a);") + " 'wasm-unsafe-eval'"
	if runs != want {
		t.Errorf("%s\nwant %s", runs, want)
	}
	_, p = Rules{Probe: true}.Page("d/", []byte(page))
	if runs := directives(p)["script-src"]; !strings.Contains(runs, quoted(probe)) || strings.Contains(p, "unsafe-inline'; img") && strings.Contains(runs, "unsafe-inline") {
		t.Error(runs)
	}
	body, _ := Rules{Probe: true}.Page("d/", []byte(page))
	if g, pr, own := strings.Index(string(body), guard), strings.Index(string(body), probe), strings.Index(string(body), "const a = 1"); g < 0 || pr < g || own < pr {
		t.Errorf("the guard is at %d, the probe at %d, the game at %d", g, pr, own)
	}
}

// Neither may end the element that it is written in.
func TestOurScriptsStayWhole(t *testing.T) {
	for name, s := range map[string]string{"guard": guard, "probe": probe} {
		if low := strings.ToLower(s); strings.Contains(low, "</script") || strings.Contains(low, "<!--") {
			t.Errorf("%s would end before its end", name)
		}
	}
}

// Every kind of file that a game may have goes out as something, and nothing but
// a page of its own goes out as a page.
func TestTypes(t *testing.T) {
	r := Rules{Hosts: []string{"api.exemplo.ao"}}
	for _, ext := range creations.Known().Files[creations.Game] {
		name := "a/b" + ext
		kind, encoding := Type(name)
		if kind == "" || encoding != "" {
			t.Errorf("%s: %q %q", ext, kind, encoding)
		}
		active := strings.HasPrefix(kind, "text/html") || strings.Contains(kind, "xml") && !strings.HasPrefix(kind, "image/svg")
		if active != IsPage(name) {
			t.Errorf("%s goes out as %s", ext, kind)
		}
		p := directives(r.Policy("d/", name))
		_, closedAlone := p["sandbox"]
		if !closedAlone || p["default-src"] != "'none'" {
			t.Errorf("%s: %v", ext, p)
		}
		if !slices.Contains([]string{".js", ".mjs", ".css"}, ext) && (p["sandbox"] != "" || p["script-src"] != "") {
			t.Errorf("%s may run something by itself: %v", ext, p)
		}
	}
	for name, want := range map[string][2]string{
		"Build/x.data.gz": {"application/octet-stream", "gzip"}, "Build/x.wasm.br": {"application/wasm", "br"}, "Build/x.framework.js.br": {"text/javascript; charset=utf-8", "br"},
		"Build/x.symbols.json.gz": {"application/json; charset=utf-8", "gzip"}, "levels.json.gz": {"application/octet-stream", ""}, "x.unityweb": {"application/octet-stream", ""},
		"a.xhtml": {"text/plain; charset=utf-8", ""}, "a.xml": {"text/plain; charset=utf-8", ""}, "a.SVG": {"image/svg+xml", ""}, "a": {"application/octet-stream", ""}, "page.html.gz": {"application/octet-stream", ""},
	} {
		if kind, encoding := Type(name); kind != want[0] || encoding != want[1] {
			t.Errorf("%s: %q %q", name, kind, encoding)
		}
	}
	// A program that an engine compressed can be a worker too.
	if p := directives(r.Policy("d/", "x.framework.js.br")); p["sandbox"] != "allow-scripts" {
		t.Error(p)
	}
}
