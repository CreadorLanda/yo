package middleware

import (
	"context"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

// SecureHeaders sets the response headers that cost nothing and close whole
// classes of browser-side trouble. Caddy sends some of them too; the API does
// not rely on the proxy being the only way in.
func SecureHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.Writer.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		// Browsers only honour HSTS over HTTPS, so it is sent when the request
		// came in on it, directly or through the TLS-terminating proxy.
		if c.Request.TLS != nil || c.GetHeader("X-Forwarded-Proto") == "https" {
			h.Set("Strict-Transport-Security", "max-age=31536000")
		}
		c.Next()
	}
}

// JSONBodyLimit caps every request body except uploads. The handlers bind
// with ShouldBindJSON, which decodes whatever the Content-Type says, so the
// cap cannot depend on the header: a client sending JSON as text/plain, or
// with no type at all, would otherwise skip it. Uploads (multipart,
// octet-stream) keep their own, larger limit.
//
// ownLimit names routes (as c.FullPath() spells them) whose handler sets a
// larger cap of its own with http.MaxBytesReader. A reader wrapped here first
// would win, since the smaller of two nested limits is the one that holds.
func JSONBodyLimit(max int64, ownLimit ...string) gin.HandlerFunc {
	skip := make(map[string]bool, len(ownLimit))
	for _, p := range ownLimit {
		skip[p] = true
	}
	return func(c *gin.Context) {
		ct := strings.ToLower(c.GetHeader("Content-Type"))
		if strings.HasPrefix(ct, "multipart/") || strings.HasPrefix(ct, "application/octet-stream") || skip[c.FullPath()] {
			c.Next()
			return
		}
		if c.Request.ContentLength > max {
			c.AbortWithStatusJSON(http.StatusRequestEntityTooLarge, gin.H{"error": "payload_too_large"})
			return
		}
		// ContentLength can be -1 (chunked) or a lie: the reader enforces it.
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, max)
		c.Next()
	}
}

// OnPaths runs h only for the named route paths (c.FullPath()), so one
// router-level Use can give two endpoints their own limits.
func OnPaths(h gin.HandlerFunc, paths ...string) gin.HandlerFunc {
	set := make(map[string]bool, len(paths))
	for _, p := range paths {
		set[p] = true
	}
	return func(c *gin.Context) {
		if set[c.FullPath()] {
			h(c)
			return
		}
		c.Next()
	}
}

// WindowCounter counts events per key within a window. Redis implements it.
type WindowCounter interface {
	Incr(ctx context.Context, key string, window time.Duration) (int64, error)
}

// UserRateLimit is a backstop on what an authenticated account may write:
// POST, PUT, PATCH and DELETE, per user per window. It is not a UX limit, so
// the ceiling is generous; it exists so one stolen token or one buggy client
// cannot hammer the database. Reads are untouched (feeds and polling).
//
// If the counter is unavailable the request goes through: losing Redis must
// not take every write down with it.
func UserRateLimit(counter WindowCounter, max int64, window time.Duration) gin.HandlerFunc {
	return func(c *gin.Context) {
		switch c.Request.Method {
		case http.MethodPost, http.MethodPut, http.MethodPatch, http.MethodDelete:
		default:
			c.Next()
			return
		}
		uid := UserIDFrom(c)
		bucket := time.Now().Unix() / int64(window.Seconds())
		n, err := counter.Incr(c.Request.Context(), "rl:user:"+uid.String()+":"+strconv.FormatInt(bucket, 10), window)
		if err != nil {
			slog.Warn("user rate limit unavailable", "err", err)
			c.Next()
			return
		}
		if n > max {
			c.Header("Retry-After", strconv.Itoa(int(window.Seconds())))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"error": "rate_limited"})
			return
		}
		c.Next()
	}
}

// RedisCounter is a fixed-window counter on Redis.
type RedisCounter struct{ rdb *redis.Client }

func NewRedisCounter(rdb *redis.Client) *RedisCounter { return &RedisCounter{rdb: rdb} }

func (r *RedisCounter) Incr(ctx context.Context, key string, window time.Duration) (int64, error) {
	pipe := r.rdb.TxPipeline()
	incr := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, window)
	if _, err := pipe.Exec(ctx); err != nil {
		return 0, err
	}
	return incr.Val(), nil
}
