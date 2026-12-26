package server

import (
	"encoding/json"
	"fmt"
	"net/url"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

func decision(build uuid.UUID) string {
	return "/api/admin/creations/versions/" + build.String() + "/decision"
}

func (w *world) state(build uuid.UUID) (state string) {
	w.t.Helper()
	if err := w.pool.QueryRow(w.t.Context(), `SELECT state FROM creation_versions WHERE build = $1`, build).Scan(&state); err != nil {
		w.t.Fatal(err)
	}
	return state
}

func TestWhoReviews(t *testing.T) {
	w := whole(t)
	ana, moderator, admin, zuri := w.maker("Ana"), w.member("moderator"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	s := ana.send("public", aGame(id, "1.0.0", nil))
	build := s.Version.Build.String()

	// For whoever is not of the team, none of it is there.
	for _, r := range [][2]string{
		{"GET", "/creations/queue"}, {"GET", "/creations/versions/" + build}, {"POST", "/creations/versions/" + build + "/decision"}, {"POST", "/creations/" + id + "/off"}, {"POST", "/creations/" + id + "/on"},
		{"POST", "/creations/" + id + "/featured"}, {"GET", "/creations/reports"}, {"POST", "/creations/reports/" + uuid.NewString() + "/close"}, {"GET", "/creators"}, {"GET", "/creators/guests"}, {"POST", "/creators/guests"},
		{"DELETE", "/creators/guests/" + uuid.NewString()}, {"POST", "/creators/" + uuid.NewString() + "/strike"}, {"POST", "/creators/" + uuid.NewString() + "/close"}, {"POST", "/creators/" + uuid.NewString() + "/open"},
	} {
		body := map[string]any{"approve": true, "reason": "x", "featured": true}
		zuri.call(r[0], "/api/admin"+r[1], body).says(404, "not_found")
		ana.person.call(r[0], "/api/admin"+r[1], body).says(404, "not_found")
		// Moderators read, and change nothing.
		if a := moderator.call(r[0], "/api/admin"+r[1], body); r[0] == "GET" && a.Status != 200 || r[0] != "GET" && a.Status != 403 {
			t.Errorf("a moderator, %s %s = %d %s", r[0], r[1], a.Status, a.Raw)
		}
	}

	// A no says why, and a yes has to be said.
	admin.call("POST", decision(s.Version.Build), map[string]any{"approve": false, "reason": "  "}).says(400, "reason_needed")
	admin.call("POST", decision(s.Version.Build), map[string]any{"reason": "x"}).says(400, "invalid_request")
	admin.call("POST", decision(uuid.New()), map[string]any{"approve": true}).says(404, "not_found")
	admin.call("POST", decision(s.Version.Build), map[string]any{"approve": true, "checklist": "nonsense"}).says(400, "invalid_request")
	if w.state(s.Version.Build) != "review" {
		t.Fatal("it was decided by a mistake")
	}
	admin.call("POST", decision(s.Version.Build), map[string]any{"approve": false, "reason": "A capa mostra uma marca de outra pessoa.", "checklist": map[string]bool{"cover": false}}).is(204)
	var mine struct {
		Item     *struct{}
		Versions []struct{ State, Reason string }
	}
	ana.cli("GET", "/api/creators/creations/"+id, nil).is(200).into(&mine)
	if mine.Item != nil || mine.Versions[0].State != "refused" || mine.Versions[0].Reason != "A capa mostra uma marca de outra pessoa." {
		t.Fatalf("what its creator reads = %+v", mine)
	}
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'creation_refused' AND detail = $2 AND preview LIKE 'A capa mostra%'`, ana.id, id); n != 1 {
		t.Fatal("its creator was not told why")
	}
	if n := w.one(`SELECT COUNT(*) FROM admin_audit WHERE actor_id = $1 AND action = 'creation_refused' AND target_label = $2 AND detail->>'reason' LIKE 'A capa%'`, admin.id, id); n != 1 {
		t.Fatal("the record of the panel does not have it")
	}
	admin.call("POST", decision(s.Version.Build), map[string]any{"approve": true}).says(409, "wrong_state")

	// Nobody approves what is their own, but the owner.
	own := w.maker("Dona")
	w.exec(`UPDATE users SET staff_role = 'admin' WHERE id = $1`, own.id)
	mineID := newID("meu")
	s = own.send("public", aGame(mineID, "1.0.0", nil))
	own.person.call("POST", decision(s.Version.Build), map[string]any{"approve": true}).says(403, "forbidden")
	w.exec(`UPDATE users SET staff_role = 'owner' WHERE id = $1`, own.id)
	own.person.call("POST", decision(s.Version.Build), map[string]any{"approve": true}).is(204)
	zuri.creation(mineID)
}

func TestADecisionIsTakenOnce(t *testing.T) {
	w := whole(t)
	ana, admin, other := w.maker("Ana"), w.member("admin"), w.member("admin")
	for round := range 8 {
		id := newID("corrida")
		s := ana.send("public", aGame(id, "1.0.0", nil))
		// Two of the team at once, one with a yes and one with a no; and, every other time, its creator takes it back.
		got := map[string]int{}
		var mu sync.Mutex
		var wg sync.WaitGroup
		run := func(name string, f func() int) {
			wg.Add(1)
			go func() {
				defer wg.Done()
				status := f()
				mu.Lock()
				got[name] = status
				mu.Unlock()
			}()
		}
		run("yes", func() int {
			return admin.call("POST", decision(s.Version.Build), map[string]any{"approve": true}).Status
		})
		run("no", func() int {
			return other.call("POST", decision(s.Version.Build), map[string]any{"approve": false, "reason": "x"}).Status
		})
		if round%2 == 1 {
			run("back", func() int {
				return ana.cli("POST", "/api/creators/versions/"+s.Version.Build.String()+"/withdraw", nil).Status
			})
		}
		wg.Wait()
		won := []string{}
		for name, status := range got {
			if status == 204 {
				won = append(won, name)
			} else if status != 409 {
				t.Errorf("%s = %d", name, status)
			}
		}
		if len(won) != 1 {
			t.Fatalf("round %d: %v", round, got)
		}
		want := map[string]string{"yes": "public", "no": "refused", "back": "withdrawn"}[won[0]]
		if state := w.state(s.Version.Build); state != want {
			t.Fatalf("round %d: %s won, and it is %s", round, won[0], state)
		}
		inGallery := admin.call("GET", "/api/creations/"+id, nil).Status == 200
		if inGallery != (want == "public") {
			t.Fatalf("round %d: %s, and in the gallery: %v", round, want, inGallery)
		}
		if n := w.one(`SELECT COUNT(*) FROM admin_audit WHERE target_label = $1`, id); n != map[bool]int64{true: 0, false: 1}[want == "withdrawn"] {
			t.Fatalf("round %d: %d lines in the record", round, n)
		}
	}
}

// What a new version needs a person for. Each one follows a version that a person
// approved.
func TestWhatIsLookedAtAgain(t *testing.T) {
	w := whole(t)
	admin := w.member("admin")
	for name, c := range map[string]struct {
		more  map[string]any
		file  string
		state string
	}{
		"nothing new":       {nil, "", "public"},
		"one thing less":    {map[string]any{"permissions": []string{"storage"}, "leaderboards": []any{}}, "", "public"},
		"one thing more":    {map[string]any{"permissions": []string{"storage", "leaderboard", "rooms", "share"}}, "", "review"},
		"a site":            {map[string]any{"permissions": []string{"storage", "leaderboard", "rooms", "network"}, "network": []string{"api.exemplo.ao"}}, "", "review"},
		"another name":      {map[string]any{"name": "Outra coisa"}, "", "review"},
		"for younger ones":  {map[string]any{"age_rating": "4+"}, "", "review"},
		"for older ones":    {map[string]any{"age_rating": "13+"}, "", "review"},
		"something to look": {nil, `eval("2+2");`, "review"},
	} {
		ana := w.maker("Ana")
		id := newID("corrida")
		ana.published(admin, aGame(id, "1.0.0", nil))
		p := aGame(id, "1.0.1", c.more)
		if c.file != "" {
			p = p.with("js/more.js", c.file)
		}
		if s := ana.send("public", p); s.Version.State != c.state {
			t.Errorf("%s: %s, and not %s", name, s.Version.State, c.state)
		}
	}

	// With a strike, somebody looks at everything.
	ana := w.maker("Ana")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", nil))
	creator := w.creatorID(ana)
	admin.call("POST", "/api/admin/creators/"+creator+"/strike", map[string]string{"reason": "Copiou o jogo de outra pessoa."}).is(204)
	if s := ana.send("public", aGame(id, "1.0.1", nil)); s.Version.State != "review" {
		t.Errorf("after a strike: %s", s.Version.State)
	}
}

func (w *world) creatorID(m maker) (id string) {
	w.t.Helper()
	if err := w.pool.QueryRow(w.t.Context(), `SELECT id::text FROM creators WHERE user_id = $1`, m.id).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	return id
}

// Asking for a little more each time, in versions that nobody looks at, gets nobody
// anywhere: what counts is what a person saw.
func TestPermissionsDoNotCreep(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", map[string]any{"permissions": []string{"storage", "leaderboard"}}))
	// One with less goes out alone, and one that takes it back is not asked for again either.
	if s := ana.send("public", aGame(id, "1.1.0", map[string]any{"permissions": []string{"leaderboard"}})); s.Version.State != "public" {
		t.Fatalf("less = %s", s.Version.State)
	}
	if s := ana.send("public", aGame(id, "1.2.0", map[string]any{"permissions": []string{"storage", "leaderboard"}})); s.Version.State != "review" {
		t.Fatalf("back to what it was, which the people who have 1.1.0 did not say yes to = %s", s.Version.State)
	}
}

// When the last word of the team about a creation was no, what comes after it does
// not go out by itself, whichever way the no was said.
func TestAfterANoSomebodyLooks(t *testing.T) {
	w := whole(t)
	admin, zuri := w.member("admin"), w.person("Zuri", "ios")
	no := map[string]any{"approve": false, "reason": "Engana as pessoas."}
	off := func(id string, build uuid.UUID) {
		admin.call("POST", "/api/admin/creations/"+id+"/off", map[string]any{"reason": "Faz mal.", "build": build}).is(204)
	}
	for name, say := range map[string]func(maker, string) (last uuid.UUID){
		"a sample is refused": func(ana maker, id string) uuid.UUID {
			bad := ana.send("public", aMod(id, "1.2.0", nil)).Version.Build
			admin.call("POST", decision(bad), no).is(204)
			return bad
		},
		"what waited is refused": func(ana maker, id string) uuid.UUID {
			bad := ana.send("public", aMod(id, "1.2.0", map[string]any{"name": "Outro nome"})).Version.Build
			admin.call("POST", decision(bad), no).is(204)
			return bad
		},
		"one is switched off": func(ana maker, id string) uuid.UUID {
			bad := ana.send("public", aMod(id, "1.2.0", nil)).Version.Build
			off(id, bad)
			return bad
		},
		"a test is switched off": func(ana maker, id string) uuid.UUID {
			bad := ana.send("beta", aMod(id, "1.2.0", nil)).Version.Build
			ana.cli("POST", "/api/creators/versions/"+bad.String()+"/withdraw", nil).is(204)
			off(id, bad)
			return bad
		},
	} {
		ana := w.maker("Ana")
		id := newID("abanar")
		first := ana.published(admin, aMod(id, "1.0.0", nil)).Version.Build
		alone := ana.send("public", aMod(id, "1.1.0", nil))
		if alone.Version.State != "public" {
			t.Fatalf("%s: 1.1.0 is %s", name, alone.Version.State)
		}
		say(ana, id)
		// Going back to what a person saw is hers to do. To what nobody looked at, it is not.
		unseen := ana.cli("POST", "/api/creators/versions/"+alone.Version.Build.String()+"/publish", nil)
		if w.state(alone.Version.Build) != "public" {
			unseen.says(409, "wrong_state")
		}
		ana.cli("POST", "/api/creators/versions/"+first.String()+"/publish", nil).is(204)
		next := ana.send("public", aMod(id, "1.3.0", nil))
		if next.Version.State != "review" {
			t.Errorf("%s, and the next one is %s", name, next.Version.State)
			continue
		}
		// Once somebody looked and said yes, it is as before.
		admin.call("POST", decision(next.Version.Build), map[string]any{"approve": true}).is(204)
		if s := ana.send("public", aMod(id, "1.4.0", nil)); s.Version.State != "public" {
			t.Errorf("%s, then a yes, and the next one is %s", name, s.Version.State)
		}
		if zuri.creation(id).Release != "1.4.0" {
			t.Errorf("%s: the gallery has another one", name)
		}
	}
	// Switched off by mistake and put back is not a no.
	ana := w.maker("Ana")
	id := newID("abanar")
	first := ana.published(admin, aMod(id, "1.0.0", nil)).Version.Build
	off(id, first)
	admin.call("POST", "/api/admin/creations/"+id+"/on", map[string]any{"build": first}).is(204)
	if s := ana.send("public", aMod(id, "1.1.0", nil)); s.Version.State != "public" {
		t.Errorf("after a mistake that was put right it is %s", s.Version.State)
	}
}

func TestSwitchingOff(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("abanar")
	first := ana.published(admin, aMod(id, "1.0.0", nil))
	second := ana.published(admin, aMod(id, "1.1.0", nil))
	before := w.revoked()
	c := zuri.creation(id)
	w.get(c.URL + "main.js").is(200)
	off := "/api/admin/creations/" + id + "/off"

	admin.call("POST", off, map[string]any{"reason": ""}).says(400, "reason_needed")
	admin.call("POST", off, map[string]any{"reason": "x", "build": uuid.New()}).says(404, "not_found")
	admin.call("POST", "/api/admin/creations/papagaio/off", map[string]any{"reason": "x"}).says(400, "invalid_request")
	admin.call("POST", "/api/admin/creations/ao.nada.aqui/off", map[string]any{"reason": "x"}).says(404, "not_found")

	// One version: the gallery has nothing of it, and the other one is still there to go back to.
	admin.call("POST", off, map[string]any{"reason": "Enviava mensagens sozinho.", "build": second.Version.Build}).is(204)
	after := w.revoked()
	if after.Seq <= before.Seq || !isOff(after, id, second.Version.Build.String()) || isOff(after, id, "*") {
		t.Fatalf("the list of what is off = %+v", after)
	}
	zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	w.get(c.URL + "main.js").is(404)
	ana.cli("POST", "/api/creators/versions/"+second.Version.Build.String()+"/publish", nil).says(409, "switched_off")
	ana.cli("POST", "/api/creators/versions/"+first.Version.Build.String()+"/publish", nil).is(204)
	if c = zuri.creation(id); c.Release != "1.0.0" {
		t.Fatalf("after going back = %s", c.Release)
	}

	// All of it: nothing of this id runs, nothing more is sent, and its creator knows why. An app that is
	// open hears of it at once, whoever it is of, and believes the signature and not the socket.
	open := zuri.listen()
	admin.call("POST", off, map[string]any{"reason": "Enviava mensagens sozinho."}).is(204)
	var news struct{ List, Signature string }
	_ = json.Unmarshal(open.hears("creations.revoked").Payload, &news)
	heard, err := creations.OpenRevoked(news.List, news.Signature, []string{creations.KeyFrom(w.cfg.JWT.Secret).Public()})
	if err != nil || !isOff(heard, id, "*") {
		t.Fatalf("an open app heard %+v, %v", heard, err)
	}
	all := w.revoked()
	if all.Seq <= after.Seq || !isOff(all, id, "*") || isOff(all, id, second.Version.Build.String()) {
		t.Fatalf("the list with all of it = %+v", all)
	}
	zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	zuri.call("GET", "/api/creations/"+id+"?build="+first.Version.Build.String(), nil).says(404, "not_found")
	w.get(c.URL + "main.js").is(404)
	p := aMod(id, "2.0.0", nil)
	b := ana.begin("public", p, nil)
	ana.put(b, p)
	ana.finish(b).says(409, "switched_off")
	var mine struct {
		Off       bool
		OffReason string `json:"off_reason"`
	}
	ana.cli("GET", "/api/creators/creations/"+id, nil).is(200).into(&mine)
	if !mine.Off || mine.OffReason != "Enviava mensagens sozinho." {
		t.Fatalf("what its creator reads = %+v", mine)
	}

	// Taken back, each thing is what it was, and what was off by itself stays off.
	admin.call("POST", "/api/admin/creations/"+id+"/on", map[string]any{}).is(204)
	admin.call("POST", "/api/admin/creations/"+id+"/on", map[string]any{}).says(409, "wrong_state")
	back := w.revoked()
	if back.Seq <= all.Seq || isOff(back, id, "*") || !isOff(back, id, second.Version.Build.String()) {
		t.Fatalf("the list after it came back = %+v", back)
	}
	if c = zuri.creation(id); c.Release != "1.0.0" {
		t.Fatalf("it came back as %s", c.Release)
	}
	w.get(c.URL + "main.js").is(200)
	if w.state(second.Version.Build) != "off" {
		t.Fatal("what was off by itself came back too")
	}
}

func TestASampleIsLookedAtAfter(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	first := ana.published(admin, aGame(id, "1.0.0", nil))
	second := ana.send("public", aGame(id, "1.1.0", nil))
	third := ana.send("public", aGame(id, "1.2.0", nil))
	admin.call("POST", decision(second.Version.Build), map[string]any{"approve": true}).is(204)
	admin.call("POST", decision(second.Version.Build), map[string]any{"approve": true}).says(409, "wrong_state")
	if c := zuri.creation(id); c.Release != "1.2.0" {
		t.Fatalf("a yes to an older one put %s in the gallery", c.Release)
	}
	// A no to what is out takes it off every phone.
	admin.call("POST", decision(third.Version.Build), map[string]any{"approve": false, "reason": "Mostra anúncios."}).is(204)
	if !isOff(w.revoked(), id, third.Version.Build.String()) || w.state(third.Version.Build) != "off" {
		t.Fatal("a sample that was refused still runs")
	}
	zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	ana.cli("POST", "/api/creators/versions/"+first.Version.Build.String()+"/publish", nil).is(204)
	zuri.creation(id)
}

func TestApprovingWhatIsOlderThanWhatIsOut(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", nil))
	waits := ana.send("public", aGame(id, "1.1.0", map[string]any{"name": "Outro nome"}))
	if waits.Version.State != "review" {
		t.Fatal(waits.Version.State)
	}
	// The next one takes its place in the queue, or goes out by itself.
	out := ana.send("public", aGame(id, "1.2.0", nil))
	if out.Version.State != "public" || w.state(waits.Version.Build) != "replaced" {
		t.Fatalf("the one that waited is %s", w.state(waits.Version.Build))
	}
	admin.call("POST", decision(waits.Version.Build), map[string]any{"approve": true}).says(409, "wrong_state")
	// It was never sealed, so nobody can publish it either.
	ana.cli("POST", "/api/creators/versions/"+waits.Version.Build.String()+"/publish", nil).says(409, "wrong_state")
	if c := zuri.creation(id); c.Release != "1.2.0" {
		t.Fatal(c.Release)
	}

	// One that waits while its creator goes back to an older one goes out when it is approved: it is the later one.
	next := ana.send("public", aGame(id, "1.3.0", map[string]any{"name": "Outro nome"}))
	admin.call("POST", decision(next.Version.Build), map[string]any{"approve": true}).is(204)
	if c := zuri.creation(id); c.Release != "1.3.0" || c.Name != "Outro nome" {
		t.Fatalf("%+v", c.item)
	}
}

func TestThreeStrikes(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	one, two := newID("um"), newID("dois")
	ana.published(admin, aGame(one, "1.0.0", nil))
	ana.published(admin, aMod(two, "1.0.0", nil))
	waiting := ana.send("public", aGame(newID("tres"), "1.0.0", nil))
	var session struct{ Session string }
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "game", "name": "x"}).is(201).into(&session)
	path := "/api/admin/creators/" + w.creatorID(ana)
	// One of them was off already, for a reason of its own.
	admin.call("POST", "/api/admin/creations/"+two+"/off", map[string]string{"reason": "Outra coisa."}).is(204)

	admin.call("POST", path+"/strike", map[string]string{"reason": ""}).says(400, "reason_needed")
	for i := range 2 {
		admin.call("POST", path+"/strike", map[string]string{"reason": fmt.Sprintf("Falta %d", i+1)}).is(204)
	}
	zuri.creation(one)
	ana.cli("GET", "/api/creators/creations", nil).is(200)
	admin.call("POST", path+"/strike", map[string]string{"reason": "A terceira"}).is(204)

	ana.cli("GET", "/api/creators/creations", nil).says(401, "invalid_token")
	ana.person.call("GET", "/api/creators/creations", nil).says(403, "creator_closed")
	ana.person.call("PATCH", "/api/creators/me", map[string]string{"name": "Outra"}).says(403, "creator_closed")
	ana.person.call("GET", "/api/creators/dev/"+session.Session, nil).says(404, "not_found")
	zuri.call("GET", "/api/creations/"+one, nil).says(404, "not_found")
	zuri.call("GET", "/api/creators/by/"+ana.handle, nil).says(404, "not_found")
	if r := w.revoked(); !isOff(r, one, "*") || !isOff(r, two, "*") {
		t.Fatal("what a closed creator made still runs")
	}
	admin.call("POST", decision(waiting.Version.Build), map[string]any{"approve": true}).says(409, "wrong_state")
	var me struct {
		Creator struct {
			Strikes      int
			Closed       bool
			ClosedReason string `json:"closed_reason"`
		}
	}
	ana.person.call("GET", "/api/creators/me", nil).is(200).into(&me)
	if !me.Creator.Closed || me.Creator.Strikes != 3 || me.Creator.ClosedReason != "A terceira" {
		t.Fatalf("what they read = %+v", me)
	}
	// Whoever was closed cannot sign in a computer, nor begin again.
	code, _ := w.asks("outro")
	ana.person.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": true}).says(403, "creator_closed")
	ana.person.call("POST", "/api/creators/me", map[string]any{"handle": "h" + uuid.NewString()[:8], "name": "Ana", "terms": 1}).says(409, "already_creator")
	admin.call("POST", path+"/close", map[string]string{"reason": "x"}).says(409, "wrong_state")

	admin.call("POST", path+"/open", nil).is(204)
	admin.call("POST", path+"/open", nil).says(409, "wrong_state")
	zuri.creation(one)
	zuri.call("GET", "/api/creations/"+two, nil).says(404, "not_found")
	if w.state(waiting.Version.Build) != "review" {
		t.Fatal("what waited does not wait any more")
	}
	kinds := []string{}
	rows, err := w.pool.Query(t.Context(), `SELECT kind FROM activity_items WHERE user_id = $1 ORDER BY id`, ana.id)
	if err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		var k string
		_ = rows.Scan(&k)
		kinds = append(kinds, k)
	}
	for _, k := range []string{"creator_strike", "creator_closed", "creator_opened", "creation_off"} {
		if !slices.Contains(kinds, k) {
			t.Errorf("nobody told them of %s: %v", k, kinds)
		}
	}
}

func TestReports(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	zuri, bento := w.person("Zuri", "ios"), w.person("Bento", "android")
	id := newID("abanar")
	ana.published(admin, aMod(id, "1.0.0", nil))
	at := "/api/creations/" + id + "/reports"
	zuri.call("POST", at, map[string]string{"reason": "because"}).says(400, "invalid_request")
	zuri.call("POST", at, map[string]string{"reason": "spam", "note": strings.Repeat("a", 1001)}).says(400, "invalid_request")
	zuri.call("POST", "/api/creations/ao.nada.aqui/reports", map[string]string{"reason": "spam"}).says(404, "not_found")
	zuri.call("POST", at, map[string]string{"reason": "spam"}).is(204)
	// Telling it again changes what was said, and does not make two.
	zuri.call("POST", at, map[string]string{"reason": "privacy", "note": "Lê o que não devia."}).is(204)
	bento.call("POST", at, map[string]string{"reason": "unsafe"}).is(204)
	type report struct {
		ID, Creation, Reason, Note, Reporter, Name string
		Others                                     int
		Outcome                                    *string
		Item                                       *item
		Creator                                    struct{ Handle string }
	}
	// One at a time, each from where the last one ended.
	list := func(state string) (mine []report) {
		next, seen := "", map[string]bool{}
		for {
			var p struct {
				Items []report
				Next  *string
			}
			admin.call("GET", "/api/admin/creations/reports?limit=1&state="+state+next, nil).is(200).into(&p)
			for _, r := range p.Items {
				if seen[r.ID] {
					t.Fatalf("a report came twice: %+v", r)
				}
				if seen[r.ID] = true; r.Creation == id {
					mine = append(mine, r)
				}
			}
			if p.Next == nil {
				return mine
			}
			next = "&before=" + url.QueryEscape(*p.Next)
		}
	}
	open := list("open")
	if len(open) != 2 || open[0].Reason != "privacy" || open[0].Reporter != zuri.name || open[0].Creator.Handle != ana.handle || open[0].Others != 1 || open[0].Item == nil || open[0].Item.ID != id {
		t.Fatalf("the open ones = %+v", open)
	}
	admin.call("GET", "/api/admin/creations/reports?before=nonsense", nil).says(400, "invalid_request")
	admin.call("GET", "/api/admin/creations/reports?before="+url.QueryEscape("2026-12-25T20:00:00Z_nonsense"), nil).says(400, "invalid_request")
	closing := func(r report) string { return "/api/admin/creations/reports/" + r.ID + "/close" }
	admin.call("POST", closing(open[0]), map[string]string{"outcome": "maybe"}).says(400, "invalid_request")
	admin.call("POST", closing(open[0]), map[string]string{"outcome": "strike"}).says(400, "reason_needed")
	admin.call("POST", closing(open[1]), map[string]string{"outcome": "nothing"}).is(204)
	admin.call("POST", closing(open[1]), map[string]string{"outcome": "nothing"}).says(409, "wrong_state")
	bento.creation(id)
	bento.call("POST", at, map[string]string{"reason": "copy"}).is(204)
	// A strike switches it off, and answers whoever else told of it.
	admin.call("POST", closing(open[0]), map[string]string{"outcome": "strike", "note": "Lia as mensagens."}).is(204)
	if len(list("open")) != 0 || len(list("closed")) != 3 {
		t.Fatalf("open: %+v, closed: %+v", list("open"), list("closed"))
	}
	if !isOff(w.revoked(), id, "*") {
		t.Fatal("it still runs")
	}
	if n := w.one(`SELECT strikes FROM creators WHERE user_id = $1`, ana.id); n != 1 {
		t.Fatalf("%d strikes", n)
	}
	// Who told of it is never said to its creator.
	mine := string(ana.cli("GET", "/api/creators/creations/"+id, nil).is(200).Raw)
	if strings.Contains(mine, zuri.name) || strings.Contains(mine, "Lê o que") {
		t.Fatal("a creator reads who told of them")
	}
}

func TestTheQueueIsInOrder(t *testing.T) {
	w := whole(t)
	ana, bento, admin := w.maker("Ana"), w.maker("Bento"), w.member("moderator")
	id := newID("antiga")
	owner := w.member("owner")
	ana.published(owner, aGame(id, "1.0.0", nil))
	want := []string{}
	for i := range 3 {
		want = append(want, bento.send("public", aGame(newID(fmt.Sprintf("n%d", i)), "1.0.0", nil)).Version.Build.String())
	}
	want = append(want, ana.send("public", aGame(id, "1.1.0", map[string]any{"name": "Outra"})).Version.Build.String())
	owner.call("POST", "/api/admin/creators/"+w.creatorID(ana)+"/strike", map[string]string{"reason": "x"}).is(204)
	got, why, next := []string{}, []string{}, ""
	for {
		var p struct {
			Items []struct {
				Build, Why string
				Item       item
			}
			Next *string
		}
		admin.call("GET", "/api/admin/creations/queue?state=review&limit=2"+next, nil).is(200).into(&p)
		for _, q := range p.Items {
			if slices.Contains(want, q.Build) {
				got, why = append(got, q.Build), append(why, q.Why)
				w.get(q.Item.Icon).is(200)
			}
		}
		if p.Next == nil {
			break
		}
		next = "&before=" + url.QueryEscape(*p.Next)
	}
	if !slices.Equal(got, want) || !slices.Equal(why, []string{"first", "first", "first", "strikes"}) {
		t.Fatalf("the queue = %v %v, and not %v", got, why, want)
	}
	admin.call("GET", "/api/admin/creations/queue?state=nonsense", nil).says(400, "invalid_request")
}

// The list goes to every phone there is, so nobody can make it long by sending tests
// and taking them back; and what the team switched off is not pushed out of it.
func TestTestsThatWereTakenBackDoNotFillTheList(t *testing.T) {
	w := whole(t)
	ana, bento, admin := w.maker("Ana"), w.maker("Bento"), w.member("admin")
	take := func(m maker, id string) string {
		build := m.send("beta", aMod(id, "0.1.0", nil)).Version.Build.String()
		m.cli("POST", "/api/creators/versions/"+build+"/withdraw", nil).is(204)
		return build
	}
	id, his := newID("abanar"), newID("outro")
	first, second, other := take(ana, id), take(ana, id), take(bento, his)
	// The same as fifty more, one after the other.
	w.exec(`WITH more AS (
			INSERT INTO creation_versions (creation_id, creator_id, channel, kind, release, number, state, manifest, hash, size, age_rating, expires_at)
			SELECT v.creation_id, v.creator_id, v.channel, v.kind, v.release, v.number, v.state, v.manifest, v.hash, v.size, v.age_rating, v.expires_at
			FROM creation_versions v, generate_series(1, 49) WHERE v.build = $1 RETURNING build
		) INSERT INTO creation_off (creation_id, build, reason) SELECT $2, build, 'withdrawn' FROM more`, first, id)
	list := w.revoked()
	n := 0
	for _, o := range list.Items {
		if o.ID == id {
			n++
		}
	}
	if n != 50 || isOff(list, id, first) || !isOff(list, id, second) || !isOff(list, his, other) {
		t.Fatalf("%d of hers are on it; the first %v, the second %v, somebody else's %v", n, isOff(list, id, first), isOff(list, id, second), isOff(list, his, other))
	}
	// The team can say it of the same one, and then it stays.
	off := "/api/admin/creations/" + id + "/off"
	admin.call("POST", off, map[string]any{"reason": "withdrawn", "build": first}).says(400, "reason_needed")
	admin.call("POST", off, map[string]any{"reason": "Lia mensagens.", "build": first}).is(204)
	if list = w.revoked(); !isOff(list, id, first) || !slices.ContainsFunc(list.Items, func(o creations.Off) bool { return o.Build == first && o.Reason == "Lia mensagens." }) {
		t.Fatal("what the team says of a test that was taken back is not on the list")
	}
	// Her account goes, and so do her tests, when no seal of them can hold any more.
	ana.person.call("DELETE", "/api/users/me", nil).is(204)
	if !isOff(w.revoked(), id, second) {
		t.Fatal("leaving takes a test off the list while its seal still holds")
	}
	w.exec(`UPDATE creation_off SET created_at = created_at - INTERVAL '91 days' WHERE creation_id = $1`, id)
	if list = w.revoked(); isOff(list, id, second) || !isOff(list, id, first) {
		t.Fatal("after ninety days what she took back is still there, or what the team switched off is not")
	}
	w.tidy()
	if n := w.one(`SELECT COUNT(*) FROM creation_off WHERE creation_id = $1`, id); n != 1 {
		t.Fatalf("%d stay written down", n)
	}
}

func TestTheListOfWhatIsOffGoesOnlyForward(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	id := newID("abanar")
	s := ana.published(admin, aMod(id, "1.0.0", nil))
	last := w.revoked().Seq
	for i := range 4 {
		what := []string{"off", "on"}[i%2]
		admin.call("POST", "/api/admin/creations/"+id+"/"+what, map[string]any{"reason": "x", "build": s.Version.Build}).is(204)
		if seq := w.revoked().Seq; seq <= last {
			t.Fatalf("the list went from %d to %d", last, seq)
		} else {
			last = seq
		}
	}
	// A database that came back from an old copy goes on above what phones saw.
	w.exec(`UPDATE creation_off_seq SET seq = $1`, time.Now().Add(-time.Hour).Unix())
	admin.call("POST", "/api/admin/creations/"+id+"/off", map[string]any{"reason": "x"}).is(204)
	last = w.revoked().Seq
	w.exec(`UPDATE creation_off_seq SET seq = 3`)
	admin.call("POST", "/api/admin/creations/"+id+"/on", map[string]any{}).is(204)
	if seq := w.revoked().Seq; seq < last {
		t.Fatalf("after an old copy it is %d, and phones have %d", seq, last)
	}
}

// Phones go on with what they have after its creator left. The team can still hear
// of it, and stop it.
func TestLeavingIsNoWayOut(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id, other := newID("corrida"), newID("outra")
	s := ana.published(admin, aGame(id, "1.0.0", nil))
	ana.published(admin, aGame(other, "1.0.0", nil))
	at := "/api/creations/" + id + "/reports"
	w.person("Bento", "ios").call("POST", at, map[string]string{"reason": "unsafe", "note": "Pede a palavra-passe."}).is(204)
	ana.person.call("DELETE", "/api/users/me", nil).is(204)

	// What was told before she left is still there, and it can still be told.
	zuri.call("POST", at, map[string]string{"reason": "privacy"}).is(204)
	zuri.call("POST", "/api/creations/"+newID("nunca")+"/reports", map[string]string{"reason": "privacy"}).says(404, "not_found")
	type report struct {
		ID, Creation, Name string
		Gone, Off          bool
		Item               *item
		Creator            *struct{ Handle string }
		Outcome            *string
	}
	told := func(state string) (mine []report) {
		var p struct{ Items []report }
		admin.call("GET", "/api/admin/creations/reports?limit=100&state="+state, nil).is(200).into(&p)
		return slices.DeleteFunc(p.Items, func(r report) bool { return r.Creation != id })
	}
	open := told("open")
	if len(open) != 2 || !open[0].Gone || open[0].Name != "Corrida" || open[0].Off || open[0].Item != nil || open[0].Creator != nil || !open[1].Gone {
		t.Fatalf("what was told of something whose creator left = %+v", open)
	}
	closing := "/api/admin/creations/reports/" + open[0].ID + "/close"
	admin.call("POST", closing, map[string]string{"outcome": "strike", "note": "x"}).says(400, "invalid_request")

	before := w.revoked()
	ear := zuri.listen()
	admin.call("POST", closing, map[string]string{"outcome": "off", "note": "Rouba palavras-passe."}).is(204)
	ear.hears("creations.revoked")
	if after := w.revoked(); after.Seq <= before.Seq || !isOff(after, id, "*") {
		t.Fatal("it runs for ever on the phones that have it")
	}
	if still := told("open"); len(still) != 0 {
		t.Fatalf("%d are still open", len(still))
	}
	if n := w.one(`SELECT COUNT(*) FROM admin_audit WHERE action = 'creation_off' AND target_label = $1`, id); n != 1 {
		t.Fatalf("the record of the panel has it %d times", n)
	}
	// By itself too, and taken back. One version of it nobody knows any more.
	at = "/api/admin/creations/" + other
	admin.call("POST", at+"/off", map[string]any{"reason": "x", "build": s.Version.Build}).says(404, "not_found")
	for range 2 {
		admin.call("POST", at+"/off", map[string]any{"reason": "Mau."}).is(204)
	}
	if n := len(slices.DeleteFunc(w.revoked().Items, func(o creations.Off) bool { return o.ID != other })); n != 1 {
		t.Fatalf("it is on the list %d times", n)
	}
	admin.call("POST", at+"/on", map[string]any{}).is(204)
	if isOff(w.revoked(), other, "*") {
		t.Fatal("it cannot be taken back")
	}
	admin.call("POST", at+"/on", map[string]any{}).says(409, "wrong_state")
	admin.call("POST", "/api/admin/creations/"+newID("nunca")+"/off", map[string]any{"reason": "x"}).says(404, "not_found")
	w.member("moderator").call("POST", at+"/off", map[string]any{"reason": "x"}).says(403, "forbidden")
}

// About what is their own, nobody of the team decides anything but an owner.
func TestNobodyDecidesAboutTheirOwn(t *testing.T) {
	w := whole(t)
	eva, admin, zuri := w.maker("Eva"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	s := eva.published(admin, aGame(id, "1.0.0", nil))
	w.exec(`UPDATE users SET staff_role = 'admin' WHERE id = $1`, eva.id)
	zuri.call("POST", "/api/creations/"+id+"/reports", map[string]string{"reason": "unsafe"}).is(204)
	next := eva.send("public", aGame(id, "2.0.0", map[string]any{"name": "Outra"}))
	var told struct {
		Items []struct{ ID, Creation, Reporter string }
	}
	eva.person.call("GET", "/api/admin/creations/reports?limit=100", nil).is(200).into(&told)
	i := slices.IndexFunc(told.Items, func(r struct{ ID, Creation, Reporter string }) bool { return r.Creation == id })
	if i < 0 || told.Items[i].Reporter != "" {
		t.Fatalf("she reads who told the team about what is hers: %+v", told.Items)
	}
	her, creation := "/api/admin/creators/"+w.creatorID(eva), "/api/admin/creations/"+id
	why := map[string]any{"reason": "x"}
	type try struct {
		path string
		body any
	}
	ways := []try{
		{"/api/admin/creations/versions/" + next.Version.Build.String() + "/decision", map[string]any{"approve": true}},
		{"/api/admin/creations/versions/" + next.Version.Build.String() + "/decision", map[string]any{"approve": false, "reason": "x"}},
		{creation + "/featured", map[string]any{"featured": true}}, {creation + "/off", why}, {creation + "/off", map[string]any{"reason": "x", "build": s.Version.Build}}, {her + "/strike", why}, {her + "/close", why},
		{"/api/admin/creators/guests", map[string]string{"username": eva.name}},
	}
	for _, outcome := range []string{"nothing", "off", "strike"} {
		ways = append(ways, try{"/api/admin/creations/reports/" + told.Items[i].ID + "/close", map[string]string{"outcome": outcome, "note": "x"}})
	}
	tries := func(ways []try) {
		t.Helper()
		for _, c := range ways {
			if a := eva.person.call("POST", c.path, c.body); a.Status != 403 {
				t.Errorf("POST %s %v = %d %s", c.path, c.body, a.Status, a.Raw)
			}
		}
	}
	tries(ways)
	eva.person.call("DELETE", "/api/admin/creators/guests/"+eva.id.String(), nil).says(403, "forbidden")
	admin.call("POST", creation+"/off", map[string]any{"reason": "Faz mal.", "build": s.Version.Build}).is(204)
	tries([]try{{creation + "/on", map[string]any{"build": s.Version.Build}}})
	admin.call("POST", creation+"/off", why).is(204)
	tries([]try{{creation + "/on", map[string]any{}}})
	admin.call("POST", her+"/close", why).is(204)
	tries([]try{{her + "/open", nil}})
	if state := w.state(s.Version.Build); state != "off" {
		t.Fatalf("it is %s", state)
	}
	// An owner may.
	w.exec(`UPDATE users SET staff_role = 'owner' WHERE id = $1`, eva.id)
	eva.person.call("POST", her+"/open", nil).is(204)
	eva.person.call("POST", creation+"/on", map[string]any{}).is(204)
}

// What went off by itself, with all of the creation or with the account comes back
// only in the way it went.
func TestWhatIsOffTwiceComesBackTwice(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id, second := newID("corrida"), newID("segunda")
	s := ana.published(admin, aGame(id, "1.0.0", nil))
	ana.published(admin, aMod(second, "1.0.0", nil))
	build, page := s.Version.Build.String(), zuri.creation(id).URL+"index.html"
	creation, account := "/api/admin/creations/"+id, "/api/admin/creators/"+w.creatorID(ana)
	reason := func(of string) string {
		for _, o := range w.revoked().Items {
			if o.ID == of && o.Build == "*" {
				return o.Reason
			}
		}
		return ""
	}
	closed := func() {
		t.Helper()
		zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
		zuri.call("GET", "/api/creations/"+id+"?build="+build, nil).says(404, "not_found")
		w.get(page).is(404)
	}
	admin.call("POST", creation+"/off", map[string]any{"build": build, "reason": "Esta."}).is(204)
	admin.call("POST", creation+"/off", map[string]any{"reason": "Tudo."}).is(204)
	admin.call("POST", creation+"/on", map[string]any{"build": build}).says(409, "wrong_state")
	closed()
	admin.call("POST", creation+"/on", map[string]any{}).is(204)
	closed()
	admin.call("POST", creation+"/on", map[string]any{"build": build}).is(204)
	zuri.creation(id)

	// With the account closed nothing of it comes back alone; and what the team says of
	// one of them in the meantime is not undone by opening the account.
	admin.call("POST", account+"/close", map[string]any{"reason": "Por engano."}).is(204)
	admin.call("POST", creation+"/on", map[string]any{}).says(409, "wrong_state")
	closed()
	admin.call("POST", creation+"/off", map[string]any{"reason": "Esta não."}).is(204)
	if reason(id) != "Esta não." || reason(second) != "Por engano." {
		t.Fatalf("the reasons are %q and %q", reason(id), reason(second))
	}
	admin.call("POST", account+"/open", nil).is(204)
	closed()
	zuri.creation(second)
	admin.call("POST", creation+"/on", map[string]any{}).is(204)
	zuri.creation(id)

	// The same when a report closes the account: the third strike is about this one.
	w.exec(`UPDATE creators SET strikes = 2 WHERE user_id = $1`, ana.id)
	zuri.call("POST", "/api/creations/"+id+"/reports", map[string]string{"reason": "unsafe"}).is(204)
	var told struct {
		Items []struct{ ID, Creation string }
	}
	admin.call("GET", "/api/admin/creations/reports?limit=100", nil).is(200).into(&told)
	for _, r := range told.Items {
		if r.Creation == id {
			admin.call("POST", "/api/admin/creations/reports/"+r.ID+"/close", map[string]string{"outcome": "strike", "note": "Faz mal."}).is(204)
		}
	}
	admin.call("POST", account+"/open", nil).is(204)
	closed()
	zuri.creation(second)
}
