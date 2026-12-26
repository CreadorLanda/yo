package connectors

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"
)

// composioProject is as much of Composio as Prepare and Subscribe see.
type composioProject struct {
	t        *testing.T
	configs  string
	webhooks string
	calls    []string
	bodies   map[string]map[string]any
}

func (p *composioProject) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	call := r.Method + " " + r.URL.Path
	p.calls = append(p.calls, call)
	raw, _ := io.ReadAll(r.Body)
	var body map[string]any
	_ = json.Unmarshal(raw, &body)
	p.bodies[call] = body
	q := r.URL.Query()
	switch call {
	case "GET /auth_configs":
		if q.Get("is_composio_managed") != "true" {
			p.t.Errorf("auth configs query = %v", q)
		}
		io.WriteString(w, p.configs)
	case "POST /auth_configs":
		slug := body["toolkit"].(map[string]any)["slug"].(string)
		if slug == "nomanaged" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		io.WriteString(w, `{"toolkit":{"slug":"`+slug+`"},"auth_config":{"id":"ac_new_`+slug+`"}}`)
	case "GET /webhook_subscriptions":
		io.WriteString(w, p.webhooks)
	case "POST /webhook_subscriptions":
		w.WriteHeader(http.StatusCreated)
		io.WriteString(w, `{"id":"ws_1","webhook_url":"`+body["webhook_url"].(string)+`","secret":"made"}`)
	case "PATCH /webhook_subscriptions/ws_old":
		io.WriteString(w, `{}`)
	case "GET /triggers_types":
		if q.Get("toolkit_slugs") != "gmail" {
			io.WriteString(w, `{"items":[]}`)
			return
		}
		if q.Get("cursor") == "" {
			io.WriteString(w, `{"items":[{"slug":"NEW_MAIL"}],"next_cursor":"2"}`)
			return
		}
		io.WriteString(w, `{"items":[{"slug":"BY_HAND","requires_webhook_endpoint_setup":true},{"slug":"SENT"}],"next_cursor":null}`)
	case "POST /trigger_instances/NEW_MAIL/upsert":
		io.WriteString(w, `{"trigger_id":"ti_1","type":"poll"}`)
	case "POST /trigger_instances/NOT_MINE/upsert":
		w.WriteHeader(http.StatusBadRequest)
		io.WriteString(w, `{"error":{"message":"no access to the repository"}}`)
	case "DELETE /trigger_instances/manage/ti_1":
		io.WriteString(w, `{"trigger_id":"ti_1"}`)
	default:
		http.NotFound(w, r)
	}
}

const hook = "https://api.example/api/integrations/webhook"

func project(t *testing.T, p *composioProject, cfg ComposioConfig) *Composio {
	t.Helper()
	p.t, p.bodies = t, map[string]map[string]any{}
	if p.configs == "" {
		p.configs = `{"items":[]}`
	}
	if p.webhooks == "" {
		p.webhooks = `{"items":[]}`
	}
	srv := httptest.NewServer(p)
	t.Cleanup(srv.Close)
	cfg.APIKey, cfg.BaseURL = "k", srv.URL
	return NewComposio(cfg)
}

// With nothing but an API key and an address, a project gets the auth configs,
// the webhook and the list of events it needs.
func TestPrepareAnEmptyProject(t *testing.T) {
	p := &composioProject{configs: `{"items":[
		{"id":"ac_off","status":"DISABLED","toolkit":{"slug":"trello"}},
		{"id":"ac_mail","status":"ENABLED","toolkit":{"slug":"gmail"}}]}`}
	c := project(t, p, ComposioConfig{
		AuthConfigs: map[string]string{"github": "ac_mine"},
		Toolkits:    []string{"github", "gmail", "trello", "linear", "nomanaged"},
		WebhookURL:  hook,
	})
	if c.Listening() || c.Offers("gmail", "NEW_MAIL") {
		t.Fatal("ready before it was prepared")
	}
	if err := c.Prepare(context.Background()); err != nil {
		t.Fatal(err)
	}
	for slug, want := range map[string]string{
		"github": "ac_mine", "gmail": "ac_mail", "linear": "ac_new_linear",
		// Turned off by hand at Composio, and without an OAuth app there.
		"trello": "", "nomanaged": "",
	} {
		if got := c.authConfig(slug); got != want {
			t.Errorf("auth config of %s = %q, want %q", slug, got, want)
		}
	}
	made := p.bodies["POST /webhook_subscriptions"]
	if made["webhook_url"] != hook || made["version"] != "V3" || len(made["enabled_events"].([]any)) != 3 {
		t.Errorf("webhook = %v", made)
	}
	if !c.Listening() || c.webhookSecret() != "made" {
		t.Error("the webhook's secret was not kept")
	}
	if !c.Offers("gmail", "NEW_MAIL") || !c.Offers("gmail", "SENT") || !c.Offers("gmail", "BY_HAND") || c.Offers("gmail", "UNKNOWN") {
		t.Errorf("offers = %v", c.offers)
	}
}

// A webhook that is already there is used when it is ours, and left alone when
// it belongs to something else.
func TestPrepareWebhook(t *testing.T) {
	ctx := context.Background()
	p := &composioProject{webhooks: `{"items":[{"id":"ws_old","webhook_url":"` + hook + `","version":"V2","enabled_events":["composio.trigger.message","composio.something.else"],"secret":"kept"}]}`}
	c := project(t, p, ComposioConfig{WebhookURL: hook})
	if err := c.Prepare(ctx); err != nil || c.webhookSecret() != "kept" {
		t.Fatalf("secret = %q, %v", c.webhookSecret(), err)
	}
	if got := p.bodies["PATCH /webhook_subscriptions/ws_old"]; got["version"] != "V3" || len(got["enabled_events"].([]any)) != 4 {
		t.Errorf("update = %v", got)
	}

	p = &composioProject{webhooks: `{"items":[{"id":"ws_x","webhook_url":"https://other.example","secret":"theirs"}]}`}
	c = project(t, p, ComposioConfig{WebhookURL: hook})
	if err := c.Prepare(ctx); err != nil || c.Listening() {
		t.Fatalf("took someone else's webhook: %v", err)
	}
	if slices.Contains(p.calls, "POST /webhook_subscriptions") {
		t.Error("replaced someone else's webhook")
	}
}

func TestSubscribe(t *testing.T) {
	ctx := context.Background()
	p := &composioProject{}
	c := project(t, p, ComposioConfig{WebhookSecret: "s"})
	id, err := c.Subscribe(ctx, "u1", "ca_1", "NEW_MAIL", map[string]any{"labelIds": "INBOX"})
	if err != nil || id != "ti_1" {
		t.Fatalf("subscribe = %q %v", id, err)
	}
	body := p.bodies["POST /trigger_instances/NEW_MAIL/upsert"]
	if body["connected_account_id"] != "ca_1" || body["user_id"] != "u1" || body["trigger_config"].(map[string]any)["labelIds"] != "INBOX" {
		t.Errorf("body = %v", body)
	}
	if _, err := c.Subscribe(ctx, "u1", "ca_1", "NOT_MINE", nil); !errors.Is(err, ErrAction) {
		t.Errorf("refused = %v", err)
	}
	if err := c.Unsubscribe(ctx, "ti_1"); err != nil {
		t.Error(err)
	}
	if err := c.Unsubscribe(ctx, "ti_gone"); err != nil {
		t.Errorf("one that is gone: %v", err)
	}
}

// Signatures made with the "standardwebhooks" recipe Composio documents: the
// value below is from OpenSSL, not from this package.
func TestReceive(t *testing.T) {
	const (
		secret = "whsec_test"
		stamp  = "1766685600"
		body   = `{"id":"evt_1","type":"composio.trigger.message","metadata":{"trigger_slug":"NEW_MAIL","trigger_id":"ti_1","connected_account_id":"ca_1","user_id":"u1"},"data":{"subject":"Olá","number":12345678901234567890}}`
		good   = "p+9KgsT6CndT67Ip/wje4cFoNk0Jrhe9ysSSM1hHTao="
	)
	c := NewComposio(ComposioConfig{APIKey: "k", WebhookSecret: secret})
	sec, _ := strconv.ParseInt(stamp, 10, 64)
	c.now = func() time.Time { return time.Unix(sec, 0).Add(time.Minute) }
	header := func(id, at, sig string) http.Header {
		h := http.Header{}
		h.Set("webhook-id", id)
		h.Set("webhook-timestamp", at)
		h.Set("webhook-signature", sig)
		return h
	}
	d, err := c.Receive(header("msg_1", stamp, "v1,AAAA v1,"+good), []byte(body))
	if err != nil {
		t.Fatal(err)
	}
	if d.ID != "msg_1" || d.Kind != DeliveryEvent || d.Event != "NEW_MAIL" || d.SubscriptionID != "ti_1" || d.AccountID != "ca_1" || d.User != "u1" ||
		d.Data["subject"] != "Olá" || d.Data["number"].(json.Number).String() != "12345678901234567890" {
		t.Fatalf("delivery = %+v", d)
	}
	for name, h := range map[string]http.Header{
		"another id":      header("msg_2", stamp, "v1,"+good),
		"another time":    header("msg_1", "1766685601", "v1,"+good),
		"another version": header("msg_1", stamp, "v2,"+good),
		"no signature":    header("msg_1", stamp, ""),
		"nothing":         {},
	} {
		if _, err := c.Receive(h, []byte(body)); !errors.Is(err, ErrSignature) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if _, err := c.Receive(header("msg_1", stamp, "v1,"+good), []byte(strings.Replace(body, "ca_1", "ca_2", 1))); !errors.Is(err, ErrSignature) {
		t.Errorf("another body: %v", err)
	}
	c.now = func() time.Time { return time.Unix(sec, 0).Add(6 * time.Minute) }
	if _, err := c.Receive(header("msg_1", stamp, "v1,"+good), []byte(body)); !errors.Is(err, ErrSignature) {
		t.Errorf("an old one sent again: %v", err)
	}
	if _, err := NewComposio(ComposioConfig{APIKey: "k"}).Receive(header("msg_1", stamp, "v1,"+good), []byte(body)); !errors.Is(err, ErrSignature) {
		t.Errorf("with no secret to check against: %v", err)
	}
}

func TestReadDelivery(t *testing.T) {
	for _, c := range []struct {
		body string
		want Delivery
	}{
		{`{"type":"composio.connected_account.expired","data":{"id":"ca_1","user_id":"u1","status":"EXPIRED"}}`,
			Delivery{ID: "m", Kind: DeliveryExpired, AccountID: "ca_1", User: "u1"}},
		{`{"type":"composio.trigger.disabled","data":{"id":"ti_1","connected_account_id":"ca_1","trigger_name":"NEW_MAIL","user_id":null}}`,
			Delivery{ID: "m", Kind: DeliveryStopped, AccountID: "ca_1", SubscriptionID: "ti_1", Event: "NEW_MAIL"}},
		{`{"type":"composio.connected_account.activated","data":{"id":"ca_1"}}`, Delivery{ID: "m", Kind: DeliveryOther}},
	} {
		got, err := readDelivery("m", []byte(c.body))
		if err != nil || got.Kind != c.want.Kind || got.AccountID != c.want.AccountID || got.User != c.want.User ||
			got.SubscriptionID != c.want.SubscriptionID || got.Event != c.want.Event {
			t.Errorf("%s = %+v %v", c.body, got, err)
		}
	}
	if _, err := readDelivery("m", []byte("not json")); !errors.Is(err, ErrPayload) {
		t.Errorf("unreadable: %v", err)
	}
}
