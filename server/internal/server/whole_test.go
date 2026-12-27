package server

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

// world is the whole server as it runs, on a real Postgres and a real Redis, and
// the people in it.
type world struct {
	t    *testing.T
	url  string
	pool *pgxpool.Pool
	srv  *Server
	cfg  config.Config
}

func whole(t *testing.T, change ...func(*config.Config)) *world {
	t.Helper()
	pg, rd := os.Getenv("TEST_POSTGRES_URL"), os.Getenv("TEST_REDIS_URL")
	if pg == "" || rd == "" {
		t.Skip("TEST_POSTGRES_URL or TEST_REDIS_URL not set — skipping integration test (see make docker-up-local)")
	}
	cfg := config.Config{
		Env: "dev", Postgres: config.PostgresConfig{URL: pg}, Redis: config.RedisConfig{URL: rd},
		JWT:    config.JWTConfig{Secret: "a secret for the tests of the whole server", AccessTokenTTL: time.Hour, RefreshTokenTTL: time.Hour},
		Crypto: config.CryptoConfig{MessageKey: strings.Repeat("0", 64)},
		Media:  config.MediaConfig{Dir: t.TempDir(), MaxUploadBytes: 1 << 20, MaxVideoBytes: 1 << 20, TTL: time.Hour, SweepEvery: time.Hour},
		HTTP:   config.HTTPConfig{TrustedProxies: []string{"127.0.0.1"}},
		Creations: config.CreationsConfig{
			Dir: t.TempDir(), Open: true, CreatorsOpen: true, TestingOn: []string{"android", "ios", "web", "desktop"}, MaxBytes: 1 << 30, Links: "https://zwosocial.com",
		},
	}
	for _, f := range change {
		f(&cfg)
	}
	srv, err := New(cfg)
	if err != nil {
		t.Fatal(err)
	}
	web := httptest.NewServer(srv.Handler())
	t.Cleanup(func() { web.Close(); srv.Close() })
	return &world{t: t, url: web.URL, pool: srv.pg, srv: srv, cfg: cfg}
}

func (w *world) exec(q string, args ...any) {
	w.t.Helper()
	if _, err := w.pool.Exec(context.Background(), q, args...); err != nil {
		w.t.Fatalf("%s: %v", q, err)
	}
}

func (w *world) one(q string, args ...any) (n int64) {
	w.t.Helper()
	if err := w.pool.QueryRow(context.Background(), q, args...).Scan(&n); err != nil {
		w.t.Fatalf("%s: %v", q, err)
	}
	return n
}

// person is somebody with an account, on one phone.
type person struct {
	w      *world
	id     uuid.UUID
	device uuid.UUID
	name   string
	// auth is what goes in the header of the same name.
	auth string
}

func (w *world) person(name, platform string) person {
	w.t.Helper()
	ctx := context.Background()
	p := person{w: w, name: strings.ToLower(name) + "_" + uuid.NewString()[:8]}
	if err := w.pool.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, $2) RETURNING id`, p.name, name).Scan(&p.id); err != nil {
		w.t.Fatal(err)
	}
	w.t.Cleanup(func() { _, _ = w.pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, p.id) })
	return p.on(platform)
}

// on is the same person on one more phone.
func (p person) on(platform string) person {
	p.w.t.Helper()
	ctx := context.Background()
	if err := p.w.pool.QueryRow(ctx, `INSERT INTO devices (user_id, name, platform, signal_identity) VALUES ($1, 'phone', $2, '\x00') RETURNING id`, p.id, platform).Scan(&p.device); err != nil {
		p.w.t.Fatal(err)
	}
	p.w.exec(`INSERT INTO sessions (user_id, device_id, token_hash, refresh_hash, expires_at, family_id)
		VALUES ($1, $2, gen_random_bytes(32), gen_random_bytes(32), NOW() + INTERVAL '1 hour', gen_random_uuid())`, p.id, p.device)
	token, err := tokens.Sign([]byte(p.w.cfg.JWT.Secret), tokens.Claims{UserID: p.id, DeviceID: p.device, Type: tokens.TypeAccess, IssuedAt: time.Now(), Expires: time.Now().Add(time.Hour)})
	if err != nil {
		p.w.t.Fatal(err)
	}
	p.auth = "Bearer " + token
	return p
}

// answer is what came back.
type answer struct {
	t      *testing.T
	what   string
	Status int
	Header http.Header
	Raw    []byte
}

// is fails the test when the status is another one.
func (a answer) is(status int) answer {
	a.t.Helper()
	if a.Status != status {
		a.t.Fatalf("%s = %d %s, want %d", a.what, a.Status, clip(a.Raw), status)
	}
	return a
}

// says is for an error: its status and its word.
func (a answer) says(status int, word string) answer {
	a.t.Helper()
	var body struct {
		Error string `json:"error"`
	}
	_ = json.Unmarshal(a.Raw, &body)
	if a.Status != status || body.Error != word {
		a.t.Fatalf("%s = %d %s, want %d %s", a.what, a.Status, clip(a.Raw), status, word)
	}
	return a
}

func (a answer) into(v any) {
	a.t.Helper()
	if err := json.Unmarshal(a.Raw, v); err != nil {
		a.t.Fatalf("%s: %v in %s", a.what, err, clip(a.Raw))
	}
}

func clip(b []byte) string { return string(b[:min(len(b), 600)]) }

// call asks the server for something. A body that is not bytes goes as JSON.
func (w *world) call(auth, method, path string, body any, headers ...string) answer {
	w.t.Helper()
	var from io.Reader
	kind := "application/json"
	switch b := body.(type) {
	case nil:
	case []byte:
		from, kind = bytes.NewReader(b), "application/octet-stream"
	case string:
		from = strings.NewReader(b)
	default:
		text, err := json.Marshal(b)
		if err != nil {
			w.t.Fatal(err)
		}
		from = bytes.NewReader(text)
	}
	req, err := http.NewRequest(method, w.url+path, from)
	if err != nil {
		w.t.Fatal(err)
	}
	if body != nil {
		req.Header.Set("Content-Type", kind)
	}
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	// As it is on the wire: what is compressed stays so.
	client := &http.Client{Transport: &http.Transport{DisableCompression: true, DisableKeepAlives: true, ExpectContinueTimeout: time.Second}}
	res, err := client.Do(req)
	// A server that says no before it read everything closes the line, and now and then the answer is lost with it.
	for i := 0; i < 5 && (errors.Is(err, syscall.ECONNRESET) || errors.Is(err, syscall.EPIPE)) && req.GetBody != nil; i++ {
		if req.Body, err = req.GetBody(); err == nil {
			res, err = client.Do(req)
		}
	}
	if err != nil {
		w.t.Fatalf("%s %s: %v", method, path, err)
	}
	defer res.Body.Close() //nolint:errcheck
	raw, err := io.ReadAll(res.Body)
	if err != nil {
		w.t.Fatalf("%s %s: %v", method, path, err)
	}
	return answer{t: w.t, what: method + " " + path, Status: res.StatusCode, Header: res.Header, Raw: raw}
}

func (p person) call(method, path string, body any, headers ...string) answer {
	p.w.t.Helper()
	return p.w.call(p.auth, method, path, body, headers...)
}

// heard is something that came by the socket.
type heard struct {
	Type    string          `json:"type"`
	ChatID  string          `json:"chat_id"`
	Payload json.RawMessage `json:"payload"`
}

// ear is an open app.
type ear struct {
	t      *testing.T
	frames chan heard
}

func (p person) listen() ear {
	p.w.t.Helper()
	conn, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(p.w.url, "http")+"/api/ws", http.Header{"Authorization": {p.auth}})
	if err != nil {
		p.w.t.Fatal(err)
	}
	e := ear{p.w.t, make(chan heard, 100)}
	go func() {
		defer close(e.frames)
		for {
			var f heard
			if conn.ReadJSON(&f) != nil {
				return
			}
			e.frames <- f
		}
	}()
	p.w.t.Cleanup(func() { _ = conn.Close() })
	return e
}

// hears waits for a frame of this type, and leaves out the ones before it.
func (e ear) hears(typ string) heard {
	e.t.Helper()
	late := time.After(5 * time.Second)
	for {
		select {
		case f, ok := <-e.frames:
			if !ok {
				e.t.Fatalf("the socket closed before %s", typ)
			}
			if f.Type == typ {
				return f
			}
		case <-late:
			e.t.Fatalf("no %s came", typ)
		}
	}
}

// hearsNo says that nothing of this type comes in a moment.
func (e ear) hearsNo(typ string) {
	e.t.Helper()
	late := time.After(300 * time.Millisecond)
	for {
		select {
		case f := <-e.frames:
			if f.Type == typ {
				e.t.Fatalf("a %s came: %s", typ, f.Payload)
			}
		case <-late:
			return
		}
	}
}

// chat puts people together. The first one is the admin of a group.
func (w *world) chat(kind string, people ...person) uuid.UUID {
	w.t.Helper()
	var id uuid.UUID
	ctx := context.Background()
	if err := w.pool.QueryRow(ctx, `INSERT INTO chats (type, title, created_by, status) VALUES ($1, 'x', $2, 'active') RETURNING id`, kind, people[0].id).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	for i, p := range people {
		role := "member"
		if i == 0 {
			role = "admin"
		}
		w.exec(`INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, $3)`, id, p.id, role)
	}
	w.t.Cleanup(func() { _, _ = w.pool.Exec(ctx, `DELETE FROM chats WHERE id = $1`, id) })
	return id
}
