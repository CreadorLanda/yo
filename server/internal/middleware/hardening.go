package middleware

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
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

// GET /users/by-username/:username/keys consumes a one-time pre-key on every
// success, so UserRateLimit (writes only) is not enough. Ceilings:
//
//   - 30 / minute per caller, for people they share no chat with: a client
//     opening several chats stays under it; a script walking handles does not.
//   - 600 / minute per caller, for people they share a chat with: the first
//     message in a group seals its key to every member, one fetch each, and
//     whoever is refused cannot read it.
//   - 10 / 10 minutes per caller→target: a session setup needs one fetch;
//     retries after a failed handshake still fit; draining one peer does not.
//   - 40 / 10 minutes per target: phones and bots publish 40 one-time keys.
//     A pair cap alone still lets many accounts drain that stock; this
//     ceiling keeps a burst from emptying it before the device can refill.
//     Nobody is refused past it, or a few accounts could keep everyone from
//     writing to someone: they get the bundle without a one-time key.
const (
	keysFetchCallerMax    int64 = 30
	keysFetchCallerWindow       = time.Minute
	keysFetchKnownMax     int64 = 600
	keysFetchPairMax      int64 = 10
	keysFetchPairWindow         = 10 * time.Minute
	keysFetchTargetMax    int64 = 40
	keysFetchTargetWindow       = 10 * time.Minute

	// Identity lookups do not consume OTKs, but they still answer "does this
	// handle publish keys?". A looser per-caller bound is enough.
	identityLookupCallerMax    int64 = 60
	identityLookupCallerWindow       = time.Minute
	identityLookupKnownMax     int64 = 600
	identityLookupPairMax      int64 = 30
	identityLookupPairWindow         = 10 * time.Minute
)

// KeysFetchLimiter bounds GET .../keys (and, with looser ceilings, identity).
// Redis is the shared counter. If it is missing or errors, the same ceilings
// are enforced in process memory: failing open would let a caller drain OTKs
// while Redis is down, and taking the API down with Redis is worse.
type KeysFetchLimiter struct {
	redis WindowCounter
	mem   *memoryWindowCounter

	callerMax    int64
	knownMax     int64
	callerWindow time.Duration
	pairMax      int64
	pairWindow   time.Duration
	targetMax    int64
	targetWindow time.Duration
	prefix       string
}

// NewKeysFetchLimiter is the GET /keys limiter. redis may be nil (tests,
// or a process with no Redis): the memory fallback still enforces.
func NewKeysFetchLimiter(redis WindowCounter) *KeysFetchLimiter {
	return &KeysFetchLimiter{
		redis:        redis,
		mem:          newMemoryWindowCounter(),
		callerMax:    keysFetchCallerMax,
		knownMax:     keysFetchKnownMax,
		callerWindow: keysFetchCallerWindow,
		pairMax:      keysFetchPairMax,
		pairWindow:   keysFetchPairWindow,
		targetMax:    keysFetchTargetMax,
		targetWindow: keysFetchTargetWindow,
		prefix:       "rl:keys",
	}
}

// NewIdentityLookupLimiter is the cheaper bound on GET /identity.
func NewIdentityLookupLimiter(redis WindowCounter) *KeysFetchLimiter {
	return &KeysFetchLimiter{
		redis:        redis,
		mem:          newMemoryWindowCounter(),
		callerMax:    identityLookupCallerMax,
		knownMax:     identityLookupKnownMax,
		callerWindow: identityLookupCallerWindow,
		pairMax:      identityLookupPairMax,
		pairWindow:   identityLookupPairWindow,
		prefix:       "rl:identity",
	}
}

// A new phone, the app installed again and a backup restored are three in one
// evening. More than these is not a person changing phones.
const (
	identityChangeMax    int64 = 8
	identityChangeWindow       = time.Hour
)

// NewIdentityChangeLimiter bounds how often one account may publish the keys of
// another phone. It counts by caller alone.
func NewIdentityChangeLimiter(redis WindowCounter) *KeysFetchLimiter {
	return &KeysFetchLimiter{
		redis:        redis,
		mem:          newMemoryWindowCounter(),
		callerMax:    identityChangeMax,
		callerWindow: identityChangeWindow,
		pairMax:      identityChangeMax,
		pairWindow:   identityChangeWindow,
		prefix:       "rl:identity-change",
	}
}

type lookupBucket struct {
	key    string
	max    int64
	window time.Duration
}

// Check reports whether this caller has exhausted a keys/identity ceiling
// for the named target. retryAfter is the remaining window of the limit
// that tripped. The username is normalised so Alice and @alice share a pair.
// known says that the two share a chat, which has a ceiling of its own.
func (l *KeysFetchLimiter) Check(ctx context.Context, caller uuid.UUID, targetUsername string, known bool) (limited bool, retryAfter time.Duration) {
	if l == nil {
		return false, 0
	}
	who := lookupBucket{l.prefix + ":caller:" + caller.String(), l.callerMax, l.callerWindow}
	if known {
		who = lookupBucket{l.prefix + ":known:" + caller.String(), l.knownMax, l.callerWindow}
	}
	return l.over(ctx, who,
		lookupBucket{l.prefix + ":pair:" + caller.String() + ":" + normalizeLookupHandle(targetUsername), l.pairMax, l.pairWindow})
}

// SpareOneTimeKeys counts one bundle about to be handed out, and reports
// whether the target has had so many asked for that this one should go
// without a one-time key. Only for a request that is allowed: one that is
// refused must not count against the target.
func (l *KeysFetchLimiter) SpareOneTimeKeys(ctx context.Context, targetUsername string) bool {
	if l == nil || l.targetMax <= 0 {
		return false
	}
	over, _ := l.over(ctx, lookupBucket{l.prefix + ":target:" + normalizeLookupHandle(targetUsername), l.targetMax, l.targetWindow})
	return over
}

// over counts in each bucket in turn and stops at the first that is full, so
// a request that is refused counts for nothing further on.
func (l *KeysFetchLimiter) over(ctx context.Context, buckets ...lookupBucket) (bool, time.Duration) {
	now := time.Now()
	useMem := l.redis == nil
	for _, b := range buckets {
		n, windowStart, err := l.incr(ctx, b.key, b.window, now, useMem)
		if err != nil && !useMem {
			// Redis failed: finish this request, and the rest of it, in memory.
			slog.Warn("keys fetch rate limit redis unavailable, using memory", "err", err)
			useMem = true
			n, windowStart, err = l.incr(ctx, b.key, b.window, now, true)
		}
		if err != nil {
			// Memory refused (table full): deny rather than drain OTKs.
			return true, b.window
		}
		if n > b.max {
			return true, max(b.window-now.Sub(windowStart), time.Second)
		}
	}
	return false, 0
}

func (l *KeysFetchLimiter) incr(ctx context.Context, key string, window time.Duration, now time.Time, memory bool) (int64, time.Time, error) {
	bucket := now.Unix() / int64(window.Seconds())
	full := key + ":" + strconv.FormatInt(bucket, 10)
	start := time.Unix(bucket*int64(window.Seconds()), 0)
	if memory {
		n, err := l.mem.Incr(ctx, full, window)
		return n, start, err
	}
	n, err := l.redis.Incr(ctx, full, window)
	return n, start, err
}

func normalizeLookupHandle(raw string) string {
	h := strings.ToLower(strings.TrimSpace(raw))
	return strings.TrimPrefix(h, "@")
}

// maxTrackedWindows bounds the in-process fallback map. Past it, expired
// entries are swept. If the table is still full the increment is refused:
// dropping a live counter would reset a pair ceiling and reopen OTK drain.
const maxTrackedWindows = 10000

var errMemoryWindowsFull = errors.New("rate limit memory table full")

type memoryWindow struct {
	start  time.Time
	window time.Duration
	count  int64
}

type memoryWindowCounter struct {
	mu   sync.Mutex
	seen map[string]*memoryWindow
	now  func() time.Time
}

func newMemoryWindowCounter() *memoryWindowCounter {
	return &memoryWindowCounter{seen: map[string]*memoryWindow{}, now: time.Now}
}

func (m *memoryWindowCounter) Incr(_ context.Context, key string, window time.Duration) (int64, error) {
	t := m.now()
	m.mu.Lock()
	defer m.mu.Unlock()
	if len(m.seen) >= maxTrackedWindows {
		for k, w := range m.seen {
			if t.Sub(w.start) >= w.window {
				delete(m.seen, k)
			}
		}
	}
	w := m.seen[key]
	if w == nil && len(m.seen) >= maxTrackedWindows {
		return 0, errMemoryWindowsFull
	}
	if w == nil || t.Sub(w.start) >= w.window {
		w = &memoryWindow{start: t, window: window}
		m.seen[key] = w
	}
	w.count++
	return w.count, nil
}
