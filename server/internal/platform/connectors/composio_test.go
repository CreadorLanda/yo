package connectors

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The requests Composio sees, and what each answer becomes on our side.
func TestComposioRequests(t *testing.T) {
	var got []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("x-api-key") != "k" {
			t.Errorf("api key header = %q", r.Header.Get("x-api-key"))
		}
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		got = append(got, r.Method+" "+r.URL.Path)
		switch {
		case r.URL.Path == "/connected_accounts/link":
			if body["auth_config_id"] != "ac_gh" || body["user_id"] != "u1" || body["callback_url"] != "zwosocial://cb" {
				t.Errorf("link body = %v", body)
			}
			w.Write([]byte(`{"redirect_url":"https://c/x","connected_account_id":"ca_1","expires_at":"2026-12-12T10:00:00Z"}`))
		case r.URL.Path == "/connected_accounts" && r.Method == http.MethodGet:
			if r.URL.Query().Get("user_ids") != "u1" {
				w.Write([]byte(`{"items":[]}`))
				return
			}
			w.Write([]byte(`{"items":[{"id":"ca_1","status":"ACTIVE","toolkit":{"slug":"github"}}]}`))
		case r.URL.Path == "/tools/execute/GITHUB_X":
			args, _ := body["arguments"].(map[string]any)
			if body["connected_account_id"] != "ca_1" || args["repo"] != "yo" {
				t.Errorf("execute body = %v", body)
			}
			w.Write([]byte(`{"data":{"login":"bia"},"successful":true,"error":null}`))
		case r.URL.Path == "/tools/execute/GITHUB_FAIL":
			w.Write([]byte(`{"data":{},"successful":false,"error":"Not Found"}`))
		case r.URL.Path == "/tools/execute/GITHUB_BAD_ARGUMENTS":
			w.WriteHeader(http.StatusBadRequest)
			w.Write([]byte(`{"error":{"message":"title: the private words"}}`))
		case r.URL.Path == "/tools/execute/GITHUB_SLOW":
			w.WriteHeader(http.StatusGatewayTimeout)
		case r.URL.Path == "/connected_accounts/ca_1/revoke":
			w.WriteHeader(http.StatusBadRequest)
		case r.URL.Path == "/connected_accounts/ca_1" && r.Method == http.MethodDelete:
			w.Write([]byte(`{"success":true}`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()
	c := NewComposio(ComposioConfig{APIKey: "k", BaseURL: srv.URL, AuthConfigs: map[string]string{"github": "ac_gh"}})
	ctx := context.Background()

	if c.Configured("notion") || !c.Configured("github") {
		t.Fatal("configured toolkits wrong")
	}
	if _, err := c.Link(ctx, "u1", "notion", "x"); !errors.Is(err, ErrNotConfigured) {
		t.Fatalf("unconfigured link: %v", err)
	}
	l, err := c.Link(ctx, "u1", "github", "zwosocial://cb")
	if err != nil || l.URL != "https://c/x" || l.AccountID != "ca_1" {
		t.Fatalf("link = %+v %v", l, err)
	}
	a, err := c.Account(ctx, "u1", "ca_1")
	if err != nil || a.Status != StatusActive || a.Toolkit != "github" {
		t.Fatalf("account = %+v %v", a, err)
	}
	if _, err := c.Account(ctx, "someone-else", "ca_1"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's account: %v", err)
	}
	data, err := c.Execute(ctx, "u1", "ca_1", "GITHUB_X", map[string]any{"repo": "yo"})
	if err != nil || string(data) != `{"login":"bia"}` {
		t.Fatalf("execute = %s %v", data, err)
	}
	if _, err := c.Execute(ctx, "u1", "ca_1", "GITHUB_FAIL", nil); !errors.Is(err, ErrAction) {
		t.Fatalf("failed action: %v", err)
	}
	// Refused before running is a refusal; no answer in time is not.
	if _, err := c.Execute(ctx, "u1", "ca_1", "GITHUB_BAD_ARGUMENTS", nil); !errors.Is(err, ErrAction) || strings.Contains(err.Error(), "private words") {
		t.Fatalf("refused action: %v", err)
	}
	if _, err := c.Execute(ctx, "u1", "ca_1", "GITHUB_SLOW", nil); err == nil || errors.Is(err, ErrAction) {
		t.Fatalf("action without an answer: %v", err)
	}
	if _, err := c.Execute(ctx, "u1", "ca_1", "GITHUB_UNKNOWN", nil); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown action: %v", err)
	}
	if err := c.Unlink(ctx, "ca_1"); err != nil {
		t.Fatalf("unlink: %v", err)
	}
	if got[len(got)-1] != "DELETE /connected_accounts/ca_1" {
		t.Fatalf("calls = %v", got)
	}
}
