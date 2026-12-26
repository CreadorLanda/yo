package server

import (
	"context"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type said struct {
	ID, Creation, Build, Name, Release, Text, Answer, Kind string
	CreatedAt                                              string  `json:"created_at"`
	ClosedAt                                               *string `json:"closed_at"`
	Off                                                    bool
	Item                                                   *item
	Creator                                                struct{ Handle string }
}

const answers = "/api/creators/answers"

func (p person) said() []said {
	p.w.t.Helper()
	var out struct{ Items []said }
	p.call("GET", answers, nil).is(200).into(&out)
	return out.Items
}

// waiting is what the team reads of these creators, one at a time.
func (p person) waiting(state string, of ...maker) (mine []said) {
	p.w.t.Helper()
	next, seen := "", map[string]bool{}
	for {
		var out struct {
			Items []said
			Total int
			Next  *string
		}
		p.call("GET", "/api/admin/creations/answers?limit=1&state="+state+next, nil).is(200).into(&out)
		for _, s := range out.Items {
			if seen[s.ID] {
				p.w.t.Fatalf("one came twice: %+v", s)
			}
			if seen[s.ID] = true; slices.ContainsFunc(of, func(m maker) bool { return m.handle == s.Creator.Handle }) {
				mine = append(mine, s)
			}
		}
		if out.Next == nil {
			return mine
		}
		next = "&before=" + url.QueryEscape(*out.Next)
	}
}

func TestACreatorSaysBack(t *testing.T) {
	w := whole(t)
	ana, bento, admin, zuri := w.maker("Ana"), w.maker("Bento"), w.member("admin"), w.person("Zuri", "ios")
	id, his := newID("abanar"), newID("outro")
	build := ana.published(admin, aMod(id, "1.0.0", nil)).Version.Build
	other := bento.send("beta", aMod(his, "0.1.0", nil)).Version.Build
	say := func(p person, body map[string]any) answer { return p.call("POST", answers, body) }

	const text = "Não enviava mensagens sozinho.\nVejam a versão 1.0.0."
	for name, body := range map[string]map[string]any{
		"nothing": {}, "too short": {"text": "Porquê?"}, "spaces": {"text": strings.Repeat(" ", 40) + "Porquê?"}, "too long": {"text": strings.Repeat("a", 1001)},
		"what cannot be seen": {"text": "Isto está certo\u202e ao contrário"}, "a zero byte": {"text": "Isto não é \x00 texto"}, "a version of nothing": {"text": text, "build": build}, "nonsense": {"text": text, "creation": id, "build": "abc"},
	} {
		if a := say(ana.person, body); a.Status != 400 {
			t.Errorf("%s = %d %s", name, a.Status, a.Raw)
		}
	}
	// Only about what is theirs, and what is somebody else's is as if it were not there.
	say(ana.person, map[string]any{"text": text, "creation": his}).says(404, "not_found")
	say(ana.person, map[string]any{"text": text, "creation": id, "build": other}).says(404, "not_found")
	say(ana.person, map[string]any{"text": text, "creation": "ao.nada.aqui"}).says(404, "not_found")
	say(zuri, map[string]any{"text": text}).says(403, "not_creator")
	zuri.call("GET", answers, nil).says(403, "not_creator")
	ana.cli("GET", answers, nil).is(401)
	ana.cli("POST", answers, map[string]any{"text": text}).is(401)
	if n := w.one(`SELECT COUNT(*) FROM creator_answers a JOIN creators c ON c.id = a.creator_id WHERE c.user_id IN ($1, $2)`, ana.id, bento.id); n != 0 {
		t.Fatalf("%d of those were written down", n)
	}

	admin.call("POST", "/api/admin/creations/"+id+"/off", map[string]any{"reason": "Enviava mensagens sozinho."}).is(204)
	say(ana.person, map[string]any{"text": "  " + text + "\n", "creation": id, "build": build}).is(204)
	say(bento.person, map[string]any{"text": "Quando volta a galeria a mostrar isto?", "creation": his}).is(204)

	// Each reads their own, and the team all of them.
	if mine := ana.said(); len(mine) != 1 || mine[0].Text != text || mine[0].Creation != id || mine[0].Build != build.String() || mine[0].Name != "Abanar" || mine[0].Release != "1.0.0" || mine[0].ClosedAt != nil || mine[0].Answer != "" {
		t.Fatalf("what she said = %+v", mine)
	}
	if mine := bento.said(); len(mine) != 1 || mine[0].Creation != his {
		t.Fatalf("what he said = %+v", mine)
	}
	moderator := w.member("moderator")
	open := moderator.waiting("open", ana, bento)
	if len(open) != 2 || open[0].Creation != id || !open[0].Off || open[0].Item != nil || open[0].Kind != "mod" || open[1].Off || open[1].Creator.Handle != bento.handle {
		t.Fatalf("what waits for the team = %+v", open)
	}
	ana.person.call("GET", "/api/admin/creations/answers", nil).is(404)

	at := "/api/admin/creations/answers/" + open[0].ID + "/close"
	moderator.call("POST", at, map[string]string{"note": "x"}).says(403, "forbidden")
	admin.call("POST", at, map[string]string{"note": " "}).says(400, "reason_needed")
	admin.call("POST", at, map[string]string{"note": strings.Repeat("a", 501)}).says(400, "invalid_request")
	admin.call("POST", "/api/admin/creations/answers/"+uuid.NewString()+"/close", map[string]string{"note": "x"}).says(404, "not_found")
	// Nobody answers themselves, but an owner.
	w.exec(`UPDATE users SET staff_role = 'admin' WHERE id = $1`, ana.id)
	ana.person.call("POST", at, map[string]string{"note": "Tens razão."}).says(403, "forbidden")
	w.exec(`UPDATE users SET staff_role = NULL WHERE id = $1`, ana.id)

	// Two at once are one answer, one line of the record and one notice.
	var done sync.WaitGroup
	statuses := make([]int, 4)
	for i := range statuses {
		done.Add(1)
		go func() {
			defer done.Done()
			statuses[i] = admin.call("POST", at, map[string]string{"note": "Tens razão. Volta hoje."}).Status
		}()
	}
	done.Wait()
	slices.Sort(statuses)
	if !slices.Equal(statuses, []int{204, 409, 409, 409}) {
		t.Fatalf("four answers at once = %v", statuses)
	}
	admin.call("POST", at, map[string]string{"note": "Outra vez."}).says(409, "wrong_state")
	if n := w.one(`SELECT COUNT(*) FROM admin_audit WHERE action = 'creator_answered' AND target_label = $1`, "@"+ana.handle); n != 1 {
		t.Fatalf("the record of the panel has it %d times", n)
	}
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'creator_answered' AND detail = $2 AND preview = 'Tens razão. Volta hoje.'`, ana.id, id); n != 1 {
		t.Fatalf("she was told %d times", n)
	}
	if mine := ana.said(); mine[0].Answer != "Tens razão. Volta hoje." || mine[0].ClosedAt == nil {
		t.Fatalf("what she reads = %+v", mine)
	}
	if left := admin.waiting("open", ana, bento); len(left) != 1 || left[0].Creation != his {
		t.Fatalf("what is still open = %+v", left)
	}
	if closed := admin.waiting("closed", ana, bento); len(closed) != 1 || closed[0].Answer != "Tens razão. Volta hoje." {
		t.Fatalf("what was answered = %+v", closed)
	}

	// It goes a year after the answer, and all of it with the account.
	w.exec(`UPDATE creator_answers SET closed_at = closed_at - INTERVAL '366 days', created_at = created_at - INTERVAL '366 days' WHERE id = $1`, open[0].ID)
	w.tidy()
	if mine := ana.said(); len(mine) != 0 {
		t.Fatalf("after a year there is still %+v", mine)
	}
	bento.person.call("DELETE", "/api/users/me", nil).is(204)
	if n := w.one(`SELECT COUNT(*) FROM creator_answers WHERE id = $1`, open[1].ID); n != 0 {
		t.Fatal("what he said outlives his account")
	}
}

func TestHowMuchACreatorSays(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	body := map[string]any{"text": "A minha conta foi avisada por engano."}
	// Nobody can write until all of them have come, so that they are really at once.
	tx, err := w.pool.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	// A test that ends in the middle would otherwise hold the pool open for ever.
	defer tx.Rollback(context.Background()) //nolint:errcheck
	if _, err := tx.Exec(t.Context(), `LOCK TABLE creator_answers IN SHARE MODE`); err != nil {
		t.Fatal(err)
	}
	var done sync.WaitGroup
	statuses := make([]int, 8)
	for i := range statuses {
		done.Add(1)
		go func() { defer done.Done(); statuses[i] = ana.person.call("POST", answers, body).Status }()
	}
	time.Sleep(300 * time.Millisecond)
	if err := tx.Commit(t.Context()); err != nil {
		t.Fatal(err)
	}
	done.Wait()
	slices.Sort(statuses)
	if !slices.Equal(statuses, []int{204, 204, 204, 409, 409, 409, 409, 409}) {
		t.Fatalf("eight at once = %v", statuses)
	}
	ana.person.call("POST", answers, body).says(409, "too_many")
	for _, s := range admin.waiting("open", ana) {
		admin.call("POST", "/api/admin/creations/answers/"+s.ID+"/close", map[string]string{"note": "Vimos."}).is(204)
	}
	for range 2 {
		ana.person.call("POST", answers, body).is(204)
	}
	ana.person.call("POST", answers, body).says(429, "rate_limited")
	w.exec(`UPDATE creator_answers SET created_at = created_at - INTERVAL '25 hours' WHERE creator_id = $1`, w.creatorID(ana))
	ana.person.call("POST", answers, body).is(204)
	if mine := ana.said(); len(mine) != 6 || mine[0].ClosedAt != nil || mine[5].ClosedAt == nil {
		t.Fatalf("the newest is not the first of %d", len(mine))
	}
}

// A closed account writes to the team and reads the answer. Of all that is a creator's
// it opens nothing else, from the app or from a computer.
func TestAClosedCreatorOnlySaysBack(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	build := ana.published(admin, aGame(id, "1.0.0", nil)).Version.Build.String()
	account := "/api/admin/creators/" + w.creatorID(ana)
	admin.call("POST", account+"/close", map[string]string{"reason": "Copiou."}).is(204)

	ana.person.call("POST", answers, map[string]any{"text": "Fui eu que fiz isto primeiro."}).is(204)
	ana.person.call("POST", answers, map[string]any{"text": "E este jogo também é meu.", "creation": id, "build": build}).is(204)
	if n := len(ana.said()); n != 2 {
		t.Fatalf("she reads %d", n)
	}
	ana.cli("GET", answers, nil).is(401)

	params := regexp.MustCompile(`[:*][a-z_0-9]+`)
	// What anybody has: who they are, somebody's page, and the pair itself.
	open := []string{"GET /api/creators/me", "GET /api/creators/by/:handle", "PUT /api/creators/by/:handle/block", "DELETE /api/creators/by/:handle/block", "GET " + answers, "POST " + answers}
	asked := 0
	for _, r := range w.srv.router.(*gin.Engine).Routes() {
		if !strings.HasPrefix(r.Path, "/api/creators/") || strings.HasPrefix(r.Path, "/api/creators/login") && r.Method == "POST" && !strings.Contains(r.Path, ":") || slices.Contains(open, r.Method+" "+r.Path) {
			continue
		}
		asked++
		path := strings.NewReplacer("/creations/:id", "/creations/"+id, ":build", build).Replace(r.Path)
		path = params.ReplaceAllString(path, uuid.NewString())
		body := map[string]any{"channel": "beta", "files": []any{}, "handle": "outra-ana", "name": "Ana", "terms": 1, "allow": true, "kind": "game", "username": zuri.name, "listed": true}
		if a := ana.person.call(r.Method, path, body); a.Status < 400 {
			t.Errorf("%s %s = %d %s", r.Method, r.Path, a.Status, a.Raw)
		}
		if a := ana.cli(r.Method, path, body); a.Status != 401 {
			t.Errorf("%s %s from the computer = %d", r.Method, r.Path, a.Status)
		}
	}
	if asked < 30 {
		t.Fatalf("only %d routes were asked", asked)
	}

	waiting := admin.waiting("open", ana)
	if len(waiting) != 2 || waiting[0].Creation != "" || waiting[0].Off || !waiting[1].Off {
		t.Fatalf("what the team reads = %+v", waiting)
	}
	admin.call("POST", "/api/admin/creations/answers/"+waiting[0].ID+"/close", map[string]string{"note": "Pedimos desculpa."}).is(204)
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'creator_answered' AND COALESCE(detail, '') = ''`, ana.id); n != 1 {
		t.Fatalf("she was told %d times", n)
	}
	admin.call("POST", account+"/open", nil).is(204)
	if n := len(ana.said()); n != 2 {
		t.Fatalf("with the account open again she reads %d", n)
	}
}
