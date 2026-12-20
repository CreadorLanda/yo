package notifications

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

func testP8(t *testing.T) (string, *ecdsa.PrivateKey) {
	t.Helper()
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKCS8PrivateKey(k)
	if err != nil {
		t.Fatal(err)
	}
	return string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der})), k
}

func TestAPNsIsOffUntilConfigured(t *testing.T) {
	s, err := NewAPNsSender(APNsConfig{})
	if s != nil || err != nil {
		t.Fatalf("empty config = %v, %v; want nil, nil", s, err)
	}
	if _, err := NewAPNsSender(APNsConfig{KeyID: "K", TeamID: "T", KeyPEM: "not a key"}); err == nil {
		t.Fatal("a bad key was accepted")
	}
}

func TestVoIPPushIsSignedAddressedAndExpiresAtOnce(t *testing.T) {
	pemKey, key := testP8(t)
	var got *http.Request
	var body map[string]string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r
		_ = json.NewDecoder(r.Body).Decode(&body)
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	s, err := NewAPNsSender(APNsConfig{KeyID: "R5B2L55PCV", TeamID: "YVNU4SKRUT", KeyPEM: pemKey, Bundle: "app.yo.messenger", BaseURL: srv.URL})
	if err != nil || s == nil {
		t.Fatalf("sender: %v", err)
	}
	out, err := s.SendVoIP(context.Background(), " abc123 ", map[string]string{"type": "call.incoming", "chat_id": "c1", "caller_name": "Ana"})
	if err != nil || out != VoIPSent {
		t.Fatalf("send = %v, %v", out, err)
	}
	if got.URL.Path != "/3/device/abc123" {
		t.Errorf("path = %q", got.URL.Path)
	}
	for k, want := range map[string]string{"apns-topic": "app.yo.messenger.voip", "apns-push-type": "voip", "apns-priority": "10", "apns-expiration": "0"} {
		if got.Header.Get(k) != want {
			t.Errorf("%s = %q, want %q", k, got.Header.Get(k), want)
		}
	}
	if body["caller_name"] != "Ana" || body["type"] != "call.incoming" {
		t.Errorf("payload = %v", body)
	}
	// The token is ES256, names the key and the team, and verifies with the key.
	raw := strings.TrimPrefix(got.Header.Get("authorization"), "bearer ")
	claims := jwt.MapClaims{}
	tok, err := jwt.ParseWithClaims(raw, claims, func(*jwt.Token) (any, error) { return &key.PublicKey, nil })
	if err != nil || !tok.Valid {
		t.Fatalf("jwt: %v", err)
	}
	if tok.Header["kid"] != "R5B2L55PCV" || claims["iss"] != "YVNU4SKRUT" {
		t.Errorf("jwt header/claims = %v %v", tok.Header, claims)
	}
}

func TestAPNsTokenIsReusedThenRenewed(t *testing.T) {
	pemKey, _ := testP8(t)
	s, _ := NewAPNsSender(APNsConfig{KeyID: "K", TeamID: "T", KeyPEM: pemKey})
	now := time.Now()
	a, _ := s.token(now)
	b, _ := s.token(now.Add(30 * time.Minute))
	c, _ := s.token(now.Add(41 * time.Minute))
	if a != b {
		t.Error("token renewed too early")
	}
	if a == c {
		t.Error("token not renewed after 40 minutes")
	}
}

func TestOnlyADeadTokenIsDropped(t *testing.T) {
	cases := []struct {
		status int
		reason string
		want   VoIPOutcome
	}{
		{200, "", VoIPSent},
		{400, "BadDeviceToken", VoIPDropToken},
		{410, "Unregistered", VoIPDropToken},
		{410, "", VoIPDropToken},
		// Ours to fix, not the phone's: keep the token.
		{403, "InvalidProviderToken", VoIPFailed},
		{400, "DeviceTokenNotForTopic", VoIPFailed},
		{500, "InternalServerError", VoIPFailed},
		{429, "TooManyRequests", VoIPFailed},
	}
	for _, c := range cases {
		if got := voipOutcome(c.status, c.reason); got != c.want {
			t.Errorf("%d %q = %v, want %v", c.status, c.reason, got, c.want)
		}
	}
}

func TestVoIPOutcomeComesBackFromTheServer(t *testing.T) {
	pemKey, _ := testP8(t)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(`{"reason":"BadDeviceToken"}`))
	}))
	defer srv.Close()
	s, _ := NewAPNsSender(APNsConfig{KeyID: "K", TeamID: "T", KeyPEM: pemKey, BaseURL: srv.URL})
	out, err := s.SendVoIP(context.Background(), "x", map[string]string{"type": "call.incoming"})
	if out != VoIPDropToken || err == nil {
		t.Fatalf("got %v, %v; want drop with an error", out, err)
	}
}

func TestAnRungIPhoneGetsNoBannerForTheSameCall(t *testing.T) {
	got := withoutTokens([]string{"ExponentPushToken[a]", "ExponentPushToken[b]", "fcm"}, map[string]bool{"ExponentPushToken[a]": true})
	if len(got) != 2 || got[0] != "ExponentPushToken[b]" || got[1] != "fcm" {
		t.Fatalf("withoutTokens = %v", got)
	}
	same := []string{"a"}
	if out := withoutTokens(same, nil); len(out) != 1 {
		t.Fatalf("nothing to drop = %v", out)
	}
}

func TestVoipTokensArePerDeviceAndPersist(t *testing.T) {
	ctx := context.Background()
	pool := preferencesDB(t)
	var userID uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, $1) RETURNING id`, "voip_"+uuid.NewString()[:8]).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, userID) })

	repo := NewRepository(pool)
	svc := NewService(repo, nil)
	phone, android := uuid.New(), uuid.New()
	if _, err := repo.UpsertDevice(ctx, userID, phone, PlatformIOS, "ExponentPushToken[phone]", ""); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.UpsertDevice(ctx, userID, android, PlatformAndroid, "fcm-token-android-1", ""); err != nil {
		t.Fatal(err)
	}
	if svc.HasVoipDevice(ctx, userID) {
		t.Fatal("a voip device before any token")
	}
	hex := strings.Repeat("ab", 32)
	if err := svc.SetVoipToken(ctx, userID, uuid.New(), hex); err != ErrNotFound {
		t.Fatalf("token for an unregistered device = %v, want ErrNotFound", err)
	}
	if err := svc.SetVoipToken(ctx, userID, phone, "short"); err != ErrInvalidToken {
		t.Fatalf("short token = %v", err)
	}
	if err := svc.SetVoipToken(ctx, userID, phone, hex); err != nil {
		t.Fatal(err)
	}
	// Even an Android device cannot be rung this way: only iPhones are listed.
	if err := svc.SetVoipToken(ctx, userID, android, hex); err != nil {
		t.Fatal(err)
	}
	devs, _ := repo.ListVoipDevices(ctx, userID)
	if len(devs) != 1 || devs[0].VoipToken != hex || devs[0].PushToken != "ExponentPushToken[phone]" {
		t.Fatalf("voip devices = %+v", devs)
	}
	// A re-registration of the push token keeps the PushKit one.
	if _, err := repo.UpsertDevice(ctx, userID, phone, PlatformIOS, "ExponentPushToken[phone2]", ""); err != nil {
		t.Fatal(err)
	}
	if devs, _ = repo.ListVoipDevices(ctx, userID); len(devs) != 1 {
		t.Fatalf("voip token lost on re-register: %+v", devs)
	}
	if err := repo.ClearVoipToken(ctx, userID, hex); err != nil {
		t.Fatal(err)
	}
	if svc.HasVoipDevice(ctx, userID) {
		t.Fatal("voip device after clear")
	}
}
