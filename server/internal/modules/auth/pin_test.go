package auth

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

// --- unit tests (no infra) -------------------------------------------------

func TestAccountPINHashRoundTrip(t *testing.T) {
	pepper := "unit-test-pepper"
	stored, err := hashAccountPIN("482916", pepper)
	if err != nil {
		t.Fatalf("hashAccountPIN: %v", err)
	}
	if strings.Contains(stored, "482916") {
		t.Fatalf("stored verifier contains the PIN: %q", stored)
	}
	if !pinMatches(stored, "482916", pepper) {
		t.Fatal("correct PIN did not match its hash")
	}
	if pinMatches(stored, "482917", pepper) {
		t.Fatal("wrong PIN matched")
	}
	if pinMatches(stored, "482916", "another-pepper") {
		t.Fatal("PIN matched under a different pepper")
	}
	again, err := hashAccountPIN("482916", pepper)
	if err != nil {
		t.Fatalf("second hashAccountPIN: %v", err)
	}
	if again == stored {
		t.Fatal("two hashes of one PIN are identical — salt is not random")
	}
	if pinMatches("not-a-verifier", "482916", pepper) {
		t.Fatal("malformed verifier matched")
	}
}

func TestValidAccountPIN(t *testing.T) {
	for pin, want := range map[string]bool{
		"":              false,
		"12345":         false,
		"123456":        true,
		"123456789012":  true,
		"1234567890123": false,
		"12a456":        false,
		"12 456":        false,
		"pin12345":      false,
	} {
		if got := validAccountPIN(pin); got != want {
			t.Errorf("validAccountPIN(%q) = %v, want %v", pin, got, want)
		}
	}
}

func TestPinLockoutDurationGrows(t *testing.T) {
	cases := []struct {
		attempts int
		want     time.Duration
	}{
		{5, 15 * time.Minute},
		{10, 30 * time.Minute},
		{15, 1 * time.Hour},
		{20, 2 * time.Hour},
		{25, 4 * time.Hour},
		{30, 8 * time.Hour},
		{35, 16 * time.Hour},
		{40, 24 * time.Hour}, // 32h capped to 24h
		{500, 24 * time.Hour},
	}
	for _, tc := range cases {
		if d := pinLockoutDuration(tc.attempts); d != tc.want {
			t.Fatalf("pinLockoutDuration(%d) = %v, want %v", tc.attempts, d, tc.want)
		}
	}
}

// --- HTTP integration tests ------------------------------------------------

type recordedNotify struct {
	category, title, body string
	data                  map[string]string
}

type fakeNotifier struct {
	calls []recordedNotify
}

func (f *fakeNotifier) NotifyUser(_ context.Context, _ uuid.UUID, category, title, body string, data map[string]string) error {
	f.calls = append(f.calls, recordedNotify{category: category, title: title, body: body, data: data})
	return nil
}

func (f *fakeNotifier) withChange(change string) []recordedNotify {
	var out []recordedNotify
	for _, c := range f.calls {
		if c.data["change"] == change {
			out = append(out, c)
		}
	}
	return out
}

func pinTestRouter(t *testing.T) (*gin.Engine, *fakeNotifier, *pgxpool.Pool) {
	t.Helper()
	pool := testDB(t)
	rdb := testRedis(t)
	secret := "test-secret-that-is-long-enough-for-auth-http"
	cfg := config.Config{Env: "dev", DevCodes: true, JWT: config.JWTConfig{
		Secret:          secret,
		AccessTokenTTL:  15 * time.Minute,
		RefreshTokenTTL: 30 * 24 * time.Hour,
		OTPPepper:       "test-otp-pepper-for-pin-tests-32b",
	}}
	notifier := &fakeNotifier{}
	svc := NewService(NewRepository(pool), rdb, cfg.JWT).
		WithDevVerificationCodes(func() bool { return true }).
		WithCredentialNotifier(notifier)
	gin.SetMode(gin.TestMode)
	router := gin.New()
	api := router.Group("/api")
	Register(api, NewController(svc, cfg))
	protected := api.Group("")
	protected.Use(middleware.Auth([]byte(secret)))
	RegisterAuthed(protected, NewController(svc, cfg))
	return router, notifier, pool
}

type verifyResp struct {
	User              User                 `json:"user"`
	Tokens            Tokens               `json:"tokens"`
	PinRequired       bool                 `json:"pin_required"`
	PinPendingToken   string               `json:"pin_pending_token"`
	EmailVerification VerificationResponse `json:"email_verification"`
}

func startOTP(t *testing.T, router http.Handler, phone string) string {
	t.Helper()
	resp := doJSON(t, router, http.MethodPost, "/api/auth/start", "", StartRequest{Phone: phone})
	if resp.Code != http.StatusOK {
		t.Fatalf("auth/start = %d %s", resp.Code, resp.Body.String())
	}
	var body VerificationResponse
	decodeJSON(t, resp, &body)
	if body.DevCode == "" {
		t.Fatal("dev auth/start returned no code")
	}
	return body.DevCode
}

func otpVerify(t *testing.T, router http.Handler, phone, code, device string) (*httptest.ResponseRecorder, verifyResp) {
	t.Helper()
	resp := doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{
		Phone: phone, Code: code, Device: device, Platform: "android",
	})
	var body verifyResp
	if resp.Code == http.StatusOK {
		decodeJSON(t, resp, &body)
	}
	return resp, body
}

// otpLogin performs a plain (no-PIN-gate) login and returns its tokens.
func otpLogin(t *testing.T, router http.Handler, phone, device string) Tokens {
	t.Helper()
	resp, body := otpVerify(t, router, phone, startOTP(t, router, phone), device)
	if resp.Code != http.StatusOK || body.PinRequired || body.Tokens.AccessToken == "" {
		t.Fatalf("otp login device=%q: status=%d pin_required=%v body=%s", device, resp.Code, body.PinRequired, resp.Body.String())
	}
	return body.Tokens
}

func reauthCode(t *testing.T, router http.Handler, access, phone string) string {
	t.Helper()
	resp := doJSON(t, router, http.MethodPost, "/api/auth/reauth/start", access, ReauthStartRequest{Phone: phone})
	if resp.Code != http.StatusOK {
		t.Fatalf("reauth/start = %d %s", resp.Code, resp.Body.String())
	}
	var body VerificationResponse
	decodeJSON(t, resp, &body)
	return body.DevCode
}

func setAccountPIN(t *testing.T, router http.Handler, access, phone, pin string) {
	t.Helper()
	code := reauthCode(t, router, access, phone)
	resp := doJSON(t, router, http.MethodPost, "/api/auth/pin", access, PinSetRequest{PIN: pin, ReauthCode: code})
	if resp.Code != http.StatusOK {
		t.Fatalf("POST /auth/pin = %d %s", resp.Code, resp.Body.String())
	}
	var status PinStatusResponse
	decodeJSON(t, resp, &status)
	if !status.PinSet || status.PinSetAt == nil {
		t.Fatalf("pin status after set = %+v, want set with timestamp", status)
	}
	if strings.Contains(resp.Body.String(), pin) {
		t.Fatal("pin set response contains the PIN")
	}
}

// otpPinLogin runs start+verify, asserts the PIN gate, then verifies the PIN.
func otpPinLogin(t *testing.T, router http.Handler, phone, device, pin string) Tokens {
	t.Helper()
	_, body := otpLoginGated(t, router, phone, device)
	resp := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: body.PinPendingToken, PIN: pin,
	})
	if resp.Code != http.StatusOK {
		t.Fatalf("pin/verify device=%q = %d %s", device, resp.Code, resp.Body.String())
	}
	var done verifyResp
	decodeJSON(t, resp, &done)
	if done.Tokens.AccessToken == "" || done.Tokens.RefreshToken == "" {
		t.Fatalf("pin/verify returned no tokens: %s", resp.Body.String())
	}
	return done.Tokens
}

// otpLoginGated runs start+verify and asserts verify stopped at the PIN step.
func otpLoginGated(t *testing.T, router http.Handler, phone, device string) (*httptest.ResponseRecorder, verifyResp) {
	t.Helper()
	resp, body := otpVerify(t, router, phone, startOTP(t, router, phone), device)
	if resp.Code != http.StatusOK {
		t.Fatalf("gated verify = %d %s", resp.Code, resp.Body.String())
	}
	if !body.PinRequired {
		t.Fatalf("verify with PIN set: pin_required=false body=%s", resp.Body.String())
	}
	if body.PinPendingToken == "" {
		t.Fatalf("pin_required without a pending token: %s", resp.Body.String())
	}
	if body.Tokens.AccessToken != "" || body.Tokens.RefreshToken != "" {
		t.Fatalf("tokens issued before PIN verification: %s", resp.Body.String())
	}
	return resp, body
}

func doReq(t *testing.T, router http.Handler, method, path, access, pinHeader string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, nil)
	if access != "" {
		req.Header.Set("Authorization", "Bearer "+access)
	}
	if pinHeader != "" {
		req.Header.Set("X-Account-Pin", pinHeader)
	}
	resp := httptest.NewRecorder()
	router.ServeHTTP(resp, req)
	return resp
}

func listSessions(t *testing.T, router http.Handler, access string) []SessionView {
	t.Helper()
	resp := doReq(t, router, http.MethodGet, "/api/auth/sessions", access, "")
	if resp.Code != http.StatusOK {
		t.Fatalf("GET /auth/sessions = %d %s", resp.Code, resp.Body.String())
	}
	var body struct {
		Sessions []SessionView `json:"sessions"`
	}
	decodeJSON(t, resp, &body)
	return body.Sessions
}

func refreshStatus(t *testing.T, router http.Handler, refresh string) int {
	t.Helper()
	resp := doJSON(t, router, http.MethodPost, "/api/auth/refresh", "", RefreshRequest{RefreshToken: refresh})
	return resp.Code
}

const testAccountPIN = "739201"

func TestAccountPinLoginGatingHTTP(t *testing.T) {
	router, notifier, pool := pinTestRouter(t)
	phone := uniqueTestPhone()

	// First login: no PIN yet, plain tokens, and no "new login" warning
	// (there is no other session to warn).
	first := otpLogin(t, router, phone, "phone-one")
	if len(notifier.calls) != 0 {
		t.Fatalf("first-ever login notified: %+v", notifier.calls)
	}

	statusResp := doJSON(t, router, http.MethodGet, "/api/auth/pin/status", first.AccessToken, nil)
	var status PinStatusResponse
	decodeJSON(t, statusResp, &status)
	if status.PinSet || status.PinSetAt != nil {
		t.Fatalf("status before set = %+v, want unset", status)
	}

	// A fresh OTP session sets the PIN without a re-auth code (#585 review
	// answer 1); the aged-session code path is covered by
	// TestPinSetFreshSessionSkipsReauth below.
	setAccountPIN(t, router, first.AccessToken, phone, testAccountPIN)

	// Only the hash landed in the database, never the PIN itself.
	var storedHash *string
	if err := pool.QueryRow(context.Background(),
		`SELECT pin_hash FROM users WHERE id = $1`, mustUserID(t, pool, phone)).Scan(&storedHash); err != nil {
		t.Fatalf("read pin_hash: %v", err)
	}
	if storedHash == nil || strings.Contains(*storedHash, testAccountPIN) || !strings.HasPrefix(*storedHash, "argon2id$") {
		t.Fatalf("stored pin_hash = %v, want an argon2id verifier without the PIN", storedHash)
	}

	// Setting again is a conflict, not an overwrite.
	code := reauthCode(t, router, first.AccessToken, phone)
	again := doJSON(t, router, http.MethodPost, "/api/auth/pin", first.AccessToken, PinSetRequest{PIN: "111111", ReauthCode: code})
	if again.Code != http.StatusConflict {
		t.Fatalf("second pin set = %d %s, want 409", again.Code, again.Body.String())
	}

	// New-device login stops at the PIN step: no tokens before the PIN.
	_, gated := otpLoginGated(t, router, phone, "phone-two")
	wrong := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated.PinPendingToken, PIN: "000000",
	})
	if wrong.Code != http.StatusUnauthorized || !strings.Contains(wrong.Body.String(), "invalid_pin") {
		t.Fatalf("wrong pin verify = %d %s, want 401 invalid_pin", wrong.Code, wrong.Body.String())
	}
	done := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated.PinPendingToken, PIN: testAccountPIN,
	})
	if done.Code != http.StatusOK {
		t.Fatalf("correct pin verify = %d %s", done.Code, done.Body.String())
	}
	var doneBody verifyResp
	decodeJSON(t, done, &doneBody)
	if doneBody.Tokens.AccessToken == "" {
		t.Fatalf("pin verify issued no tokens: %s", done.Body.String())
	}
	// The pending token is single-use.
	reused := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated.PinPendingToken, PIN: testAccountPIN,
	})
	if reused.Code != http.StatusUnauthorized {
		t.Fatalf("reused pending token = %d %s, want 401", reused.Code, reused.Body.String())
	}

	// Existing sessions were told about the new login exactly once.
	if got := notifier.withChange("new_login"); len(got) != 1 {
		t.Fatalf("new_login notifications = %d (%+v), want 1", len(got), notifier.calls)
	} else if got[0].title != "Novo início de sessão" || !strings.Contains(got[0].body, "phone-two") {
		t.Fatalf("new_login notification = %+v, want 'Novo início de sessão' naming the device", got[0])
	}
	if got := notifier.withChange("pin_set"); len(got) != 1 {
		t.Fatalf("pin_set notifications = %d, want 1", len(got))
	}

	// Change PIN: wrong current fails, correct current installs the new one.
	access := doneBody.Tokens.AccessToken
	wrongChange := doJSON(t, router, http.MethodPost, "/api/auth/pin/change", access, PinChangeRequest{CurrentPIN: "000000", NewPIN: "852047"})
	if wrongChange.Code != http.StatusUnauthorized {
		t.Fatalf("pin change with wrong current = %d %s, want 401", wrongChange.Code, wrongChange.Body.String())
	}
	changed := doJSON(t, router, http.MethodPost, "/api/auth/pin/change", access, PinChangeRequest{CurrentPIN: testAccountPIN, NewPIN: "852047"})
	if changed.Code != http.StatusOK {
		t.Fatalf("pin change = %d %s", changed.Code, changed.Body.String())
	}
	// Old PIN no longer opens the gate; the new one does.
	_, gated2 := otpLoginGated(t, router, phone, "phone-three")
	oldPin := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated2.PinPendingToken, PIN: testAccountPIN,
	})
	if oldPin.Code != http.StatusUnauthorized {
		t.Fatalf("old pin after change = %d %s, want 401", oldPin.Code, oldPin.Body.String())
	}

	// Remove PIN: current PIN + fresh SMS re-auth. Then OTP alone logs in.
	removeCode := reauthCode(t, router, access, phone)
	removed := doJSON(t, router, http.MethodPost, "/api/auth/pin/remove", access, PinRemoveRequest{CurrentPIN: "852047", ReauthCode: removeCode})
	if removed.Code != http.StatusOK {
		t.Fatalf("pin remove = %d %s", removed.Code, removed.Body.String())
	}
	statusResp = doJSON(t, router, http.MethodGet, "/api/auth/pin/status", access, nil)
	decodeJSON(t, statusResp, &status)
	if status.PinSet {
		t.Fatalf("status after remove = %+v, want unset", status)
	}
	otpLogin(t, router, phone, "phone-four")
}

func mustUserID(t *testing.T, pool *pgxpool.Pool, phone string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := pool.QueryRow(context.Background(),
		`SELECT id FROM users WHERE phone_hash = $1`, sha256Bytes(phone)).Scan(&id); err != nil {
		t.Fatalf("look up test user: %v", err)
	}
	return id
}

func TestActiveSessionsHTTP(t *testing.T) {
	router, _, _ := pinTestRouter(t)
	phone := uniqueTestPhone()

	first := otpLogin(t, router, phone, "phone-one")
	setAccountPIN(t, router, first.AccessToken, phone, testAccountPIN)
	second := otpPinLogin(t, router, phone, "phone-two", testAccountPIN)

	sessions := listSessions(t, router, second.AccessToken)
	if len(sessions) != 2 {
		t.Fatalf("sessions = %d, want 2: %+v", len(sessions), sessions)
	}
	if !sessions[0].Current {
		t.Fatalf("first listed session is not the current one: %+v", sessions)
	}
	currentCount := 0
	var otherID uuid.UUID
	for _, s := range sessions {
		if s.Current {
			currentCount++
			if s.DeviceName != "phone-two" {
				t.Fatalf("current session device = %q, want phone-two", s.DeviceName)
			}
		} else {
			otherID = s.ID
			if s.DeviceName != "phone-one" {
				t.Fatalf("other session device = %q, want phone-one", s.DeviceName)
			}
		}
		if s.LastUsedAt.IsZero() || s.CreatedAt.IsZero() {
			t.Fatalf("session missing timestamps: %+v", s)
		}
	}
	if currentCount != 1 {
		t.Fatalf("current sessions = %d, want exactly 1", currentCount)
	}
	// From the other device, the current marker follows the caller.
	fromFirst := listSessions(t, router, first.AccessToken)
	if len(fromFirst) == 0 || !fromFirst[0].Current || fromFirst[0].ID != otherID {
		t.Fatalf("current marker did not follow the caller: %+v", fromFirst)
	}

	otherPath := fmt.Sprintf("/api/auth/sessions/%s", otherID)
	if resp := doReq(t, router, http.MethodDelete, otherPath, second.AccessToken, ""); resp.Code != http.StatusUnauthorized {
		t.Fatalf("revoke without PIN header = %d %s, want 401", resp.Code, resp.Body.String())
	}
	if resp := doReq(t, router, http.MethodDelete, otherPath, second.AccessToken, "000000"); resp.Code != http.StatusUnauthorized {
		t.Fatalf("revoke with wrong PIN = %d %s, want 401", resp.Code, resp.Body.String())
	}
	if resp := doReq(t, router, http.MethodDelete, otherPath, second.AccessToken, testAccountPIN); resp.Code != http.StatusNoContent {
		t.Fatalf("revoke other session = %d %s, want 204", resp.Code, resp.Body.String())
	}
	if code := refreshStatus(t, router, first.RefreshToken); code != http.StatusUnauthorized {
		t.Fatalf("refresh after revoke = %d, want 401", code)
	}
	if got := listSessions(t, router, second.AccessToken); len(got) != 1 {
		t.Fatalf("sessions after revoke = %d, want 1", len(got))
	}

	// Unknown (or someone else's) session id is a plain 404.
	missing := fmt.Sprintf("/api/auth/sessions/%s", uuid.New())
	resp := doReq(t, router, http.MethodDelete, missing, second.AccessToken, testAccountPIN)
	if resp.Code != http.StatusNotFound {
		t.Fatalf("revoke unknown session = %d %s, want 404", resp.Code, resp.Body.String())
	}

	// Revoke-all-others needs ?except=current and the PIN.
	third := otpPinLogin(t, router, phone, "phone-three", testAccountPIN)
	if got := listSessions(t, router, third.AccessToken); len(got) != 2 {
		t.Fatalf("sessions before revoke-others = %d, want 2", len(got))
	}
	if resp := doReq(t, router, http.MethodDelete, "/api/auth/sessions", third.AccessToken, testAccountPIN); resp.Code != http.StatusBadRequest {
		t.Fatalf("revoke-others without except=current = %d %s, want 400", resp.Code, resp.Body.String())
	}
	if resp := doReq(t, router, http.MethodDelete, "/api/auth/sessions?except=current", third.AccessToken, ""); resp.Code != http.StatusUnauthorized {
		t.Fatalf("revoke-others without PIN = %d %s, want 401", resp.Code, resp.Body.String())
	}
	if resp := doReq(t, router, http.MethodDelete, "/api/auth/sessions?except=current", third.AccessToken, testAccountPIN); resp.Code != http.StatusNoContent {
		t.Fatalf("revoke-others = %d %s, want 204", resp.Code, resp.Body.String())
	}
	remaining := listSessions(t, router, third.AccessToken)
	if len(remaining) != 1 || !remaining[0].Current {
		t.Fatalf("sessions after revoke-others = %+v, want only the current one", remaining)
	}
	if code := refreshStatus(t, router, second.RefreshToken); code != http.StatusUnauthorized {
		t.Fatalf("refresh of revoked other session = %d, want 401", code)
	}
	// The surviving session still refreshes, and its last_used_at moves.
	before := remaining[0].LastUsedAt
	refreshResp := doJSON(t, router, http.MethodPost, "/api/auth/refresh", "", RefreshRequest{RefreshToken: third.RefreshToken})
	if refreshResp.Code != http.StatusOK {
		t.Fatalf("refresh of surviving session = %d %s", refreshResp.Code, refreshResp.Body.String())
	}
	after := listSessions(t, router, third.AccessToken)
	if len(after) != 1 {
		t.Fatalf("sessions after refresh = %d, want 1", len(after))
	}
	if after[0].LastUsedAt.Before(before) {
		t.Fatalf("last_used_at went backwards across refresh: %v -> %v", before, after[0].LastUsedAt)
	}
}

func TestPinResetByEmailHTTP(t *testing.T) {
	router, notifier, _ := pinTestRouter(t)
	phone := uniqueTestPhone()
	email := uniqueTestEmail("pin-reset")

	resp := doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{
		Phone: phone, Code: startOTP(t, router, phone), Device: "phone-one", Platform: "android", Email: email,
	})
	if resp.Code != http.StatusOK {
		t.Fatalf("verify with email = %d %s", resp.Code, resp.Body.String())
	}
	var signedUp verifyResp
	decodeJSON(t, resp, &signedUp)
	if signedUp.EmailVerification.DevCode == "" {
		t.Fatal("no dev email verification code at signup")
	}
	verifyEmailResp := doJSON(t, router, http.MethodPost, "/api/auth/email/verify", signedUp.Tokens.AccessToken, CodeRequest{Code: signedUp.EmailVerification.DevCode})
	if verifyEmailResp.Code != http.StatusOK {
		t.Fatalf("email verify = %d %s", verifyEmailResp.Code, verifyEmailResp.Body.String())
	}
	setAccountPIN(t, router, signedUp.Tokens.AccessToken, phone, testAccountPIN)

	// Unknown addresses get the same success shape, minus any code.
	unknown := doJSON(t, router, http.MethodPost, "/api/auth/recover/request-email", "", RecoverRequestEmailRequest{Email: uniqueTestEmail("nobody")})
	if unknown.Code != http.StatusOK {
		t.Fatalf("request-email for unknown address = %d %s, want 200", unknown.Code, unknown.Body.String())
	}
	var unknownBody map[string]any
	decodeJSON(t, unknown, &unknownBody)
	if unknownBody["sent"] != true {
		t.Fatalf("unknown-address response = %v, want sent:true", unknownBody)
	}
	if _, leaked := unknownBody["dev_code"]; leaked {
		t.Fatalf("unknown-address response leaked a dev_code: %s", unknown.Body.String())
	}

	// The real (verified) address receives a code.
	reqResp := doJSON(t, router, http.MethodPost, "/api/auth/recover/request-email", "", RecoverRequestEmailRequest{Email: email})
	if reqResp.Code != http.StatusOK {
		t.Fatalf("request-email = %d %s", reqResp.Code, reqResp.Body.String())
	}
	var reqBody VerificationResponse
	decodeJSON(t, reqResp, &reqBody)
	if reqBody.DevCode == "" {
		t.Fatal("dev request-email returned no code for a verified email")
	}

	wrongCode := doJSON(t, router, http.MethodPost, "/api/auth/recover/reset-pin", "", ResetPinRequest{Email: email, Code: "000000", PIN: "135790"})
	if wrongCode.Code != http.StatusUnprocessableEntity {
		t.Fatalf("reset-pin with wrong code = %d %s, want 422", wrongCode.Code, wrongCode.Body.String())
	}

	// Nobody learns from the answers which address has an account.
	nobody := uniqueTestEmail("nobody-resets")
	doJSON(t, router, http.MethodPost, "/api/auth/recover/request-email", "", RecoverRequestEmailRequest{Email: nobody})
	for i := range 6 {
		got := doJSON(t, router, http.MethodPost, "/api/auth/recover/reset-pin", "", ResetPinRequest{Email: nobody, Code: "000000", PIN: "135790"})
		want := wrongCode.Body.String()
		if i == 5 {
			want = strings.Replace(want, "verification_invalid", "verification_attempts_exceeded", 1)
		}
		if got.Code != wrongCode.Code || got.Body.String() != want {
			t.Fatalf("try %d for nobody = %d %s, want %s", i+1, got.Code, got.Body.String(), want)
		}
	}

	// The /auth/pin/reset alias completes the same flow.
	resetResp := doJSON(t, router, http.MethodPost, "/api/auth/pin/reset", "", ResetPinRequest{Email: email, Code: reqBody.DevCode, PIN: "135790"})
	if resetResp.Code != http.StatusOK {
		t.Fatalf("pin reset = %d %s", resetResp.Code, resetResp.Body.String())
	}
	// The code is single-use.
	reused := doJSON(t, router, http.MethodPost, "/api/auth/recover/reset-pin", "", ResetPinRequest{Email: email, Code: reqBody.DevCode, PIN: "246802"})
	if reused.Code != http.StatusUnprocessableEntity {
		t.Fatalf("reused reset code = %d %s, want 422", reused.Code, reused.Body.String())
	}

	// Every old session was revoked by the reset.
	if code := refreshStatus(t, router, signedUp.Tokens.RefreshToken); code != http.StatusUnauthorized {
		t.Fatalf("refresh after pin reset = %d, want 401", code)
	}
	if got := notifier.withChange("pin_reset"); len(got) != 1 {
		t.Fatalf("pin_reset notifications = %d, want 1", len(got))
	}

	// The new PIN opens the gate; the old one does not.
	_, gated := otpLoginGated(t, router, phone, "phone-two")
	oldPin := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated.PinPendingToken, PIN: testAccountPIN,
	})
	if oldPin.Code != http.StatusUnauthorized {
		t.Fatalf("old pin after email reset = %d %s, want 401", oldPin.Code, oldPin.Body.String())
	}
	okPin := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated.PinPendingToken, PIN: "135790",
	})
	if okPin.Code != http.StatusOK {
		t.Fatalf("new pin after email reset = %d %s", okPin.Code, okPin.Body.String())
	}
}

func TestPinLockoutHTTP(t *testing.T) {
	router, _, _ := pinTestRouter(t)
	phone := uniqueTestPhone()

	first := otpLogin(t, router, phone, "phone-one")
	setAccountPIN(t, router, first.AccessToken, phone, testAccountPIN)

	_, gated := otpLoginGated(t, router, phone, "phone-two")
	for attempt := 1; attempt < 5; attempt++ {
		resp := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
			PinPendingToken: gated.PinPendingToken, PIN: "000000",
		})
		if resp.Code != http.StatusUnauthorized {
			t.Fatalf("wrong pin attempt %d = %d %s, want 401", attempt, resp.Code, resp.Body.String())
		}
	}
	fifth := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated.PinPendingToken, PIN: "000000",
	})
	if fifth.Code != http.StatusTooManyRequests || !strings.Contains(fifth.Body.String(), "pin_locked") {
		t.Fatalf("fifth wrong pin = %d %s, want 429 pin_locked", fifth.Code, fifth.Body.String())
	}
	locked := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated.PinPendingToken, PIN: testAccountPIN,
	})
	if locked.Code != http.StatusTooManyRequests {
		t.Fatalf("correct pin while locked = %d %s, want 429", locked.Code, locked.Body.String())
	}
	// The lockout is account-wide, not just this pending token.
	_, gated2 := otpLoginGated(t, router, phone, "phone-three")
	stillLocked := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{
		PinPendingToken: gated2.PinPendingToken, PIN: testAccountPIN,
	})
	if stillLocked.Code != http.StatusTooManyRequests {
		t.Fatalf("correct pin on fresh login while locked = %d %s, want 429", stillLocked.Code, stillLocked.Body.String())
	}
}

// Review points 1+2: a gated verify neither leaks the user nor starts the
// email challenge; both happen only after the PIN.
func TestPinGateHidesUserAndDefersEmail(t *testing.T) {
	router, _, pool := pinTestRouter(t)
	phone := uniqueTestPhone()
	email := uniqueTestEmail("gated")

	first := otpLogin(t, router, phone, "phone-one")
	setAccountPIN(t, router, first.AccessToken, phone, testAccountPIN)

	var userID uuid.UUID
	var displayName string
	if err := pool.QueryRow(context.Background(), `SELECT id, display_name FROM users WHERE phone_hash = $1`, sha256Bytes(phone)).Scan(&userID, &displayName); err != nil {
		t.Fatalf("lookup user: %v", err)
	}

	// Gated verify naming a new email.
	resp := doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{
		Phone: phone, Code: startOTP(t, router, phone), Device: "phone-two", Platform: "android", Email: email,
	})
	if resp.Code != http.StatusOK {
		t.Fatalf("gated verify = %d %s", resp.Code, resp.Body.String())
	}
	var gated verifyResp
	decodeJSON(t, resp, &gated)
	if !gated.PinRequired || gated.PinPendingToken == "" {
		t.Fatalf("expected pin gate: %s", resp.Body.String())
	}
	body := resp.Body.String()
	if strings.Contains(body, `"user":`) || strings.Contains(body, `"email_verification"`) {
		t.Fatalf("pin_required response leaks user/email state: %s", body)
	}
	if displayName != "" && strings.Contains(body, displayName) {
		t.Fatalf("pin_required response leaks display name: %s", body)
	}
	// Email challenge must NOT have started: neither email column holds the
	// requested address yet. (SetEmailChallenge stores a first email in
	// `email` and a replacement for a verified one in `pending_email`.)
	readEmails := func() (emailCol, pendingCol *string) {
		if err := pool.QueryRow(context.Background(), `SELECT email, pending_email FROM users WHERE id = $1`, userID).Scan(&emailCol, &pendingCol); err != nil {
			t.Fatal(err)
		}
		return emailCol, pendingCol
	}
	if ec, pc := readEmails(); (ec != nil && *ec == email) || (pc != nil && *pc == email) {
		t.Fatal("email was stored before the PIN step")
	}

	// Correct PIN completes login and only now starts email verification.
	done := doJSON(t, router, http.MethodPost, "/api/auth/pin/verify", "", PinVerifyRequest{PinPendingToken: gated.PinPendingToken, PIN: testAccountPIN})
	if done.Code != http.StatusOK {
		t.Fatalf("pin/verify = %d %s", done.Code, done.Body.String())
	}
	if ec, pc := readEmails(); !((ec != nil && *ec == email) || (pc != nil && *pc == email)) {
		t.Fatalf("email not stored after PIN: email=%v pending=%v, want %q in either", ec, pc, email)
	}
}

// Review point 1 (answer): a just-created (OTP) session may set the PIN
// without a second SMS code.
func TestPinSetFreshSessionSkipsReauth(t *testing.T) {
	router, _, pool := pinTestRouter(t)
	phone := uniqueTestPhone()
	first := otpLogin(t, router, phone, "phone-one")

	resp := doJSON(t, router, http.MethodPost, "/api/auth/pin", first.AccessToken, PinSetRequest{PIN: testAccountPIN})
	if resp.Code != http.StatusOK {
		t.Fatalf("pin set on fresh session without code = %d %s, want 200", resp.Code, resp.Body.String())
	}

	// Aged session (>10 min): a bad re-auth code is rejected, a good one works.
	phone2 := uniqueTestPhone()
	second := otpLogin(t, router, phone2, "phone-one")
	var userID2 uuid.UUID
	if err := pool.QueryRow(context.Background(), `SELECT id FROM users WHERE phone_hash = $1`, sha256Bytes(phone2)).Scan(&userID2); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(context.Background(), `UPDATE sessions SET created_at = NOW() - INTERVAL '1 hour' WHERE user_id = $1`, userID2); err != nil {
		t.Fatal(err)
	}
	bad := doJSON(t, router, http.MethodPost, "/api/auth/pin", second.AccessToken, PinSetRequest{PIN: testAccountPIN, ReauthCode: "000000"})
	if bad.Code != http.StatusUnauthorized {
		t.Fatalf("pin set on aged session with bad code = %d %s, want 401", bad.Code, bad.Body.String())
	}
	code := reauthCode(t, router, second.AccessToken, phone2)
	good := doJSON(t, router, http.MethodPost, "/api/auth/pin", second.AccessToken, PinSetRequest{PIN: testAccountPIN, ReauthCode: code})
	if good.Code != http.StatusOK {
		t.Fatalf("pin set on aged session with good code = %d %s, want 200", good.Code, good.Body.String())
	}
}

// Review point 5: "that was not me" revokes the new session and blocks
// fresh logins for 24h; existing sessions keep refreshing.
func TestNotMeBlocksNewLogins(t *testing.T) {
	router, notifier, pool := pinTestRouter(t)
	phone := uniqueTestPhone()

	one := otpLogin(t, router, phone, "phone-one")
	two := otpLogin(t, router, phone, "phone-two")

	sessions := listSessions(t, router, one.AccessToken)
	if len(sessions) != 2 {
		t.Fatalf("sessions = %d, want 2", len(sessions))
	}
	var otherID uuid.UUID
	for _, s := range sessions {
		if !s.Current {
			otherID = s.ID
		}
	}
	if otherID == uuid.Nil {
		t.Fatalf("no other session in %+v", sessions)
	}
	before := len(notifier.calls)
	resp := doJSON(t, router, http.MethodPost, "/api/auth/security/not-me", one.AccessToken, NotMeRequest{SessionID: &otherID})
	if resp.Code != http.StatusNoContent {
		t.Fatalf("not-me = %d %s, want 204", resp.Code, resp.Body.String())
	}
	found := false
	for _, c := range notifier.calls[before:] {
		if c.data["change"] == "new_login_rejected" {
			found = true
		}
	}
	if !found {
		t.Fatal("credential-change notice for new_login_rejected not sent")
	}
	if code := refreshStatus(t, router, two.RefreshToken); code != http.StatusUnauthorized {
		t.Fatalf("refresh of reported session = %d, want 401", code)
	}
	// Fresh login is blocked...
	blocked := doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{
		Phone: phone, Code: startOTP(t, router, phone), Device: "phone-three", Platform: "android",
	})
	if blocked.Code != http.StatusForbidden || !strings.Contains(blocked.Body.String(), "login_blocked") {
		t.Fatalf("login while blocked = %d %s, want 403 login_blocked", blocked.Code, blocked.Body.String())
	}
	// ...but the surviving session still refreshes.
	if code := refreshStatus(t, router, one.RefreshToken); code != http.StatusOK {
		t.Fatalf("refresh of surviving session = %d, want 200", code)
	}
	// Clearing the block (24h passing) lets logins through again.
	var userID uuid.UUID
	if err := pool.QueryRow(context.Background(), `SELECT id FROM users WHERE phone_hash = $1`, sha256Bytes(phone)).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(context.Background(), `UPDATE users SET login_blocked_until = NOW() - INTERVAL '1 hour' WHERE id = $1`, userID); err != nil {
		t.Fatal(err)
	}
	otpLogin(t, router, phone, "phone-four")
}

func doJSONPin(t *testing.T, router http.Handler, method, path, access, pin string, body any) *httptest.ResponseRecorder {
	t.Helper()
	data, err := json.Marshal(body)
	if err != nil {
		t.Fatalf("marshal request: %v", err)
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(data))
	req.Header.Set("Content-Type", "application/json")
	if access != "" {
		req.Header.Set("Authorization", "Bearer "+access)
	}
	if pin != "" {
		req.Header.Set("X-Account-Pin", pin)
	}
	resp := httptest.NewRecorder()
	router.ServeHTTP(resp, req)
	return resp
}

// Review point 1: not-me requires the account PIN when set, and can only
// revoke sessions NEWER than the reporter's — the newest session cannot
// expel older ones, and a refused report does not block logins.
func TestNotMeRequiresPinAndNewerOnly(t *testing.T) {
	router, _, _ := pinTestRouter(t)
	phone := uniqueTestPhone()

	one := otpLogin(t, router, phone, "phone-one")
	setAccountPIN(t, router, one.AccessToken, phone, testAccountPIN)
	two := otpPinLogin(t, router, phone, "phone-two", testAccountPIN)

	sessions := listSessions(t, router, one.AccessToken)
	if len(sessions) != 2 {
		t.Fatalf("sessions = %d, want 2", len(sessions))
	}
	var olderID, newerID uuid.UUID
	for _, s := range sessions {
		if s.Current {
			olderID = s.ID
		} else {
			newerID = s.ID
		}
	}
	if olderID == uuid.Nil || newerID == uuid.Nil {
		t.Fatalf("session ids missing: %+v", sessions)
	}

	// Newest session (attacker) tries to expel the older one:
	// without PIN -> 401; with PIN -> 404 (not newer); owner survives.
	resp := doJSONPin(t, router, http.MethodPost, "/api/auth/security/not-me", two.AccessToken, "", NotMeRequest{SessionID: &olderID})
	if resp.Code != http.StatusUnauthorized {
		t.Fatalf("not-me without PIN = %d %s, want 401", resp.Code, resp.Body.String())
	}
	resp = doJSONPin(t, router, http.MethodPost, "/api/auth/security/not-me", two.AccessToken, testAccountPIN, NotMeRequest{SessionID: &olderID})
	if resp.Code != http.StatusNotFound {
		t.Fatalf("not-me against older session = %d %s, want 404", resp.Code, resp.Body.String())
	}
	if code := refreshStatus(t, router, one.RefreshToken); code != http.StatusOK {
		t.Fatalf("older session after refused report refresh = %d, want 200", code)
	}
	// And no login block was set by the refused report: a fresh login
	// still reaches the PIN gate (not 403 login_blocked).
	probe := doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{
		Phone: phone, Code: startOTP(t, router, phone), Device: "phone-probe", Platform: "android",
	})
	if probe.Code != http.StatusOK {
		t.Fatalf("login after refused not-me = %d %s, want 200 (pin gate)", probe.Code, probe.Body.String())
	}

	// Owner (older session) reports the newer one: PIN required, then works.
	resp = doJSONPin(t, router, http.MethodPost, "/api/auth/security/not-me", one.AccessToken, "", NotMeRequest{SessionID: &newerID})
	if resp.Code != http.StatusUnauthorized {
		t.Fatalf("owner not-me without PIN = %d %s, want 401", resp.Code, resp.Body.String())
	}
	resp = doJSONPin(t, router, http.MethodPost, "/api/auth/security/not-me", one.AccessToken, testAccountPIN, NotMeRequest{SessionID: &newerID})
	if resp.Code != http.StatusNoContent {
		t.Fatalf("owner not-me with PIN = %d %s, want 204", resp.Code, resp.Body.String())
	}
	if code := refreshStatus(t, router, two.RefreshToken); code != http.StatusUnauthorized {
		t.Fatalf("reported session refresh = %d, want 401", code)
	}
	blocked := doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{
		Phone: phone, Code: startOTP(t, router, phone), Device: "phone-three", Platform: "android",
	})
	if blocked.Code != http.StatusForbidden || !strings.Contains(blocked.Body.String(), "login_blocked") {
		t.Fatalf("login after valid not-me = %d %s, want 403 login_blocked", blocked.Code, blocked.Body.String())
	}
}

// Review point 2: a refresh creates a new head row, but the family start
// (root created_at) governs freshness — and the sessions list "started"
// time is the family start, not the last refresh.
func TestPinSetAfterRefreshStillAged(t *testing.T) {
	router, _, pool := pinTestRouter(t)
	phone := uniqueTestPhone()

	first := otpLogin(t, router, phone, "phone-one")

	// Refresh: new head row with created_at = now, same family.
	refreshResp := doJSON(t, router, http.MethodPost, "/api/auth/refresh", "", RefreshRequest{RefreshToken: first.RefreshToken})
	if refreshResp.Code != http.StatusOK {
		t.Fatalf("refresh = %d %s", refreshResp.Code, refreshResp.Body.String())
	}
	var rotated struct {
		Tokens Tokens `json:"tokens"`
	}
	decodeJSON(t, refreshResp, &rotated)
	if rotated.Tokens.AccessToken == "" {
		t.Fatalf("refresh returned no tokens: %s", refreshResp.Body.String())
	}

	var userID uuid.UUID
	if err := pool.QueryRow(context.Background(), `SELECT id FROM users WHERE phone_hash = $1`, sha256Bytes(phone)).Scan(&userID); err != nil {
		t.Fatal(err)
	}
	// Age the family root; leave the head row fresh (post-refresh state).
	if _, err := pool.Exec(context.Background(), `UPDATE sessions SET created_at = NOW() - INTERVAL '1 hour' WHERE user_id = $1 AND parent_id IS NULL`, userID); err != nil {
		t.Fatal(err)
	}

	// Without a re-auth code the aged family must be rejected...
	resp := doJSON(t, router, http.MethodPost, "/api/auth/pin", rotated.Tokens.AccessToken, PinSetRequest{PIN: testAccountPIN})
	if resp.Code != http.StatusUnauthorized {
		t.Fatalf("pin set after refresh on aged family, no code = %d %s, want 401", resp.Code, resp.Body.String())
	}
	// ...and the sessions list shows the family start, not the refresh.
	listed := listSessions(t, router, rotated.Tokens.AccessToken)
	if len(listed) != 1 {
		t.Fatalf("sessions = %d, want 1", len(listed))
	}
	if time.Since(listed[0].CreatedAt) < 30*time.Minute {
		t.Fatalf("session start = %v, want family root (~1h ago), not last refresh", listed[0].CreatedAt)
	}
	// With a valid code it works.
	code := reauthCode(t, router, rotated.Tokens.AccessToken, phone)
	resp = doJSON(t, router, http.MethodPost, "/api/auth/pin", rotated.Tokens.AccessToken, PinSetRequest{PIN: testAccountPIN, ReauthCode: code})
	if resp.Code != http.StatusOK {
		t.Fatalf("pin set on aged family with code = %d %s, want 200", resp.Code, resp.Body.String())
	}
}
