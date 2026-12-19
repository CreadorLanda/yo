package notifications

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

// #478: the Expo route, which every iPhone takes, carries the category that
// puts Reply and Mark as read on a message notification.
func TestExpoMessagesCarryTheReplyCategory(t *testing.T) {
	for _, tt := range []struct {
		category string
		want     string
	}{
		{"messages", messageCategory},
		{"groups", messageCategory},
		{"stories", ""},
		{"calls", ""},
		{"", ""},
	} {
		got := expoMessageFor(PushJob{Category: tt.category}, "ExponentPushToken[x]")
		if got.CategoryID != tt.want {
			t.Fatalf("category %q: categoryId = %q, want %q", tt.category, got.CategoryID, tt.want)
		}
		if (got.CategoryID != "") != got.MutableContent {
			t.Fatalf("category %q: mutableContent = %v with categoryId %q", tt.category, got.MutableContent, got.CategoryID)
		}
	}
	raw, _ := json.Marshal(expoMessageFor(PushJob{Category: "messages"}, "t"))
	var m map[string]any
	_ = json.Unmarshal(raw, &m)
	if m["categoryId"] != "yo.message" {
		t.Fatalf("wire categoryId = %v", m["categoryId"])
	}
}

func TestTicketOutcomeOnlyDropsGoneDevices(t *testing.T) {
	mk := func(code string) expoTicket {
		t := expoTicket{Status: "error"}
		t.Details = &struct {
			Error string `json:"error,omitempty"`
		}{Error: code}
		return t
	}
	if ticketOutcome(expoTicket{Status: "ok", ID: "1"}) != outcomeAccepted {
		t.Fatal("ok is accepted")
	}
	if ticketOutcome(mk("DeviceNotRegistered")) != outcomeDeviceGone {
		t.Fatal("DeviceNotRegistered drops the token")
	}
	if ticketOutcome(mk("InvalidCredentials")) != outcomeCredentials {
		t.Fatal("InvalidCredentials is its own outcome")
	}
	if ticketOutcome(mk("MessageRateExceeded")) != outcomeOtherError {
		t.Fatal("other errors are logged only")
	}
}

func fakeExpo(t *testing.T, tickets []expoTicket, receipts map[string]expoTicket) (*ExpoSender, *int) {
	t.Helper()
	asked := new(int)
	mux := http.NewServeMux()
	mux.HandleFunc("/send", func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.Copy(io.Discard, r.Body)
		_ = json.NewEncoder(w).Encode(expoResponse{Data: tickets})
	})
	mux.HandleFunc("/receipts", func(w http.ResponseWriter, r *http.Request) {
		*asked++
		var req struct {
			IDs []string `json:"ids"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		out := map[string]expoTicket{}
		for _, id := range req.IDs {
			if rc, ok := receipts[id]; ok {
				out[id] = rc
			}
		}
		_ = json.NewEncoder(w).Encode(expoReceipts{Data: out})
	})
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	s := NewExpoSender()
	s.endpoint = srv.URL + "/send"
	s.receipts = srv.URL + "/receipts"
	return s, asked
}

func errTicket(code, msg string) expoTicket {
	t := expoTicket{Status: "error", Message: msg}
	t.Details = &struct {
		Error string `json:"error,omitempty"`
	}{Error: code}
	return t
}

// #479: bad credentials are our fault, not the device's. The token is kept.
func TestInvalidCredentialsKeepsTheToken(t *testing.T) {
	s, _ := fakeExpo(t, []expoTicket{
		errTicket("InvalidCredentials", "no APNs key"),
		errTicket("DeviceNotRegistered", "gone"),
		{Status: "ok", ID: "r1"},
	}, nil)
	invalid, err := s.Deliver(context.Background(), PushJob{UserID: "u1", Category: "messages"},
		[]string{"ExponentPushToken[cred]", "ExponentPushToken[gone]", "ExponentPushToken[ok]"})
	if err != nil {
		t.Fatal(err)
	}
	if len(invalid) != 1 || invalid[0] != "ExponentPushToken[gone]" {
		t.Fatalf("invalid = %v, want only the device that is gone", invalid)
	}
	if len(s.pending) != 1 || s.pending[0].id != "r1" {
		t.Fatalf("pending receipts = %+v, want only the accepted ticket", s.pending)
	}
}

// Receipts: asked only after the delay, errors reported, a gone device
// reported once, credentials errors kept, and not-ready ones asked again.
func TestReceiptsAreCollectedAfterTheDelay(t *testing.T) {
	s, asked := fakeExpo(t, nil, map[string]expoTicket{
		"gone": errTicket("DeviceNotRegistered", "x"),
		"cred": errTicket("InvalidCredentials", "y"),
		"ok":   {Status: "ok"},
	})
	base := time.Now()
	s.pending = []pendingReceipt{
		{id: "gone", token: "tg", user: "u1", at: base},
		{id: "cred", token: "tc", user: "u2", at: base},
		{id: "ok", token: "to", user: "u3", at: base},
		{id: "late", token: "tl", user: "u4", at: base},
	}

	var mu sync.Mutex
	var dropped []string
	onGone := func(user, token string) {
		mu.Lock()
		defer mu.Unlock()
		dropped = append(dropped, user+":"+token)
	}

	// Too early: nothing is asked.
	s.CheckReceipts(context.Background(), base.Add(time.Minute), onGone)
	if *asked != 0 || len(s.pending) != 4 {
		t.Fatalf("asked %d times, pending %d, before the delay", *asked, len(s.pending))
	}

	s.CheckReceipts(context.Background(), base.Add(receiptDelay+time.Minute), onGone)
	if *asked != 1 {
		t.Fatalf("asked %d times, want one batched request", *asked)
	}
	if len(dropped) != 1 || dropped[0] != "u1:tg" {
		t.Fatalf("dropped = %v, want only the gone device", dropped)
	}
	// The one Expo had no receipt for yet stays to be asked again.
	if len(s.pending) != 1 || s.pending[0].id != "late" {
		t.Fatalf("pending = %+v, want only the not-ready one", s.pending)
	}

	// After a day Expo no longer has it, so it is let go.
	s.CheckReceipts(context.Background(), base.Add(receiptKeep+time.Hour), onGone)
	if len(s.pending) != 0 {
		t.Fatalf("pending = %+v, want none after a day", s.pending)
	}
}

// #477: an iPhone gets a generic line for an encrypted message with no text;
// everything else is left as it was.
func TestIPhonesGetAGenericBodyOnlyForEmptyMessages(t *testing.T) {
	if got := withGenericBody(PushJob{Category: "messages"}).Body; got != genericMessageBody {
		t.Fatalf("empty message body = %q", got)
	}
	if got := withGenericBody(PushJob{Category: "groups"}).Body; got != genericMessageBody {
		t.Fatalf("empty group body = %q", got)
	}
	if got := withGenericBody(PushJob{Category: "messages", Body: "hi"}).Body; got != "hi" {
		t.Fatalf("a body that exists was replaced: %q", got)
	}
	for _, c := range []string{"calls", "stories", ""} {
		if got := withGenericBody(PushJob{Category: c}).Body; got != "" {
			t.Fatalf("category %q got a body %q", c, got)
		}
	}
	muted := PushJob{Category: "messages", Data: map[string]string{"muted": "1"}}
	if got := withGenericBody(muted).Body; got != "" {
		t.Fatalf("a muted chat's silent push got a body %q", got)
	}
	phone, rest := splitByPlatform([]string{"a", "b", "c"}, map[string]bool{"b": true})
	if len(phone) != 1 || phone[0] != "b" || len(rest) != 2 {
		t.Fatalf("split = %v / %v", phone, rest)
	}
}
