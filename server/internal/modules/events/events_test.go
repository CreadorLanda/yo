package events

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/eventtime"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

type recorder struct {
	mu    sync.Mutex
	items []activityfeed.Item
}

func (r *recorder) Record(_ context.Context, items ...activityfeed.Item) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.items = append(r.items, items...)
}

func (r *recorder) forChat(chat uuid.UUID) []activityfeed.Item {
	r.mu.Lock()
	defer r.mu.Unlock()
	var out []activityfeed.Item
	for _, it := range r.items {
		if *it.ChatID == chat {
			out = append(out, it)
		}
	}
	return out
}

type speaks string

func (s speaks) UserLocale(context.Context, uuid.UUID) string { return string(s) }

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestALinkNeedsItsSignature(t *testing.T) {
	s := NewService(nil, nil, speaks("en"), []byte("secret"))
	id := uuid.New()
	tok := s.token(id)
	if got, ok := s.readToken(tok); !ok || got != id {
		t.Fatalf("own link refused: %v %v", got, ok)
	}
	forged := NewService(nil, nil, speaks("en"), []byte("another")).token(id)
	for name, bad := range map[string]string{
		"signed by another": forged, "id alone": id.String(), "empty": "", "cut short": tok[:len(tok)-4], "not base64": "%%%",
	} {
		if _, ok := s.readToken(bad); ok {
			t.Errorf("%s: accepted", name)
		}
	}
}

func TestWhatIsSaidIsStillTrue(t *testing.T) {
	half := 30
	s := eventtime.Schedule{StartsAt: at("2027-01-01T09:00:00Z"), ReminderMinutes: &half}
	fire := at("2027-01-01T08:30:00Z")
	for _, c := range []struct {
		now     string
		say     bool
		kind    eventtime.Fire
		minutes int
	}{
		{"2027-01-01T08:30:05Z", true, eventtime.FireReminder, 30},
		{"2027-01-01T08:50:00Z", true, eventtime.FireReminder, 10},
		// The server was down: the reminder became the start, or nothing.
		{"2027-01-01T09:02:00Z", true, eventtime.FireStart, 0},
		{"2027-01-01T11:00:00Z", false, eventtime.FireStart, 0},
	} {
		d := due{kind: eventtime.FireReminder}
		if say := d.settle(fire, s, at(c.now)); say != c.say || d.kind != c.kind || d.minutes != c.minutes {
			t.Errorf("at %s: %v %s %d", c.now, say, d.kind, d.minutes)
		}
	}
}

func TestPushSaysWhenInTheirLanguage(t *testing.T) {
	for _, c := range []struct {
		locale string
		d      due
		want   string
	}{
		{"pt-PT", due{kind: eventtime.FireReminder, minutes: 30}, "Um evento começa daqui a 30 min"},
		{"pt", due{kind: eventtime.FireReminder, minutes: 1440}, "Um evento começa daqui a 1 dia"},
		{"en", due{kind: eventtime.FireReminder, minutes: 2880}, "An event starts in 2 days"},
		{"", due{kind: eventtime.FireReminder, minutes: 90}, "An event starts in 1 h 30 min"},
		{"pt", due{kind: eventtime.FireStart}, "Um evento está a começar agora"},
	} {
		if got := pushBody(c.locale, c.d); got != c.want {
			t.Errorf("%q, want %q", got, c.want)
		}
	}
}

func TestCalendarFile(t *testing.T) {
	now := at("2027-03-20T12:00:00Z")
	chat := uuid.New()
	out := calendar([]entry{{
		messageID: 7, chatID: chat, updatedAt: now, maybe: true,
		schedule: eventtime.Schedule{
			StartsAt: at("2027-03-23T18:00:00Z"), EndsAt: at("2027-03-23T19:00:00Z"),
			TimeZone: "Europe/Lisbon", Repeat: eventtime.Weekly,
		},
	}}, now, true)
	for _, want := range []string{
		"BEGIN:VCALENDAR\r\n", "DTSTART:20270323T180000Z\r\n",
		// The clocks went forward in between.
		"DTSTART:20270330T170000Z\r\n", "DTEND:20270330T180000Z\r\n",
		"SUMMARY:Evento no ZwoSocial (talvez)\r\n", "STATUS:TENTATIVE\r\n", "END:VCALENDAR\r\n",
	} {
		if !strings.Contains(out, want) {
			t.Errorf("missing %q", want)
		}
	}
	if n := strings.Count(out, "BEGIN:VEVENT"); n < 50 || n > 54 {
		t.Errorf("%d weeks in a year", n)
	}
	for _, l := range strings.Split(out, "\r\n") {
		if len(l) > 75 {
			t.Errorf("line of %d bytes: %s", len(l), l)
		}
	}
	if unfolded := strings.ReplaceAll(out, "\r\n ", ""); !strings.Contains(unfolded, "URL:zwosocial://chat/"+chat.String()+"?message=7\r\n") {
		t.Error("no way back to the event")
	}
}

// ── With a database ─────────────────────────────────────────────────────────

func testDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

type world struct {
	t    *testing.T
	db   *pgxpool.Pool
	chat uuid.UUID
	msg  int64
}

func (w world) exec(q string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(context.Background(), q, args...); err != nil {
		w.t.Fatal(err)
	}
}

func (w world) person(answer string) uuid.UUID {
	w.t.Helper()
	var id uuid.UUID
	if err := w.db.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, "ev_"+uuid.NewString()[:8]).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	w.exec(`INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, w.chat, id)
	if answer != "" {
		w.exec(`INSERT INTO message_event_rsvps (message_id, user_id, answer) VALUES ($1, $2, $3)`, w.msg, id, answer)
	}
	return id
}

// newWorld is a group with one event, whose next thing to say is at fireAt.
func newWorld(t *testing.T, repeat string, starts, fireAt time.Time, kind string, reminder *int) world {
	t.Helper()
	w := world{t: t, db: testDB(t)}
	ctx := context.Background()
	if err := w.db.QueryRow(ctx, `INSERT INTO chats (type, title, status) VALUES ('group', 'Família', 'active') RETURNING id`).Scan(&w.chat); err != nil {
		t.Fatal(err)
	}
	if err := w.db.QueryRow(ctx, `INSERT INTO messages (chat_id, content, message_type) VALUES ($1, 'x', 'event') RETURNING id`, w.chat).Scan(&w.msg); err != nil {
		t.Fatal(err)
	}
	w.exec(`INSERT INTO message_events (message_id, starts_at, ends_at, time_zone, repeat, reminder_minutes, fire_at, fire_kind)
		VALUES ($1, $2, $3, 'Africa/Luanda', $4, $5, $6, $7)`, w.msg, starts, starts.Add(time.Hour), repeat, reminder, fireAt, kind)
	return w
}

func (w world) next() (at *time.Time, kind *string) {
	w.t.Helper()
	if err := w.db.QueryRow(context.Background(), `SELECT fire_at, fire_kind FROM message_events WHERE message_id = $1`, w.msg).Scan(&at, &kind); err != nil {
		w.t.Fatal(err)
	}
	return at, kind
}

func TestReminderThenStartThenNextWeek(t *testing.T) {
	now := time.Now().UTC().Truncate(time.Second)
	half := 30
	starts := now.Add(30*time.Minute - 5*time.Second)
	w := newWorld(t, "weekly", starts, now.Add(-5*time.Second), "reminder", &half)
	going, maybe := w.person("going"), w.person("maybe")
	w.person("no")
	w.person("")
	left := w.person("going")
	w.exec(`DELETE FROM chat_participants WHERE chat_id = $1 AND user_id = $2`, w.chat, left)

	rec := &recorder{}
	s := NewService(NewRepository(w.db), rec, speaks("pt"), []byte("k"))
	ctx := context.Background()
	if _, err := s.Tell(ctx); err != nil {
		t.Fatal(err)
	}
	got := rec.forChat(w.chat)
	if len(got) != 2 {
		t.Fatalf("told %d people, want the one going and the maybe", len(got))
	}
	for _, it := range got {
		if it.UserID != going && it.UserID != maybe {
			t.Errorf("told someone who is not going")
		}
		if it.Kind != activityfeed.EventReminder || it.Push.Title != "Família" || it.Push.Body != "Um evento começa daqui a 30 min" {
			t.Errorf("%s %+v", it.Kind, it.Push)
		}
		if _, isMessage := it.Push.Data["message_id"]; isMessage {
			t.Error("the app would take it for a message")
		}
	}
	if at, kind := w.next(); at == nil || !at.Equal(starts) || *kind != "start" {
		t.Fatalf("next = %v %v, want the start", at, kind)
	}

	// Said once.
	if _, err := s.Tell(ctx); err != nil {
		t.Fatal(err)
	}
	if n := len(rec.forChat(w.chat)); n != 2 {
		t.Fatalf("told again: %d", n)
	}

	// It starts.
	w.exec(`UPDATE message_events SET starts_at = $2, ends_at = $3, fire_at = $2 WHERE message_id = $1`,
		w.msg, now.Add(-time.Second), now.Add(time.Hour))
	if _, err := s.Tell(ctx); err != nil {
		t.Fatal(err)
	}
	got = rec.forChat(w.chat)
	if len(got) != 4 || got[3].Kind != activityfeed.EventStarting {
		t.Fatalf("start not told: %d", len(got))
	}
	if at, kind := w.next(); at == nil || *kind != "reminder" || !at.Equal(now.Add(-time.Second+7*24*time.Hour-30*time.Minute)) {
		t.Fatalf("next week = %v %v", at, kind)
	}
}

func TestADeletedEventSaysNothing(t *testing.T) {
	now := time.Now().UTC()
	w := newWorld(t, "daily", now.Add(-time.Second), now.Add(-time.Second), "start", nil)
	w.person("going")
	w.exec(`UPDATE messages SET deleted_at = NOW() WHERE id = $1`, w.msg)
	rec := &recorder{}
	if _, err := NewService(NewRepository(w.db), rec, speaks("en"), []byte("k")).Tell(context.Background()); err != nil {
		t.Fatal(err)
	}
	if n := len(rec.forChat(w.chat)); n != 0 {
		t.Fatalf("told %d people", n)
	}
	if at, _ := w.next(); at != nil {
		t.Fatalf("still waiting for %v", at)
	}
}

func TestTheLinkServesMyEventsUntilItEnds(t *testing.T) {
	now := time.Now().UTC().Truncate(time.Second)
	w := newWorld(t, "none", now.Add(time.Hour), now.Add(time.Hour), "start", nil)
	me, other := w.person("going"), w.person("no")
	s := NewService(NewRepository(w.db), &recorder{}, speaks("en"), []byte("k"))
	ctx := context.Background()

	gin.SetMode(gin.TestMode)
	r := gin.New()
	RegisterPublic(r.Group("/api"), func(*gin.Context) {}, NewController(s))
	get := func(path string) *httptest.ResponseRecorder {
		rr := httptest.NewRecorder()
		r.ServeHTTP(rr, httptest.NewRequest(http.MethodGet, path, nil))
		return rr
	}

	if f, err := s.Feed(ctx, me); err != nil || f != nil {
		t.Fatalf("a link nobody asked for: %v %v", f, err)
	}
	first, err := s.NewFeed(ctx, me)
	if err != nil {
		t.Fatal(err)
	}
	if again, _ := s.Feed(ctx, me); again == nil || again.Path != first.Path {
		t.Fatalf("the same link cannot be shown again: %+v", again)
	}
	rr := get(first.Path)
	if rr.Code != 200 || !strings.HasPrefix(rr.Header().Get("Content-Type"), "text/calendar") ||
		strings.Count(rr.Body.String(), "BEGIN:VEVENT") != 1 {
		t.Fatalf("%d %s", rr.Code, rr.Body)
	}
	if strings.Contains(rr.Body.String(), "Família") {
		t.Error("the group's name went out with the calendar")
	}

	theirs, _ := s.NewFeed(ctx, other)
	if body := get(theirs.Path).Body.String(); strings.Contains(body, "BEGIN:VEVENT") {
		t.Error("an event they said no to is in their calendar")
	}

	second, _ := s.NewFeed(ctx, me)
	if get(first.Path).Code != 404 || get(second.Path).Code != 200 {
		t.Error("a new link must end the old one")
	}
	if err := s.EndFeed(ctx, me); err != nil {
		t.Fatal(err)
	}
	if get(second.Path).Code != 404 {
		t.Error("an ended link still works")
	}
}
