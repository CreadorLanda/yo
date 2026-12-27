package server

import (
	"bytes"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

type link struct {
	Code, Link string
	Uses, Used int
	ExpiresAt  time.Time `json:"expires_at"`
}

func (m maker) link(id string, more map[string]any) link {
	m.w.t.Helper()
	var l link
	m.cli("POST", "/api/creators/creations/"+id+"/invites", more).is(201).into(&l)
	return l
}

type tested struct {
	Creation  item
	Version   string
	Build     uuid.UUID
	State     string
	ExpiresAt *time.Time `json:"expires_at"`
}

func (p person) tests() []tested {
	p.w.t.Helper()
	var out struct{ Items []tested }
	p.call("GET", "/api/testing", nil).is(200).into(&out)
	return out.Items
}

func TestTestingWithAFewPeople(t *testing.T) {
	w := whole(t)
	ana, zuri, bento := w.maker("Ana"), w.person("Zuri", "ios"), w.person("Bento", "android")
	id := newID("corrida")
	s := ana.send("beta", aGame(id, "0.1.0", nil))
	if s.Version.State != "testing" {
		t.Fatalf("a test version is %s", s.Version.State)
	}
	testers := "/api/creators/creations/" + id + "/testers"

	// By name: they are asked, and nothing happens until they say yes.
	ana.cli("POST", testers, map[string]string{"username": "@" + strings.ToUpper(zuri.name)}).is(204)
	ana.cli("POST", testers, map[string]string{"username": zuri.name}).is(204)
	ana.cli("POST", testers, map[string]string{"username": "ninguem_com_este_nome"}).says(404, "not_found")
	ana.cli("POST", testers, map[string]string{"username": ana.name}).says(404, "not_found")
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'creation_test_invite'`, zuri.id); n != 1 {
		t.Fatalf("they were told %d times", n)
	}
	list := zuri.tests()
	if len(list) != 1 || list[0].State != "invited" || list[0].Creation.ID != id || list[0].Creation.Creator.Handle != ana.handle || list[0].Version != "0.1.0" || time.Until(*list[0].ExpiresAt) < 89*24*time.Hour {
		t.Fatalf("what they are invited to = %+v", list)
	}
	var c whole1
	zuri.call("GET", "/api/testing/"+id, nil).is(200).into(&c)
	if c.Seal != "" || c.URL != "" || len(c.Permissions) == 0 {
		t.Fatalf("before a yes = %+v", c)
	}
	report := map[string]any{"build": s.Version.Build, "opened": 1, "seconds": 60, "fps": 55.5, "device": map[string]string{"model": "Tecno Spark\x1b[31m", "os": "Android 12", "app": "2.0"}}
	zuri.call("POST", "/api/testing/"+id+"/reports", report).says(404, "not_found")
	bento.call("GET", "/api/testing/"+id, nil).says(404, "not_found")
	bento.call("POST", "/api/testing/"+id+"/accept", nil).says(404, "not_found")
	zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")

	zuri.call("POST", "/api/testing/"+id+"/accept", nil).is(204)
	zuri.call("GET", "/api/testing/"+id, nil).is(200).into(&c)
	w.opens(c, "beta")
	w.get(c.URL + "index.html").is(200)
	// The address of a test is not the one of the gallery, and there is none of that yet.
	w.get(strings.Replace(c.URL, c.URL[len("/g/"+id+"/")+65:len(c.URL)-1], strings.Repeat("0", 16), 1) + "index.html").is(404)

	// How it ran, as far as a phone can be believed.
	zuri.call("POST", "/api/testing/"+id+"/reports", report).is(204)
	zuri.call("POST", "/api/testing/"+id+"/reports", map[string]any{"build": s.Version.Build, "opened": -5, "seconds": 1 << 30, "fps": 1e9, "device": map[string]string{"model": strings.Repeat("x", 500)}}).is(204)
	zuri.call("POST", "/api/testing/"+id+"/reports", map[string]any{"build": uuid.New(), "opened": 1}).says(404, "not_found")
	broken := []map[string]any{
		{"message": "TypeError: no kite", "stack": "TypeError: no kite\n    at go (https://api.zwosocial.com/g/" + id + "/abc-def/js/game.js:12:34)", "count": 3},
		{"message": "TypeError: no kite", "stack": "TypeError: no kite\n    at go (https://api.zwosocial.com/g/" + id + "/xyz-def/js/game.js:12:99)", "count": 2},
		{"message": "", "stack": "x"}, {"message": "RangeError", "count": -4},
	}
	zuri.call("POST", "/api/testing/"+id+"/reports", map[string]any{"build": s.Version.Build, "errors": broken}).is(204)
	var faults struct {
		Items []struct {
			Message, Stack, Device, Release, Channel string
			Count                                    int
		}
		Next *string
	}
	ana.cli("GET", "/api/creators/creations/"+id+"/errors", nil).is(200).into(&faults)
	if len(faults.Items) != 2 || faults.Next != nil {
		t.Fatalf("errors = %+v", faults)
	}
	for _, f := range faults.Items {
		if f.Message == "TypeError: no kite" && f.Count != 5 || f.Message == "RangeError" && f.Count != 1 || f.Channel != "beta" || f.Release != "0.1.0" {
			t.Errorf("an error = %+v", f)
		}
	}
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'creation_error'`, ana.id); n != 1 {
		t.Fatalf("its creator was told %d times", n)
	}
	var people struct {
		Items []struct {
			UserID          uuid.UUID `json:"user_id"`
			Username, State string
			Device, Release string
			Opened, Seconds int
			FPS             *float64
		}
	}
	ana.cli("GET", testers, nil).is(200).into(&people)
	if p := people.Items; len(p) != 1 || p[0].Username != zuri.name || p[0].State != "in" || p[0].Opened != 1 || p[0].Seconds != 86400 || p[0].FPS == nil || *p[0].FPS != 55.5 || len(p[0].Device) > 60 {
		t.Fatalf("the testers = %+v", people)
	}
	var st struct {
		Users, Testers int
		Versions       []struct {
			Release         string
			Testers, Opened int
			Errors          int
		}
		Days []struct{ Testers int }
	}
	ana.cli("GET", "/api/creators/creations/"+id+"/stats?days=7", nil).is(200).into(&st)
	if st.Users != 0 || st.Testers != 1 || len(st.Versions) != 1 || st.Versions[0].Errors != 6 || st.Versions[0].Testers != 1 || len(st.Days) != 1 {
		t.Fatalf("the numbers = %+v", st)
	}

	// The next one takes its place, and the time begins again.
	next := ana.send("beta", aGame(id, "0.1.0", nil).with("js/game.js", "// fixed"))
	if w.state(s.Version.Build) != "replaced" || zuri.tests()[0].Build != next.Version.Build {
		t.Fatal("the next one did not take its place")
	}
	// Taken back, it is on the list of what no phone runs, and those who test it hear so.
	hers, his := zuri.listen(), bento.listen()
	ana.cli("POST", "/api/creators/versions/"+next.Version.Build.String()+"/withdraw", nil).is(204)
	hers.hears("creations.revoked")
	his.hearsNo("creations.revoked")
	if !isOff(w.revoked(), id, next.Version.Build.String()) || len(zuri.tests()) != 0 {
		t.Fatal("a test that was taken back goes on")
	}
	zuri.call("GET", "/api/testing/"+id, nil).says(404, "not_found")

	// Whoever leaves takes their name with them.
	ana.send("beta", aGame(id, "0.2.0", nil))
	zuri.call("DELETE", "/api/testing/"+id, nil).is(204)
	zuri.call("DELETE", "/api/testing/"+id, nil).says(404, "not_found")
	if n := w.one(`SELECT COUNT(*) FROM creation_runs WHERE user_id = $1`, zuri.id); n != 0 {
		t.Fatal("how it ran for them stays")
	}
	ana.cli("GET", testers, nil).is(200).into(&people)
	if len(people.Items) != 0 {
		t.Fatalf("after leaving = %+v", people)
	}
	// Asking again, and again, does not ring them again.
	for range 3 {
		ana.cli("POST", testers, map[string]string{"username": zuri.name}).is(204)
		ana.cli("DELETE", testers+"/"+zuri.id.String(), nil).is(204)
	}
	ana.cli("POST", testers, map[string]string{"username": zuri.name}).is(204)
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'creation_test_invite'`, zuri.id); n != 1 || len(zuri.tests()) != 1 {
		t.Fatalf("they were told %d times", n)
	}
}

func TestWhoeverTestsReadsWhatIsAskedOfThem(t *testing.T) {
	w := whole(t)
	ana, zuri := w.maker("Ana"), w.person("Zuri", "ios")
	id := newID("corrida")
	p := aGame(id, "0.1.0", nil)
	b := ana.begin("beta", p, map[string]any{"notes": "Experimentem a chuva.\nE digam se escorrega."})
	ana.put(b, p)
	ana.finish(b).is(200)
	const said = `"notes":"Experimentem a chuva.\nE digam se escorrega."`
	reads := func(path string) {
		t.Helper()
		if raw := string(zuri.call("GET", path, nil).is(200).Raw); !strings.Contains(raw, said) {
			t.Errorf("%s says nothing of it: %s", path, raw)
		}
	}
	// Before a yes too: it is a reason to say it.
	reads("/api/testing/invites/" + ana.link(id, nil).Code)
	ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": zuri.name}).is(204)
	reads("/api/testing")
	reads("/api/testing/" + id)
	// It is of that version, and not of the one after it.
	ana.send("beta", aGame(id, "0.2.0", nil))
	if raw := string(zuri.call("GET", "/api/testing/"+id, nil).is(200).Raw); strings.Contains(raw, "notes") {
		t.Fatalf("the next one still says it: %s", raw)
	}
}

func TestWhatIsUnderTestCanBeToldOf(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	zuri, bento, kiala := w.person("Zuri", "ios"), w.person("Bento", "android"), w.person("Kiala", "android")
	id := newID("corrida")
	test := ana.send("beta", aGame(id, "0.1.0", nil))
	for _, p := range []person{zuri, bento} {
		ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": p.name}).is(204)
	}
	zuri.call("POST", "/api/testing/"+id+"/accept", nil).is(204)
	at := "/api/creations/" + id + "/reports"
	about := func(p person) uuid.UUID {
		t.Helper()
		var build uuid.UUID
		if err := w.pool.QueryRow(t.Context(), `SELECT build FROM creation_reports WHERE creation_id = $1 AND reporter_id = $2`, id, p.id).Scan(&build); err != nil {
			t.Fatal(err)
		}
		return build
	}
	// It was never in the gallery. Whoever has it can say so, and whoever was asked to try it.
	zuri.call("POST", at, map[string]string{"reason": "unsafe"}).is(204)
	bento.call("POST", at, map[string]string{"reason": "spam"}).is(204)
	kiala.call("POST", at, map[string]string{"reason": "spam"}).says(404, "not_found")
	if about(zuri) != test.Version.Build || about(bento) != test.Version.Build {
		t.Fatal("it is about another version")
	}
	// Once there is one in the gallery, it is about the one that each of them has.
	out := ana.published(admin, aGame(id, "1.0.0", nil))
	for _, p := range []person{zuri, bento, kiala} {
		p.call("POST", at, map[string]string{"reason": "unsafe"}).is(204)
	}
	if about(zuri) != test.Version.Build || about(bento) != out.Version.Build || about(kiala) != out.Version.Build {
		t.Fatal("it is not about the one they have")
	}
}

func TestLinksToATest(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.maker("Bento")
	id := newID("corrida")
	ana.send("beta", aGame(id, "0.1.0", nil))
	for _, bad := range []map[string]any{{"uses": -1}, {"uses": 101}, {"days": 91}, {"days": -1}} {
		ana.cli("POST", "/api/creators/creations/"+id+"/invites", bad).says(400, "invalid_request")
	}
	bento.cli("POST", "/api/creators/creations/"+id+"/invites", nil).says(404, "not_found")
	bento.cli("GET", "/api/creators/creations/"+id+"/invites", nil).says(404, "not_found")

	l := ana.link(id, map[string]any{"uses": 2, "days": 1})
	if len(l.Code) != 26 || l.Link != "https://zwosocial.com/z/test/"+l.Code || l.Uses != 2 || time.Until(l.ExpiresAt) > 24*time.Hour {
		t.Fatalf("a link = %+v", l)
	}
	if n := w.one(`SELECT COUNT(*) FROM creation_invites WHERE creation_id = $1 AND octet_length(code_hash) = 32 AND code_hash = sha256($2::bytea)`, id, []byte(l.Code)); n != 1 {
		t.Fatal("the code is not kept as its hash")
	}
	var list struct{ Items []link }
	ana.cli("GET", "/api/creators/creations/"+id+"/invites", nil).is(200).into(&list)
	if len(list.Items) != 1 || list.Items[0].Code != l.Code {
		t.Fatalf("its creator sees %+v", list)
	}

	// Before a yes: what it is, whose, and what its creator will know.
	zuri := w.person("Zuri", "ios")
	var i struct {
		Creation item
		Sees     []string
		In       bool
	}
	zuri.call("GET", "/api/testing/invites/"+l.Code, nil).is(200).into(&i)
	if i.Creation.ID != id || !slices.Equal(i.Sees, []string{"name", "version", "runs", "errors"}) || i.In {
		t.Fatalf("an invite = %+v", i)
	}
	if strings.Contains(string(zuri.call("GET", "/api/testing/invites/"+l.Code, nil).Raw), "zwo.seal") {
		t.Fatal("an invite has the seal before a yes")
	}

	// Many at once for two places.
	people := []person{zuri}
	for i := range 5 {
		people = append(people, w.person(fmt.Sprintf("P%d", i), "android"))
	}
	var wg sync.WaitGroup
	got := make([]int, len(people))
	for i, p := range people {
		wg.Add(1)
		go func() { defer wg.Done(); got[i] = p.call("POST", "/api/testing/invites/"+l.Code, nil).Status }()
	}
	wg.Wait()
	in := 0
	for _, status := range got {
		if status == 204 {
			in++
		} else if status != 404 {
			t.Errorf("for a place = %d", status)
		}
	}
	if n := w.one(`SELECT COUNT(*) FROM creation_testers WHERE creation_id = $1`, id); in != 2 || n != 2 {
		t.Fatalf("%d came in by a link for two, and %d are there", in, n)
	}
	// Used up, over, taken back, or never there: all the same.
	last := people[slices.Index(got, 404)]
	last.call("GET", "/api/testing/invites/"+l.Code, nil).says(404, "not_found")
	l = ana.link(id, nil)
	if l.Uses != 25 {
		t.Fatalf("without saying, %d", l.Uses)
	}
	w.exec(`UPDATE creation_invites SET expires_at = NOW() - INTERVAL '1 second' WHERE creation_id = $1`, id)
	last.call("POST", "/api/testing/invites/"+l.Code, nil).says(404, "not_found")
	l = ana.link(id, nil)
	bento.cli("DELETE", "/api/creators/creations/"+id+"/invites/"+l.Code, nil).says(404, "not_found")
	ana.cli("DELETE", "/api/creators/creations/"+id+"/invites/"+l.Code, nil).is(204)
	last.call("POST", "/api/testing/invites/"+l.Code, nil).says(404, "not_found")
	for _, code := range []string{strings.Repeat("a", 26), "short", strings.ToUpper(l.Code), "%00"} {
		if a := last.call("GET", "/api/testing/invites/"+code, nil); a.Status != 404 && a.Status != 400 {
			t.Errorf("the code %q = %d", code, a.Status)
		}
	}
	// Whoever is in already costs the link nothing.
	l = ana.link(id, map[string]any{"uses": 1})
	people[slices.Index(got, 204)].call("POST", "/api/testing/invites/"+l.Code, nil).is(204)
	last.call("POST", "/api/testing/invites/"+l.Code, nil).is(204)

	guesses := 0
	for range 70 {
		if last.call("GET", "/api/testing/invites/"+strings.Repeat("b", 26), nil).Status == 429 {
			guesses++
		}
	}
	if guesses == 0 {
		t.Fatal("somebody may go through codes for ever")
	}
}

func TestAHundredTesters(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	id := newID("corrida")
	ana.send("beta", aGame(id, "0.1.0", nil))
	l := ana.link(id, map[string]any{"uses": 100})
	w.exec(`WITH u AS (INSERT INTO users (phone_hash, username, display_name) SELECT gen_random_bytes(32), 'x_' || substr(md5(random()::text), 1, 12), 'x' FROM generate_series(1, 99) RETURNING id)
		INSERT INTO creation_testers (creation_id, user_id, state) SELECT $1, id, 'in' FROM u`, id)
	t.Cleanup(func() {
		w.exec(`DELETE FROM users WHERE id IN (SELECT user_id FROM creation_testers WHERE creation_id = $1)`, id)
	})
	got := make([]int, 3)
	var wg sync.WaitGroup
	for i := range got {
		p := w.person("P", "ios")
		wg.Add(1)
		go func() { defer wg.Done(); got[i] = p.call("POST", "/api/testing/invites/"+l.Code, nil).Status }()
	}
	wg.Wait()
	slices.Sort(got)
	if !slices.Equal(got, []int{204, 409, 409}) {
		t.Fatalf("three for the last place = %v", got)
	}
	more := w.person("Mais", "ios")
	ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": more.name}).says(409, "too_many")
}

func TestWhoIsNotAsked(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	id := newID("corrida")
	ana.send("beta", aGame(id, "0.1.0", nil))
	ask := func(p person) answer {
		return ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": p.name})
	}
	blocks, blocked, hides, hidden := w.person("A", "ios"), w.person("B", "ios"), w.person("C", "ios"), w.person("D", "ios")
	w.exec(`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2), ($2, $3)`, blocks.id, ana.id, blocked.id)
	hides.call("PUT", "/api/creators/by/"+ana.handle+"/block", nil).is(204)
	w.exec(`UPDATE users SET username_public = FALSE WHERE id = $1`, hidden.id)
	for name, p := range map[string]person{"who blocked them": blocks, "who they blocked": blocked, "who hid what they make": hides, "whose name is not for everybody": hidden} {
		if a := ask(p); a.Status != 404 {
			t.Errorf("%s = %d", name, a.Status)
		}
	}
	if n := w.one(`SELECT COUNT(*) FROM creation_testers WHERE creation_id = $1`, id); n != 0 {
		t.Fatalf("%d were asked", n)
	}
	w.chat("direct", ana.person, hidden)
	ask(hidden).is(204)
}

// form is feedback as the app sends it.
func (p person) form(path string, fields map[string]string, picture []byte) answer {
	p.w.t.Helper()
	var body bytes.Buffer
	m := multipart.NewWriter(&body)
	for k, v := range fields {
		_ = m.WriteField(k, v)
	}
	if picture != nil {
		f, _ := m.CreateFormFile("picture", "screen.png")
		_, _ = f.Write(picture)
	}
	_ = m.Close()
	req, _ := http.NewRequest("POST", p.w.url+path, &body)
	req.Header.Set("Content-Type", m.FormDataContentType())
	req.Header.Set("Authorization", p.auth)
	res, err := http.DefaultTransport.RoundTrip(req)
	if err != nil {
		p.w.t.Fatal(err)
	}
	defer res.Body.Close() //nolint:errcheck
	var raw bytes.Buffer
	_, _ = raw.ReadFrom(res.Body)
	return answer{t: p.w.t, what: "POST " + path, Status: res.StatusCode, Header: res.Header, Raw: raw.Bytes()}
}

func TestCommentsOfTesters(t *testing.T) {
	w := whole(t)
	ana, bento, zuri := w.maker("Ana"), w.maker("Bento"), w.person("Zuri", "ios")
	id := newID("corrida")
	s := ana.send("beta", aGame(id, "0.1.0", nil))
	zuri.call("POST", "/api/testing/invites/"+ana.link(id, nil).Code, nil).is(204)
	at := "/api/testing/" + id + "/feedback"
	fields := func(text string) map[string]string {
		return map[string]string{"text": text, "build": s.Version.Build.String(), "device": `{"model":"iPhone 12","os":"iOS 18","app":"2.0"}`}
	}
	screen := pictureOf(300, 600, 9)
	zuri.form(at, fields("A curva é muito apertada."), screen).is(204)
	zuri.form(at, fields("Sem imagem.\nCom duas linhas."), nil).is(204)
	for name, c := range map[string]struct {
		fields  map[string]string
		picture []byte
		status  int
	}{
		"nothing said": {fields(" "), nil, 400}, "too long": {fields(strings.Repeat("a", 1001)), nil, 400}, "no build": {map[string]string{"text": "x"}, nil, 400},
		"another build": {map[string]string{"text": "x", "build": uuid.NewString()}, nil, 404}, "a page as a picture": {fields("x"), []byte("<!doctype html><script>alert(1)</script>"), 400},
		"a drawing": {fields("x"), []byte(`<svg xmlns="http://www.w3.org/2000/svg"/>`), 400}, "too big": {fields("x"), append(slices.Clone(screen), make([]byte, 2<<20)...), 413}, "far too big": {fields("x"), make([]byte, 5<<20), 413},
		"a few bytes that fill the memory of a phone": {fields("x"), pictureOf(5000, 4000, 9), 400},
	} {
		if a := zuri.form(at, c.fields, c.picture); a.Status != c.status {
			t.Errorf("%s = %d %s, want %d", name, a.Status, a.Raw, c.status)
		}
	}
	bento.person.form(at, fields("Não testo isto."), nil).says(404, "not_found")
	zuri.call("POST", at, map[string]string{"text": "x"}).says(400, "invalid_request")

	var list struct {
		Items []struct{ ID, Username, Text, Picture, Device, Release string }
	}
	ana.cli("GET", "/api/creators/creations/"+id+"/feedback", nil).is(200).into(&list)
	if len(list.Items) != 2 || list.Items[0].Picture != "" || list.Items[1].Text != "A curva é muito apertada." || list.Items[1].Username != zuri.name || list.Items[1].Device != "iPhone 12 · iOS 18 · 2.0" {
		t.Fatalf("the comments = %+v", list)
	}
	// The picture is for whoever it was sent to, and for nobody else.
	shot := list.Items[1].Picture
	if a := ana.cli("GET", shot, nil).is(200); !bytes.Equal(a.Raw, screen) || a.Header.Get("Content-Type") != "image/png" || a.Header.Get("Cache-Control") != "private, no-store" {
		t.Fatalf("the picture = %v", a.Header)
	}
	bento.cli("GET", shot, nil).says(404, "not_found")
	zuri.call("GET", shot, nil).says(403, "not_creator")
	w.get(shot).is(401)
	w.get("/m/" + id + "/" + s.Version.Hash + "/" + hashOf(screen)).is(404)
	bento.cli("GET", "/api/creators/creations/"+id+"/feedback", nil).says(404, "not_found")
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'creation_feedback'`, ana.id); n != 2 {
		t.Fatalf("its creator was told %d times", n)
	}
	// A hash that somebody sent as part of a comment does not make a file of the gallery.
	p := aMod(newID("mod"), "1.0.0", nil)
	p["resources/shot.png"] = screen
	if b := ana.begin("beta", p, nil); !slices.Contains(b.Missing, hashOf(screen)) {
		t.Fatal("a picture of a comment passes for a file")
	}
}

func TestAnErrorOfTheGalleryNamesNobody(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	s := ana.published(admin, aGame(id, "1.0.0", nil))
	at := "/api/creations/" + id + "/errors"
	broken := []map[string]any{{"message": "RangeError: no kite", "stack": "x", "count": 1}}
	zuri.call("POST", at, map[string]any{"build": s.Version.Build, "device": map[string]string{"model": "iPhone"}, "errors": broken}).is(204)
	zuri.call("POST", at, map[string]any{"build": uuid.New(), "errors": broken}).says(404, "not_found")
	zuri.call("POST", "/api/creations/papagaio/errors", map[string]any{"build": s.Version.Build, "errors": broken}).says(404, "not_found")
	raw := string(ana.cli("GET", "/api/creators/creations/"+id+"/errors", nil).is(200).Raw)
	if !strings.Contains(raw, "RangeError: no kite") || !strings.Contains(raw, `"channel":"public"`) || strings.Contains(raw, zuri.name) || strings.Contains(raw, zuri.id.String()) {
		t.Fatalf("an error of the gallery = %s", raw)
	}
	flood := 0
	for i := range 25 {
		if zuri.call("POST", at, map[string]any{"build": s.Version.Build, "errors": []map[string]any{{"message": fmt.Sprintf("n%d", i)}}}).Status == 429 {
			flood++
		}
	}
	if flood == 0 {
		t.Fatal("one person may fill it with errors")
	}
	var list struct {
		Items []json.RawMessage
		Next  *string
	}
	ana.cli("GET", "/api/creators/creations/"+id+"/errors?before=nonsense", nil).says(400, "invalid_request")
	ana.cli("GET", "/api/creators/creations/"+id+"/errors", nil).is(200).into(&list)
	if len(list.Items) < 15 {
		t.Fatalf("%d errors", len(list.Items))
	}
}

func TestTestingIsOffWhereAStoreSaysNo(t *testing.T) {
	w := whole(t, func(c *config.Config) { c.Creations.TestingOn = []string{"android", "web"} })
	ana, zuri := w.maker("Ana"), w.person("Zuri", "android")
	id := newID("corrida")
	ana.send("beta", aGame(id, "0.1.0", nil))
	code := ana.link(id, nil).Code
	zuri.call("POST", "/api/testing/invites/"+code, nil).is(204)
	iphone := zuri.on("ios")
	iphone.call("GET", "/api/testing", nil).says(403, "testing_off")
	iphone.call("GET", "/api/testing/"+id, nil).says(403, "testing_off")
	iphone.call("POST", "/api/testing/invites/"+code, nil).says(403, "testing_off")
	if len(zuri.tests()) != 1 {
		t.Fatal("it is off on Android too")
	}
	// Leaving works from anywhere.
	iphone.call("DELETE", "/api/testing/"+id, nil).is(204)
}

// The seal of a test holds for weeks. Whoever is out of it is told, on every phone.
func TestWhoeverIsOutOfATestIsTold(t *testing.T) {
	w := whole(t)
	ana, zuri, bento, kieza := w.maker("Ana"), w.person("Zuri", "ios"), w.person("Bento", "ios"), w.person("Kieza", "ios")
	id := newID("corrida")
	ana.send("beta", aGame(id, "0.1.0", nil))
	code := ana.link(id, nil).Code
	ears := map[string]ear{}
	for name, p := range map[string]person{"zuri": zuri, "bento": bento, "kieza": kieza} {
		p.call("POST", "/api/testing/invites/"+code, nil).is(204)
		ears[name] = p.listen()
	}
	over := func(name string) {
		t.Helper()
		if h := ears[name].hears("testing.over"); !strings.Contains(string(h.Payload), id) {
			t.Fatalf("%s hears %s", name, h.Payload)
		}
	}
	ana.cli("DELETE", "/api/creators/creations/"+id+"/testers/"+zuri.id.String(), nil).is(204)
	over("zuri")
	bento.call("DELETE", "/api/testing/"+id, nil).is(204)
	over("bento")
	ears["kieza"].hearsNo("testing.over")
	ana.person.call("DELETE", "/api/users/me", nil).is(204)
	over("kieza")
	for _, p := range []person{zuri, bento, kieza} {
		p.call("GET", "/api/testing/"+id, nil).says(404, "not_found")
	}
}
