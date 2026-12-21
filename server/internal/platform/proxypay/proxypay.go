// Package proxypay talks to ProxyPay's API v2: Multicaixa payment references
// for Angola, paid at an ATM, in Multicaixa Express or in a bank app with
// the account's fixed entity number, and the payments made against them.
//
// The wire details here (base URLs, the Token header, the v2 media type,
// POST /reference_ids, PUT /references/{id}, GET and DELETE /payments, and
// the x-signature HMAC on callbacks) follow ProxyPay's v2 API as used by
// public client libraries. Confirm them against a sandbox account before
// going live.
package proxypay

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

const (
	ProductionURL = "https://api.proxypay.co.ao"
	SandboxURL    = "https://api.sandbox.proxypay.co.ao"

	mediaType = "application/vnd.proxypay.v2+json"
)

// ErrInvalidSignature is returned for a callback whose signature does not match.
var ErrInvalidSignature = errors.New("proxypay: invalid signature")

// Client calls ProxyPay with one API key.
type Client struct {
	base   string
	apiKey string
	http   *http.Client
}

// New returns a client for the sandbox or for production.
func New(apiKey string, sandbox bool) *Client {
	base := ProductionURL
	if sandbox {
		base = SandboxURL
	}
	return &Client{base: base, apiKey: apiKey, http: &http.Client{Timeout: 20 * time.Second}}
}

// WithBaseURL points the client somewhere else, for tests.
func (c *Client) WithBaseURL(u string) *Client {
	c.base = strings.TrimRight(u, "/")
	return c
}

// Payment is a payment made against a reference.
type Payment struct {
	ID           string            `json:"-"`
	ReferenceID  string            `json:"-"`
	AmountMinor  int64             `json:"-"`
	Datetime     time.Time         `json:"-"`
	CustomFields map[string]string `json:"-"`
}

// wirePayment is a payment as ProxyPay sends it. Ids come as numbers or
// strings, and the amount as a decimal string or a number, so each is read
// loosely.
type wirePayment struct {
	ID           json.RawMessage `json:"id"`
	ReferenceID  json.RawMessage `json:"reference_id"`
	Amount       json.RawMessage `json:"amount"`
	Datetime     string          `json:"datetime"`
	CustomFields map[string]any  `json:"custom_fields"`
}

func rawString(r json.RawMessage) string {
	s := strings.TrimSpace(string(r))
	if s == "" || s == "null" {
		return ""
	}
	var v string
	if json.Unmarshal(r, &v) == nil {
		return v
	}
	return s
}

func (w wirePayment) payment() (Payment, error) {
	p := Payment{ID: rawString(w.ID), ReferenceID: rawString(w.ReferenceID), CustomFields: map[string]string{}}
	if p.ReferenceID == "" {
		return p, errors.New("proxypay: payment without reference_id")
	}
	amount, err := ParseAmount(rawString(w.Amount))
	if err != nil {
		return p, err
	}
	p.AmountMinor = amount
	if t, err := time.Parse(time.RFC3339, w.Datetime); err == nil {
		p.Datetime = t.UTC()
	}
	for k, v := range w.CustomFields {
		p.CustomFields[k] = fmt.Sprint(v)
	}
	return p, nil
}

// ParseAmount reads a decimal amount in kwanzas ("5000", "5000.5", "5000.00")
// as cêntimos, without going through a float.
func ParseAmount(s string) (int64, error) {
	s = strings.TrimSpace(s)
	whole, frac, _ := strings.Cut(s, ".")
	if whole == "" || len(frac) > 2 || strings.HasPrefix(whole, "-") {
		return 0, fmt.Errorf("proxypay: bad amount %q", s)
	}
	for len(frac) < 2 {
		frac += "0"
	}
	w, err := strconv.ParseInt(whole, 10, 64)
	if err != nil {
		return 0, fmt.Errorf("proxypay: bad amount %q", s)
	}
	f, err := strconv.ParseInt(frac, 10, 64)
	if err != nil {
		return 0, fmt.Errorf("proxypay: bad amount %q", s)
	}
	return w*100 + f, nil
}

// FormatAmount writes cêntimos as the decimal ProxyPay expects ("5000.00").
func FormatAmount(minor int64) string {
	return fmt.Sprintf("%d.%02d", minor/100, minor%100)
}

func (c *Client) do(ctx context.Context, method, path string, body any, out any) error {
	var rd io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return fmt.Errorf("proxypay encode: %w", err)
		}
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, rd)
	if err != nil {
		return fmt.Errorf("proxypay request: %w", err)
	}
	req.Header.Set("Authorization", "Token "+c.apiKey)
	req.Header.Set("Accept", mediaType)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("proxypay %s %s: %w", method, path, err)
	}
	defer res.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return fmt.Errorf("proxypay %s %s: status %d: %s", method, path, res.StatusCode, strings.TrimSpace(string(data)))
	}
	if out != nil && len(bytes.TrimSpace(data)) > 0 {
		if err := json.Unmarshal(data, out); err != nil {
			return fmt.Errorf("proxypay decode %s: %w", path, err)
		}
	}
	return nil
}

// NewReferenceID reserves an unused reference number.
func (c *Client) NewReferenceID(ctx context.Context) (string, error) {
	var raw json.RawMessage
	if err := c.do(ctx, http.MethodPost, "/reference_ids", nil, &raw); err != nil {
		return "", err
	}
	// A bare number or string; some setups wrap it in a list or an object.
	if id := rawString(raw); id != "" && !strings.HasPrefix(id, "[") && !strings.HasPrefix(id, "{") {
		return id, nil
	}
	var list []json.RawMessage
	if json.Unmarshal(raw, &list) == nil && len(list) > 0 {
		return rawString(list[0]), nil
	}
	var obj struct {
		ID json.RawMessage `json:"id"`
	}
	if json.Unmarshal(raw, &obj) == nil && rawString(obj.ID) != "" {
		return rawString(obj.ID), nil
	}
	return "", fmt.Errorf("proxypay: unexpected /reference_ids answer %s", string(raw))
}

// Reference is what PUT /references/{id} takes.
type Reference struct {
	AmountMinor  int64
	EndDate      time.Time // the last day it can be paid
	CustomFields map[string]string
}

// PutReference creates or replaces reference id.
func (c *Client) PutReference(ctx context.Context, id string, r Reference) error {
	amount, _ := strconv.ParseFloat(FormatAmount(r.AmountMinor), 64)
	body := map[string]any{
		"amount":        amount,
		"end_datetime":  r.EndDate.UTC().Format("2006-01-02"),
		"custom_fields": r.CustomFields,
	}
	return c.do(ctx, http.MethodPut, "/references/"+id, body, nil)
}

// DeleteReference takes a reference down, so it can no longer be paid.
func (c *Client) DeleteReference(ctx context.Context, id string) error {
	return c.do(ctx, http.MethodDelete, "/references/"+id, nil, nil)
}

// Payments lists the payments not yet acknowledged.
func (c *Client) Payments(ctx context.Context) ([]Payment, error) {
	var wire []wirePayment
	if err := c.do(ctx, http.MethodGet, "/payments", nil, &wire); err != nil {
		return nil, err
	}
	out := make([]Payment, 0, len(wire))
	for _, w := range wire {
		p, err := w.payment()
		if err != nil {
			continue
		}
		out = append(out, p)
	}
	return out, nil
}

// Acknowledge tells ProxyPay a payment is handled, so it leaves Payments.
func (c *Client) Acknowledge(ctx context.Context, paymentID string) error {
	return c.do(ctx, http.MethodDelete, "/payments/"+paymentID, nil, nil)
}

// ParseCallback checks a payment callback's x-signature (hex HMAC-SHA256 of
// the raw body, keyed with the API key) and reads the payment in it.
func (c *Client) ParseCallback(body []byte, signature string) (Payment, error) {
	mac := hmac.New(sha256.New, []byte(c.apiKey))
	mac.Write(body)
	want := hex.EncodeToString(mac.Sum(nil))
	if c.apiKey == "" || !hmac.Equal([]byte(want), []byte(strings.ToLower(strings.TrimSpace(signature)))) {
		return Payment{}, ErrInvalidSignature
	}
	var w wirePayment
	if err := json.Unmarshal(body, &w); err != nil {
		return Payment{}, fmt.Errorf("proxypay callback: %w", err)
	}
	return w.payment()
}
