package auth

import (
	"context"
	"encoding/base64"
	"errors"
	"net/http"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

// A new account has a name that anybody can look up, and says that its owner
// still has to choose one (#813).
func TestANewAccountStillHasANameToChoose(t *testing.T) {
	router, _, _ := pinTestRouter(t)
	phone := uniqueTestPhone()
	resp, _ := otpVerify(t, router, phone, startOTP(t, router, phone), "one")
	var body struct {
		User User `json:"user"`
	}
	decodeJSON(t, resp, &body)
	if !body.User.UsernamePending {
		t.Fatal("the app is not told to ask for a name")
	}
	for _, c := range body.User.Username {
		if (c < 'a' || c > 'z') && (c < '0' || c > '9') {
			t.Fatalf("%q cannot be looked up in small letters", body.User.Username)
		}
	}
}

// Somebody else's address is refused without spending the code of the phone, and
// is not told to whoever does not have it.
func TestATakenEmailDoesNotSpendTheCode(t *testing.T) {
	router, _, pool := pinTestRouter(t)
	taken := uniqueTestEmail("taken")
	owner := createTestUser(t, pool)
	if _, err := pool.Exec(context.Background(), `UPDATE users SET email = $2, email_verified_at = NOW() WHERE id = $1`, owner, taken); err != nil {
		t.Fatal(err)
	}
	phone := uniqueTestPhone()
	code := startOTP(t, router, phone)
	ask := func(code, email string) (int, string) {
		r := doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{Phone: phone, Code: code, Device: "one", Platform: "android", Email: email})
		var body struct {
			Error string `json:"error"`
		}
		decodeJSON(t, r, &body)
		return r.Code, body.Error
	}
	wrong := "000000"
	if code == wrong {
		wrong = "111111"
	}
	if got, why := ask(wrong, taken); got != http.StatusUnauthorized || why != "invalid_code" {
		t.Fatalf("a wrong code learns about the address: %d %s", got, why)
	}
	if got, why := ask(code, taken); got != http.StatusConflict || why != "credential_unavailable" {
		t.Fatalf("a taken address = %d %s", got, why)
	}
	if got, why := ask(code, ""); got != http.StatusOK {
		t.Fatalf("the same code without the address = %d %s", got, why)
	}
}

type brokenMail struct{}

func (brokenMail) Send(context.Context, string, string) error { return errors.New("no mail today") }

// The code of the phone is spent by the time the one of the address is sent. The
// person comes in all the same.
func TestMailThatDoesNotGoOutDoesNotStopTheSignIn(t *testing.T) {
	pool, rdb := testDB(t), testRedis(t)
	svc := NewService(NewRepository(pool), rdb, config.JWTConfig{
		Secret: "test-secret-that-is-long-enough-for-auth-http", AccessTokenTTL: time.Minute, RefreshTokenTTL: time.Hour, OTPPepper: "test-otp-pepper-for-pin-tests-32b",
	}).WithDevVerificationCodes(func() bool { return true }).WithEmailSender(brokenMail{})
	phone := uniqueTestPhone()
	code, err := svc.Start(context.Background(), phone)
	if err != nil {
		t.Fatal(err)
	}
	got, err := svc.Verify(context.Background(), VerifyRequest{Phone: phone, Code: code, Device: "one", Platform: "ios", Email: uniqueTestEmail("mail")})
	if err != nil {
		t.Fatalf("sign-in refused: %v", err)
	}
	if got.Tokens == nil || got.EmailSent {
		t.Fatalf("tokens %v, sent %v", got.Tokens != nil, got.EmailSent)
	}
}

// The migration marks the accounts that stopped before the name, and only those.
func TestTheAccountsThatStoppedHalfwayAreFound(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	sql, err := os.ReadFile("../../../migrations/0149_username_pending.up.sql")
	if err != nil {
		t.Fatal(err)
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	add := func(username string, hash []byte) (id uuid.UUID) {
		if err := tx.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name) VALUES ($1, $2, '') RETURNING id`, hash, username).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	made := func(phone string) uuid.UUID {
		h := sha256Bytes(phone)
		return add("u"+base64.RawURLEncoding.EncodeToString(h)[:10], h)
	}
	halfway := []uuid.UUID{made(uniqueTestPhone()), made(uniqueTestPhone() + "1")}
	chose := add("chose_"+uuid.NewString()[:8], sha256Bytes(uuid.NewString()))
	if _, err := tx.Exec(ctx, string(sql)); err != nil {
		t.Fatal(err)
	}
	look := func(id uuid.UUID) (name string, pending bool) {
		if err := tx.QueryRow(ctx, `SELECT username, username_pending FROM users WHERE id = $1`, id).Scan(&name, &pending); err != nil {
			t.Fatal(err)
		}
		return
	}
	for _, id := range halfway {
		name, pending := look(id)
		for _, c := range name {
			if c >= 'A' && c <= 'Z' {
				t.Fatalf("%q still cannot be looked up", name)
			}
		}
		if !pending {
			t.Fatalf("%q is taken for a chosen name", name)
		}
	}
	if name, pending := look(chose); pending {
		t.Fatalf("%q was chosen", name)
	}
}

// The code of one's own phone is not a way to ask who has an account.
func TestACodeGoesPastOnlyAFewTakenEmails(t *testing.T) {
	router, _, pool := pinTestRouter(t)
	taken := uniqueTestEmail("taken-often")
	if _, err := pool.Exec(context.Background(), `UPDATE users SET email = $2, email_verified_at = NOW() WHERE id = $1`, createTestUser(t, pool), taken); err != nil {
		t.Fatal(err)
	}
	phone := uniqueTestPhone()
	code := startOTP(t, router, phone)
	ask := func(email string) int {
		return doJSON(t, router, http.MethodPost, "/api/auth/verify", "", VerifyRequest{Phone: phone, Code: code, Device: "one", Platform: "android", Email: email}).Code
	}
	for i := range maxEmailsTaken {
		if got := ask(taken); got != http.StatusConflict {
			t.Fatalf("taken address %d = %d", i+1, got)
		}
	}
	if got := ask(""); got != http.StatusUnauthorized {
		t.Fatalf("the code is still good after %d addresses: %d", maxEmailsTaken, got)
	}
	code = startOTP(t, router, phone)
	if got := ask(taken); got != http.StatusConflict {
		t.Fatalf("a new code = %d", got)
	}
	if got := ask(""); got != http.StatusOK {
		t.Fatalf("a new code begins with none counted: %d", got)
	}
}
