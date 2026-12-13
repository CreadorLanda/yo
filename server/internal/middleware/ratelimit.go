package middleware

import (
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// IPRateLimit is a fixed-window limiter keyed by client IP, for public routes
// that have no session to key on. State is per process: with several
// instances the effective limit is max per instance, which still bounds
// enumeration from one address. Idle entries are dropped as windows roll.
func IPRateLimit(max int, window time.Duration) gin.HandlerFunc {
	return ipRateLimit(max, window, time.Now)
}

type ipWindow struct {
	start time.Time
	count int
}

// maxTrackedIPs bounds the map: past it, expired entries are swept and, if
// the table is still full, new addresses are refused rather than stored.
const maxTrackedIPs = 10000

func ipRateLimit(max int, window time.Duration, now func() time.Time) gin.HandlerFunc {
	var mu sync.Mutex
	seen := map[string]*ipWindow{}
	return func(c *gin.Context) {
		t := now()
		ip := c.ClientIP()
		mu.Lock()
		if len(seen) >= maxTrackedIPs {
			for k, w := range seen {
				if t.Sub(w.start) >= window {
					delete(seen, k)
				}
			}
		}
		w := seen[ip]
		if w == nil && len(seen) >= maxTrackedIPs {
			mu.Unlock()
			c.Header("Retry-After", strconv.Itoa(int(window.Seconds())))
			c.AbortWithStatus(http.StatusTooManyRequests)
			return
		}
		if w == nil || t.Sub(w.start) >= window {
			w = &ipWindow{start: t}
			seen[ip] = w
		}
		w.count++
		over := w.count > max
		retry := window - t.Sub(w.start)
		mu.Unlock()
		if over {
			c.Header("Retry-After", strconv.Itoa(int(retry.Seconds())+1))
			c.AbortWithStatus(http.StatusTooManyRequests)
			return
		}
		c.Next()
	}
}
