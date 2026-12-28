package middleware

import (
	"net/http"
	"net/netip"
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
// the table is still full, the oldest entry makes room. Refusing newcomers
// instead would let one client fill the table and lock everyone else out.
const maxTrackedIPs = 10000

// clientKey is what the limiter counts. An IPv6 user owns a whole /64, so
// counting full addresses would hand a fresh allowance to every request of
// someone rotating inside it. IPv4 and unparseable values are used as they are.
func clientKey(ip string) string {
	addr, err := netip.ParseAddr(ip)
	if err != nil || addr.Is4() || addr.Is4In6() {
		return ip
	}
	prefix, err := addr.Prefix(64)
	if err != nil {
		return ip
	}
	return prefix.String()
}

func ipRateLimit(max int, window time.Duration, now func() time.Time) gin.HandlerFunc {
	var mu sync.Mutex
	seen := map[string]*ipWindow{}
	return func(c *gin.Context) {
		t := now()
		ip := clientKey(c.ClientIP())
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
			var oldest string
			var oldestStart time.Time
			for k, e := range seen {
				if oldest == "" || e.start.Before(oldestStart) {
					oldest, oldestStart = k, e.start
				}
			}
			delete(seen, oldest)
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
			wait := int(retry.Seconds()) + 1
			c.Header("Retry-After", strconv.Itoa(wait))
			// `scope` tells it from a limit on the person: others on the same
			// network may have used it up (#813).
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"error": "rate_limited", "scope": "network", "retry_after": wait})
			return
		}
		c.Next()
	}
}
