package middleware

import (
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
