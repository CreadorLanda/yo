package server

import (
	"encoding/json"
	"fmt"
	"io"
	"maps"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Whatever somebody writes in an address, in what comes after it or in a body, the
// answer says what is wrong with it. One that is an error of ours says that
// something was not read with care, so there is none.
func TestNothingThatComesIsAnErrorOfOurs(t *testing.T) {
	w := whole(t)
	ana, zuri := w.maker("Ana"), w.person("Zuri", "android")
	w.exec(`UPDATE users SET staff_role = 'owner' WHERE id = $1`, ana.id)
	id := newID("corrida")
	build := ana.published(ana.person, aGame(id, "1.0.0", nil)).Version.Build.String()
	test := ana.send("beta", aGame(id, "1.1.0", nil))
	code := ana.link(id, nil).Code
	ana.person.call("POST", "/api/testing/invites/"+code, nil).is(204)
	upload := ana.begin("beta", aGame(id, "1.2.0", nil), nil)
	var dev struct{ Session string }
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "game", "name": "x"}).is(201).into(&dev)

	ours, params := regexp.MustCompile(`^/(g|m|z|api/(creations|creators|testing|admin/creations|admin/creators))(/|$)`), regexp.MustCompile(`[:*][a-z_0-9]+`)
	routes := slices.DeleteFunc(w.srv.router.(*gin.Engine).Routes(), func(r gin.RouteInfo) bool { return !ours.MatchString(r.Path) })
	// The team last, because it can switch off what the others are asked about.
	slices.SortStableFunc(routes, func(a, b gin.RouteInfo) int {
		return strings.Compare(fmt.Sprint(strings.HasPrefix(a.Path, "/api/admin")), fmt.Sprint(strings.HasPrefix(b.Path, "/api/admin")))
	})
	asked := 0
	ask := func(what, method, path string, body any) {
		t.Helper()
		asked++
		if a := w.call(ana.auth, method, path, body, "X-Forwarded-For", anAddress()); a.Status >= 500 {
			t.Errorf("%s %s with %s = %d %s", method, path, what, a.Status, a.Raw)
		}
	}
	// filled is the address of something that is there.
	filled := func(path string) string {
		for _, p := range [][2]string{
			{"/uploads/:id", "/uploads/" + upload.ID.String()}, {"/computers/:id", "/computers/" + uuid.NewString()}, {"/admin/creators/:id", "/admin/creators/" + uuid.NewString()},
			{"/guests/:id", "/guests/" + uuid.NewString()}, {"/reports/:id", "/reports/" + uuid.NewString()}, {"/testing/:id", "/testing/" + id},
			{":id", id}, {":build", build}, {":session", dev.Session}, {":handle", ana.handle}, {":user_id", zuri.id.String()}, {":comment", uuid.NewString()}, {":code", code},
			{":hash", test.Version.Hash + "-x"}, {":sha256", upload.Missing[0]}, {"*path", "/index.html"}, {"*file", "/index.html"},
		} {
			path = strings.ReplaceAll(path, p[0], p[1])
		}
		return path
	}

	strange := []string{"\x00", "\xff\xfe", "\u202e", "../../etc/passwd", "' OR 1=1 --", "%", strings.Repeat("a", 3000), "-1", "99999999999999999999", uuid.NewString()}
	for _, r := range routes {
		if strings.Contains(r.Path, ":") {
			for _, s := range strange {
				ask(fmt.Sprintf("%.20q in its place", s), r.Method, params.ReplaceAllString(r.Path, strings.ReplaceAll(url.PathEscape(s), "$", "")), map[string]any{})
			}
		}
	}
	at := "2026-12-25T20:00:00Z_"
	strange = append(strange, at+"x", at+"7", at+uuid.NewString(), "0000-01-01T00:00:00Z_7", "2026-12-25T20:00:00+99:99_7", "MSBhby5leGVtcGxvLmNvcnJpZGE")
	for _, r := range routes {
		if r.Method != "GET" || strings.HasSuffix(r.Path, "/events") {
			continue
		}
		for _, name := range []string{"before", "after", "limit", "offset", "q", "kind", "category", "sort", "state", "days", "build", "board", "scope", "chat_id"} {
			for _, s := range strange {
				ask(fmt.Sprintf("%s=%.40q", name, s), r.Method, filled(r.Path)+"?"+url.Values{name: {s}}.Encode(), nil)
			}
		}
	}

	good := map[string]any{
		"name": "x", "handle": "x-y-z", "about": "x", "site": "", "terms": 1, "avatar_media_id": nil, "allow": true, "secret": "x", "channel": "beta", "notes": "x", "session": nil, "kind": "mod",
		"files": aMod(newID("a"), "1.0.0", nil).list(), "listed": true, "username": zuri.name, "uses": 1, "days": 1, "reason": "spam", "note": "x", "build": test.Version.Build, "text": "x",
		"device": map[string]string{"model": "x", "os": "x", "app": "x"}, "errors": []any{map[string]any{"message": "x", "stack": "x", "count": 1}}, "opened": 1, "seconds": 1, "fps": 30,
		"score": 5, "board": "points", "chat_id": nil, "data": map[string]int{"a": 1}, "turn": 1, "approve": true, "checklist": map[string]bool{"a": true}, "outcome": "nothing", "featured": true,
		"lines": []any{map[string]any{"type": "log", "text": "x"}},
	}
	odd := []any{"\x00", strings.Repeat("é", 3000), -1e300, 1 << 62, map[string]any{"\x00": []any{nil}}, []any{"\x00", -1}, nil}
	for _, r := range routes {
		if r.Method == "GET" || r.Method == "DELETE" {
			continue
		}
		path := filled(r.Path)
		for _, body := range []string{"", "null", "[]", `"x"`, "{", strings.Repeat("[", 5000), `{"name":"\ud800","username":"\udfff"}`} {
			ask(fmt.Sprintf("%.10q", body), r.Method, path, body)
		}
		for _, v := range odd {
			all := map[string]any{}
			for key := range good {
				all[key] = v
			}
			ask(fmt.Sprintf("%.20q everywhere", fmt.Sprint(v)), r.Method, path, all)
		}
		for key := range good {
			for _, v := range odd[:2] {
				one := maps.Clone(good)
				one[key] = v
				ask(fmt.Sprintf("%.20q as %s", v, key), r.Method, path, one)
			}
		}
	}
	if asked < 5000 {
		t.Fatalf("only %d things were asked", asked)
	}
}

// slowly is a block that never ends, until it does.
type slowly struct{ end chan struct{} }

func (s slowly) Read([]byte) (int, error) { <-s.end; return 0, io.ErrUnexpectedEOF }

func TestOneCreatorDoesNotHoldEveryLine(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.maker("Bento")
	p := aGame(newID("corrida"), "1.0.0", nil)
	a, b := ana.begin("beta", p, nil), bento.begin("beta", p, nil)
	hash := a.Missing[0]
	path := func(b begun) string { return "/api/creators/uploads/" + b.ID.String() + "/files/" + hash }
	stop := make(chan struct{})
	// More than there is room for: while they come in, one of the others may be in the place of one of them.
	const slow = 40
	over := make(chan struct{}, slow)
	for range slow {
		req, err := http.NewRequestWithContext(t.Context(), "PUT", w.url+path(a)+"?offset=0", slowly{stop})
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Authorization", ana.token)
		req.Header.Set("Content-Type", "application/octet-stream")
		go func() {
			defer func() { over <- struct{}{} }()
			if res, err := http.DefaultTransport.RoundTrip(req); err == nil {
				res.Body.Close() //nolint:errcheck
			}
		}()
	}
	// Not a place in this file, so that it is answered at once when there is room.
	one := func(m maker, b begun) answer {
		return m.cli("PUT", "/api/creators/uploads/"+b.ID.String()+"/files/"+a.Missing[1]+"?offset=5", []byte("x"))
	}
	var full answer
	for range 250 {
		if full = one(ana, a); full.Status == 429 {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	full.says(429, "rate_limited")
	if full.Header.Get("Retry-After") == "" {
		t.Error("it does not say when to come back")
	}
	one(bento, b).says(409, "offset")
	close(stop)
	for range slow {
		<-over
	}
	for range 250 {
		if full = one(ana, a); full.Status != 429 {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	full.says(409, "offset")
	ana.put(a, p)
	ana.finish(a).is(200)
}

// Somebody who shows their username to nobody they do not know, or who never chose
// one, did not agree to show it by testing something or by playing.
func TestWhoSeesAUsername(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", nil))
	test := ana.send("beta", aGame(id, "1.1.0", nil)).Version.Build.String()
	code := ana.link(id, nil).Code
	shows, hides, friend, never := w.person("Mostra", "ios"), w.person("Esconde", "ios"), w.person("Amiga", "ios"), w.person("Nunca", "ios")
	w.exec(`UPDATE users SET username_public = FALSE WHERE id IN ($1, $2)`, hides.id, friend.id)
	w.chat("direct", ana.person, friend)
	w.exec(`UPDATE users SET username = $2, display_name = '' WHERE id = $1`, never.id, "uAbC-"+uuid.NewString()[:6])
	w.exec(`INSERT INTO play_settings (user_id, ranking) SELECT id, 'everyone' FROM users WHERE id IN ($1, $2, $3, $4)`, shows.id, hides.id, friend.id, never.id)
	want := map[uuid.UUID][2]string{shows.id: {"Mostra", shows.name}, hides.id: {"Esconde", ""}, friend.id: {"Amiga", friend.name}, never.id: {"", ""}}
	for _, p := range []person{shows, hides, friend, never} {
		p.call("POST", "/api/testing/invites/"+code, nil).is(204)
		p.form("/api/testing/"+id+"/feedback", map[string]string{"text": "x", "build": test}, nil).is(204)
		p.call("POST", "/api/creations/"+id+"/scores", map[string]any{"board": "points", "score": 7}).is(200)
	}
	type row struct {
		UserID   uuid.UUID `json:"user_id"`
		Username string
		Name     string
	}
	for _, c := range []struct{ path, of string }{
		{"/api/creators/creations/" + id + "/testers", "items"}, {"/api/creators/creations/" + id + "/feedback", "items"}, {"/api/creations/" + id + "/scores?board=points&scope=all", "rows"},
	} {
		var all map[string]json.RawMessage
		var rows []row
		ana.person.call("GET", c.path, nil).is(200).into(&all)
		if err := json.Unmarshal(all[c.of], &rows); err != nil {
			t.Fatal(err)
		}
		seen := 0
		for _, r := range rows {
			if as, ok := want[r.UserID]; ok {
				if seen++; r.Name != as[0] || r.Username != as[1] {
					t.Errorf("%s shows %+v, want %v", c.path, r, as)
				}
			}
		}
		if seen != len(want) {
			t.Errorf("%s has %d of them", c.path, seen)
		}
	}
	// Nor is it a way to find an account.
	var name string
	if err := w.pool.QueryRow(t.Context(), `SELECT username FROM users WHERE id = $1`, never.id).Scan(&name); err != nil {
		t.Fatal(err)
	}
	never.call("DELETE", "/api/testing/"+id, nil).is(204)
	ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": name}).says(404, "not_found")
}
