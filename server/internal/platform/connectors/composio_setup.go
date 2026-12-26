package connectors

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/rs/zerolog/log"
)

// setupRetries is the wait before Prepare is tried again after a failure. The
// last one repeats.
var setupRetries = []time.Duration{30 * time.Second, 2 * time.Minute, 10 * time.Minute, time.Hour}

// refreshEvery is how often a project that is ready is looked at again.
const refreshEvery = 6 * time.Hour

// Run keeps the project ready until ctx ends.
func (c *Composio) Run(ctx context.Context) {
	if c.cfg.APIKey == "" {
		return
	}
	for failures := 0; ; {
		wait := refreshEvery
		if err := c.Prepare(ctx); err != nil && ctx.Err() == nil {
			wait = setupRetries[min(failures, len(setupRetries)-1)]
			failures++
			log.Warn().Err(err).Dur("retry_in", wait).Msg("connected apps not ready")
		} else {
			failures = 0
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(wait):
		}
	}
}

// Prepare finds an auth config for each toolkit, making the ones that are
// missing with Composio's own OAuth app; then the webhook that events arrive
// by, and the events each service has. A service Composio has no OAuth app for
// stays unavailable: that is an answer, not a failure.
func (c *Composio) Prepare(ctx context.Context) error {
	return errors.Join(c.prepareAuthConfigs(ctx), c.prepareWebhook(ctx), c.prepareOffers(ctx))
}

func (c *Composio) prepareAuthConfigs(ctx context.Context) error {
	var missing []string
	for _, slug := range c.cfg.Toolkits {
		if c.authConfig(slug) == "" {
			missing = append(missing, slug)
		}
	}
	if len(missing) == 0 {
		return nil
	}
	q := url.Values{}
	q.Set("toolkit_slug", strings.Join(missing, ","))
	q.Set("is_composio_managed", "true")
	q.Set("show_disabled", "true")
	q.Set("limit", "200")
	var found struct {
		Items []struct {
			ID      string `json:"id"`
			Status  string `json:"status"`
			Toolkit struct {
				Slug string `json:"slug"`
			} `json:"toolkit"`
		} `json:"items"`
	}
	if err := c.do(ctx, http.MethodGet, "/auth_configs?"+q.Encode(), nil, &found); err != nil {
		return fmt.Errorf("list auth configs: %w", err)
	}
	off := map[string]bool{}
	for _, it := range found.Items {
		slug := strings.ToLower(it.Toolkit.Slug)
		if strings.EqualFold(it.Status, "ENABLED") && it.ID != "" {
			c.useAuthConfig(slug, it.ID)
		} else {
			off[slug] = true
		}
	}

	var failed error
	for _, slug := range missing {
		// One that was turned off at Composio stays off.
		if c.authConfig(slug) != "" || off[slug] {
			continue
		}
		var made struct {
			AuthConfig struct {
				ID string `json:"id"`
			} `json:"auth_config"`
		}
		err := c.do(ctx, http.MethodPost, "/auth_configs", map[string]any{
			"toolkit":     map[string]any{"slug": slug},
			"auth_config": map[string]any{"type": "use_composio_managed_auth"},
		}, &made)
		switch {
		case refused(err):
			log.Warn().Err(err).Str("toolkit", slug).Msg("this service cannot be connected through Composio's own app")
		case err != nil:
			failed = errors.Join(failed, fmt.Errorf("make auth config %s: %w", slug, err))
		case made.AuthConfig.ID != "":
			c.useAuthConfig(slug, made.AuthConfig.ID)
			log.Info().Str("toolkit", slug).Msg("auth config made at Composio")
		}
	}
	return failed
}

// useAuthConfig keeps the first one found: the deployment's own is already there.
func (c *Composio) useAuthConfig(slug, id string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.authConfigs[slug] == "" {
		c.authConfigs[slug] = id
	}
}

// webhookEvents is all this server wants to hear.
var webhookEvents = []string{typeEvent, typeExpired, typeStopped}

// prepareWebhook finds the secret that signs events, and registers this
// server's address when the project has no webhook. Another address is left
// alone: a project has one webhook, and it may belong to something else.
func (c *Composio) prepareWebhook(ctx context.Context) error {
	if c.cfg.WebhookSecret != "" {
		return nil
	}
	if c.cfg.WebhookURL == "" {
		log.Warn().Msg("INTEGRATIONS_WEBHOOK_URL is empty: connected apps cannot tell of anything")
		return nil
	}
	type subscription struct {
		ID      string   `json:"id"`
		URL     string   `json:"webhook_url"`
		Version string   `json:"version"`
		Events  []string `json:"enabled_events"`
		Secret  string   `json:"secret"`
	}
	want := map[string]any{"webhook_url": c.cfg.WebhookURL, "enabled_events": webhookEvents, "version": "V3"}
	var list struct {
		Items []subscription `json:"items"`
	}
	if err := c.do(ctx, http.MethodGet, "/webhook_subscriptions", nil, &list); err != nil {
		return fmt.Errorf("list webhooks: %w", err)
	}
	for _, it := range list.Items {
		if it.URL != c.cfg.WebhookURL || it.Secret == "" {
			continue
		}
		if it.Version != "V3" || !hasAll(it.Events, webhookEvents) {
			// Whatever else was turned on there stays on.
			want["enabled_events"] = union(it.Events, webhookEvents)
			if err := c.do(ctx, http.MethodPatch, "/webhook_subscriptions/"+url.PathEscape(it.ID), want, nil); err != nil {
				return fmt.Errorf("update webhook: %w", err)
			}
		}
		c.useSecret(it.Secret)
		return nil
	}
	if len(list.Items) > 0 {
		log.Warn().Msg("Composio already sends events somewhere else: point its webhook at INTEGRATIONS_WEBHOOK_URL, or set COMPOSIO_WEBHOOK_SECRET")
		return nil
	}
	var made subscription
	if err := c.do(ctx, http.MethodPost, "/webhook_subscriptions", want, &made); err != nil {
		return fmt.Errorf("register webhook: %w", err)
	}
	if made.Secret == "" {
		return errors.New("register webhook: no secret in the answer")
	}
	c.useSecret(made.Secret)
	log.Info().Msg("webhook registered at Composio")
	return nil
}

func hasAll(have, want []string) bool {
	for _, w := range want {
		if !slices.Contains(have, w) {
			return false
		}
	}
	return true
}

func union(a, b []string) []string {
	out := slices.Concat(a, b)
	slices.Sort(out)
	return slices.Compact(out)
}

func (c *Composio) useSecret(s string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.secret = s
}

// refused is an answer that will be the same next time.
func refused(err error) bool {
	var se *statusError
	if errors.As(err, &se) {
		switch se.status {
		case http.StatusBadRequest, http.StatusUnprocessableEntity:
			return true
		}
	}
	return errors.Is(err, ErrNotFound)
}
