package notifications

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// APNsConfig is what it takes to ring an iPhone with a VoIP push (#402).
//
// A VoIP push goes straight to Apple, not through Expo: it wakes the app so it
// can report the call to CallKit, which the ordinary push cannot do. It is
// signed with the same .p8 key as any APNs push (Key ID and Team ID are the
// ones shown when the key was made) and its topic is the bundle id plus
// ".voip".
type APNsConfig struct {
	KeyID  string
	TeamID string
	// KeyFile is the path of the AuthKey_XXXX.p8, or KeyPEM its contents.
	KeyFile string
	KeyPEM  string
	// Bundle is the app's bundle id; the topic is Bundle + ".voip".
	Bundle string
	// Sandbox sends to Apple's development servers, for builds signed with a
	// development profile. TestFlight and App Store builds are production.
	Sandbox bool
	// BaseURL overrides the server, for tests.
	BaseURL string
}

const (
	apnsProduction = "https://api.push.apple.com"
	apnsSandbox    = "https://api.sandbox.push.apple.com"
)

// APNsSender sends VoIP pushes. Safe for concurrent use.
type APNsSender struct {
	cfg  APNsConfig
	key  *ecdsa.PrivateKey
	http *http.Client

	mu       sync.Mutex
	jwt      string
	jwtUntil time.Time
}

// NewAPNsSender returns nil, nil when APNs is not configured, and an error when
// it is configured with a key it cannot read.
func NewAPNsSender(cfg APNsConfig) (*APNsSender, error) {
	if cfg.KeyID == "" || cfg.TeamID == "" || (cfg.KeyFile == "" && cfg.KeyPEM == "") {
		return nil, nil
	}
	raw := []byte(cfg.KeyPEM)
	if len(raw) == 0 {
		b, err := os.ReadFile(cfg.KeyFile)
		if err != nil {
			return nil, fmt.Errorf("read apns key: %w", err)
		}
		raw = b
	}
	key, err := parseP8(raw)
	if err != nil {
		return nil, err
	}
	if cfg.Bundle == "" {
		cfg.Bundle = "app.yo.messenger"
	}
	if cfg.BaseURL == "" {
		cfg.BaseURL = apnsProduction
		if cfg.Sandbox {
			cfg.BaseURL = apnsSandbox
		}
	}
	// The default transport speaks HTTP/2 to Apple, which APNs requires.
	return &APNsSender{cfg: cfg, key: key, http: &http.Client{Timeout: 8 * time.Second}}, nil
}

func parseP8(raw []byte) (*ecdsa.PrivateKey, error) {
	block, _ := pem.Decode(raw)
	if block == nil {
		return nil, errors.New("apns key: not a PEM file")
	}
	k, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("apns key: %w", err)
	}
	ec, ok := k.(*ecdsa.PrivateKey)
	if !ok {
		return nil, errors.New("apns key: not an EC key")
	}
	return ec, nil
}

// Topic is the apns-topic of a VoIP push.
func (a *APNsSender) Topic() string { return a.cfg.Bundle + ".voip" }

// token returns the signed JWT, renewed every 40 minutes: Apple refuses one
// older than an hour and also refuses being given a new one too often.
func (a *APNsSender) token(now time.Time) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.jwt != "" && now.Before(a.jwtUntil) {
		return a.jwt, nil
	}
	t := jwt.NewWithClaims(jwt.SigningMethodES256, jwt.MapClaims{"iss": a.cfg.TeamID, "iat": now.Unix()})
	t.Header["kid"] = a.cfg.KeyID
	signed, err := t.SignedString(a.key)
	if err != nil {
		return "", fmt.Errorf("sign apns token: %w", err)
	}
	a.jwt, a.jwtUntil = signed, now.Add(40*time.Minute)
	return signed, nil
}

// voipPayload is what the phone reads in `didReceiveIncomingPush`. Every key
// is a string, so the Swift side needs no schema.
func voipPayload(data map[string]string) ([]byte, error) {
	return json.Marshal(data)
}

// VoIPOutcome says what to do with a token after Apple answered.
type VoIPOutcome int

const (
	VoIPSent VoIPOutcome = iota
	// VoIPDropToken: the device is gone or the token is wrong; forget it.
	VoIPDropToken
	// VoIPFailed: not the token's fault (credentials, Apple down); keep it.
	VoIPFailed
)

// voipOutcome maps Apple's answer. Only a token Apple calls dead is removed:
// a credentials or topic problem is ours, and dropping tokens for it would
// quietly un-register every iPhone.
func voipOutcome(status int, reason string) VoIPOutcome {
	if status == http.StatusOK {
		return VoIPSent
	}
	switch reason {
	case "BadDeviceToken", "Unregistered":
		return VoIPDropToken
	}
	// DeviceTokenNotForTopic is a token from a build with another bundle id:
	// not this app's to judge, so it is kept like any failure that is not the
	// token's own.
	if status == http.StatusGone {
		return VoIPDropToken
	}
	return VoIPFailed
}

// voipKeep is how long Apple holds a ring for a phone it cannot reach at that
// moment. With nothing kept, a phone changing networks missed the call altogether
// (#810). Kept for long, it rings for a call that is over: if the caller gives up
// meanwhile, "it ended" finds no phone either, and is not kept (see voipExpires).
const voipKeep = 10 * time.Second

// voipExpires is the apns-expiration of a VoIP push. "It ended" is never kept:
// a phone that did not ring would have to flash a call only to end it.
func voipExpires(data map[string]string, now time.Time) string {
	if data["type"] != "call.incoming" {
		return "0"
	}
	return strconv.FormatInt(now.Add(voipKeep).Unix(), 10)
}

// voipWorthRetrying is whether another try, right now, may go better: Apple did
// not answer, or said that the fault is its own.
func voipWorthRetrying(err error) bool {
	var answered *apnsError
	return err != nil && (!errors.As(err, &answered) || worthRetrying(answered.Status))
}

type apnsError struct {
	Status int
	Reason string
}

func (e *apnsError) Error() string { return fmt.Sprintf("apns voip: %d %s", e.Status, e.Reason) }

// SendVoIP rings one phone. It reports what to do with the token.
func (a *APNsSender) SendVoIP(ctx context.Context, deviceToken string, data map[string]string) (VoIPOutcome, error) {
	body, err := voipPayload(data)
	if err != nil {
		return VoIPFailed, err
	}
	tok, err := a.token(time.Now())
	if err != nil {
		return VoIPFailed, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, a.cfg.BaseURL+"/3/device/"+strings.TrimSpace(deviceToken), bytes.NewReader(body))
	if err != nil {
		return VoIPFailed, err
	}
	req.Header.Set("authorization", "bearer "+tok)
	req.Header.Set("apns-topic", a.Topic())
	req.Header.Set("apns-push-type", "voip")
	req.Header.Set("apns-priority", "10")
	req.Header.Set("apns-expiration", voipExpires(data, time.Now()))
	res, err := a.http.Do(req)
	if err != nil {
		return VoIPFailed, err
	}
	defer res.Body.Close()
	var reply struct {
		Reason string `json:"reason"`
	}
	b, _ := io.ReadAll(io.LimitReader(res.Body, 4096))
	_ = json.Unmarshal(b, &reply)
	out := voipOutcome(res.StatusCode, reply.Reason)
	if out != VoIPSent {
		return out, &apnsError{Status: res.StatusCode, Reason: reply.Reason}
	}
	return out, nil
}
