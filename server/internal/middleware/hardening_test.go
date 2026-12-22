package middleware

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func TestSecureHeaders(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(SecureHeaders())
	r.GET("/x", func(c *gin.Context) { c.Status(200) })
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/x", nil))
	for k, v := range map[string]string{"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer"} {
		if got := w.Header().Get(k); got != v {
			t.Errorf("%s = %q, want %q", k, got, v)
		}
	}
}

func TestSecureHeadersHSTSOnlyOverHTTPS(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(SecureHeaders())
	r.GET("/x", func(c *gin.Context) { c.Status(200) })

	plain := httptest.NewRecorder()
	r.ServeHTTP(plain, httptest.NewRequest(http.MethodGet, "/x", nil))
	if got := plain.Header().Get("Strict-Transport-Security"); got != "" {
		t.Errorf("plain HTTP got HSTS %q", got)
	}

	req := httptest.NewRequest(http.MethodGet, "/x", nil)
	req.Header.Set("X-Forwarded-Proto", "https")
	proxied := httptest.NewRecorder()
	r.ServeHTTP(proxied, req)
	if got := proxied.Header().Get("Strict-Transport-Security"); got != "max-age=31536000" {
		t.Errorf("behind the TLS proxy HSTS = %q", got)
	}
}

func bodyRouter(max int64) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(JSONBodyLimit(max))
	r.POST("/j", func(c *gin.Context) {
		var v map[string]any
		if err := c.ShouldBindJSON(&v); err != nil {
			c.Status(http.StatusBadRequest)
			return
		}
		c.Status(200)
	})
	return r
}

func post(r *gin.Engine, ct, body string, chunked bool) int {
	req := httptest.NewRequest(http.MethodPost, "/j", strings.NewReader(body))
	req.Header.Set("Content-Type", ct)
	if chunked {
		req.ContentLength = -1
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w.Code
}

func TestJSONBodyLimit(t *testing.T) {
	r := bodyRouter(64)
	small := `{"a":"b"}`
	big := `{"a":"` + strings.Repeat("x", 200) + `"}`
	if got := post(r, "application/json", small, false); got != 200 {
		t.Fatalf("small body: %d", got)
	}
	if got := post(r, "application/json", big, false); got != http.StatusRequestEntityTooLarge {
		t.Fatalf("declared oversize body: %d, want 413", got)
	}
	// A client that does not declare its length still cannot get past the reader.
	if got := post(r, "application/json", big, true); got != http.StatusBadRequest {
		t.Fatalf("undeclared oversize body: %d, want the bind to fail", got)
	}
	// The cap must not depend on what the client calls the body.
	for _, ct := range []string{"text/plain", ""} {
		if got := post(r, ct, big, false); got != http.StatusRequestEntityTooLarge {
			t.Fatalf("oversize body as %q: %d, want 413", ct, got)
		}
	}
	if got := post(r, "multipart/form-data; boundary=x", big, false); got != 200 && got != 400 {
		t.Fatalf("uploads are not this limiter's business: %d", got)
	}
}

func TestJSONBodyLimitLeavesOwnLimitRoutesAlone(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(JSONBodyLimit(64, "/own/:id"))
	bind := func(c *gin.Context) {
		var v map[string]any
		if err := c.ShouldBindJSON(&v); err != nil {
			c.Status(http.StatusBadRequest)
			return
		}
		c.Status(200)
	}
	r.PUT("/own/:id", bind)
	r.PUT("/other", bind)
	big := `{"a":"` + strings.Repeat("x", 200) + `"}`
	for path, want := range map[string]int{"/own/1": 200, "/other": http.StatusRequestEntityTooLarge} {
		req := httptest.NewRequest(http.MethodPut, path, strings.NewReader(big))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != want {
			t.Errorf("%s = %d, want %d", path, w.Code, want)
		}
	}
}

func TestOnPathsOnlyRunsOnItsRoutes(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(OnPaths(func(c *gin.Context) { c.AbortWithStatus(http.StatusTeapot) }, "/guarded"))
	r.GET("/guarded", func(c *gin.Context) { c.Status(200) })
	r.GET("/free", func(c *gin.Context) { c.Status(200) })
	for path, want := range map[string]int{"/guarded": http.StatusTeapot, "/free": 200} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if w.Code != want {
			t.Errorf("%s = %d, want %d", path, w.Code, want)
		}
	}
}

type fakeCounter struct {
	n   int64
	err error
}

func (f *fakeCounter) Incr(context.Context, string, time.Duration) (int64, error) {
	f.n++
	return f.n, f.err
}

func userRouter(c WindowCounter, max int64) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(func(ctx *gin.Context) { ctx.Set(ctxUserID, uuid.New()); ctx.Next() })
	r.Use(UserRateLimit(c, max, time.Minute))
	r.POST("/w", func(c *gin.Context) { c.Status(200) })
	r.GET("/r", func(c *gin.Context) { c.Status(200) })
	return r
}

func do(r *gin.Engine, method, path string) int {
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, path, nil))
	return w.Code
}

func TestUserRateLimitCapsWritesNotReads(t *testing.T) {
	c := &fakeCounter{}
	r := userRouter(c, 2)
	for i := 1; i <= 2; i++ {
		if got := do(r, http.MethodPost, "/w"); got != 200 {
			t.Fatalf("write %d: %d", i, got)
		}
	}
	if got := do(r, http.MethodPost, "/w"); got != http.StatusTooManyRequests {
		t.Fatalf("third write: %d, want 429", got)
	}
	for i := 0; i < 10; i++ {
		if got := do(r, http.MethodGet, "/r"); got != 200 {
			t.Fatalf("a read was limited: %d", got)
		}
	}
	if c.n != 3 {
		t.Fatalf("counter ran for reads too: %d", c.n)
	}
}

func TestUserRateLimitFailsOpenWhenTheCounterIsDown(t *testing.T) {
	r := userRouter(&fakeCounter{err: errors.New("redis down")}, 1)
	for i := 0; i < 3; i++ {
		if got := do(r, http.MethodPost, "/w"); got != 200 {
			t.Fatalf("losing Redis must not block writes: %d", got)
		}
	}
}
