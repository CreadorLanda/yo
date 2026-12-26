package keys

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

const lookupNotFoundBody = "{\"error\":\"not_found\"}\n"

type keysHTTP struct {
	pool   *pgxpool.Pool
	repo   *Repository
	svc    *Service
	router *gin.Engine
	secret []byte
}

func newKeysHTTP(t *testing.T, withLimit bool) *keysHTTP {
	t.Helper()
	pool := testDB(t)
	repo := NewRepository(pool)
	svc := NewService(repo, users.NewRepository(pool))
	ctl := NewController(svc)
	if withLimit {
		ctl.WithFetchLimiter(middleware.NewKeysFetchLimiter(nil)).
			WithIdentityLimiter(middleware.NewIdentityLookupLimiter(nil))
	}
	secret := []byte("keys-http-test-secret")
	gin.SetMode(gin.TestMode)
	router := gin.New()
	authed := router.Group("", middleware.Auth(secret))
	Register(authed, ctl)
	// Same handler the bot mount uses, so a limit on GetBundle covers bots.
	bot := router.Group("/bot")
	bot.Use(func(c *gin.Context) {
		middleware.SetBotPrincipal(c, uuid.MustParse(c.GetHeader("X-Test-User")), uuid.New())
		c.Next()
	})
	bot.GET("/users/by-username/:username/keys", ctl.GetBundle)
	bot.GET("/users/by-username/:username/identity", ctl.GetIdentity)
	return &keysHTTP{pool: pool, repo: repo, svc: svc, router: router, secret: secret}
}

func (h *keysHTTP) token(t *testing.T, user, device uuid.UUID) string {
	t.Helper()
	now := time.Now().Truncate(time.Second)
	tok, err := tokens.Sign(h.secret, tokens.Claims{
		UserID: user, DeviceID: device, Type: tokens.TypeAccess,
		IssuedAt: now, Expires: now.Add(time.Minute),
	})
	if err != nil {
		t.Fatalf("sign: %v", err)
	}
	return tok
}

func (h *keysHTTP) get(t *testing.T, user, device uuid.UUID, path string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, path, nil)
	req.Header.Set("Authorization", "Bearer "+h.token(t, user, device))
	w := httptest.NewRecorder()
	h.router.ServeHTTP(w, req)
	return w
}

func (h *keysHTTP) getBot(t *testing.T, user uuid.UUID, path string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, path, nil)
	req.Header.Set("X-Test-User", user.String())
	w := httptest.NewRecorder()
	h.router.ServeHTTP(w, req)
	return w
}

type keyedUser struct {
	id, device uuid.UUID
	username   string
}

func (h *keysHTTP) user(t *testing.T, public bool, otks int) keyedUser {
	t.Helper()
	ctx := context.Background()
	name := "kh_" + uuid.NewString()[:8]
	var id uuid.UUID
	if err := h.pool.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name, username_public)
		VALUES (gen_random_bytes(32), $1, $1, $2) RETURNING id
	`, name, public).Scan(&id); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = h.pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	})
	device := addTestDevice(t, h.pool, id)
	if otks > 0 {
		ids := make([]int, otks)
		for i := range ids {
			ids[i] = i + 1
		}
		mustUpload(t, h.svc, id, device, testUpload(0xAB, 1, ids...), otks)
	}
	return keyedUser{id: id, device: device, username: name}
}

func (h *keysHTTP) otkCount(t *testing.T, u keyedUser) int {
	t.Helper()
	n, err := h.repo.CountOneTime(context.Background(), u.id, u.device)
	if err != nil {
		t.Fatalf("count otk: %v", err)
	}
	return n
}

func (h *keysHTTP) block(t *testing.T, blocker, blocked uuid.UUID) {
	t.Helper()
	if _, err := h.pool.Exec(context.Background(),
		`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, blocker, blocked); err != nil {
		t.Fatalf("block: %v", err)
	}
}

func (h *keysHTTP) chat(t *testing.T, a, b uuid.UUID, status string) {
	t.Helper()
	ctx := context.Background()
	var chat uuid.UUID
	if err := h.pool.QueryRow(ctx, `
		INSERT INTO chats (type, created_by, status) VALUES ('direct', $1, $2) RETURNING id
	`, a, status).Scan(&chat); err != nil {
		t.Fatalf("create chat: %v", err)
	}
	for _, uid := range []uuid.UUID{a, b} {
		if _, err := h.pool.Exec(ctx,
			`INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chat, uid); err != nil {
			t.Fatalf("add participant: %v", err)
		}
	}
}

func assertLookupNotFound(t *testing.T, w *httptest.ResponseRecorder, label string) {
	t.Helper()
	if w.Code != http.StatusNotFound {
		t.Fatalf("%s: status %d body %s, want 404", label, w.Code, w.Body.String())
	}
	if got := string(bytes.TrimSpace(w.Body.Bytes())); got != `{"error":"not_found"}` {
		t.Fatalf("%s: body %q, want %q", label, w.Body.String(), lookupNotFoundBody)
	}
}

func TestPrivateUsernameKeysAndIdentityAreNotFoundAndSpendNoOTK(t *testing.T) {
	h := newKeysHTTP(t, false)
	caller := h.user(t, true, 0)
	target := h.user(t, false, 5)

	for _, path := range []string{
		"/users/by-username/" + target.username + "/keys",
		"/users/by-username/" + target.username + "/identity",
	} {
		assertLookupNotFound(t, h.get(t, caller.id, caller.device, path), path)
	}
	if n := h.otkCount(t, target); n != 5 {
		t.Fatalf("private lookup consumed OTKs: remaining %d, want 5", n)
	}
}

func TestBlockedPeerKeysAndIdentityAreNotFoundAndSpendNoOTK(t *testing.T) {
	h := newKeysHTTP(t, false)
	for _, dir := range []struct {
		name         string
		callerBlocks bool
		targetBlocks bool
	}{
		{"caller blocked target", true, false},
		{"target blocked caller", false, true},
	} {
		t.Run(dir.name, func(t *testing.T) {
			caller := h.user(t, true, 0)
			target := h.user(t, true, 4)
			if dir.callerBlocks {
				h.block(t, caller.id, target.id)
			}
			if dir.targetBlocks {
				h.block(t, target.id, caller.id)
			}
			for _, path := range []string{
				"/users/by-username/" + target.username + "/keys",
				"/users/by-username/" + target.username + "/identity",
			} {
				assertLookupNotFound(t, h.get(t, caller.id, caller.device, path), path)
			}
			if n := h.otkCount(t, target); n != 4 {
				t.Fatalf("blocked lookup consumed OTKs: remaining %d, want 4", n)
			}
		})
	}
}

func TestUsernameLookupMissesAreIndistinguishable(t *testing.T) {
	h := newKeysHTTP(t, false)
	caller := h.user(t, true, 0)
	priv := h.user(t, false, 3)
	bare := h.user(t, true, 0) // exists, no published bundle

	unknownKeys := h.get(t, caller.id, caller.device, "/users/by-username/nobody_"+uuid.NewString()[:8]+"/keys")
	privateKeys := h.get(t, caller.id, caller.device, "/users/by-username/"+priv.username+"/keys")
	nobundleKeys := h.get(t, caller.id, caller.device, "/users/by-username/"+bare.username+"/keys")
	unknownID := h.get(t, caller.id, caller.device, "/users/by-username/nobody_"+uuid.NewString()[:8]+"/identity")
	privateID := h.get(t, caller.id, caller.device, "/users/by-username/"+priv.username+"/identity")
	nobundleID := h.get(t, caller.id, caller.device, "/users/by-username/"+bare.username+"/identity")

	blockedCaller := h.user(t, true, 0)
	blockedTarget := h.user(t, true, 2)
	h.block(t, blockedCaller.id, blockedTarget.id)
	blockedKeys := h.get(t, blockedCaller.id, blockedCaller.device, "/users/by-username/"+blockedTarget.username+"/keys")

	got := []*httptest.ResponseRecorder{unknownKeys, privateKeys, nobundleKeys, unknownID, privateID, nobundleID, blockedKeys}
	for i, w := range got {
		assertLookupNotFound(t, w, "case "+string(rune('A'+i)))
		if w.Code != unknownKeys.Code || !bytes.Equal(bytes.TrimSpace(w.Body.Bytes()), bytes.TrimSpace(unknownKeys.Body.Bytes())) {
			t.Fatalf("oracle: case %d status/body %d %q vs %d %q",
				i, w.Code, w.Body.String(), unknownKeys.Code, unknownKeys.Body.String())
		}
	}
	if n := h.otkCount(t, priv); n != 3 {
		t.Fatalf("oracle probes consumed private OTKs: %d", n)
	}
}

func TestKeysFetchBurstIsRateLimitedBeforeOTKDrain(t *testing.T) {
	h := newKeysHTTP(t, true)
	caller := h.user(t, true, 0)
	const stock = 20
	target := h.user(t, true, stock)

	ok := 0
	var limited *httptest.ResponseRecorder
	for i := 0; i < stock; i++ {
		w := h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/keys")
		if w.Code == http.StatusOK {
			ok++
			continue
		}
		if w.Code == http.StatusTooManyRequests {
			limited = w
			break
		}
		t.Fatalf("burst fetch %d: status %d body %s", i, w.Code, w.Body.String())
	}
	if limited == nil {
		t.Fatal("burst never hit 429")
	}
	if limited.Header().Get("Retry-After") == "" {
		t.Fatal("429 missing Retry-After")
	}
	if got := string(bytes.TrimSpace(limited.Body.Bytes())); got != `{"error":"rate_limited"}` {
		t.Fatalf("429 body = %q", limited.Body.String())
	}
	// Pair ceiling is 10 / 10 minutes: at most that many successful fetches.
	if ok > 10 {
		t.Fatalf("allowed %d successful fetches, pair ceiling is 10", ok)
	}
	remain := h.otkCount(t, target)
	if remain == 0 {
		t.Fatal("burst drained the target's OTK stock")
	}
	if remain < stock-10 {
		t.Fatalf("OTK remaining %d, want at least %d", remain, stock-10)
	}
	if remain != stock-ok {
		t.Fatalf("OTK remaining %d, successful fetches %d, stock %d", remain, ok, stock)
	}

	// The bot mount uses the same GetBundle, so it shares the limiter.
	bot := h.getBot(t, caller.id, "/bot/users/by-username/"+target.username+"/keys")
	if bot.Code != http.StatusTooManyRequests {
		t.Fatalf("bot keys route bypassed the limiter: %d %s", bot.Code, bot.Body.String())
	}
}

func TestPublicKeysFetchReturnsBundleAndConsumesOneOTK(t *testing.T) {
	h := newKeysHTTP(t, false)
	caller := h.user(t, true, 0)
	target := h.user(t, true, 3)

	w := h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/keys")
	if w.Code != http.StatusOK {
		t.Fatalf("public keys: %d %s", w.Code, w.Body.String())
	}
	var bundle Bundle
	if err := json.Unmarshal(w.Body.Bytes(), &bundle); err != nil {
		t.Fatalf("decode bundle: %v", err)
	}
	if bundle.UserID != target.id.String() || bundle.OneTimePreKey == nil {
		t.Fatalf("bundle = %+v", bundle)
	}
	if n := h.otkCount(t, target); n != 2 {
		t.Fatalf("remaining OTKs %d, want 2", n)
	}

	id := h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/identity")
	if id.Code != http.StatusOK {
		t.Fatalf("public identity: %d %s", id.Code, id.Body.String())
	}
	if n := h.otkCount(t, target); n != 2 {
		t.Fatalf("identity consumed an OTK: remaining %d", n)
	}
}

func TestSelfKeysLookupWorksWhenOwnUsernameIsPrivate(t *testing.T) {
	h := newKeysHTTP(t, false)
	me := h.user(t, false, 2)
	w := h.get(t, me.id, me.device, "/users/by-username/"+me.username+"/keys")
	if w.Code != http.StatusOK {
		t.Fatalf("self keys: %d %s", w.Code, w.Body.String())
	}
	id := h.get(t, me.id, me.device, "/users/by-username/"+me.username+"/identity")
	if id.Code != http.StatusOK {
		t.Fatalf("self identity: %d %s", id.Code, id.Body.String())
	}
}

func TestSharedChatAllowsPrivateUsernameKeysAndIdentity(t *testing.T) {
	h := newKeysHTTP(t, false)
	for _, status := range []string{"pending", "active"} {
		t.Run(status, func(t *testing.T) {
			caller := h.user(t, true, 0)
			target := h.user(t, false, 3)
			h.chat(t, caller.id, target.id, status)

			w := h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/keys")
			if w.Code != http.StatusOK {
				t.Fatalf("shared %s keys: %d %s", status, w.Code, w.Body.String())
			}
			id := h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/identity")
			if id.Code != http.StatusOK {
				t.Fatalf("shared %s identity: %d %s", status, id.Code, id.Body.String())
			}
			if n := h.otkCount(t, target); n != 2 {
				t.Fatalf("shared chat fetch remaining OTKs %d, want 2", n)
			}
		})
	}
}

func TestBlockWinsOverSharedChatAndPublicUsername(t *testing.T) {
	h := newKeysHTTP(t, false)
	caller := h.user(t, true, 0)
	target := h.user(t, true, 3)
	h.chat(t, caller.id, target.id, "active")
	h.block(t, target.id, caller.id)

	assertLookupNotFound(t, h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/keys"), "blocked public+chat keys")
	if n := h.otkCount(t, target); n != 3 {
		t.Fatalf("block did not stop OTK consume: remaining %d", n)
	}
}

func TestKeysFetchLimiterRedisDownStillCapsViaMemory(t *testing.T) {
	h := newKeysHTTP(t, false)
	h.router = gin.New()
	ctl := NewController(h.svc).WithFetchLimiter(middleware.NewKeysFetchLimiter(failingCounter{}))
	authed := h.router.Group("", middleware.Auth(h.secret))
	Register(authed, ctl)

	caller := h.user(t, true, 0)
	target := h.user(t, true, 20)
	ok := 0
	for i := 0; i < 20; i++ {
		w := h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/keys")
		if w.Code == http.StatusOK {
			ok++
			continue
		}
		if w.Code != http.StatusTooManyRequests {
			t.Fatalf("redis-down fetch %d: %d %s", i, w.Code, w.Body.String())
		}
		break
	}
	if ok > 10 {
		t.Fatalf("redis down failed open: %d successful fetches", ok)
	}
	if n := h.otkCount(t, target); n == 0 {
		t.Fatal("redis-down burst drained OTKs")
	}
}

type failingCounter struct{}

func (failingCounter) Incr(context.Context, string, time.Duration) (int64, error) {
	return 0, errors.New("redis down")
}

func TestBotCannotFetchPrivateUsernameKeysOrIdentity(t *testing.T) {
	h := newKeysHTTP(t, false)
	bot := h.user(t, true, 0)
	target := h.user(t, false, 4)

	for _, path := range []string{
		"/bot/users/by-username/" + target.username + "/keys",
		"/bot/users/by-username/" + target.username + "/identity",
	} {
		assertLookupNotFound(t, h.getBot(t, bot.id, path), path)
	}
	if n := h.otkCount(t, target); n != 4 {
		t.Fatalf("bot private lookup consumed OTKs: remaining %d, want 4", n)
	}
}

func TestBlockedChatDoesNotUnlockPrivateUsername(t *testing.T) {
	h := newKeysHTTP(t, false)
	caller := h.user(t, true, 0)
	target := h.user(t, false, 3)
	h.chat(t, caller.id, target.id, "blocked")

	assertLookupNotFound(t, h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/keys"), "blocked-status chat keys")
	assertLookupNotFound(t, h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/identity"), "blocked-status chat identity")
	if n := h.otkCount(t, target); n != 3 {
		t.Fatalf("blocked-status chat consumed OTKs: remaining %d, want 3", n)
	}
}

func TestConcurrentKeysBurstHonoursPairCeiling(t *testing.T) {
	h := newKeysHTTP(t, true)
	caller := h.user(t, true, 0)
	const stock = 20
	target := h.user(t, true, stock)
	token := h.token(t, caller.id, caller.device)
	path := "/users/by-username/" + target.username + "/keys"

	codes := make(chan int, stock)
	for i := 0; i < stock; i++ {
		go func() {
			req := httptest.NewRequest(http.MethodGet, path, nil)
			req.Header.Set("Authorization", "Bearer "+token)
			w := httptest.NewRecorder()
			h.router.ServeHTTP(w, req)
			codes <- w.Code
		}()
	}
	ok, limited := 0, 0
	for i := 0; i < stock; i++ {
		switch <-codes {
		case http.StatusOK:
			ok++
		case http.StatusTooManyRequests:
			limited++
		default:
			t.Fatalf("concurrent fetch unexpected status")
		}
	}
	if ok > 10 {
		t.Fatalf("concurrent burst allowed %d successes, pair ceiling is 10", ok)
	}
	if limited == 0 {
		t.Fatal("concurrent burst never hit 429")
	}
	if n := h.otkCount(t, target); n == 0 {
		t.Fatal("concurrent burst drained the target's OTK stock")
	}
}

func TestNewControllerRateLimitsWithoutExplicitWiring(t *testing.T) {
	h := newKeysHTTP(t, false)
	h.router = gin.New()
	ctl := NewController(h.svc) // default memory ceilings, no Redis
	authed := h.router.Group("", middleware.Auth(h.secret))
	Register(authed, ctl)

	caller := h.user(t, true, 0)
	target := h.user(t, true, 20)
	ok := 0
	for i := 0; i < 20; i++ {
		w := h.get(t, caller.id, caller.device, "/users/by-username/"+target.username+"/keys")
		if w.Code == http.StatusOK {
			ok++
			continue
		}
		if w.Code != http.StatusTooManyRequests {
			t.Fatalf("unwired limiter fetch %d: %d %s", i, w.Code, w.Body.String())
		}
		break
	}
	if ok > 10 {
		t.Fatalf("controller without explicit limiter allowed %d fetches", ok)
	}
	if n := h.otkCount(t, target); n == 0 {
		t.Fatal("unwired controller drained OTKs")
	}
}

func TestPutKeysErrorMappingUnchanged(t *testing.T) {
	h := newKeysHTTP(t, false)
	me := h.user(t, true, 0)
	req := httptest.NewRequest(http.MethodPut, "/users/me/keys", bytes.NewReader([]byte(`{}`)))
	req.Header.Set("Authorization", "Bearer "+h.token(t, me.id, me.device))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.router.ServeHTTP(w, req)
	if w.Code != http.StatusBadRequest {
		t.Fatalf("PUT invalid: %d %s", w.Code, w.Body.String())
	}
}
