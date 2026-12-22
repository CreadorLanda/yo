package applinks

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func serve(t *testing.T, cfg Config, path string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r, func(c *gin.Context) { c.Next() }, cfg)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
	return w
}

func TestWellKnownFilesAppearOnlyWhenConfigured(t *testing.T) {
	if w := serve(t, Config{}, "/.well-known/assetlinks.json"); w.Code != http.StatusNotFound {
		t.Fatalf("assetlinks without config = %d, want 404", w.Code)
	}
	if w := serve(t, Config{}, "/.well-known/apple-app-site-association"); w.Code != http.StatusNotFound {
		t.Fatalf("aasa without config = %d, want 404", w.Code)
	}

	cfg := Config{AndroidPackage: "app.yo.messenger", AndroidCertSHA256: []string{"AA:BB"}, IOSAppID: "TEAM.app.yo.messenger"}
	w := serve(t, cfg, "/.well-known/assetlinks.json")
	if w.Code != http.StatusOK {
		t.Fatalf("assetlinks = %d", w.Code)
	}
	var links []struct {
		Target struct {
			Package string   `json:"package_name"`
			Certs   []string `json:"sha256_cert_fingerprints"`
		} `json:"target"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &links); err != nil || len(links) != 1 ||
		links[0].Target.Package != "app.yo.messenger" || links[0].Target.Certs[0] != "AA:BB" {
		t.Fatalf("assetlinks body = %s (%v)", w.Body.String(), err)
	}

	w = serve(t, cfg, "/.well-known/apple-app-site-association")
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), "TEAM.app.yo.messenger") ||
		!strings.Contains(w.Body.String(), "/i/*") {
		t.Fatalf("aasa = %d %s", w.Code, w.Body.String())
	}
}

func TestLandingPageOpensTheAppAndRevealsNothing(t *testing.T) {
	cfg := Config{PlayStoreURL: "https://play.google.com/store/apps/details?id=app.yo.messenger", AppStoreURL: "http://insecure.example/app"}
	w := serve(t, cfg, "/i/Ab3_x9")
	if w.Code != http.StatusOK {
		t.Fatalf("landing = %d", w.Code)
	}
	body := w.Body.String()
	if !strings.Contains(body, `href="zwosocial://i/Ab3_x9"`) {
		t.Fatalf("page does not open the app: %s", body)
	}
	if !strings.Contains(body, "play.google.com") {
		t.Fatal("https store link missing")
	}
	if strings.Contains(body, "insecure.example") {
		t.Fatal("a non-https store link must be dropped")
	}
	if w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("X-Robots-Tag") != "noindex" {
		t.Fatal("landing page must not be cached or indexed")
	}
	for _, path := range []string{"/c/ok_id", "/b/ok_id", "/l/ok_id", "/p/ok_id", "/s/ok_id"} {
		if w := serve(t, cfg, path); w.Code != http.StatusOK {
			t.Fatalf("%s = %d", path, w.Code)
		}
	}
}

func TestLandingPageRefusesMalformedCodes(t *testing.T) {
	for _, path := range []string{"/i/a", "/i/has%20space", "/i/<script>", "/i/" + strings.Repeat("x", 65)} {
		if w := serve(t, Config{}, path); w.Code != http.StatusNotFound {
			t.Fatalf("%s = %d, want 404", path, w.Code)
		}
	}
	// Profiles are the users module's page.
	if w := serve(t, Config{}, "/u/ana"); w.Code != http.StatusNotFound {
		t.Fatalf("/u here = %d, want 404", w.Code)
	}
}

func TestAnonymousInviteLinksOpenTheAppToo(t *testing.T) {
	w := serve(t, Config{IOSAppID: "TEAM.app.yo.messenger"}, "/.well-known/apple-app-site-association")
	if !strings.Contains(w.Body.String(), `"/a/*"`) {
		t.Fatalf("aasa lacks /a/*: %s", w.Body.String())
	}
	w = serve(t, Config{}, "/a/Ab3x9K_Ab3x9K_Ab3x")
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `href="zwosocial://a/Ab3x9K_Ab3x9K_Ab3x"`) {
		t.Fatalf("anon landing = %d %s", w.Code, w.Body.String())
	}
}
