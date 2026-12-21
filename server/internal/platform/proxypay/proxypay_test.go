package proxypay

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestParseAmount(t *testing.T) {
	cases := map[string]int64{"5000": 500000, "5000.5": 500050, "5000.00": 500000, "0.07": 7, " 12.30 ": 1230}
	for in, want := range cases {
		got, err := ParseAmount(in)
		if err != nil || got != want {
			t.Errorf("ParseAmount(%q) = %d, %v; want %d", in, got, err, want)
		}
	}
	for _, bad := range []string{"", "-5", "1.234", "abc", ".5", "1.x"} {
		if _, err := ParseAmount(bad); err == nil {
			t.Errorf("ParseAmount(%q) should fail", bad)
		}
	}
	if got := FormatAmount(500050); got != "5000.50" {
		t.Errorf("FormatAmount = %q", got)
	}
}

func sign(key string, body []byte) string {
	m := hmac.New(sha256.New, []byte(key))
	m.Write(body)
	return hex.EncodeToString(m.Sum(nil))
}

func TestParseCallbackChecksTheSignature(t *testing.T) {
	c := New("secret-key", true)
	body := []byte(`{"id":881,"reference_id":"123456789","amount":"7500.00","datetime":"2026-12-21T10:00:00Z","custom_fields":{"payment_id":"abc","n":3}}`)

	p, err := c.ParseCallback(body, sign("secret-key", body))
	if err != nil {
		t.Fatal(err)
	}
	if p.ID != "881" || p.ReferenceID != "123456789" || p.AmountMinor != 750000 || p.CustomFields["payment_id"] != "abc" || p.CustomFields["n"] != "3" {
		t.Fatalf("payment = %+v", p)
	}
	if !p.Datetime.Equal(time.Date(2026, 12, 21, 10, 0, 0, 0, time.UTC)) {
		t.Fatalf("datetime = %v", p.Datetime)
	}
	if _, err := c.ParseCallback(body, sign("other", body)); !errors.Is(err, ErrInvalidSignature) {
		t.Fatalf("wrong key: %v", err)
	}
	if _, err := c.ParseCallback(body, ""); !errors.Is(err, ErrInvalidSignature) {
		t.Fatalf("no signature: %v", err)
	}
	if _, err := New("", true).ParseCallback(body, sign("", body)); !errors.Is(err, ErrInvalidSignature) {
		t.Fatalf("an empty key must never verify: %v", err)
	}
}

func TestClientTalksV2(t *testing.T) {
	var put map[string]any
	var acked string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Token k" || r.Header.Get("Accept") != mediaType {
			t.Errorf("headers: %v", r.Header)
		}
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/reference_ids":
			w.Write([]byte(`900000123`))
		case r.Method == http.MethodPut && r.URL.Path == "/references/900000123":
			b, _ := io.ReadAll(r.Body)
			json.Unmarshal(b, &put)
			w.WriteHeader(http.StatusNoContent)
		case r.Method == http.MethodGet && r.URL.Path == "/payments":
			w.Write([]byte(`[{"id":"p1","reference_id":900000123,"amount":"10.00"},{"id":"bad"}]`))
		case r.Method == http.MethodDelete && r.URL.Path == "/payments/p1":
			acked = "p1"
			w.WriteHeader(http.StatusNoContent)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()
	c := New("k", false).WithBaseURL(srv.URL)
	ctx := context.Background()

	id, err := c.NewReferenceID(ctx)
	if err != nil || id != "900000123" {
		t.Fatalf("reference id = %q, %v", id, err)
	}
	end := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC)
	if err := c.PutReference(ctx, id, Reference{AmountMinor: 1500050, EndDate: end, CustomFields: map[string]string{"payment_id": "x"}}); err != nil {
		t.Fatal(err)
	}
	if put["amount"] != "15000.50" || put["end_datetime"] != "2026-12-28" {
		t.Fatalf("put body = %v", put)
	}
	ps, err := c.Payments(ctx)
	if err != nil || len(ps) != 1 || ps[0].ReferenceID != "900000123" || ps[0].AmountMinor != 1000 {
		t.Fatalf("payments = %+v, %v (a payment without a reference is skipped)", ps, err)
	}
	if err := c.Acknowledge(ctx, "p1"); err != nil || acked != "p1" {
		t.Fatalf("ack: %v", err)
	}
	if err := c.DeleteReference(ctx, "nope"); err == nil {
		t.Fatal("a 404 must be an error")
	}
}

func TestNewReferenceIDShapes(t *testing.T) {
	for body, want := range map[string]string{`"900000001"`: "900000001", `[900000002]`: "900000002", `{"id":900000003}`: "900000003"} {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(body)) }))
		got, err := New("k", true).WithBaseURL(srv.URL).NewReferenceID(context.Background())
		srv.Close()
		if err != nil || got != want {
			t.Errorf("%s: got %q, %v", body, got, err)
		}
	}
}
