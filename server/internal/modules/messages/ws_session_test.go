package messages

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

	"github.com/CreadorLanda/zwosocial/server/internal/platform/realtime"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

func wsTestRouter(check func(ctx context.Context, userID, deviceID uuid.UUID) (bool, error), secret []byte) *gin.Engine {
	gin.SetMode(gin.TestMode)
	ctl := NewController(nil, realtime.NewHub(), secret)
	if check != nil {
		ctl.WithSessionCheck(check)
	}
	r := gin.New()
	RegisterWS(r.Group("/api"), ctl)
	return r
}

func wsAccessToken(t *testing.T, secret []byte) string {
	t.Helper()
	now := time.Now()
	tok, err := tokens.Sign(secret, tokens.Claims{
		UserID:   uuid.New(),
		DeviceID: uuid.New(),
		Type:     tokens.TypeAccess,
		IssuedAt: now,
		Expires:  now.Add(time.Minute),
	})
	if err != nil {
		t.Fatalf("sign access token: %v", err)
	}
	return tok
}

func getWS(t *testing.T, r http.Handler, token string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/ws", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	// These cases reject the handshake before the upgrade, so the request
	// does not need a Sec-WebSocket-Key.
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestWSSessionLookupErrorRejectsHandshake(t *testing.T) {
	secret := bytes.Repeat([]byte("k"), 32)
	r := wsTestRouter(func(context.Context, uuid.UUID, uuid.UUID) (bool, error) {
		return false, errors.New("db down")
	}, secret)
	w := getWS(t, r, wsAccessToken(t, secret))
	if w.Code == http.StatusSwitchingProtocols {
		t.Fatal("session lookup error must not upgrade the socket")
	}
	if w.Code != http.StatusServiceUnavailable {
		t.Fatalf("lookup error status = %d, want 503, body=%s", w.Code, w.Body.String())
	}
	var body map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatalf("rejected handshake must return JSON, got %q: %v", w.Body.String(), err)
	}
	if body["error"] != "session_unavailable" {
		t.Fatalf("error = %q, want session_unavailable", body["error"])
	}
}

func TestWSRevokedSessionRejectsHandshake(t *testing.T) {
	secret := bytes.Repeat([]byte("k"), 32)
	r := wsTestRouter(func(context.Context, uuid.UUID, uuid.UUID) (bool, error) {
		return false, nil
	}, secret)
	w := getWS(t, r, wsAccessToken(t, secret))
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
