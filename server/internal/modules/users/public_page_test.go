package users

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type fakeLookup struct{ users map[string]*User }

func (f fakeLookup) ByUsername(_ context.Context, caller uuid.UUID, name string) (*User, error) {
	u, ok := f.users[name]
	if !ok || (!u.UsernamePublic && u.ID != caller) {
		return nil, ErrNotFound
	}
	return u, nil
}

func servePage(t *testing.T, path string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	email := "ana@example.com"
	RegisterPublicPage(r, func(c *gin.Context) {}, fakeLookup{users: map[string]*User{
		"ana":    {ID: uuid.New(), Username: "ana", DisplayName: "Ana <b>", Bio: "hi", UsernamePublic: true, Email: &email},
		"hidden": {ID: uuid.New(), Username: "hidden", DisplayName: "Hidden", UsernamePublic: false},
	}}, PublicPageConfig{PlayStoreURL: "https://play.google.com/store/apps/details?id=app.yo.messenger", AppStoreURL: "javascript:alert(1)"})
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
	return w
}

func TestPublicPageShowsOnlyPublicFields(t *testing.T) {
	w := servePage(t, "/u/ana")
	body := w.Body.String()
	if w.Code != 200 {
		t.Fatalf("code %d", w.Code)
	}
	for _, want := range []string{"@ana", "zwosocial://u/ana", "play.google.com", "Ana &lt;b&gt;", `property="og:title"`, `property="og:description" content="hi"`} {
		if !strings.Contains(body, want) {
			t.Errorf("missing %q", want)
		}
	}
	for _, bad := range []string{"ana@example.com", "javascript:", "<b>"} {
		if strings.Contains(body, bad) {
			t.Errorf("leaked %q", bad)
		}
	}
	if w.Header().Get("X-Robots-Tag") != "noindex" {
		t.Error("missing noindex")
	}
}

func TestPublicPageNotFound(t *testing.T) {
	for _, path := range []string{"/u/nobody", "/u/hidden", "/u/a", "/u/bad%20name"} {
		w := servePage(t, path)
		if w.Code != 404 || !strings.Contains(w.Body.String(), "Profile not found") {
			t.Errorf("%s: code %d", path, w.Code)
		}
		if strings.Contains(w.Body.String(), "Hidden") {
			t.Errorf("%s leaked a private profile", path)
		}
	}
}

func TestPublicPageRunsTheLimiter(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	RegisterPublicPage(r, func(c *gin.Context) { c.AbortWithStatus(http.StatusTooManyRequests) }, fakeLookup{}, PublicPageConfig{})
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/u/ana", nil))
	if w.Code != http.StatusTooManyRequests {
		t.Fatalf("code %d", w.Code)
	}
}

func TestPublicPageSpeaksPortugueseAndShowsTheBadge(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	RegisterPublicPage(r, func(c *gin.Context) {}, fakeLookup{users: map[string]*User{
		"zwo": {ID: uuid.New(), Username: "zwo", DisplayName: "Zwo", UsernamePublic: true, Verification: "official"},
	}}, PublicPageConfig{})
	req := httptest.NewRequest(http.MethodGet, "/u/zwo", nil)
	req.Header.Set("Accept-Language", "pt-AO,pt;q=0.9")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	body := w.Body.String()
	for _, want := range []string{`lang="pt"`, "Abrir na app e conversar", "Oficial Zwo", "M8.6 8.4h6.8"} {
		if !strings.Contains(body, want) {
			t.Errorf("missing %q", want)
		}
	}
}
