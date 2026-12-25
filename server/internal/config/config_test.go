package config

import (
	"strings"
	"testing"
)

func setRequiredEnv(t *testing.T) {
	t.Helper()
	t.Setenv("POSTGRES_URL", "postgres://test")
	t.Setenv("REDIS_URL", "redis://test")
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv("OTP_PEPPER", strings.Repeat("p", 32))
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
	}{
		{"prod", "", false},
		{"prod", "false", false},
		{"prod", "true", true},
		{"dev", "", true},
	}
	for _, tc := range cases {
		setRequiredEnv(t)
		t.Setenv("APP_ENV", tc.env)
		t.Setenv("MESSAGE_KEY", strings.Repeat("a", 64))
		t.Setenv("AUTH_DEV_CODES", tc.flag)

		cfg, err := Load()
		if err != nil {
			t.Fatalf("Load(%s, %q) error = %v", tc.env, tc.flag, err)
		}
		if cfg.DevCodes != tc.want {
			t.Errorf("Load(%s, %q).DevCodes = %v, want %v", tc.env, tc.flag, cfg.DevCodes, tc.want)
		}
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
