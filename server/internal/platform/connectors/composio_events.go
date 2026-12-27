package connectors

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// Composio's names for what its webhook brings.
const (
	typeEvent   = "composio.trigger.message"
	typeExpired = "composio.connected_account.expired"
	typeStopped = "composio.trigger.disabled"
)

// signatureWindow is how old, or how far ahead, a signed delivery may be.
const signatureWindow = 5 * time.Minute

func (c *Composio) Listening() bool { return c.cfg.APIKey != "" && c.webhookSecret() != "" }

func (c *Composio) webhookSecret() string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.secret
}

// Offers answers from the lists that [Composio.Run] keeps: nothing is on offer
// before the first one is in.
func (c *Composio) Offers(toolkit, event string) bool {
	if !c.Listening() {
		return false
	}
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.offers[toolkit][event]
}

// prepareOffers asks which events each service has. A list that cannot be read
// leaves the one from before.
func (c *Composio) prepareOffers(ctx context.Context) error {
	if !c.Listening() {
		return nil
	}
	var failed error
	for _, slug := range c.cfg.Toolkits {
		if !c.Configured(slug) {
			continue
		}
		events, err := c.listEvents(ctx, slug)
		if err != nil {
			failed = errors.Join(failed, fmt.Errorf("list events of %s: %w", slug, err))
			continue
		}
		c.mu.Lock()
		c.offers[slug] = events
		c.mu.Unlock()
	}
	return failed
}

// listEvents does not look at requires_webhook_endpoint_setup: it is only about
// an OAuth app of our own, and Composio says it of Gmail and Slack whichever
// app is used. Whoever brings one registers the endpoint, as .env.example says.
func (c *Composio) listEvents(ctx context.Context, toolkit string) (map[string]bool, error) {
	out := map[string]bool{}
	cursor := ""
	for page := 0; page < 10; page++ {
		q := url.Values{}
		q.Set("toolkit_slugs", toolkit)
		q.Set("toolkit_versions", "latest")
		q.Set("limit", "50")
		if cursor != "" {
			q.Set("cursor", cursor)
		}
		var res struct {
			Items []struct {
				Slug string `json:"slug"`
			} `json:"items"`
			Next string `json:"next_cursor"`
		}
		if err := c.do(ctx, http.MethodGet, "/triggers_types?"+q.Encode(), nil, &res); err != nil {
			return nil, err
		}
		for _, it := range res.Items {
			out[it.Slug] = true
		}
		if res.Next == "" {
			break
		}
		cursor = res.Next
	}
	return out, nil
}

func (c *Composio) Subscribe(ctx context.Context, user, accountID, event string, config map[string]any) (string, error) {
	if config == nil {
		config = map[string]any{}
	}
	var res struct {
		ID string `json:"trigger_id"`
	}
	err := c.do(ctx, http.MethodPost, "/trigger_instances/"+url.PathEscape(event)+"/upsert", map[string]any{
		"connected_account_id": accountID,
		"user_id":              user,
		"trigger_config":       config,
		"toolkit_versions":     "latest",
	}, &res)
	if refused(err) {
		return "", fmt.Errorf("%w: %s", ErrAction, err)
	}
	if err != nil {
		return "", err
	}
	if res.ID == "" {
		return "", fmt.Errorf("composio subscribe %s: incomplete answer", event)
	}
	return res.ID, nil
}

func (c *Composio) Unsubscribe(ctx context.Context, subscriptionID string) error {
	err := c.do(ctx, http.MethodDelete, "/trigger_instances/manage/"+url.PathEscape(subscriptionID), nil, nil)
	if errors.Is(err, ErrNotFound) {
		return nil
	}
	return err
}

// Receive checks the signature the way Composio's SDK does: the header holds
// one or more "v1,<base64>", each the HMAC-SHA256 of "id.timestamp.body" with
// the secret as it is written.
func (c *Composio) Receive(header http.Header, body []byte) (Delivery, error) {
	secret := c.webhookSecret()
	id, stamp := header.Get("webhook-id"), header.Get("webhook-timestamp")
	if secret == "" || id == "" || !signed(secret, id, stamp, header.Get("webhook-signature"), body) {
		return Delivery{}, ErrSignature
	}
	sec, err := strconv.ParseInt(stamp, 10, 64)
	if err != nil {
		return Delivery{}, ErrSignature
	}
	if age := c.now().Sub(time.Unix(sec, 0)); age > signatureWindow || age < -signatureWindow {
		return Delivery{}, ErrSignature
	}
	return readDelivery(id, body)
}

func signed(secret, id, stamp, header string, body []byte) bool {
	mac := hmac.New(sha256.New, []byte(secret))
	fmt.Fprintf(mac, "%s.%s.", id, stamp)
	mac.Write(body)
	want := []byte(base64.StdEncoding.EncodeToString(mac.Sum(nil)))
	for _, part := range strings.Fields(header) {
		version, value, _ := strings.Cut(part, ",")
		if version == "v1" && hmac.Equal([]byte(value), want) {
			return true
		}
	}
	return false
}

func readDelivery(id string, body []byte) (Delivery, error) {
	var msg struct {
		Type     string `json:"type"`
		Metadata struct {
			TriggerSlug string `json:"trigger_slug"`
			TriggerID   string `json:"trigger_id"`
			AccountID   string `json:"connected_account_id"`
			UserID      string `json:"user_id"`
		} `json:"metadata"`
		Data map[string]any `json:"data"`
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.UseNumber()
	if err := dec.Decode(&msg); err != nil {
		return Delivery{}, fmt.Errorf("%w: %v", ErrPayload, err)
	}
	text := func(key string) string {
		s, _ := msg.Data[key].(string)
		return s
	}
	d := Delivery{ID: id, Kind: DeliveryOther}
	switch msg.Type {
	case typeEvent:
		d.Kind, d.Data = DeliveryEvent, msg.Data
		d.User, d.AccountID = msg.Metadata.UserID, msg.Metadata.AccountID
		d.SubscriptionID, d.Event = msg.Metadata.TriggerID, msg.Metadata.TriggerSlug
	case typeExpired:
		// The account itself, as GET /connected_accounts/{id} answers it.
		d.Kind, d.User, d.AccountID = DeliveryExpired, text("user_id"), text("id")
	case typeStopped:
		d.Kind, d.User, d.AccountID = DeliveryStopped, text("user_id"), text("connected_account_id")
		d.SubscriptionID, d.Event = text("id"), text("trigger_name")
	}
	return d, nil
}
