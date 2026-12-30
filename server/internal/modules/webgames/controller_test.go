package webgames

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"io"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

func open(t *testing.T, origin string) (*gin.Engine, *Library) {
	t.Helper()
	return openWith(t, folder(nil), origin)
}

func openWith(t *testing.T, root fs.FS, origin string) (*gin.Engine, *Library) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	lib, err := Load(root)
	if err != nil {
		t.Fatal(err)
	}
	r := gin.New()
	r.Use(middleware.SecureHeaders(), middleware.CORS([]string{"https://app.example"}))
	c, err := NewController(lib, Config{Origin: origin, Apps: []string{"https://app.example", "not an origin; script-src *"}})
	if err != nil {
		t.Fatal(err)
	}
	Register(r.Group("/api"), c)
	RegisterFiles(r, func(g *gin.Context) { g.Next() }, c)
	return r, c.lib
}

func get(r http.Handler, path string, set ...string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodGet, "https://api.example"+path, nil)
	for i := 0; i+1 < len(set); i += 2 {
		if set[i] == "Host" {
			req.Host = set[i+1]
		}
		req.Header.Set(set[i], set[i+1])
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestList(t *testing.T) {
	r, lib := open(t, "")
	w := get(r, "/api/webgames")
	var body struct {
		Games []map[string]any `json:"games"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || w.Code != http.StatusOK || len(body.Games) != 1 {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	g := body.Games[0]
	// An address without a host is on the server that was asked.
	if g["url"] != lib.Games()[0].Path || g["id"] != "vento" || g["age_rating"] != "4+" {
		t.Errorf("%v", g)
	}
	r, lib = open(t, "https://games.example")
	if err := json.Unmarshal(get(r, "/api/webgames").Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if want := "https://games.example" + lib.Games()[0].Path; body.Games[0]["url"] != want {
		t.Errorf("url %v, want %s", body.Games[0]["url"], want)
	}
}

func TestPageIsClosed(t *testing.T) {
	r, lib := open(t, "")
	dir := lib.Games()[0].Path
	w := get(r, dir+"index.html")
	if w.Code != http.StatusOK || !strings.HasPrefix(w.Header().Get("Content-Type"), "text/html") {
		t.Fatalf("%d %v", w.Code, w.Header())
	}
	h := w.Header()
	rules := map[string]string{}
	for _, d := range strings.Split(h.Get("Content-Security-Policy"), ";") {
		name, value, _ := strings.Cut(strings.TrimSpace(d), " ")
		rules[name] = value
	}
	self := "https://api.example" + dir
	for name, want := range map[string]string{
		"sandbox":     "allow-scripts",
		"default-src": "'none'",
		"connect-src": self,
		"frame-src":   "'none'",
		"form-action": "'none'",
		"base-uri":    "'none'",
		// Whoever wrote the list of origins cannot open the policy by mistake.
		"frame-ancestors": "https://app.example",
	} {
		if rules[name] != want {
			t.Errorf("%s = %q, want %q", name, rules[name], want)
		}
	}
	// Nothing of our own host other than the folder of the game.
	if strings.Contains(h.Get("Content-Security-Policy"), "'self'") || strings.Contains(rules["script-src"], "'unsafe-inline'") {
		t.Errorf("too open: %s", h.Get("Content-Security-Policy"))
	}
	// The rule for old browsers would close the frame to our own app too.
	if h.Get("X-Frame-Options") != "" {
		t.Error("X-Frame-Options is still there")
	}
	for name, want := range map[string]string{
		"Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Dns-Prefetch-Control": "off",
		"Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*",
	} {
		if h.Get(name) != want {
			t.Errorf("%s = %q, want %q", name, h.Get(name), want)
		}
	}
	for _, p := range []string{"camera=()", "microphone=()", "geolocation=()", "clipboard-read=()"} {
		if !strings.Contains(h.Get("Permissions-Policy"), p) {
			t.Errorf("Permissions-Policy leaves out %s", p)
		}
	}
}

// WebRTC goes around every rule of a page, so it is taken away before the
// game's first line runs.
func TestGuardComesFirst(t *testing.T) {
	r, lib := open(t, "")
	w := get(r, lib.Games()[0].Path+"index.html")
	m := regexp.MustCompile(`(?s)<script>(.*?)</script>`).FindStringSubmatchIndex(w.Body.String())
	if m == nil {
		t.Fatal("no guard in the page")
	}
	page := w.Body.String()
	if game := strings.Index(page, "game.js"); game < m[0] || !strings.HasPrefix(page, `<!doctype html><html lang="pt">`) {
		t.Errorf("it is not the first: %s", page)
	}
	guard := page[m[2]:m[3]]
	if !strings.Contains(guard, "RTCPeerConnection") {
		t.Error("it leaves WebRTC")
	}
	sum := sha256.Sum256([]byte(guard))
	if want := "'sha256-" + base64.StdEncoding.EncodeToString(sum[:]) + "'"; !strings.Contains(w.Header().Get("Content-Security-Policy"), want) {
		t.Error("the policy does not let the guard run")
	}
}

func TestFiles(t *testing.T) {
	r, lib := open(t, "")
	dir := lib.Games()[0].Path
	for path, kind := range map[string]string{
		dir + "game.js": "text/javascript; charset=utf-8", dir + "cover-0-dark.webp": "image/webp",
	} {
		if w := get(r, path); w.Code != http.StatusOK || w.Header().Get("Content-Type") != kind {
			t.Errorf("%s: %d %q", path, w.Code, w.Header().Get("Content-Type"))
		}
	}
	for _, path := range []string{
		dir, dir + "other.js", dir + "../../../go.mod", dir + "%2e%2e/index.html", dir + "index.html/",
		"/g/vento/0000000000000000/index.html", "/g/outro/" + lib.Games()[0].Hash + "/index.html", "/g/", "/g/vento/",
	} {
		w := get(r, path)
		if w.Code == http.StatusOK {
			t.Errorf("%s was handed out", path)
		}
		if strings.Contains(w.Header().Get("Cache-Control"), "immutable") {
			t.Errorf("%s: a miss kept for good", path)
		}
	}
}

// The host goes into the policy, and it is whatever the client wrote.
func TestHostCannotOpenThePolicy(t *testing.T) {
	r, lib := open(t, "")
	w := get(r, lib.Games()[0].Path+"index.html", "Host", "x.example; script-src *")
	if w.Code != http.StatusBadRequest {
		t.Errorf("%d %s", w.Code, w.Header().Get("Content-Security-Policy"))
	}
}

// A phone keeps a page for a year with the rules it came with. When a rule
// changes, or who may show the page, that has to be another page.
func TestAddressFollowsTheRules(t *testing.T) {
	lib, err := Load(folder(nil))
	if err != nil {
		t.Fatal(err)
	}
	hash := func(apps ...string) string {
		c, err := NewController(lib, Config{Apps: apps})
		if err != nil {
			t.Fatal(err)
		}
		return c.lib.Games()[0].Hash
	}
	first := hash("https://app.example")
	if first != hash("https://app.example") {
		t.Error("the same rules gave two addresses")
	}
	if first == hash("https://other.example") {
		t.Error("another app may show it, and the address is the same")
	}
	// What else is in the address, closed/closed_test.go holds it to.
	if got := lib.Games()[0].Hash; got == first {
		t.Error("no app may show it, and the address is the same")
	}
}

// Left out in silence, the games would go back to the host of the API and
// nobody would know.
func TestOriginOfTheGamesHasToBeOne(t *testing.T) {
	lib, err := Load(folder(nil))
	if err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{"games.example", "https://games.example/", "https://games.example/g", "https://games.example; script-src *"} {
		if _, err := NewController(lib, Config{Origin: bad}); err == nil {
			t.Errorf("%q was taken", bad)
		}
	}
}

func TestOriginOfTheGamesGoesIntoThePolicy(t *testing.T) {
	r, lib := open(t, "https://games.example")
	csp := get(r, lib.Games()[0].Path+"index.html").Header().Get("Content-Security-Policy")
	if !strings.Contains(csp, "connect-src https://games.example"+lib.Games()[0].Path) {
		t.Error(csp)
	}
}

// WebKit takes a rule without its scheme for the scheme of the page, and the page of a game
// has none: on every iPhone, a game got nothing of what it asked for with fetch.
func TestTheRulesSayHowTheFilesCome(t *testing.T) {
	r, lib := open(t, "")
	page := lib.Games()[0].Path
	connects := func(req *http.Request) string {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		for _, d := range strings.Split(w.Header().Get("Content-Security-Policy"), ";") {
			if d = strings.TrimSpace(d); strings.HasPrefix(d, "connect-src ") {
				return strings.TrimPrefix(d, "connect-src ")
			}
		}
		return ""
	}
	straight := httptest.NewRequest(http.MethodGet, "https://api.example"+page+"index.html", nil)
	if got := connects(straight); got != "https://api.example"+page {
		t.Errorf("over https: %q", got)
	}
	behind := httptest.NewRequest(http.MethodGet, "http://api.example"+page+"index.html", nil)
	behind.Header.Set("X-Forwarded-Proto", "https")
	if got := connects(behind); got != "https://api.example"+page {
		t.Errorf("behind a proxy that does the https: %q", got)
	}
	home := httptest.NewRequest(http.MethodGet, "http://192.168.1.5:8080"+page+"index.html", nil)
	if got := connects(home); got != "http://192.168.1.5:8080"+page {
		t.Errorf("at home: %q", got)
	}
}

func TestShapesGoPacked(t *testing.T) {
	lib, err := Own()
	if err != nil {
		t.Fatal(err)
	}
	r := gin.New()
	c, err := NewController(lib, Config{})
	if err != nil {
		t.Fatal(err)
	}
	RegisterFiles(r, func(g *gin.Context) { g.Next() }, c)
	at := ""
	for _, g := range c.lib.Games() {
		if g.ID == "trumuno" {
			at = g.Path
		}
	}
	whole := get(r, at+"people.bin")
	if whole.Code != 200 || whole.Header().Get("Content-Encoding") != "" {
		t.Fatalf("without gzip: %d %q", whole.Code, whole.Header().Get("Content-Encoding"))
	}
	small := get(r, at+"people.bin", "Accept-Encoding", "gzip, br")
	if small.Header().Get("Content-Encoding") != "gzip" || small.Header().Get("Vary") != "Accept-Encoding" {
		t.Fatalf("headers: %v", small.Header())
	}
	if small.Body.Len()*2 > whole.Body.Len() {
		t.Errorf("%d bytes of %d", small.Body.Len(), whole.Body.Len())
	}
	z, err := gzip.NewReader(small.Body)
	if err != nil {
		t.Fatal(err)
	}
	if back, err := io.ReadAll(z); err != nil || !bytes.Equal(back, whole.Body.Bytes()) {
		t.Errorf("it does not come out as it went in: %v", err)
	}
	// A picture is packed already, and a piece of a file is a piece of the file itself.
	if got := get(r, at+"cloth.webp", "Accept-Encoding", "gzip").Header().Get("Content-Encoding"); got != "" {
		t.Errorf("a picture: %q", got)
	}
	if got := get(r, at+"people.bin", "Accept-Encoding", "gzip", "Range", "bytes=0-9"); got.Header().Get("Content-Encoding") != "" || got.Body.Len() != 10 {
		t.Errorf("a piece: %v, %d bytes", got.Header(), got.Body.Len())
	}
}
