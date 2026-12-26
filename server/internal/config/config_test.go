package config

import (
	"os"
	"strings"
	"testing"
	"time"
)

func setRequiredEnv(t *testing.T) {
	t.Helper()
	t.Setenv("POSTGRES_URL", "postgres://test")
	t.Setenv("REDIS_URL", "redis://test")
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv("OTP_PEPPER", strings.Repeat("p", 32))
	t.Setenv("TRUSTED_PROXIES", "127.0.0.1,::1")
}

func TestLoadRejectsProductionWithoutMessageKey(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", "")

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "MESSAGE_KEY") {
		t.Fatalf("Load() error = %v, want missing MESSAGE_KEY", err)
	}
}

func TestLoadRejectsInvalidProductionMessageKey(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", "not-a-key")

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "64 hex") {
		t.Fatalf("Load() error = %v, want invalid MESSAGE_KEY", err)
	}
}

func TestLoadRejectsProductionWithoutOTPPepper(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	t.Setenv("OTP_PEPPER", "short")

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "OTP_PEPPER") {
		t.Fatalf("Load() error = %v, want OTP_PEPPER validation", err)
	}
}

func TestLoadDefaultsToProduction(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if cfg.Env != "prod" {
		t.Fatalf("Env = %q, want prod", cfg.Env)
	}
}

func TestLoadRejectsInsecureProductionSMSRelay(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	t.Setenv("SMS_WEBHOOK_URL", "http://sms-relay.internal/send")

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "SMS_WEBHOOK_URL") {
		t.Fatalf("Load() error = %v, want insecure SMS relay rejection", err)
	}
}

func TestLoadDevCodes(t *testing.T) {
	cases := []struct {
		env, flag string
		want      bool
		wantErr   bool
	}{
		{"prod", "", false, false},
		{"prod", "false", false, false},
		{"prod", "true", false, true},
		{"dev", "", true, false},
		{"dev", "true", true, false},
	}
	for _, tc := range cases {
		setRequiredEnv(t)
		t.Setenv("APP_ENV", tc.env)
		t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
		t.Setenv("AUTH_DEV_CODES", tc.flag)

		cfg, err := Load()
		if tc.wantErr {
			if err == nil || !strings.Contains(err.Error(), "AUTH_DEV_CODES") {
				t.Fatalf("Load(%s, %q) error = %v, want AUTH_DEV_CODES refusal", tc.env, tc.flag, err)
			}
			continue
		}
		if err != nil {
			t.Fatalf("Load(%s, %q) error = %v", tc.env, tc.flag, err)
		}
		if cfg.DevCodes != tc.want {
			t.Errorf("Load(%s, %q).DevCodes = %v, want %v", tc.env, tc.flag, cfg.DevCodes, tc.want)
		}
	}
}

func TestLoadRejectsDevCodesOutsideDev(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	t.Setenv("AUTH_DEV_CODES", "true")

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "AUTH_DEV_CODES") {
		t.Fatalf("Load() error = %v, want AUTH_DEV_CODES refusal", err)
	}
}

func TestLoadRejectsDevCodesWhenEnvDefaultsToProd(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	t.Setenv("AUTH_DEV_CODES", "true")

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "AUTH_DEV_CODES") {
		t.Fatalf("Load() error = %v, want AUTH_DEV_CODES refusal when APP_ENV defaults to prod", err)
	}
}

func TestLoadRejectsProdWithoutTrustedProxies(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	t.Setenv("AUTH_DEV_CODES", "false")
	if err := os.Unsetenv("TRUSTED_PROXIES"); err != nil {
		t.Fatal(err)
	}

	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "TRUSTED_PROXIES") {
		t.Fatalf("Load() error = %v, want missing TRUSTED_PROXIES", err)
	}
}

func TestLoadProdAllowsEmptyTrustedProxies(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	t.Setenv("AUTH_DEV_CODES", "false")
	t.Setenv("TRUSTED_PROXIES", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if len(cfg.HTTP.TrustedProxies) != 0 {
		t.Fatalf("TrustedProxies = %v, want empty", cfg.HTTP.TrustedProxies)
	}
}

func TestLoadProdWithTrustedProxiesOK(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "prod")
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	t.Setenv("AUTH_DEV_CODES", "false")
	t.Setenv("TRUSTED_PROXIES", "127.0.0.1,::1")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if cfg.DevCodes {
		t.Fatal("prod Load must not enable DevCodes")
	}
}

func TestLoadDevAllowsUnsetTrustedProxies(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("APP_ENV", "dev")
	if err := os.Unsetenv("TRUSTED_PROXIES"); err != nil {
		t.Fatal(err)
	}

	if _, err := Load(); err != nil {
		t.Fatalf("dev Load() error = %v, want success with TRUSTED_PROXIES unset", err)
	}
}

func TestNewGamesWaitForTheApp(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("OTP_PEPPER", strings.Repeat("p", 32))
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	for _, c := range []struct {
		env, set string
		want     bool
	}{{"dev", "", true}, {"dev", "false", false}, {"prod", "", false}, {"prod", "true", true}} {
		t.Setenv("APP_ENV", c.env)
		t.Setenv("PLAY_NEW_GAMES", c.set)
		cfg, err := Load()
		if err != nil {
			t.Fatal(err)
		}
		if cfg.PlayNewGames != c.want {
			t.Errorf("%s with %q: %v", c.env, c.set, cfg.PlayNewGames)
		}
	}
}

func TestGIFSearchNeedsAKey(t *testing.T) {
	setRequiredEnv(t)
	t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
	for set, want := range map[string]string{"": "", "  ": "", " app-key\n": "app-key"} {
		t.Setenv("KLIPY_API_KEY", set)
		cfg, err := Load()
		if err != nil {
			t.Fatal(err)
		}
		if cfg.KlipyKey != want {
			t.Errorf("%q: KlipyKey = %q, want %q", set, cfg.KlipyKey, want)
		}
	}
}

func TestTestCodesHaveAnEnd(t *testing.T) {
	load := func(until string) (Config, error) {
		setRequiredEnv(t)
		t.Setenv("APP_ENV", "prod")
		t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
		t.Setenv("AUTH_DEV_CODES", "")
		t.Setenv("AUTH_TEST_CODES_UNTIL", until)
		return Load()
	}
	in := func(d time.Duration) string { return time.Now().Add(d).UTC().Format(time.RFC3339) }

	for until, want := range map[string]bool{"": false, in(-time.Minute): false, in(48 * time.Hour): true} {
		cfg, err := load(until)
		if err != nil || cfg.CodesInAnswers() != want {
			t.Errorf("until %q: codes in answers = %v, %v; want %v", until, cfg.CodesInAnswers(), err, want)
		}
	}
	for _, bad := range []string{"true", "2027-01-04", in(15 * 24 * time.Hour)} {
		if _, err := load(bad); err == nil || !strings.Contains(err.Error(), "AUTH_TEST_CODES_UNTIL") {
			t.Errorf("until %q: %v, want a refusal", bad, err)
		}
	}

	// It ends while the server runs.
	cfg := Config{Env: "prod", TestCodesUntil: time.Now().Add(20 * time.Millisecond)}
	if !cfg.CodesInAnswers() {
		t.Error("ended before its time")
	}
	time.Sleep(30 * time.Millisecond)
	if cfg.CodesInAnswers() {
		t.Error("did not end")
	}
}
