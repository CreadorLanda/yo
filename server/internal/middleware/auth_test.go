package middleware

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

	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

func authTestRouter(mw gin.HandlerFunc) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/protected", mw, func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"ok": true})
	})
	return r
}

func mintAccess(t *testing.T, secret []byte, userID, deviceID uuid.UUID) string {
	t.Helper()
	now := time.Now()
	tok, err := tokens.Sign(secret, tokens.Claims{
		UserID:   userID,
		DeviceID: deviceID,
		Type:     tokens.TypeAccess,
		IssuedAt: now,
		Expires:  now.Add(time.Minute),
	})
	if err != nil {
		t.Fatalf("sign access token: %v", err)
	}
	return tok
}

func getProtected(t *testing.T, r http.Handler, token string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/protected", nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestAuthJWTOnlyAcceptsRandomDevice(t *testing.T) {
	secret := bytes.Repeat([]byte("k"), 32)
	r := authTestRouter(Auth(secret))
	tok := mintAccess(t, secret, uuid.New(), uuid.New())
	w := getProtected(t, r, tok)
	if w.Code != http.StatusOK {
		t.Fatalf("JWT-only Auth status = %d, body=%s", w.Code, w.Body.String())
	}
}

func TestAuthWithSessionLiveSessionOK(t *testing.T) {
	secret := bytes.Repeat([]byte("k"), 32)
	userID, deviceID := uuid.New(), uuid.New()
	live := func(_ context.Context, gotUser, gotDevice uuid.UUID) (bool, error) {
		if gotUser != userID || gotDevice != deviceID {
			t.Fatalf("checker got %s/%s, want %s/%s", gotUser, gotDevice, userID, deviceID)
		}
		return true, nil
	}
	r := authTestRouter(AuthWithSession(secret, live))
	w := getProtected(t, r, mintAccess(t, secret, userID, deviceID))
	if w.Code != http.StatusOK {
		t.Fatalf("live session status = %d, body=%s", w.Code, w.Body.String())
	}
}

func TestAuthWithSessionRevokedIsUnauthorized(t *testing.T) {
	secret := bytes.Repeat([]byte("k"), 32)
	live := func(context.Context, uuid.UUID, uuid.UUID) (bool, error) {
		return false, nil
	}
	r := authTestRouter(AuthWithSession(secret, live))
	w := getProtected(t, r, mintAccess(t, secret, uuid.New(), uuid.New()))
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("revoked session status = %d, want 401, body=%s", w.Code, w.Body.String())
	}
	var body map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body["error"] != "session_revoked" {
		t.Fatalf("error = %q, want session_revoked", body["error"])
	}
}

func TestAuthWithSessionLookupErrorIsUnavailable(t *testing.T) {
	secret := bytes.Repeat([]byte("k"), 32)
	live := func(context.Context, uuid.UUID, uuid.UUID) (bool, error) {
		return false, errors.New("db down")
	}
	r := authTestRouter(AuthWithSession(secret, live))
	w := getProtected(t, r, mintAccess(t, secret, uuid.New(), uuid.New()))
	if w.Code == http.StatusOK {
		t.Fatal("session lookup error must never authorize")
	}
	if w.Code != http.StatusServiceUnavailable {
		t.Fatalf("lookup error status = %d, want 503, body=%s", w.Code, w.Body.String())
	}
	var body map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body["error"] != "session_unavailable" {
		t.Fatalf("error = %q, want session_unavailable", body["error"])
	}
}

func TestAuthWithSessionNilCheckerFailsClosed(t *testing.T) {
	secret := bytes.Repeat([]byte("k"), 32)
	r := authTestRouter(AuthWithSession(secret, nil))
	w := getProtected(t, r, mintAccess(t, secret, uuid.New(), uuid.New()))
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("nil checker status = %d, want 401, body=%s", w.Code, w.Body.String())
	}
}
