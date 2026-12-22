package linkpage

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestLangFollowsTheBrowser(t *testing.T) {
	for header, want := range map[string]string{
		"pt-PT,pt;q=0.9,en;q=0.8": "pt",
		"pt-AO":                   "pt",
		"en-US,pt;q=0.5":          "en",
		"fr-FR,pt;q=0.4":          "pt",
		"fr-FR":                   "en",
		"":                        "en",
	} {
		r := httptest.NewRequest(http.MethodGet, "/", nil)
		r.Header.Set("Accept-Language", header)
		if got := Lang(r); got != want {
			t.Errorf("Lang(%q) = %s, want %s", header, got, want)
		}
	}
}

func TestEveryTextHasBothLanguages(t *testing.T) {
	for key := range texts["en"] {
		if texts["pt"][key] == "" {
			t.Errorf("%s has no Portuguese", key)
		}
	}
	for key := range texts["pt"] {
		if texts["en"][key] == "" {
			t.Errorf("%s has no English", key)
		}
	}
}

func TestStoresKeepOnlyHTTPS(t *testing.T) {
	got := Stores("en", "https://play.google.com/x", "javascript:alert(1)")
	if len(got) != 1 || !strings.Contains(string(got[0].Href), "play.google.com") {
		t.Fatalf("stores = %+v", got)
	}
}

func TestRenderEscapesAndDrawsTheBadge(t *testing.T) {
	var b bytes.Buffer
	err := Render(&b, Page{
		Lang: "pt", Title: "t", Eyebrow: "Perfil",
		Person: &Person{Name: "Ana <script>", Username: "ana", Verification: "brand"},
		Origin: "https://zwosocial.com",
	})
	if err != nil {
		t.Fatal(err)
	}
	body := b.String()
	for _, want := range []string{`lang="pt"`, "Ana &lt;script&gt;", "Marca", `transform="rotate(45 12 12)"`, "https://zwosocial.com/_zwo/og.png", ">A<"} {
		if !strings.Contains(body, want) {
			t.Errorf("missing %q", want)
		}
	}
	if strings.Contains(body, "<script") {
		t.Error("unescaped script")
	}
}

func TestNoBadgeForNone(t *testing.T) {
	var b bytes.Buffer
	_ = Render(&b, Page{Lang: "en", Person: &Person{Name: "Ana", Username: "ana", Verification: "none"}})
	if strings.Contains(b.String(), "<svg") {
		t.Error("drew a badge for none")
	}
}

func TestNotFoundIsNotAPreview(t *testing.T) {
	var b bytes.Buffer
	_ = Render(&b, Page{Lang: "en", NotFound: true, Title: "Profile not found", Origin: "https://x.test"})
	if strings.Contains(b.String(), "og:") {
		t.Error("a not-found page offers a link preview")
	}
}

func TestHeadersLockThePageDown(t *testing.T) {
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	Headers(c)
	csp := w.Header().Get("Content-Security-Policy")
	if !strings.Contains(csp, "default-src 'none'") || strings.Contains(csp, "script-src") {
		t.Errorf("csp = %q", csp)
	}
	if w.Header().Get("X-Robots-Tag") != "noindex" || w.Header().Get("X-Frame-Options") != "DENY" {
		t.Error("missing noindex or frame denial")
	}
}

func TestAssetsAreServed(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	RegisterAssets(r)
	for _, path := range []string{AssetPrefix + "/og.png", AssetPrefix + "/icon.png"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if w.Code != 200 || w.Header().Get("Content-Type") != "image/png" || w.Body.Len() < 1000 {
			t.Errorf("%s = %d %s %d bytes", path, w.Code, w.Header().Get("Content-Type"), w.Body.Len())
		}
	}
}

func TestOriginFollowsTheProxy(t *testing.T) {
	r := httptest.NewRequest(http.MethodGet, "http://zwosocial.com/i/x", nil)
	r.Header.Set("X-Forwarded-Proto", "https")
	if got := Origin(r); got != "https://zwosocial.com" {
		t.Errorf("Origin = %q", got)
	}
	r.Host = `evil"><x`
	if got := Origin(r); got != "" {
		t.Errorf("Origin with a bad host = %q", got)
	}
}
