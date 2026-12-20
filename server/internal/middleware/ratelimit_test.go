package middleware

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestIPRateLimit(t *testing.T) {
	gin.SetMode(gin.TestMode)
	clock := time.Unix(1000, 0)
	r := gin.New()
	r.GET("/x", ipRateLimit(2, time.Minute, func() time.Time { return clock }), func(c *gin.Context) { c.Status(200) })
	hit := func(ip string) int {
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		req.RemoteAddr = ip + ":1234"
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}
	if hit("1.1.1.1") != 200 || hit("1.1.1.1") != 200 {
		t.Fatal("first two requests must pass")
	}
	if hit("1.1.1.1") != 429 {
		t.Fatal("third request must be limited")
	}
	if hit("2.2.2.2") != 200 {
		t.Fatal("another address has its own budget")
	}
	clock = clock.Add(time.Minute)
	if hit("1.1.1.1") != 200 {
		t.Fatal("window must reset")
	}
}

func TestIPRateLimitIgnoresForgedForwardedFor(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	_ = r.SetTrustedProxies(nil)
	r.GET("/x", ipRateLimit(1, time.Minute, time.Now), func(c *gin.Context) { c.Status(200) })
	hit := func(xff string) int {
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		req.RemoteAddr = "9.9.9.9:1"
		req.Header.Set("X-Forwarded-For", xff)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}
	if hit("1.1.1.1") != 200 || hit("2.2.2.2") != 429 {
		t.Fatal("a forged X-Forwarded-For must not buy a fresh budget")
	}
}

func TestIPRateLimitTrustedProxyUsesForwardedFor(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	_ = r.SetTrustedProxies([]string{"9.9.9.9"})
	r.GET("/x", ipRateLimit(1, time.Minute, time.Now), func(c *gin.Context) { c.Status(200) })
	hit := func(xff string) int {
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		req.RemoteAddr = "9.9.9.9:1"
		req.Header.Set("X-Forwarded-For", xff)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}
	if hit("1.1.1.1") != 200 || hit("2.2.2.2") != 200 || hit("1.1.1.1") != 429 {
		t.Fatal("trusted proxy: clients are told apart by forwarded address")
	}
}

func TestIPRateLimitMapIsBounded(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	_ = r.SetTrustedProxies([]string{"9.9.9.9"})
	clock := time.Unix(1000, 0)
	r.GET("/x", ipRateLimit(5, time.Minute, func() time.Time { return clock }), func(c *gin.Context) { c.Status(200) })
	hit := func(ip string) int {
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		req.RemoteAddr = "9.9.9.9:1"
		req.Header.Set("X-Forwarded-For", ip)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}
	for i := 0; i < maxTrackedIPs; i++ {
		hit(fmt.Sprintf("10.%d.%d.%d", i>>16&255, i>>8&255, i&255))
	}
	if hit("11.0.0.1") != 200 {
		t.Fatal("a full table must make room, not lock out newcomers")
	}
	clock = clock.Add(2 * time.Minute)
	if hit("11.0.0.2") != 200 {
		t.Fatal("expired entries must be swept")
	}
}

func TestIPRateLimitGroupsIPv6ByPrefix(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	if err := r.SetTrustedProxies([]string{"9.9.9.9"}); err != nil {
		t.Fatal(err)
	}
	r.GET("/x", ipRateLimit(2, time.Minute, time.Now), func(c *gin.Context) { c.Status(200) })
	hit := func(ip string) int {
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		req.RemoteAddr = "9.9.9.9:1"
		req.Header.Set("X-Forwarded-For", ip)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}
	hit("2001:db8:1:2::1")
	hit("2001:db8:1:2::2")
	if hit("2001:db8:1:2:ffff::3") != 429 {
		t.Fatal("addresses in one /64 must share an allowance")
	}
	if hit("2001:db8:1:3::1") != 200 {
		t.Fatal("another /64 is another client")
	}
}
