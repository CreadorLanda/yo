package connectors

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/rs/zerolog/log"
)

// ComposioConfig: the project API key, and one auth config per toolkit
// ("github" → "ac_…"). Auth configs use Composio-managed OAuth, so there are
// no OAuth apps of ours (#337).
type ComposioConfig struct {
	APIKey  string
	BaseURL string
	// AuthConfigs named by the deployment. They win over the ones Prepare finds.
	AuthConfigs map[string]string
	// Toolkits are the ones Prepare looks for, or makes, an auth config for.
	Toolkits []string
	// WebhookURL is where this server is reached with events. Prepare registers
	// it when the project has no webhook yet.
	WebhookURL string
	// WebhookSecret signs what arrives there. Prepare finds it by itself when it
	// is empty and the project's webhook is WebhookURL.
	WebhookSecret string
}

// Composio is the Provider backed by Composio's API (v3.1). It holds no
// tokens: the accounts and their credentials live at Composio, and we keep
// only the connected account's id.
type Composio struct {
	cfg  ComposioConfig
	http *http.Client
	now  func() time.Time

	mu          sync.RWMutex
	authConfigs map[string]string
	secret      string
	// Per toolkit, the events that can be subscribed to.
	offers map[string]map[string]bool
}

func NewComposio(cfg ComposioConfig) *Composio {
	if cfg.BaseURL == "" {
		cfg.BaseURL = "https://backend.composio.dev/api/v3.1"
	}
	configs := make(map[string]string, len(cfg.AuthConfigs))
	for slug, id := range cfg.AuthConfigs {
		if id != "" {
			configs[slug] = id
		}
	}
	return &Composio{
		cfg: cfg, http: &http.Client{Timeout: 30 * time.Second}, now: time.Now,
		authConfigs: configs, secret: cfg.WebhookSecret, offers: map[string]map[string]bool{},
	}
}

func (c *Composio) Name() string { return "composio" }

func (c *Composio) Configured(toolkit string) bool {
	return c.cfg.APIKey != "" && c.authConfig(toolkit) != ""
}

func (c *Composio) authConfig(toolkit string) string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.authConfigs[toolkit]
}

func (c *Composio) Link(ctx context.Context, user, toolkit, callbackURL string) (Link, error) {
	if !c.Configured(toolkit) {
		return Link{}, ErrNotConfigured
	}
	var res struct {
		RedirectURL        string    `json:"redirect_url"`
		ConnectedAccountID string    `json:"connected_account_id"`
		ExpiresAt          time.Time `json:"expires_at"`
	}
	err := c.do(ctx, http.MethodPost, "/connected_accounts/link", map[string]any{
		"auth_config_id": c.authConfig(toolkit),
		"user_id":        user,
		"callback_url":   callbackURL,
	}, &res)
	if err != nil {
		return Link{}, err
	}
	if res.RedirectURL == "" || res.ConnectedAccountID == "" {
		return Link{}, fmt.Errorf("composio link: incomplete answer")
	}
	return Link{URL: res.RedirectURL, AccountID: res.ConnectedAccountID, ExpiresAt: res.ExpiresAt}, nil
}

// Account asks for the account filtered by both its id and the user, so an id
// that belongs to someone else is simply not found.
func (c *Composio) Account(ctx context.Context, user, accountID string) (Account, error) {
	q := url.Values{}
	q.Set("user_ids", user)
	q.Set("connected_account_ids", accountID)
	var res struct {
		Items []struct {
			ID      string `json:"id"`
			Status  string `json:"status"`
			Toolkit struct {
				Slug string `json:"slug"`
			} `json:"toolkit"`
		} `json:"items"`
	}
	if err := c.do(ctx, http.MethodGet, "/connected_accounts?"+q.Encode(), nil, &res); err != nil {
		return Account{}, err
	}
	for _, it := range res.Items {
		if it.ID == accountID {
			return Account{ID: it.ID, User: user, Toolkit: it.Toolkit.Slug, Status: composioStatus(it.Status)}, nil
		}
	}
	return Account{}, ErrNotFound
}

func composioStatus(s string) Status {
	switch strings.ToUpper(s) {
	case "ACTIVE":
		return StatusActive
	case "INITIATED", "INITIALIZING":
		return StatusPending
	}
	return StatusFailed
}

// Unlink revokes the grant at the service, then deletes the account. A revoke
// that fails (already revoked, or a service without revocation) does not stop
// the delete.
func (c *Composio) Unlink(ctx context.Context, accountID string) error {
	id := url.PathEscape(accountID)
	_ = c.do(ctx, http.MethodPost, "/connected_accounts/"+id+"/revoke", map[string]any{}, nil)
	err := c.do(ctx, http.MethodDelete, "/connected_accounts/"+id, nil, nil)
	if err == ErrNotFound {
		return nil
	}
	return err
}

func (c *Composio) Execute(ctx context.Context, user, accountID, action string, args map[string]any) (json.RawMessage, error) {
	if args == nil {
		args = map[string]any{}
	}
	var res struct {
		Data       json.RawMessage `json:"data"`
		Successful bool            `json:"successful"`
		Error      *string         `json:"error"`
	}
	err := c.do(ctx, http.MethodPost, "/tools/execute/"+url.PathEscape(action), map[string]any{
		"connected_account_id": accountID,
		"user_id":              user,
		"arguments":            args,
	}, &res)
	var se *statusError
	if errors.As(err, &se) && (se.status == http.StatusBadRequest || se.status == http.StatusForbidden || se.status == http.StatusUnprocessableEntity) {
		// Turned down before it ran: whoever asked can be told that nothing
		// happened. A timeout or a 5xx says no such thing.
		// Only the status is logged: the answer can quote what was sent.
		log.Warn().Int("status", se.status).Str("action", action).Msg("connector action refused")
		return nil, fmt.Errorf("%w: status %d", ErrAction, se.status)
	}
	if errors.As(err, &se) && se.status == http.StatusTooManyRequests {
		return nil, ErrLater
	}
	if err != nil {
		return nil, err
	}
	if !res.Successful {
		msg := "unknown error"
		if res.Error != nil && *res.Error != "" {
			msg = *res.Error
		}
		return nil, fmt.Errorf("%w: %s", ErrAction, msg)
	}
	if len(res.Data) == 0 {
		return json.RawMessage(`{}`), nil
	}
	return res.Data, nil
}

func (c *Composio) do(ctx context.Context, method, path string, body, out any) error {
	var rd io.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rd = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, strings.TrimRight(c.cfg.BaseURL, "/")+path, rd)
	if err != nil {
		return err
	}
	req.Header.Set("x-api-key", c.cfg.APIKey)
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("composio %s %s: %w", method, path, err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if res.StatusCode == http.StatusNotFound {
		return ErrNotFound
	}
	if res.StatusCode >= 300 {
		// The API key is never in the answer; the body is the provider's error.
		return &statusError{
			status: res.StatusCode,
			msg:    fmt.Sprintf("composio %s %s: status %d: %s", method, strings.SplitN(path, "?", 2)[0], res.StatusCode, truncate(raw, 300)),
		}
	}
	if out == nil || len(raw) == 0 {
		return nil
	}
	if err := json.Unmarshal(raw, out); err != nil {
		return fmt.Errorf("composio %s %s: decode: %w", method, path, err)
	}
	return nil
}

// statusError is an answer other than success, with its HTTP status.
type statusError struct {
	status int
	msg    string
}

func (e *statusError) Error() string { return e.msg }

func truncate(b []byte, n int) string {
	if len(b) > n {
		return string(b[:n]) + "…"
	}
	return string(b)
}
