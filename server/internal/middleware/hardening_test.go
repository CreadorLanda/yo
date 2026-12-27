package middleware

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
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

type keyedCounter struct {
	mu  sync.Mutex
	n   map[string]int64
	err error
}

func (k *keyedCounter) Incr(_ context.Context, key string, _ time.Duration) (int64, error) {
	k.mu.Lock()
	defer k.mu.Unlock()
	if k.err != nil {
		return 0, k.err
	}
	if k.n == nil {
		k.n = map[string]int64{}
	}
	k.n[key]++
	return k.n[key], nil
}

func keysLimitRouter(lim *KeysFetchLimiter, caller uuid.UUID) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(func(ctx *gin.Context) {
		ctx.Set(ctxUserID, caller)
		ctx.Next()
	})
	hit := func(c *gin.Context) {
		limited, retry := lim.Check(c.Request.Context(), UserIDFrom(c), c.Param("username"), false)
		if limited {
			secs := int(retry.Seconds())
			if secs < 1 {
				secs = 1
			}
			c.Header("Retry-After", strconv.Itoa(secs))
			c.JSON(http.StatusTooManyRequests, gin.H{"error": "rate_limited"})
			return
		}
		c.Status(http.StatusOK)
	}
	r.GET("/users/by-username/:username/keys", hit)
	return r
}

func getKeys(r *gin.Engine, username string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/users/by-username/"+username+"/keys", nil))
	return w
}

func TestKeysFetchLimiterCapsPairThenCaller(t *testing.T) {
	lim := NewKeysFetchLimiter(&keyedCounter{})
	caller := uuid.New()
	r := keysLimitRouter(lim, caller)

	for i := 1; i <= int(keysFetchPairMax); i++ {
		if got := getKeys(r, "alice"); got.Code != 200 {
			t.Fatalf("pair fetch %d: %d", i, got.Code)
		}
	}
	over := getKeys(r, "alice")
	if over.Code != http.StatusTooManyRequests {
		t.Fatalf("pair over limit: %d, want 429", over.Code)
	}
	if over.Header().Get("Retry-After") == "" {
		t.Fatal("429 missing Retry-After")
	}
	if body := over.Body.String(); body != "{\"error\":\"rate_limited\"}" && body != "{\"error\":\"rate_limited\"}\n" {
		t.Fatalf("429 body = %q", body)
	}

	// A different target is a different pair, still under the caller cap.
	if got := getKeys(r, "bob"); got.Code != 200 {
		t.Fatalf("other target after pair cap: %d", got.Code)
	}
}

func TestKeysFetchLimiterCapsCallerAcrossTargets(t *testing.T) {
	lim := NewKeysFetchLimiter(nil) // memory only
	caller := uuid.New()
	r := keysLimitRouter(lim, caller)

	for i := 1; i <= int(keysFetchCallerMax); i++ {
		name := "u" + strconv.Itoa(i)
		if got := getKeys(r, name); got.Code != 200 {
			t.Fatalf("caller fetch %d (%s): %d", i, name, got.Code)
		}
	}
	if got := getKeys(r, "overflow"); got.Code != http.StatusTooManyRequests {
		t.Fatalf("caller over limit: %d, want 429", got.Code)
	}
}

func TestKeysFetchLimiterNormalizesUsernameForThePair(t *testing.T) {
	lim := NewKeysFetchLimiter(nil)
	r := keysLimitRouter(lim, uuid.New())
	for i := 0; i < int(keysFetchPairMax); i++ {
		if got := getKeys(r, "Alice"); got.Code != 200 {
			t.Fatalf("mixed-case fetch %d: %d", i, got.Code)
		}
	}
	if got := getKeys(r, "alice"); got.Code != http.StatusTooManyRequests {
		t.Fatalf("normalised pair should share the ceiling: %d", got.Code)
	}
}

func TestKeysFetchLimiterFallsBackToMemoryWhenRedisIsDown(t *testing.T) {
	lim := NewKeysFetchLimiter(&keyedCounter{err: errors.New("redis down")})
	r := keysLimitRouter(lim, uuid.New())
	for i := 1; i <= int(keysFetchPairMax); i++ {
		if got := getKeys(r, "peer"); got.Code != 200 {
			t.Fatalf("memory fallback fetch %d: %d", i, got.Code)
		}
	}
	if got := getKeys(r, "peer"); got.Code != http.StatusTooManyRequests {
		t.Fatalf("Redis down must not fail open: %d, want 429", got.Code)
	}
}

func TestKeysFetchLimiterDoesNotShareCountsAcrossCallers(t *testing.T) {
	lim := NewKeysFetchLimiter(nil)
	a := keysLimitRouter(lim, uuid.New())
	b := keysLimitRouter(lim, uuid.New())
	for i := 0; i < int(keysFetchPairMax); i++ {
		if got := getKeys(a, "peer"); got.Code != 200 {
			t.Fatalf("caller A fetch %d: %d", i, got.Code)
		}
	}
	if got := getKeys(a, "peer"); got.Code != http.StatusTooManyRequests {
		t.Fatalf("caller A over pair: %d", got.Code)
	}
	if got := getKeys(b, "peer"); got.Code != 200 {
		t.Fatalf("caller B should have their own pair budget: %d", got.Code)
	}
}

func TestKeysFetchLimiterSparesOneTimeKeysOfABusyTarget(t *testing.T) {
	lim := NewKeysFetchLimiter(nil)
	ctx := context.Background()
	for i := 1; i <= int(keysFetchTargetMax); i++ {
		if lim.SpareOneTimeKeys(ctx, "popular") {
			t.Fatalf("bundle %d already without a one-time key, ceiling is %d", i, keysFetchTargetMax)
		}
	}
	if !lim.SpareOneTimeKeys(ctx, "@Popular") {
		t.Fatal("past the ceiling the one-time keys are still handed out")
	}
	if limited, _ := lim.Check(ctx, uuid.New(), "popular", false); limited {
		t.Fatal("a busy target must not be out of reach")
	}
}

func TestKeysFetchLimiterKnownPeopleHaveTheirOwnCeiling(t *testing.T) {
	lim := NewKeysFetchLimiter(nil)
	ctx, caller := context.Background(), uuid.New()
	for i := range 3 * int(keysFetchCallerMax) {
		if limited, _ := lim.Check(ctx, caller, "member"+strconv.Itoa(i), true); limited {
			t.Fatalf("member %d of a group refused", i+1)
		}
	}
	if limited, _ := lim.Check(ctx, caller, "stranger", false); limited {
		t.Fatal("people in common chats counted against strangers")
	}
	for range keysFetchPairMax {
		lim.Check(ctx, caller, "someone", true)
	}
	if limited, _ := lim.Check(ctx, caller, "someone", true); !limited {
		t.Fatal("the ceiling for one person must hold for people one knows too")
	}
}

func TestKeysFetchLimiterMemoryFullFailsClosed(t *testing.T) {
	lim := NewKeysFetchLimiter(nil)
	lim.mem.mu.Lock()
	for i := 0; i < maxTrackedWindows; i++ {
		lim.mem.seen["fill:"+strconv.Itoa(i)] = &memoryWindow{start: time.Now(), window: time.Hour, count: 1}
	}
	lim.mem.mu.Unlock()

	r := keysLimitRouter(lim, uuid.New())
	if got := getKeys(r, "anyone"); got.Code != http.StatusTooManyRequests {
		t.Fatalf("full memory table must refuse, not evict a live ceiling: %d", got.Code)
	}
}
