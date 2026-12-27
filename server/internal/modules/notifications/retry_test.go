package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"golang.org/x/oauth2"
)

type answers func(*http.Request) (*http.Response, error)

func (f answers) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func answer(status int, body string) *http.Response {
	return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}}
}

// Each device's failure is told apart: gone, worth another try, or final.
func TestFCMNamesWhoMissedThePush(t *testing.T) {
	s := &FCMSender{projectID: "p", ts: oauth2.StaticTokenSource(&oauth2.Token{AccessToken: "x"}), http: &http.Client{
		Transport: answers(func(r *http.Request) (*http.Response, error) {
			raw, _ := io.ReadAll(r.Body)
			body := string(raw)
			switch {
			case strings.Contains(body, `"busy"`):
				return answer(http.StatusServiceUnavailable, "UNAVAILABLE"), nil
			case strings.Contains(body, `"many"`):
				return answer(http.StatusTooManyRequests, "QUOTA"), nil
			case strings.Contains(body, `"lost"`):
				return nil, errors.New("connection reset")
			case strings.Contains(body, `"gone"`):
				return answer(http.StatusNotFound, "UNREGISTERED"), nil
			case strings.Contains(body, `"bad"`):
				return answer(http.StatusBadRequest, "INVALID_ARGUMENT"), nil
			}
			return answer(http.StatusOK, "{}"), nil
		}),
	}}
	invalid, err := s.Deliver(context.Background(), PushJob{Category: "messages"},
		[]string{"ok", "busy", "many", "lost", "gone", "bad"})
	if !slices.Equal(invalid, []string{"gone"}) {
		t.Errorf("invalid = %v", invalid)
	}
	if got := missedTokens(err); !slices.Equal(got, []string{"busy", "many", "lost"}) {
		t.Errorf("missed = %v", got)
	}
	if _, err := s.Deliver(context.Background(), PushJob{}, []string{"bad"}); err == nil || missedTokens(err) != nil {
		t.Errorf("a refusal must be an error with nobody to retry, got %v", err)
	}
}

func TestExpoNamesWhoMissedThePush(t *testing.T) {
	status, body := http.StatusBadGateway, "oops"
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}))
	defer srv.Close()
	s := NewExpoSender()
	s.endpoint = srv.URL
	tokens := []string{"a", "b"}

	if _, err := s.Deliver(context.Background(), PushJob{}, tokens); !slices.Equal(missedTokens(err), tokens) {
		t.Errorf("502: missed = %v", missedTokens(err))
	}
	status = http.StatusBadRequest
	if _, err := s.Deliver(context.Background(), PushJob{}, tokens); err == nil || missedTokens(err) != nil {
		t.Errorf("400: err = %v, missed = %v", err, missedTokens(err))
	}
	status = http.StatusOK
	body = `{"data":[{"status":"ok"},{"status":"error","details":{"error":"MessageRateExceeded"}}]}`
	if _, err := s.Deliver(context.Background(), PushJob{}, tokens); !slices.Equal(missedTokens(err), []string{"b"}) {
		t.Errorf("rate: missed = %v", missedTokens(err))
	}
}

func TestNextTry(t *testing.T) {
	job := PushJob{UserID: "u", Category: "messages"}
	for i, want := range retryDelays {
		next, wait, ok := nextTry(job, []string{"a"})
		if !ok || wait != want || next.Attempt != i+1 || !slices.Equal(next.Tokens, []string{"a"}) {
			t.Fatalf("try %d = %+v after %s, %v", i+1, next, wait, ok)
		}
		job = next
	}
	if _, _, ok := nextTry(job, []string{"a"}); ok {
		t.Error("retried for ever")
	}
	if _, _, ok := nextTry(PushJob{}, nil); ok {
		t.Error("retried with nobody left")
	}
	ring := PushJob{Category: "calls", Data: map[string]string{"type": "call.incoming"}, Attempt: 2}
	if _, _, ok := nextTry(ring, []string{"a"}); ok {
		t.Error("a ring was kept until after the caller gave up")
	}
	if got := onlyTokens([]string{"a", "b"}, []string{"b", "c"}); !slices.Equal(got, []string{"b"}) {
		t.Errorf("onlyTokens = %v", got)
	}
}

// Everything for one person goes through one lane, whatever it says.
func TestLaneKeepsOnePersonsOrder(t *testing.T) {
	raw := func(user, title string) string {
		b, _ := json.Marshal(PushJob{UserID: user, Title: title})
		return string(b)
	}
	if laneOf(raw("u1", "ring")) != laneOf(raw("u1", "ended")) {
		t.Error("one person, two lanes")
	}
	used := map[int]bool{}
	for i := range 200 {
		lane := laneOf(raw(strings.Repeat("u", i+1), ""))
		if lane < 0 || lane >= pushLanes {
			t.Fatalf("lane %d", lane)
		}
		used[lane] = true
	}
	if len(used) != pushLanes {
		t.Errorf("only %d lanes used", len(used))
	}
	if laneOf("not json") >= pushLanes {
		t.Error("bad job has no lane")
	}
}
