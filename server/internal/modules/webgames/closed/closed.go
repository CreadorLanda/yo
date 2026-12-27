// Package closed is the page that a game runs in: the rules that go out with
// each of its files, and what runs before its first line.
//
// The rules are in the files beside this one because others hold games to the
// very same: the tests of /games in a real browser, and the Studio on the
// computer of whoever creates. It is pure, and goes to them as WebAssembly too
// (cmd/creations-wasm).
package closed

import (
	"bytes"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/hex"
	"path"
	"regexp"
	"strings"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

var (
	//go:embed policy.txt
	policyFile string
	//go:embed alone.txt
	aloneFile string
	//go:embed features.txt
	featuresFile string
	//go:embed inside.js
	inside string
	//go:embed guard.js
	guard string
	//go:embed probe.js
	probe string

	policy   = strings.Join(lines(policyFile), "; ")
	alone    = strings.Join(lines(aloneFile), "; ")
	features = strings.Join(lines(featuresFile), "=(), ") + "=()"
)

// lines leaves out what is empty or a comment.
func lines(file string) []string {
	var out []string
	for line := range strings.Lines(file) {
		if line = strings.TrimSpace(line); line != "" && line[0] != '#' {
			out = append(out, line)
		}
	}
	return out
}

// Rules are the ones of one game, on one server.
type Rules struct {
	// Apps are the origins that may show the page inside one of their own.
	Apps []string
	// Hosts are the sites that the game may talk to, as its manifest names them
	// and whoever plays was told.
	Hosts []string
	// Inside says that the page opens in the app and in no browser by itself. It is
	// for what others make: ours have nothing to pretend.
	Inside bool
	// Probe says that the version is being tested, and that what it says and how
	// it runs goes to whoever makes it.
	Probe bool
	// More are scripts that run after those and before the game. The server has
	// none. The Studio has one, that makes a mouse feel like a finger.
	More []string
}

// first is what runs before the game, in this order.
func (r Rules) first() []string {
	var out []string
	if r.Inside {
		out = append(out, inside)
	}
	out = append(out, guard)
	if r.Probe {
		out = append(out, probe)
	}
	return append(out, r.More...)
}

// ID says which rules these are. It goes in the address of a game: a phone keeps
// a page for a year with the rules it came with, so a rule that changes has to
// make it another page.
func (r Rules) ID() string {
	sum := sha256.Sum256([]byte(r.policy("https://", nil) + "\x00" + alone + "\x00" + features))
	return hex.EncodeToString(sum[:8])
}

// policy is what a page may do, for a game whose files are at dir (scheme, host
// and path) and with these scripts of its own written in the page.
func (r Rules) policy(dir string, inline [][]byte) string {
	who := "'none'"
	if len(r.Apps) > 0 {
		who = strings.Join(r.Apps, " ")
	}
	to := []string{"connect-src {dir}"}
	for _, h := range r.Hosts {
		to = append(to, "https://"+h, "wss://"+h)
	}
	var runs []string
	for _, script := range r.first() {
		runs = append(runs, hashOf([]byte(script)))
	}
	for _, script := range inline {
		runs = append(runs, hashOf(script))
	}
	return strings.NewReplacer("connect-src {dir}", strings.ReplaceAll(strings.Join(to, " "), "{dir}", dir),
		"{dir}", dir, "{guard}", strings.Join(runs, " "), "{apps}", who).Replace(policy)
}

func hashOf(script []byte) string {
	sum := sha256.Sum256(script)
	return "'sha256-" + base64.StdEncoding.EncodeToString(sum[:]) + "'"
}

// Always goes with every file.
func Always() map[string]string {
	return map[string]string{
		"Permissions-Policy":     features,
		"Referrer-Policy":        "no-referrer",
		"X-Content-Type-Options": "nosniff",
		"X-DNS-Prefetch-Control": "off",
		// The page of a game has no origin, so to a browser even its own files are somebody else's.
		"Access-Control-Allow-Origin":  "*",
		"Cross-Origin-Resource-Policy": "cross-origin",
	}
}

// Policy is for any file that is not a page. A program may be opened as a worker,
// which has no page around it to say what it may do.
func (r Rules) Policy(dir, name string) string {
	if ext := strings.ToLower(path.Ext(unpressed(name))); ext == ".js" || ext == ".mjs" || ext == ".css" {
		return r.policy(dir, nil)
	}
	return alone
}

// Alone is the policy of a file that is only to be looked at: opened by itself, it
// runs nothing and asks for nothing.
func Alone() string { return alone }

var opening = regexp.MustCompile(`(?i)^\s*(?:<!doctype[^>]*>)?\s*(?:<html(?:\s+[a-z-]+(?:="[^"<>]*")?)*\s*>)?`)

// Page is a page as it goes out: with the guard in front of everything that it
// runs, and the policy that lets only that run. Pages that engines export have
// scripts written in them, and what was reviewed may run wherever it is written.
//
// Nothing a creator wrote can come between: after the first words of a page,
// which are only taken when there is nothing to them, comes the guard.
func (r Rules) Page(dir string, html []byte) (body []byte, policy string) {
	html = creations.OpenErrors(bytes.TrimPrefix(html, []byte("\xef\xbb\xbf")))
	at := opening.FindIndex(html)[1]
	parts := [][]byte{html[:at]}
	for _, script := range r.first() {
		parts = append(parts, []byte("<script>"+script+"</script>"))
	}
	return bytes.Join(append(parts, html[at:]), nil), r.policy(dir, creations.InlineScripts(html))
}

// IsPage says whether a browser opens this file as a page of the game.
func IsPage(name string) bool {
	ext := strings.ToLower(path.Ext(name))
	return ext == ".html" || ext == ".htm"
}

// types are what a browser is told that each file is. Text that it would open as
// a page with scripts of its own goes as plain text: XML, and pages in XML.
var types = map[string]string{
	".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8", ".map": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json; charset=utf-8",
	".tmj": "application/json; charset=utf-8", ".tsj": "application/json; charset=utf-8", ".ldtk": "application/json; charset=utf-8", ".babylon": "application/json; charset=utf-8",
	".wasm": "application/wasm", ".svg": "image/svg+xml",
	".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".avif": "image/avif", ".ico": "image/x-icon", ".bmp": "image/bmp",
	".ktx": "image/ktx", ".ktx2": "image/ktx2", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json",
	".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".opus": "audio/ogg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac", ".flac": "audio/flac", ".mid": "audio/midi",
	".mp4": "video/mp4", ".m4v": "video/mp4", ".webm": "video/webm", ".ogv": "video/ogg",
	".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf",
}

const (
	plain = "text/plain; charset=utf-8"
	bits  = "application/octet-stream"
)

// The files that Unity compresses itself, which a browser has to be told of.
var squeezed = regexp.MustCompile(`(?i)\.(?:data|wasm|framework\.js|symbols\.json|mem)\.(gz|br)$`)

// Type is what a file goes out as, and how its bytes are compressed when it was
// an engine that did it.
func Type(name string) (kind, encoding string) {
	low := strings.ToLower(name)
	if m := squeezed.FindStringSubmatch(low); m != nil {
		kind, _ = Type(strings.TrimSuffix(low, "."+m[1]))
		return kind, map[string]string{"gz": "gzip", "br": "br"}[m[1]]
	}
	if kind = types[path.Ext(low)]; kind != "" {
		return kind, ""
	}
	if creations.IsText(name) {
		return plain, ""
	}
	return bits, ""
}

// unpressed is the name of a file without what an engine added when it compressed it.
func unpressed(name string) string {
	if m := squeezed.FindStringSubmatch(name); m != nil {
		return strings.TrimSuffix(name, "."+m[1])
	}
	return name
}
