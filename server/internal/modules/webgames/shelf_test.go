package webgames

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

// shelf is a folder of the test's, with one package in it.
type shelf struct {
	dir    string
	id     string
	tree   string
	folder Folder
	err    error
}

func (s *shelf) Folder(_ context.Context, id, tree string) (Folder, bool, error) {
	return s.folder, id == s.id && tree == s.tree, s.err
}

func (s *shelf) Open(hash string, squeezed bool) (*os.File, bool, error) {
	if squeezed {
		if f, err := os.Open(filepath.Join(s.dir, hash+".gz")); err == nil {
			return f, true, nil
		}
	}
	f, err := os.Open(filepath.Join(s.dir, hash))
	return f, false, err
}

func (s *shelf) put(t *testing.T, name, body string) {
	t.Helper()
	sum := sha256.Sum256([]byte(body))
	hash := hex.EncodeToString(sum[:])
	if err := os.WriteFile(filepath.Join(s.dir, hash), []byte(body), 0o600); err != nil {
		t.Fatal(err)
	}
	if len(body) > 1000 {
		var b bytes.Buffer
		w := gzip.NewWriter(&b)
		_, _ = w.Write([]byte(body))
		_ = w.Close()
		if err := os.WriteFile(filepath.Join(s.dir, hash+".gz"), b.Bytes(), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	s.folder.Files[name] = hash
}

var long = strings.Repeat("the same words. ", 500)

func openShelf(t *testing.T, origin string) (*gin.Engine, *Controller, *shelf) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	lib, err := Load(folder(nil))
	if err != nil {
		t.Fatal(err)
	}
	c, err := NewController(lib, Config{Origin: origin, Apps: []string{"https://app.example"}})
	if err != nil {
		t.Fatal(err)
	}
	s := &shelf{dir: t.TempDir(), id: "ao.exemplo.corrida", tree: strings.Repeat("ab", 32), folder: Folder{Files: map[string]string{}, Public: true, Hosts: []string{"api.exemplo.ao"}}}
	s.put(t, "index.html", `<!doctype html><script>begin()</script><script src="js/game.js"></script>`)
	s.put(t, "js/game.js", "go()")
	s.put(t, "data/a.pck", long)
	s.put(t, "art/a.svg", "<svg><script>go()</script></svg>")
	s.put(t, "art/a.xhtml", "<html xmlns='http://www.w3.org/1999/xhtml'><script>go()</script></html>")
	s.put(t, "Build/a.wasm.gz", long)
	c.WithShelf(s)
	r := gin.New()
	RegisterFiles(r, func(g *gin.Context) { g.Next() }, c)
	return r, c, s
}

func TestCreatorsGame(t *testing.T) {
	r, c, s := openShelf(t, "")
	dir := c.Address(s.id, s.tree, s.folder.Hosts, false)
	if !strings.HasPrefix(dir, "/g/ao.exemplo.corrida/"+s.tree+"-") {
		t.Fatal(dir)
	}
	page := get(r, dir+"index.html")
	csp := page.Header().Get("Content-Security-Policy")
	if page.Code != 200 || !strings.Contains(page.Body.String(), "RTCPeerConnection") || strings.Contains(page.Body.String(), "securitypolicyviolation") {
		t.Fatalf("%d %s", page.Code, page.Body)
	}
	for _, part := range []string{"sandbox allow-scripts", "connect-src https://api.example" + dir + " https://api.exemplo.ao wss://api.exemplo.ao;", "frame-ancestors https://app.example", "default-src 'none'"} {
		if !strings.Contains(csp, part) {
			t.Errorf("%q is not in %s", part, csp)
		}
	}
	for name, kind := range map[string]string{"js/game.js": "text/javascript; charset=utf-8", "data/a.pck": "application/octet-stream", "art/a.svg": "image/svg+xml", "art/a.xhtml": "text/plain; charset=utf-8"} {
		w := get(r, dir+name)
		if w.Code != 200 || w.Header().Get("Content-Type") != kind || w.Header().Get("Cache-Control") != "public, max-age=31536000, immutable" || w.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("%s: %d %v", name, w.Code, w.Header())
		}
		if csp := w.Header().Get("Content-Security-Policy"); name != "js/game.js" && (strings.Contains(csp, "allow-scripts") || strings.Contains(csp, "script-src")) {
			t.Errorf("%s may run by itself: %s", name, csp)
		}
	}
}

func TestSmallerCopyAndPieces(t *testing.T) {
	r, c, s := openShelf(t, "")
	dir := c.Address(s.id, s.tree, s.folder.Hosts, false)
	w := get(r, dir+"data/a.pck", "Accept-Encoding", "gzip, deflate, br")
	if w.Header().Get("Content-Encoding") != "gzip" || w.Header().Get("Vary") != "Accept-Encoding" || w.Header().Get("Content-Length") == "" {
		t.Fatalf("%v", w.Header())
	}
	z, err := gzip.NewReader(w.Body)
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := io.ReadAll(z); string(b) != long {
		t.Error("another file came back")
	}
	whole := get(r, dir+"data/a.pck")
	if whole.Header().Get("Content-Encoding") != "" || whole.Body.String() != long || whole.Header().Get("ETag") == w.Header().Get("ETag") {
		t.Errorf("%v", whole.Header())
	}
	part := get(r, dir+"data/a.pck", "Accept-Encoding", "gzip", "Range", "bytes=4-7")
	if part.Code != http.StatusPartialContent || part.Body.String() != long[4:8] || part.Header().Get("Content-Encoding") != "" {
		t.Errorf("%d %q %v", part.Code, part.Body, part.Header())
	}
	if same := get(r, dir+"data/a.pck", "If-None-Match", whole.Header().Get("ETag")); same.Code != http.StatusNotModified {
		t.Errorf("%d", same.Code)
	}
	// What an engine compressed itself goes out as it is, and says so.
	if w := get(r, dir+"Build/a.wasm.gz", "Accept-Encoding", "gzip"); w.Header().Get("Content-Encoding") != "gzip" || w.Header().Get("Content-Type") != "application/wasm" || w.Body.String() != long {
		t.Errorf("%v", w.Header())
	}
}

func TestWhichAddressesOpen(t *testing.T) {
	r, c, s := openShelf(t, "")
	hosts := s.folder.Hosts
	public, noSites, tested := c.Address(s.id, s.tree, hosts, false), c.Address(s.id, s.tree, nil, false), c.Address(s.id, s.tree, hosts, true)
	opens := func(what, dir string, want int) *http.Response {
		t.Helper()
		w := get(r, dir+"index.html")
		if w.Code != want {
			t.Errorf("%s: %d, want %d", what, w.Code, want)
		}
		if want != 200 && (strings.Contains(w.Header().Get("Cache-Control"), "immutable") || w.Header().Get("Access-Control-Allow-Origin") != "*") {
			t.Errorf("%s: %v", what, w.Header())
		}
		return w.Result()
	}
	opens("what is in the gallery", public, 200)
	// Whoever does not let it talk to anybody gets the same game with no way out.
	if csp := opens("without its sites", noSites, 200).Header.Get("Content-Security-Policy"); strings.Contains(csp, "api.exemplo.ao") {
		t.Error(csp)
	}
	opens("the probe, for what nobody is testing", tested, 404)
	s.folder.Public, s.folder.Tested = false, true
	opens("what is being tested, as if it were in the gallery", public, 404)
	opens("what is being tested", tested, 200)
	if !strings.Contains(get(r, tested+"index.html").Body.String(), "securitypolicyviolation") {
		t.Error("a test has no probe")
	}
	s.folder.Public = true
	opens("both", public, 200)
	opens("both", tested, 200)
	// The sites changed with a new version of the same files.
	s.folder.Hosts = []string{"outro.exemplo.ao"}
	opens("the sites of another version", public, 404)
	s.folder.Hosts = hosts

	for what, dir := range map[string]string{
		"another id":          strings.Replace(public, "corrida", "outra", 1),
		"another hash":        strings.Replace(public, "abab", "abac", 1),
		"rules nobody has":    public[:len(public)-3] + "00/",
		"no rules":            "/g/" + s.id + "/" + s.tree + "/",
		"half a hash":         "/g/" + s.id + "/" + s.tree[:16] + "/",
		"a hash in capitals":  strings.Replace(public, s.tree, strings.ToUpper(s.tree), 1),
		"the name of a house": strings.Replace(public, s.id, "vento", 1),
	} {
		opens(what, dir, 404)
	}
	for _, name := range []string{"", "other.js", "js", "js/", "js/../index.html", "../../../x", "/index.html", "index.html/", "%2e%2e/index.html", "JS/game.js"} {
		if w := get(r, public+name); w.Code == 200 {
			t.Errorf("%q was handed out", name)
		}
	}
	s.err = errors.New("no database")
	opens("when nobody can say", public, 500)
}

func TestOurHostIsNotTheWholeOfIt(t *testing.T) {
	r, c, s := openShelf(t, "https://games.example")
	dir := c.Address(s.id, s.tree, nil, false)
	if !strings.HasPrefix(dir, "https://games.example/g/") {
		t.Fatal(dir)
	}
	w := get(r, strings.TrimPrefix(dir, "https://games.example")+"index.html")
	csp := w.Header().Get("Content-Security-Policy")
	if w.Code != 200 || !strings.Contains(csp, "connect-src "+dir+";") || strings.Contains(csp, "'self'") {
		t.Errorf("%d %s", w.Code, csp)
	}
	r, c, s = openShelf(t, "")
	if w := get(r, c.Address(s.id, s.tree, nil, false)+"index.html", "Host", "x.example; script-src *"); w.Code != http.StatusBadRequest {
		t.Errorf("%d %s", w.Code, w.Header().Get("Content-Security-Policy"))
	}
}
