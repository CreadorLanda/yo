package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

// #590: the PIN step of a login has a per-address limit in front of the
// per-account lockout, so guessing spread across accounts from one address
// stops, while the other public routes keep their own buckets.
func TestPinVerifyIsRateLimitedPerAddress(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	api := r.Group("/api")
	api.Use(authRateLimits()...)
	ok := func(c *gin.Context) { c.Status(http.StatusUnauthorized) } // a wrong PIN
	api.POST("/auth/pin/verify", ok)
	api.POST("/auth/refresh", ok)

	call := func(path, ip string) int {
		req := httptest.NewRequest(http.MethodPost, path, nil)
		req.RemoteAddr = ip + ":1234"
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}
	for i := 0; i < 20; i++ {
		if got := call("/api/auth/pin/verify", "203.0.113.7"); got != http.StatusUnauthorized {
			t.Fatalf("attempt %d = %d, want it to reach the handler", i+1, got)
		}
	}
	if got := call("/api/auth/pin/verify", "203.0.113.7"); got != http.StatusTooManyRequests {
		t.Fatalf("21st attempt from one address = %d, want 429", got)
	}
	if got := call("/api/auth/pin/verify", "203.0.113.8"); got != http.StatusUnauthorized {
		t.Fatalf("another address = %d, want it to be let through", got)
	}
	// A route with no bucket is untouched.
	for i := 0; i < 40; i++ {
		if got := call("/api/auth/refresh", "203.0.113.7"); got != http.StatusUnauthorized {
			t.Fatalf("refresh %d = %d, must not be limited here", i+1, got)
		}
	}
}

// Behind one address of a mobile operator there are many people. A few who ask
// for a code do not leave the next ones without theirs, and whoever is refused
// is told that it is the network and not them (#813).
func TestOneNetworkIsNotOnePerson(t *testing.T) {
	r := gin.New()
	api := r.Group("/api")
	api.Use(authRateLimits()...)
	api.POST("/auth/start", func(c *gin.Context) { c.Status(http.StatusOK) })
	call := func() *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "/api/auth/start", nil)
		req.RemoteAddr = "203.0.113.7:1234"
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w
	}
	for i := 0; i < 40; i++ {
		if got := call().Code; got != http.StatusOK {
			t.Fatalf("code %d of the network = %d", i+1, got)
		}
	}
	w := call()
	var body struct {
		Error string `json:"error"`
		Scope string `json:"scope"`
		Wait  int    `json:"retry_after"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if w.Code != http.StatusTooManyRequests || body.Error != "rate_limited" || body.Scope != "network" || body.Wait < 1 {
		t.Fatalf("%d %+v", w.Code, body)
	}
}
