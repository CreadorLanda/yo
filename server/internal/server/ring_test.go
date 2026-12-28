package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/redis/go-redis/v9"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/messages"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/notifications"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/realtime"
)

// TestACallIsPushedToAPhoneWhoseSocketIsStillOpen is somebody who left the app a
// moment ago (#810): the server still has their socket, and nobody is behind it.
func TestACallIsPushedToAPhoneWhoseSocketIsStillOpen(t *testing.T) {
	pgURL, redisURL := os.Getenv("TEST_POSTGRES_URL"), os.Getenv("TEST_REDIS_URL")
	if pgURL == "" || redisURL == "" {
		t.Skip("TEST_POSTGRES_URL and TEST_REDIS_URL not set")
	}
	ctx := context.Background()
	pool, err := postgres.Open(ctx, pgURL)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	opt, err := redis.ParseURL(redisURL)
	if err != nil {
		t.Fatal(err)
	}
	rdb := redis.NewClient(opt)
	t.Cleanup(func() { _ = rdb.Close() })

	mk := func() uuid.UUID {
		var id uuid.UUID
		if err := pool.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, 'Test') RETURNING id`, "ring_"+uuid.NewString()[:8]).Scan(&id); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
		return id
	}
	caller, callee := mk(), mk()
	repo := notifications.NewRepository(pool)
	if _, err := repo.UpsertDevice(ctx, callee, uuid.New(), notifications.PlatformIOS, "ExponentPushToken["+uuid.NewString()+"]", "pt"); err != nil {
		t.Fatal(err)
	}

	hub := realtime.NewHub()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { hub.ServeWS(w, r, callee, uuid.New()) }))
	t.Cleanup(srv.Close)
	conn, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(srv.URL, "http"), nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })
	for i := 0; i < 100 && !hub.Online(callee); i++ {
		time.Sleep(10 * time.Millisecond)
	}
	if !hub.Online(callee) {
		t.Fatal("the socket is not open")
	}

	// What is queued for this person, oldest first.
	const queue = "q:push.send"
	jobs := func() (out []notifications.PushJob) {
		t.Helper()
		for {
			raw, err := rdb.RPop(ctx, queue).Result()
			if err != nil {
				return out
			}
			var j notifications.PushJob
			if err := json.Unmarshal([]byte(raw), &j); err != nil {
				t.Fatal(err)
			}
			if j.UserID == callee.String() {
				out = append(out, j)
			}
		}
	}
	jobs()

	ringer := callRinger{repo: messages.NewRepository(pool, ""), hub: hub, push: notifications.NewService(repo, rdb)}
	chat := uuid.New()
	ringer.RingUsers(ctx, chat, caller, []uuid.UUID{callee}, "Ana", "video")

	got := jobs()
	if len(got) != 1 || got[0].NativeOnly || got[0].Data["type"] != "call.incoming" {
		t.Fatalf("queued = %+v, want one call for every device, iPhones too", got)
	}
	if got[0].Body != "Videochamada a tocar" || got[0].Data[notifications.CollapseKey] != "call-"+chat.String() {
		t.Fatalf("the banner = %+v", got[0])
	}
	_ = conn.SetReadDeadline(time.Now().Add(3 * time.Second))
	var ev struct {
		Type    string            `json:"type"`
		Payload map[string]string `json:"payload"`
	}
	if err := conn.ReadJSON(&ev); err != nil {
		t.Fatal(err)
	}
	// The app drops a ring that does not say who calls, and keeps quiet for one
	// that says CallKit is ringing.
	if ev.Type != "call.incoming" || ev.Payload["caller_id"] != caller.String() || ev.Payload["voip"] != "" {
		t.Fatalf("over the socket = %+v", ev)
	}

	// The caller gives up: a phone asleep behind that socket has to stop too.
	ringer.Stopped(ctx, chat, []uuid.UUID{callee})
	if got = jobs(); len(got) != 1 || !got[0].NativeOnly || got[0].Data["type"] != "call.ended" {
		t.Fatalf("queued at the end = %+v", got)
	}
}
