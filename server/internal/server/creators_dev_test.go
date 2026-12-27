package server

import (
	"bufio"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

type event struct {
	id, name string
	data     map[string]any
}

// follow is a computer that listens to a session. It ends with the test, or with it.
func (m maker) follow(session string, headers ...string) <-chan event {
	m.w.t.Helper()
	req, err := http.NewRequestWithContext(m.w.t.Context(), "GET", m.w.url+"/api/creators/dev/"+session+"/events", nil)
	if err != nil {
		m.w.t.Fatal(err)
	}
	req.Header.Set("Authorization", m.token)
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	res, err := (&http.Client{Transport: &http.Transport{}}).Do(req)
	if err != nil {
		m.w.t.Fatal(err)
	}
	if res.StatusCode != 200 || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/event-stream") {
		m.w.t.Fatalf("the events of a session = %d %s", res.StatusCode, res.Header.Get("Content-Type"))
	}
	out := make(chan event, 1000)
	go func() {
		defer close(out)
		defer res.Body.Close() //nolint:errcheck
		var e event
		lines := bufio.NewScanner(res.Body)
		lines.Buffer(nil, 1<<20)
		for lines.Scan() {
			name, value, _ := strings.Cut(lines.Text(), ": ")
			switch name {
			case "id":
				e.id = value
			case "event":
				e.name = value
			case "data":
				_ = json.Unmarshal([]byte(value), &e.data)
				out <- e
				e = event{}
			}
		}
	}()
	return out
}

func (w *world) next(events <-chan event, name string) event {
	w.t.Helper()
	late := time.After(5 * time.Second)
	for {
		select {
		case e, ok := <-events:
			if !ok {
				w.t.Fatalf("it ended before %s", name)
			}
			if e.name == name {
				return e
			}
		case <-late:
			w.t.Fatalf("no %s came", name)
		}
	}
}

type turn struct {
	Kind, Name, URL, Seal, Signature string
	Turn                             int
	Manifest                         *creations.Manifest
	Findings                         []creations.Finding
}

func TestTryingItOnOnesOwnPhone(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.maker("Bento")
	var s struct {
		Session, Link string
		ExpiresAt     time.Time `json:"expires_at"`
	}
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "virus", "name": "x"}).says(400, "invalid_request")
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "game", "name": ""}).says(400, "invalid_request")
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "game", "name": "A minha corrida"}).is(201).into(&s)
	if s.Link != "https://zwosocial.com/z/dev/"+s.Session || time.Until(s.ExpiresAt) > 24*time.Hour || time.Until(s.ExpiresAt) < 23*time.Hour {
		t.Fatalf("a session = %+v", s)
	}
	at := "/api/creators/dev/" + s.Session

	var now turn
	ana.person.call("GET", at, nil).is(200).into(&now)
	if now.Turn != 0 || now.Seal != "" || now.Kind != "game" || now.Name != "A minha corrida" {
		t.Fatalf("before anything = %+v", now)
	}
	hears := ana.follow(s.Session)
	w.next(hears, "seen")
	phone := ana.person.listen()

	// Each save is one more turn, and the phone hears of it.
	id := newID("corrida")
	send := func(p packed) answer {
		b := ana.begin("dev", p, map[string]any{"session": s.Session})
		ana.put(b, p)
		return ana.finish(b)
	}
	first := aGame(id, "0.0.1", map[string]any{"network": []string{"api.exemplo.ao"}, "permissions": []string{"network"}, "leaderboards": []any{}})
	send(first).is(200)
	var told map[string]any
	_ = json.Unmarshal(phone.hears("creators.dev").Payload, &told)
	if told["session"] != s.Session || told["turn"] != 1.0 {
		t.Fatalf("the phone heard %v", told)
	}
	if e := w.next(hears, "turn"); e.data["turn"] != 1.0 {
		t.Fatalf("the computer heard %v", e)
	}
	ana.person.call("GET", at, nil).is(200).into(&now)
	seal, err := creations.OpenSeal(now.Seal, now.Signature, []string{creations.KeyFrom(w.cfg.JWT.Secret).Public()})
	if err != nil || seal.Channel != creations.Dev || seal.ExpiresAt == nil || now.Turn != 1 || now.Manifest.ID != id {
		t.Fatalf("the first turn = %+v, %v", now, err)
	}
	if page := w.get(now.URL + "index.html").is(200); !strings.Contains(string(page.Raw), "securitypolicyviolation") || !strings.Contains(page.Header.Get("Content-Security-Policy"), "https://api.exemplo.ao") {
		t.Fatal("the page of a session has no probe, or not its site")
	}
	old := now.URL
	send(aGame(id, "0.0.1", nil).with("js/game.js", "// again")).is(200)
	w.get(old + "index.html").is(200) // the phone may be in the middle of opening it
	send(aGame(id, "0.0.1", nil).with("js/game.js", "// and again")).is(200)
	ana.person.call("GET", at, nil).is(200).into(&now)
	if now.Turn != 3 {
		t.Fatalf("after three = %d", now.Turn)
	}
	if n := w.one(`SELECT COUNT(*) FROM creation_versions WHERE session_id = $1`, s.Session); n != 2 {
		t.Fatalf("%d turns are kept", n)
	}

	// What does not pass is not a turn, and says why.
	var refused sent
	send(first.with("js/game.js", "import('https://evil.example/x.js')")).says(422, "refused").into(&refused)
	words(t, refused.Findings, "code.remote")
	// Trying it makes nothing anybody's, and what is somebody else's is not tried here.
	if n := w.one(`SELECT COUNT(*) FROM creations WHERE id = $1`, id); n != 0 {
		t.Fatal("trying it took the id")
	}
	theirs := newID("deles")
	bento.send("beta", aGame(theirs, "1.0.0", nil))
	send(aGame(theirs, "9.0.0", nil)).says(409, "id_taken")
	send(aMod(newID("mod"), "1.0.0", nil)).says(422, "refused")

	// Nobody else is let in: not another creator, not the team, not somebody with the link.
	for name, p := range map[string]person{"another creator": bento.person, "the team": w.member("owner"), "somebody": w.person("Zuri", "ios")} {
		p.call("GET", at, nil).says(404, "not_found")
		p.call("POST", at+"/log", map[string]any{"lines": []any{}}).says(404, "not_found")
		if a := p.call("DELETE", at, nil); a.Status != 404 && a.Status != 403 {
			t.Errorf("%s closes it: %d", name, a.Status)
		}
		if a := p.call("GET", at+"/events", nil); a.Status != 404 && a.Status != 403 {
			t.Errorf("%s listens to it: %d", name, a.Status)
		}
	}
	bento.cli("GET", at+"/events", nil).says(404, "not_found")
	bento.cli("DELETE", at, nil).says(404, "not_found")
	bento.cli("POST", "/api/creators/uploads", map[string]any{"channel": "dev", "session": s.Session, "files": first.list()}).says(404, "not_found")

	var open struct {
		Items []struct {
			Session, Kind, Name string
			Turn                int
		}
	}
	ana.person.call("GET", "/api/creators/dev", nil).is(200).into(&open)
	if len(open.Items) != 1 || open.Items[0].Session != s.Session || open.Items[0].Turn != 3 {
		t.Fatalf("the open ones = %+v", open)
	}

	// Closed, everything of it is gone.
	ana.cli("DELETE", at, nil).is(204)
	w.next(hears, "closed")
	for i := 0; !strings.Contains(string(phone.hears("creators.dev").Payload), `"closed":true`); i++ {
		if i > 3 {
			t.Fatal("the phone did not hear that it is closed")
		}
	}
	w.get(now.URL + "index.html").is(404)
	ana.person.call("GET", at, nil).says(404, "not_found")
	ana.cli("DELETE", at, nil).says(404, "not_found")
}

func TestWhatAPhoneSaysToTheComputer(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	var s struct{ Session string }
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "mod", "name": "x"}).is(201).into(&s)
	at := "/api/creators/dev/" + s.Session
	hears := ana.follow(s.Session)
	say := func(lines ...any) answer { return ana.person.call("POST", at+"/log", map[string]any{"lines": lines}) }

	say(
		map[string]any{"type": "log", "level": "warn", "text": "olá\n\tmundo", "stack": "at x", "at": 12, "more": "dropped"},
		map[string]any{"type": "log", "level": "shout", "text": "\x1b[2J\x1b]0;pwned\x07limpo\u009b31m"},
		map[string]any{"type": "frames", "fps": 59.5, "worst": 33, "long": 2, "memory": 1000},
		map[string]any{"type": "frames", "fps": -5, "worst": 1e300, "long": 99999, "memory": -1},
		"nonsense", 12, nil, map[string]any{"type": "run", "text": "rm -rf"}, map[string]any{"type": "log", "text": strings.Repeat("é", 5000)},
	).is(204)
	e := w.next(hears, "log")
	if e.data["level"] != "warn" || e.data["text"] != "olá\n\tmundo" || e.data["stack"] != "at x" || e.data["at"] != 12.0 || e.data["more"] != nil {
		t.Fatalf("a line = %v", e.data)
	}
	// A terminal shows it: nothing in it moves a cursor, or changes the title of a window.
	if e = w.next(hears, "log"); e.data["level"] != "log" || e.data["text"] != "[2J]0;pwnedlimpo31m" {
		t.Fatalf("a line with orders for a terminal = %q", e.data["text"])
	}
	if e = w.next(hears, "log"); e.data["fps"] != 59.5 || e.data["worst"] != 33.0 || e.data["long"] != 2.0 || e.data["memory"] != 1000.0 {
		t.Fatalf("frames = %v", e.data)
	}
	if e = w.next(hears, "log"); e.data["fps"] != nil || e.data["worst"] != 1e6 || e.data["long"] != 1000.0 || e.data["memory"] != nil {
		t.Fatalf("frames that cannot be = %v", e.data)
	}
	if e = w.next(hears, "log"); len([]rune(e.data["text"].(string))) != 4097 {
		t.Fatalf("a long line has %d letters", len([]rune(e.data["text"].(string))))
	}
	many := make([]any, 201)
	say(many...).says(413, "too_big")
	say(map[string]any{"type": "log", "text": strings.Repeat("a", 65<<10)}).says(413, "too_big")

	// Whoever lost the line hears what they missed, once.
	last := e.id
	say(map[string]any{"type": "log", "text": "um"}, map[string]any{"type": "log", "text": "dois"}).is(204)
	again := ana.follow(s.Session, "Last-Event-ID", last)
	if e = w.next(again, "log"); e.data["text"] != "um" {
		t.Fatalf("after coming back = %v", e.data)
	}
	if e = w.next(again, "log"); e.data["text"] != "dois" {
		t.Fatalf("after coming back = %v", e.data)
	}
	for range 6 {
		ana.follow(s.Session)
	}
	if a := ana.cli("GET", at+"/events", nil); a.Status != 409 {
		t.Fatalf("a ninth that listens = %d", a.Status)
	}
	// It is written nowhere.
	if n := w.one(`SELECT COUNT(*) FROM creation_errors e JOIN creation_versions v ON v.build = e.build WHERE v.session_id = $1`, s.Session); n != 0 {
		t.Fatal("what a phone says is kept")
	}
}

func TestThreeSessionsAtMost(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	var all []string
	for range 4 {
		var s struct{ Session string }
		ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "mod", "name": "x"}).is(201).into(&s)
		all = append(all, s.Session)
	}
	ana.person.call("GET", "/api/creators/dev/"+all[0], nil).says(404, "not_found")
	for _, s := range all[1:] {
		ana.person.call("GET", "/api/creators/dev/"+s, nil).is(200)
	}
	// A day, and it is over.
	w.exec(`UPDATE creation_sessions SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`, all[1])
	ana.person.call("GET", "/api/creators/dev/"+all[1], nil).says(404, "not_found")
	ana.cli("GET", "/api/creators/dev/"+uuid.NewString()+"/events", nil).says(404, "not_found")
}
