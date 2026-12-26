// Package config loads environment-based configuration once at startup.
package config

import (
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Env string
	// DevCodes returns verification codes in auth responses instead of
	// relying on SMS or email delivery. True only when APP_ENV=dev.
	// AUTH_DEV_CODES=true outside dev is refused at startup: anyone who
	// knows a number could otherwise sign in as it.
	DevCodes bool
	// TestCodesUntil is the exception to that, for a prod server that testers
	// use before there is a way to send codes. It says when it ends, and then
	// it ends by itself, without a restart. Zero: no exception.
	TestCodesUntil time.Time
	HTTP           HTTPConfig
	Postgres       PostgresConfig
	Redis          RedisConfig
	JWT            JWTConfig
	Email          EmailConfig
	SMS            SMSConfig
	Crypto         CryptoConfig
	Media          MediaConfig
	Push           PushConfig
	LiveKit        LiveKitConfig
	Bots           BotsConfig
	ProxyPay       ProxyPayConfig
	// Connected apps (#337).
	Integrations IntegrationsConfig
	// PlayNewGames offers the games that apps already on people's phones cannot
	// draw. On in dev; in prod only with PLAY_NEW_GAMES=true, once the app
	// update that knows them has reached people.
	PlayNewGames bool
	// StockfishPath is the chess program that plays as Hélio; empty looks where
	// it is usually installed, and without one he is not offered.
	StockfishPath string
	// KlipyKey turns on the GIF search in the app (#751). The app asks the
	// provider itself, so the key is given to people who are signed in. Empty,
	// there are only the GIFs on each phone.
	KlipyKey string
	// GamesOrigin is where the files of the games in a closed page come from
	// (#753), when it is not the API's own host: "https://games.example". A
	// host of its own keeps them further from everything else here.
	GamesOrigin string
	Creations   CreationsConfig
}

// CreationsConfig is for the games, mods, themes and filters that people from
// outside the team make (#753, #754).
type CreationsConfig struct {
	// SigningKey signs what may run on people's phones: 32 bytes in base64, as
	// cmd/creations-key makes them. The public half is built into the app. In prod,
	// without it, the side of creators answers 503 and the games of the team go on.
	SigningKey string
	// OldKeys are the public halves of keys used before this one. What they signed
	// is signed again with the new one.
	OldKeys []string
	// Dir is where the packages are kept, apart from the media of people.
	Dir string
	// Open shows the gallery to everybody. Until then it is for creators, for
	// whoever tests something, and for the team.
	Open bool
	// CreatorsOpen lets anybody become a creator, and not only who was invited.
	CreatorsOpen bool
	// TestingOn are the platforms where people may test for others: "android",
	// "ios", "web", "desktop".
	TestingOn []string
	// MaxBytes is how much of the disk the files of one creator may take.
	MaxBytes int64
	// MinFree is how much of the disk stays free whatever creators send.
	MinFree int64
	// Links is where our links live: "https://zwosocial.com".
	Links string
}

// ProxyPayConfig turns on Multicaixa references for paid verification.
// Without an API key the team can still record payments by hand.
type ProxyPayConfig struct {
	APIKey string
	// Entity is the account's Multicaixa entity number, shown with each
	// reference so the payer knows where to pay.
	Entity  string
	Sandbox bool
	// ReferenceDays is how many days a reference can be paid.
	ReferenceDays int
}

// BotsConfig holds the platform-wide switch for bots (#343).
type BotsConfig struct {
	// Disabled stops every bot at once: their API answers 503 and no bot can
	// be added to a chat. People's chats keep working.
	Disabled bool
}

// IntegrationsConfig: connected apps (#337) through Composio. Without an API
// key every app is listed as unavailable.
type IntegrationsConfig struct {
	ComposioAPIKey  string
	ComposioBaseURL string
	// Toolkit slug → Composio auth config id ("ac_…"), for the ones that should
	// not use the config found, or made, at Composio.
	AuthConfigs map[string]string
	// Where the provider sends the person back: the app's deep link.
	CallbackURL string
	// This server's address for what happens at connected apps
	// (https://…/api/integrations/webhook). Without it, or the secret below,
	// they cannot tell anyone anything, and only the ones a bot works with can
	// be connected. Instagram and Facebook also fetch from here what is
	// published there.
	WebhookURL string
	// What signs those deliveries. Found at Composio when empty.
	WebhookSecret string
	// InboxEvery is how often new messages are looked for at each Instagram and
	// Facebook account. Every look is a call to Composio, which counts them.
	InboxEvery time.Duration
}

// LiveKitConfig points at the self-hosted SFU.
//
// Empty means calls are disabled: the token endpoint answers 503 rather than
// handing out a token to a room nobody can reach.
type LiveKitConfig struct {
	// URL the client dials, e.g. wss://calls.example.com.
	URL string
	// APIKey and APISecret sign the join tokens. The secret never leaves the
	// server — the client receives a signed token, never the key itself.
	APIKey    string
	APISecret string
}

// PushConfig configures the offline push worker.
type PushConfig struct {
	// WebhookURL optional HTTP endpoint that receives push jobs + device tokens.
	// Useful for n8n/Make or a custom relay alongside FCM/Expo delivery.
	WebhookURL string
	// FCMProjectID is the Firebase project id for HTTP v1 sends.
	FCMProjectID string
	// FCMCredentialsFile path to a service-account JSON (or use FCM_CREDENTIALS_JSON).
	FCMCredentialsFile string
	// FCMCredentialsJSON raw service-account JSON body (takes precedence over file).
	FCMCredentialsJSON string

	// APNs, for the VoIP push that rings an iPhone through CallKit (#402).
	// APNSKeyID and APNSTeamID are shown on the Apple Developer page of the
	// .p8 key; give the key as a file or as its contents.
	APNSKeyID   string
	APNSTeamID  string
	APNSKeyFile string
	APNSKeyPEM  string
	APNSBundle  string
	APNSSandbox bool
}

// MediaConfig controls on-disk upload storage (S3/R2 later).
type MediaConfig struct {
	// Dir is the absolute/relative root for stored files.
	Dir string
	// TTL is how long a blob may sit on the server before the sweeper
	// removes it, even if not every recipient fetched it.
	TTL time.Duration
	// SweepEvery is how often the retention sweep runs.
	SweepEvery time.Duration
	// MaxUploadBytes caps a single upload (0 = default 25 MiB).
	MaxUploadBytes int64
	// MaxVideoBytes caps a single video upload, which is larger than the rest
	// because a five-minute story is (0 = same as MaxUploadBytes).
	MaxVideoBytes int64
	// ImportsMaxBytes is the room each account has for conversations brought
	// from other apps, sealed by the phone (#771). 0 turns the copy off.
	ImportsMaxBytes int64
	// FFmpegPath is the ffmpeg binary used to prepare videos; empty looks in
	// the PATH, and without one videos are served as uploaded.
	FFmpegPath string
}

// CryptoConfig holds keys for at-rest encryption of message content.
type CryptoConfig struct {
	MessageKey string
	// KeyBackupSecret is the server's half of a PIN key backup. Without it a
	// stolen database gives nothing to test PINs against; with it gone or
	// changed, every backup stops opening. Empty turns backups off (503).
	KeyBackupSecret string
}

type HTTPConfig struct {
	Addr string
	// CORSOrigins lists the browser origins allowed to call the API. Empty
	// means none: native apps do not need CORS, only the web client does.
	CORSOrigins []string
	// PlayStoreURL and AppStoreURL are the store pages the public profile
	// page (/u/:username) links to. Empty hides the button.
	// TrustedProxies are the addresses/CIDRs whose X-Forwarded-For is believed
	// (TRUSTED_PROXIES, comma separated). Empty trusts none: the client IP is
	// the socket peer and a forged header is ignored. Behind Caddy on the same
	// host set 127.0.0.1,::1. In prod the variable must be set; an empty
	// value means trust no proxy.
	TrustedProxies []string
	PlayStoreURL   string
	AppStoreURL    string
	// The two things that let a link on our domain open the app (#349).
	// Empty leaves the matching file out.
	//
	// AndroidCertSHA256 is the SHA-256 fingerprint(s) of the key the Play
	// build is signed with, comma separated. IOSAppID is "<team id>.<bundle id>".
	AndroidPackage    string
	AndroidCertSHA256 []string
	IOSAppID          string
}

type PostgresConfig struct {
	URL string
}

type RedisConfig struct {
	URL string
}

type JWTConfig struct {
	Secret          string
	AccessTokenTTL  time.Duration
	RefreshTokenTTL time.Duration
	// OTPPepper is a server-only key used to derive OTP verifiers. It must
	// never be stored alongside Redis, because Redis compromise is the threat
	// this key is intended to limit.
	OTPPepper string
}

type EmailConfig struct {
	SMTPHost string
	SMTPPort int
	SMTPUser string
	SMTPPass string
	From     string
}

type SMSConfig struct {
	WebhookURL   string
	WebhookToken string
	// MaxPerHour caps the sign-in codes sent per hour, in total, so a script
	// cycling through numbers cannot run up the SMS bill. 0 disables the cap.
	MaxPerHour int64
}

// maxTestCodes is how far ahead TestCodesUntil may be: long enough for a round
// of tests, too short to be forgotten.
const maxTestCodes = 14 * 24 * time.Hour

// CodesInAnswers says whether sign-in codes go back to whoever asks for them.
// Asked each time, since the exception for testers ends while the server runs.
func (c Config) CodesInAnswers() bool {
	return c.Env == "dev" && c.DevCodes || time.Now().Before(c.TestCodesUntil)
}

func Load() (Config, error) {
	cfg := Config{
		// Production is the safe default. Local development declares APP_ENV=dev
		// in server/.env; an omitted variable must never enable dev-only OTP
		// responses in a deployed process.
		Env:      getenv("APP_ENV", "prod"),
		DevCodes: getenv("APP_ENV", "prod") == "dev",

		PlayNewGames:  getenv("PLAY_NEW_GAMES", strconv.FormatBool(getenv("APP_ENV", "prod") == "dev")) == "true",
		StockfishPath: getenv("STOCKFISH_PATH", ""),
		KlipyKey:      strings.TrimSpace(os.Getenv("KLIPY_API_KEY")),
		GamesOrigin:   strings.TrimSpace(os.Getenv("GAMES_ORIGIN")),
		Creations: CreationsConfig{
			SigningKey:   strings.TrimSpace(os.Getenv("CREATIONS_SIGNING_KEY")),
			OldKeys:      splitList(os.Getenv("CREATIONS_OLD_KEYS")),
			Dir:          getenv("PACKAGES_DIR", "./data/packages"),
			Open:         getenv("CREATIONS_OPEN", strconv.FormatBool(getenv("APP_ENV", "prod") == "dev")) == "true",
			CreatorsOpen: getenv("CREATORS_OPEN", strconv.FormatBool(getenv("APP_ENV", "prod") == "dev")) == "true",
			TestingOn:    splitList(getenv("CREATIONS_BETA", "android,ios,web,desktop")),
			MaxBytes:     getenvInt64("CREATOR_MAX_BYTES", 2<<30),
			MinFree:      getenvInt64("PACKAGES_MIN_FREE_BYTES", 2<<30),
			Links:        strings.TrimRight(getenv("LINKS_ORIGIN", "https://zwosocial.com"), "/"),
		},
		Bots: BotsConfig{Disabled: getenv("BOTS_DISABLED", "") == "true"},
		ProxyPay: ProxyPayConfig{
			APIKey:        os.Getenv("PROXYPAY_API_KEY"),
			Entity:        os.Getenv("PROXYPAY_ENTITY"),
			Sandbox:       os.Getenv("PROXYPAY_SANDBOX") == "1",
			ReferenceDays: getenvInt("PROXYPAY_REFERENCE_DAYS", 7),
		},
		HTTP: HTTPConfig{
			Addr:           getenv("HTTP_ADDR", ":8080"),
			CORSOrigins:    splitList(os.Getenv("CORS_ALLOWED_ORIGINS")),
			TrustedProxies: splitList(os.Getenv("TRUSTED_PROXIES")),
			PlayStoreURL:   os.Getenv("PLAY_STORE_URL"),
			AppStoreURL:    os.Getenv("APP_STORE_URL"),

			AndroidPackage:    getenv("ANDROID_PACKAGE", "app.yo.messenger"),
			AndroidCertSHA256: splitList(os.Getenv("ANDROID_CERT_SHA256")),
			IOSAppID:          os.Getenv("IOS_APP_ID"),
		},
		Postgres: PostgresConfig{
			URL: os.Getenv("POSTGRES_URL"),
		},
		Redis: RedisConfig{
			URL: os.Getenv("REDIS_URL"),
		},
		JWT: JWTConfig{
			Secret:          os.Getenv("JWT_SECRET"),
			AccessTokenTTL:  getenvDuration("JWT_ACCESS_TTL", 15*time.Minute),
			RefreshTokenTTL: getenvDuration("JWT_REFRESH_TTL", 30*24*time.Hour),
			OTPPepper:       os.Getenv("OTP_PEPPER"),
		},
		Email: EmailConfig{
			SMTPHost: os.Getenv("SMTP_HOST"),
			SMTPPort: getenvInt("SMTP_PORT", 587),
			SMTPUser: os.Getenv("SMTP_USER"),
			SMTPPass: os.Getenv("SMTP_PASS"),
			From:     os.Getenv("EMAIL_FROM"),
		},
		SMS: SMSConfig{
			WebhookURL:   os.Getenv("SMS_WEBHOOK_URL"),
			WebhookToken: os.Getenv("SMS_WEBHOOK_TOKEN"),
			MaxPerHour:   getenvInt64("SMS_MAX_PER_HOUR", 500),
		},
		Crypto: CryptoConfig{
			// Encrypts message content at rest (see internal/crypto).
			// WA_MESSAGE_KEY is a deprecated alias from the removed WhatsApp
			// bridge — kept so existing deployments keep decrypting. Drop it
			// once every environment sets MESSAGE_KEY.
			MessageKey:      getenv("MESSAGE_KEY", os.Getenv("WA_MESSAGE_KEY")),
			KeyBackupSecret: os.Getenv("KEY_BACKUP_SECRET"),
		},
		Media: MediaConfig{
			Dir:             getenv("MEDIA_DIR", "./data/media"),
			MaxUploadBytes:  getenvInt64("MEDIA_MAX_BYTES", 25<<20),
			MaxVideoBytes:   getenvInt64("MEDIA_MAX_VIDEO_BYTES", 150<<20),
			ImportsMaxBytes: getenvInt64("IMPORTS_MAX_BYTES", 1<<30),
			FFmpegPath:      getenv("FFMPEG_PATH", ""),
			TTL:             getenvDuration("MEDIA_TTL", 30*24*time.Hour),
			SweepEvery:      getenvDuration("MEDIA_SWEEP_EVERY", time.Hour),
		},
		LiveKit: LiveKitConfig{
			URL:       os.Getenv("LIVEKIT_URL"),
			APIKey:    os.Getenv("LIVEKIT_API_KEY"),
			APISecret: os.Getenv("LIVEKIT_API_SECRET"),
		},
		Integrations: IntegrationsConfig{
			ComposioAPIKey:  os.Getenv("COMPOSIO_API_KEY"),
			ComposioBaseURL: os.Getenv("COMPOSIO_BASE_URL"),
			AuthConfigs:     composioAuthConfigs(os.Environ()),
			CallbackURL:     getenv("INTEGRATIONS_CALLBACK_URL", "zwosocial://connections/callback"),
			WebhookURL:      os.Getenv("INTEGRATIONS_WEBHOOK_URL"),
			WebhookSecret:   os.Getenv("COMPOSIO_WEBHOOK_SECRET"),
			InboxEvery:      getenvDuration("INTEGRATIONS_INBOX_EVERY", 5*time.Minute),
		},
		Push: PushConfig{
			WebhookURL:         os.Getenv("PUSH_WEBHOOK_URL"),
			FCMProjectID:       os.Getenv("FCM_PROJECT_ID"),
			FCMCredentialsFile: os.Getenv("FCM_CREDENTIALS_FILE"),
			FCMCredentialsJSON: os.Getenv("FCM_CREDENTIALS_JSON"),
			APNSKeyID:          os.Getenv("APNS_KEY_ID"),
			APNSTeamID:         os.Getenv("APNS_TEAM_ID"),
			APNSKeyFile:        os.Getenv("APNS_KEY_FILE"),
			APNSKeyPEM:         os.Getenv("APNS_KEY_P8"),
			APNSBundle:         os.Getenv("APNS_BUNDLE_ID"),
			APNSSandbox:        os.Getenv("APNS_SANDBOX") == "1",
		},
	}

	var missing []string
	if cfg.Postgres.URL == "" {
		missing = append(missing, "POSTGRES_URL")
	}
	if cfg.Redis.URL == "" {
		missing = append(missing, "REDIS_URL")
	}
	if cfg.JWT.Secret == "" {
		missing = append(missing, "JWT_SECRET")
	}
	if len(missing) > 0 {
		return cfg, fmt.Errorf("missing required env vars: %v", missing)
	}
	if len(cfg.JWT.Secret) < 32 {
		return cfg, errors.New("JWT_SECRET must be at least 32 bytes")
	}
	if cfg.Env != "dev" && cfg.Env != "prod" {
		return cfg, errors.New("APP_ENV must be either dev or prod")
	}
	if getenv("AUTH_DEV_CODES", "") == "true" && cfg.Env != "dev" {
		return cfg, errors.New("AUTH_DEV_CODES=true is only allowed when APP_ENV=dev")
	}
	if v := strings.TrimSpace(os.Getenv("AUTH_TEST_CODES_UNTIL")); v != "" {
		until, err := time.Parse(time.RFC3339, v)
		if err != nil {
			return cfg, errors.New("AUTH_TEST_CODES_UNTIL must be a moment like 2027-01-04T00:00:00Z")
		}
		if time.Until(until) > maxTestCodes {
			return cfg, errors.New("AUTH_TEST_CODES_UNTIL can be at most 14 days ahead")
		}
		cfg.TestCodesUntil = until
	}
	if cfg.SMS.WebhookURL != "" {
		u, err := url.Parse(cfg.SMS.WebhookURL)
		if err != nil || u.Scheme == "" || u.Host == "" || (cfg.Env == "prod" && u.Scheme != "https") {
			return cfg, errors.New("SMS_WEBHOOK_URL must be an https URL in prod")
		}
	}
	if cfg.Env == "prod" && cfg.Crypto.MessageKey != "" {
		key, err := hex.DecodeString(cfg.Crypto.MessageKey)
		if err != nil || len(key) != 32 {
			return cfg, errors.New("MESSAGE_KEY must be exactly 32 bytes encoded as 64 hex characters")
		}
	}
	if cfg.Env == "prod" && cfg.Crypto.MessageKey == "" {
		return cfg, errors.New("MESSAGE_KEY is required in prod")
	}
	if cfg.Crypto.KeyBackupSecret != "" && len(cfg.Crypto.KeyBackupSecret) < 32 {
		return cfg, errors.New("KEY_BACKUP_SECRET must be at least 32 bytes")
	}
	if u, err := url.Parse(cfg.Creations.Links); err != nil || u.Host == "" || u.Path != "" || u.Scheme != "https" && (cfg.Env == "prod" || u.Scheme != "http") {
		return cfg, errors.New("LINKS_ORIGIN must be like https://zwosocial.com")
	}
	if cfg.Env == "prod" && len(cfg.JWT.OTPPepper) < 32 {
		return cfg, errors.New("OTP_PEPPER must be at least 32 bytes in prod")
	}
	if cfg.Env == "prod" {
		if _, ok := os.LookupEnv("TRUSTED_PROXIES"); !ok {
			return cfg, errors.New("TRUSTED_PROXIES must be set in prod")
		}
	}
	return cfg, nil
}

// splitList turns "a, b,,c" into ["a" "b" "c"]; empty input gives nil.
func splitList(v string) []string {
	var out []string
	for _, p := range strings.Split(v, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// composioAuthConfigs collects every COMPOSIO_AUTH_CONFIG_<TOOLKIT>.
func composioAuthConfigs(environ []string) map[string]string {
	out := map[string]string{}
	for _, kv := range environ {
		key, value, _ := strings.Cut(kv, "=")
		if slug, ok := strings.CutPrefix(key, "COMPOSIO_AUTH_CONFIG_"); ok && slug != "" && value != "" {
			out[strings.ToLower(slug)] = value
		}
	}
	return out
}

func getenv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}

func getenvDuration(key string, fallback time.Duration) time.Duration {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		if d, err := time.ParseDuration(v); err == nil {
			return d
		}
		if secs, err := strconv.Atoi(v); err == nil {
			return time.Duration(secs) * time.Second
		}
	}
	return fallback
}

func getenvInt64(key string, fallback int64) int64 {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil {
			return n
		}
	}
	return fallback
}

func getenvInt(key string, fallback int) int {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return fallback
}
