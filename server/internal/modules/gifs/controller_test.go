package gifs

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func ask(t *testing.T, key string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Register(r.Group("/api"), NewController(key))
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/gifs/provider", nil))
	return w
}

func TestProviderIsToldToTheApp(t *testing.T) {
	w := ask(t, "app-key")
	if w.Code != http.StatusOK || w.Body.String() != `{"provider":{"name":"klipy","key":"app-key"}}` {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	// It is not for whatever stands between the server and the phone.
	if got := w.Header().Get("Cache-Control"); got != "private, no-store" {
		t.Errorf("Cache-Control = %q", got)
	}
}

// Without a key there is no search, and that is an answer, not a failure.
func TestNoProvider(t *testing.T) {
	if w := ask(t, ""); w.Code != http.StatusOK || w.Body.String() != `{"provider":null}` {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
}
