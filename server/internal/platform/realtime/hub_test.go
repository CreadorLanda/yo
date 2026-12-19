package realtime

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestPublishToEmptyHub(t *testing.T) {
	h := NewHub()
	// Must not panic when nobody is connected.
	h.PublishJSON([]uuid.UUID{uuid.New()}, "message.new", uuid.New().String(), map[string]string{"ok": "1"})
}

func TestPublishJSONPayload(t *testing.T) {
	h := NewHub()
	uid := uuid.New()
	c := &client{
		userID: uid,
		send:   make(chan []byte, 4),
		hub:    h,
	}
	h.register(c)
	defer h.unregister(c)

	payload := map[string]any{"hello": "world"}
	h.PublishJSON([]uuid.UUID{uid}, "typing", "chat-1", payload)

	select {
	case raw := <-c.send:
		var ev Event
		if err := json.Unmarshal(raw, &ev); err != nil {
			t.Fatal(err)
		}
		if ev.Type != "typing" || ev.ChatID != "chat-1" {
			t.Fatalf("unexpected event: %+v", ev)
		}
		var p map[string]any
		if err := json.Unmarshal(ev.Payload, &p); err != nil {
			t.Fatal(err)
		}
		if p["hello"] != "world" {
			t.Fatalf("payload: %v", p)
		}
	case <-time.After(time.Second):
		t.Fatal("timeout waiting for publish")
	}
}

func TestPublishClosesAClientWhoseBufferIsFull(t *testing.T) {
	h := NewHub()
	uid := uuid.New()
	slow := &client{userID: uid, send: make(chan []byte, 1), hub: h}
	h.register(slow)

	h.PublishJSON([]uuid.UUID{uid}, "message.new", "c", map[string]int{"n": 1}) // fills the buffer
	if !h.Online(uid) {
		t.Fatal("a client with room must stay connected")
	}
	h.PublishJSON([]uuid.UUID{uid}, "message.new", "c", map[string]int{"n": 2}) // overflows
	if h.Online(uid) {
		t.Fatal("a client that missed an event must be dropped so it resyncs")
	}
}

func TestPublishKeepsOtherClientsWhenOneIsSlow(t *testing.T) {
	h := NewHub()
	slowUser, fastUser := uuid.New(), uuid.New()
	slow := &client{userID: slowUser, send: make(chan []byte, 1), hub: h}
	fast := &client{userID: fastUser, send: make(chan []byte, 8), hub: h}
	h.register(slow)
	h.register(fast)
	for i := 0; i < 3; i++ {
		h.PublishJSON([]uuid.UUID{slowUser, fastUser}, "message.new", "c", map[string]int{"n": i})
	}
	if h.Online(slowUser) || !h.Online(fastUser) {
		t.Fatalf("slow online=%v fast online=%v", h.Online(slowUser), h.Online(fastUser))
	}
	if got := len(fast.send); got != 3 {
		t.Fatalf("fast client got %d events, want 3", got)
	}
}
