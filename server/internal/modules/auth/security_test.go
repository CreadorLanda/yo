package auth

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

func TestProdConfigDoesNotReturnDevCode(t *testing.T) {
	pool := testDB(t)
	rdb := testRedis(t)
	secret := strings.Repeat("x", 32)
	cfg := config.Config{Env: "prod", DevCodes: true, JWT: config.JWTConfig{
		Secret:          secret,
		AccessTokenTTL:  15 * time.Minute,
		RefreshTokenTTL: 30 * 24 * time.Hour,
		OTPPepper:       strings.Repeat("p", 32),
	}}
	// Delivery still needs a code path so /auth/start can succeed; the
	// controller must refuse to echo it when Env is not dev.
	svc := NewService(NewRepository(pool), rdb, cfg.JWT).WithDevVerificationCodes(func() bool { return true })
	gin.SetMode(gin.TestMode)
	router := gin.New()
	Register(router.Group("/api"), NewController(svc, cfg))

	start := doJSON(t, router, http.MethodPost, "/api/auth/start", "", StartRequest{Phone: uniqueTestPhone()})
	if start.Code != http.StatusOK {
		t.Fatalf("auth/start status = %d, body=%s", start.Code, start.Body.String())
	}
	var body map[string]any
	if err := json.Unmarshal(start.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if _, leaked := body["dev_code"]; leaked {
		t.Fatalf("prod controller leaked dev_code: %s", start.Body.String())
	}
}

func TestRevokedSessionRejectsAccessJWT(t *testing.T) {
	pool := testDB(t)
	ctx := t.Context()
	repo := NewRepository(pool)
	secret := bytes.Repeat([]byte("k"), 32)
	svc := NewService(repo, nil, config.JWTConfig{Secret: string(secret)})
	user := createTestUser(t, pool)
	device, err := repo.RegisterDevice(ctx, user, "phone", "android", "revoke-"+uuid.NewString(), []byte{})
	if err != nil {
		t.Fatal(err)
	}
	sessionID, _, err := repo.CreateSession(ctx, user, device, []byte("access-hash"), []byte("refresh-hash"))
	if err != nil {
		t.Fatal(err)
	}

	now := time.Now()
	access, err := tokens.Sign(secret, tokens.Claims{
		UserID: user, DeviceID: device, Type: tokens.TypeAccess,
		IssuedAt: now, Expires: now.Add(15 * time.Minute),
	})
	if err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	router := gin.New()
	protected := router.Group("/api")
	protected.Use(middleware.AuthWithSession(secret, svc.DeviceSessionActive))
	protected.GET("/auth/sessions", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"ok": true})
	})

	live := httptest.NewRequest(http.MethodGet, "/api/auth/sessions", nil)
	live.Header.Set("Authorization", "Bearer "+access)
	liveResp := httptest.NewRecorder()
	router.ServeHTTP(liveResp, live)
	if liveResp.Code != http.StatusOK {
		t.Fatalf("live session status = %d, body=%s", liveResp.Code, liveResp.Body.String())
	}

	if err := svc.RevokeSession(ctx, user, sessionID, ""); err != nil {
		t.Fatalf("RevokeSession: %v", err)
	}

	revoked := httptest.NewRequest(http.MethodGet, "/api/auth/sessions", nil)
	revoked.Header.Set("Authorization", "Bearer "+access)
	revokedResp := httptest.NewRecorder()
	router.ServeHTTP(revokedResp, revoked)
	if revokedResp.Code != http.StatusUnauthorized {
		t.Fatalf("revoked session status = %d, want 401, body=%s", revokedResp.Code, revokedResp.Body.String())
	}
	if !strings.Contains(revokedResp.Body.String(), "session_revoked") {
		t.Fatalf("revoked body = %s, want session_revoked", revokedResp.Body.String())
	}
}

func TestLogoutRejectsAccessJWTImmediately(t *testing.T) {
	pool := testDB(t)
	ctx := t.Context()
	repo := NewRepository(pool)
	secret := bytes.Repeat([]byte("k"), 32)
	svc := NewService(repo, nil, config.JWTConfig{
		Secret: string(secret), AccessTokenTTL: 15 * time.Minute, RefreshTokenTTL: 30 * 24 * time.Hour,
	})
	user := createTestUser(t, pool)
	device, err := repo.RegisterDevice(ctx, user, "phone", "android", "logout-"+uuid.NewString(), []byte{})
	if err != nil {
		t.Fatal(err)
	}
	tokensOut, err := svc.issueTokens(user, device)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := repo.CreateSession(ctx, user, device, sha256Bytes(tokensOut.AccessToken), sha256Bytes(tokensOut.RefreshToken)); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	router := gin.New()
	protected := router.Group("/api")
	protected.Use(middleware.AuthWithSession(secret, svc.DeviceSessionActive))
	protected.GET("/me", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"ok": true})
	})

	live := httptest.NewRequest(http.MethodGet, "/api/me", nil)
	live.Header.Set("Authorization", "Bearer "+tokensOut.AccessToken)
	liveResp := httptest.NewRecorder()
	router.ServeHTTP(liveResp, live)
	if liveResp.Code != http.StatusOK {
		t.Fatalf("live session status = %d, body=%s", liveResp.Code, liveResp.Body.String())
	}

	if err := svc.Logout(ctx, tokensOut.RefreshToken); err != nil {
		t.Fatalf("Logout: %v", err)
	}

	after := httptest.NewRequest(http.MethodGet, "/api/me", nil)
	after.Header.Set("Authorization", "Bearer "+tokensOut.AccessToken)
	afterResp := httptest.NewRecorder()
	router.ServeHTTP(afterResp, after)
	if afterResp.Code != http.StatusUnauthorized {
		t.Fatalf("post-logout status = %d, want 401, body=%s", afterResp.Code, afterResp.Body.String())
	}
	if !strings.Contains(afterResp.Body.String(), "session_revoked") {
		t.Fatalf("post-logout body = %s, want session_revoked", afterResp.Body.String())
	}
}

func TestDeviceSessionActiveDoesNotMarkUsed(t *testing.T) {
	pool := testDB(t)
	ctx := t.Context()
	repo := NewRepository(pool)
	svc := NewService(repo, nil, config.JWTConfig{Secret: strings.Repeat("x", 32)})
	user := createTestUser(t, pool)
	device, err := repo.RegisterDevice(ctx, user, "phone", "android", "mark-"+uuid.NewString(), []byte{})
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := repo.CreateSession(ctx, user, device, []byte("a"), []byte("r")); err != nil {
		t.Fatal(err)
	}

	ok, err := svc.DeviceSessionActive(ctx, user, device)
	if err != nil || !ok {
		t.Fatalf("DeviceSessionActive = %v, %v; want true", ok, err)
	}
	var used bool
	if err := pool.QueryRow(ctx, `
		SELECT last_used_at > created_at FROM sessions
		WHERE user_id = $1 AND device_id = $2 AND revoked_at IS NULL
	`, user, device).Scan(&used); err != nil {
		t.Fatal(err)
	}
	if used {
		t.Fatal("HTTP session check must not mark the session used")
	}

	ok, err = svc.DeviceHasSession(ctx, user, device)
	if err != nil || !ok {
		t.Fatalf("DeviceHasSession = %v, %v; want true", ok, err)
	}
	if err := pool.QueryRow(ctx, `
		SELECT last_used_at > created_at FROM sessions
		WHERE user_id = $1 AND device_id = $2 AND revoked_at IS NULL
	`, user, device).Scan(&used); err != nil {
		t.Fatal(err)
	}
	if !used {
		t.Fatal("WS session check must mark the session used for refresh-reuse detection")
	}
}
