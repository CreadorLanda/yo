package server

import (
	"encoding/json"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

type table struct {
	Board struct{ ID, Order string }
	Scope string
	Rows  []struct {
		Rank     int
		UserID   uuid.UUID `json:"user_id"`
		Username string
		Score    float64
		Me       bool
	}
	Me *struct {
		Rank  int
		Score float64
	}
	Shown string
}

func (p person) board(id, query string) table {
	p.w.t.Helper()
	var out table
	p.call("GET", "/api/creations/"+id+"/scores"+query, nil).is(200).into(&out)
	return out
}

func (b table) people() []uuid.UUID {
	out := []uuid.UUID{}
	for _, r := range b.Rows {
		out = append(out, r.UserID)
	}
	return out
}

func TestBoards(t *testing.T) {
	w := whole(t)
	maker, admin := w.maker("Ana"), w.member("admin")
	zuri, bento, kieza, outsider := w.person("Zuri", "ios"), w.person("Bento", "android"), w.person("Kieza", "web"), w.person("Fora", "ios")
	id := newID("corrida")
	maker.published(admin, aGame(id, "1.0.0", nil))
	group, other := w.chat("group", zuri, bento, kieza), w.chat("group", zuri, outsider)
	at := "/api/creations/" + id + "/scores"
	type kept struct {
		Best float64
		Rank *int
		New  bool
	}
	send := func(p person, board string, score float64, chat *uuid.UUID) (k kept) {
		t.Helper()
		p.call("POST", at, map[string]any{"board": board, "score": score, "chat_id": chat}).is(200).into(&k)
		return k
	}

	// What the manifest says cannot be, did not happen.
	for name, body := range map[string]map[string]any{
		"too fast": {"board": "time", "score": 999}, "too slow": {"board": "time", "score": 600001}, "less than nothing": {"board": "points", "score": -1}, "more than all": {"board": "points", "score": 1e300},
	} {
		if a := zuri.call("POST", at, body); a.Status != 422 {
			t.Errorf("%s = %d %s", name, a.Status, a.Raw)
		}
	}
	zuri.call("POST", at, map[string]any{"board": "nope", "score": 5}).says(404, "not_found")
	zuri.call("POST", at, map[string]any{"score": 5}).says(404, "not_found") // two boards, and it does not say which
	zuri.call("POST", at, map[string]any{"board": "points"}).says(400, "invalid_request")
	zuri.call("POST", at, `{"board":"points","score":"NaN"}`).says(400, "invalid_request")
	zuri.call("POST", at, `{"board":"points","score":1e999}`).says(400, "invalid_request")
	outsider.call("POST", at, map[string]any{"board": "points", "score": 5, "chat_id": group}).says(404, "not_found")
	outsider.call("GET", at+"?board=points&scope=chat&chat_id="+group.String(), nil).says(404, "not_found")

	// Which way is better is the board's to say.
	if k := send(zuri, "time", 5000, &group); k.Best != 5000 || !k.New || *k.Rank != 1 {
		t.Fatalf("the first time = %+v", k)
	}
	if k := send(zuri, "time", 7000, &group); k.Best != 5000 || k.New {
		t.Fatalf("a slower one = %+v", k)
	}
	if k := send(bento, "time", 4000, &group); *k.Rank != 1 {
		t.Fatalf("a faster one = %+v", k)
	}
	if k := send(zuri, "time", 6000, &group); *k.Rank != 2 || k.Best != 5000 {
		t.Fatalf("after it = %+v", k)
	}
	send(kieza, "time", 5000, &group)
	b := bento.board(id, "?board=time&scope=chat&chat_id="+group.String())
	if !slices.Equal(b.people(), []uuid.UUID{bento.id, zuri.id, kieza.id}) || b.Rows[1].Rank != 2 || b.Rows[2].Rank != 2 || !b.Rows[0].Me || b.Me.Rank != 1 || b.Board.Order != "asc" {
		t.Fatalf("the board of the group = %+v", b)
	}
	// The one of another chat is another one.
	if b = zuri.board(id, "?board=time&scope=chat&chat_id="+other.String()); len(b.Rows) != 0 || b.Me != nil {
		t.Fatalf("another chat = %+v", b)
	}
	if k := send(zuri, "time", 9000, &other); k.Best != 9000 || *k.Rank != 1 {
		t.Fatalf("in another chat = %+v", k)
	}

	// Whoever leaves the group is on its board no more.
	w.exec(`DELETE FROM chat_participants WHERE chat_id = $1 AND user_id = $2`, group, bento.id)
	if b = zuri.board(id, "?board=time&scope=chat&chat_id="+group.String()); !slices.Equal(b.people(), []uuid.UUID{zuri.id, kieza.id}) || b.Me.Rank != 1 {
		t.Fatalf("after somebody left = %+v", b)
	}
	bento.call("GET", at+"?board=time&scope=chat&chat_id="+group.String(), nil).says(404, "not_found")
	w.tidy()
	if n := w.one(`SELECT COUNT(*) FROM creation_scores WHERE chat_id = $1 AND user_id = $2`, group, bento.id); n != 0 {
		t.Fatal("what they had there stays")
	}

	// Among people somebody has a chat with, and among everybody who chose to be there.
	w.chat("direct", zuri, bento)
	if b = zuri.board(id, "?board=time&scope=friends"); !slices.Equal(b.people(), []uuid.UUID{bento.id, zuri.id}) || b.Shown != "friends" {
		t.Fatalf("friends = %+v", b)
	}
	if b = zuri.board(id, "?board=time&scope=all"); !slices.Equal(b.people(), []uuid.UUID{zuri.id}) {
		t.Fatalf("everybody, when nobody chose it = %+v", b)
	}
	w.exec(`INSERT INTO play_settings (user_id, ranking) VALUES ($1, 'everyone'), ($2, 'nobody') ON CONFLICT (user_id) DO UPDATE SET ranking = EXCLUDED.ranking`, kieza.id, bento.id)
	if b = zuri.board(id, "?board=time&scope=all"); !slices.Equal(b.people(), []uuid.UUID{zuri.id, kieza.id}) {
		t.Fatalf("everybody = %+v", b)
	}
	if b = zuri.board(id, "?board=time&scope=friends"); !slices.Equal(b.people(), []uuid.UUID{zuri.id}) {
		t.Fatalf("a friend who is shown to nobody = %+v", b)
	}
	w.exec(`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, kieza.id, zuri.id)
	if b = zuri.board(id, "?board=time&scope=all"); !slices.Equal(b.people(), []uuid.UUID{zuri.id}) {
		t.Fatalf("with somebody who blocked them = %+v", b)
	}
	for _, bad := range []string{"?board=time&scope=world", "?board=time&scope=chat", "?board=time&scope=friends&chat_id=" + group.String(), "?board=time&scope=chat&chat_id=x"} {
		zuri.call("GET", at+bad, nil).says(400, "invalid_request")
	}

	// A game that did not ask for boards has none, whatever it sends.
	quiet := newID("quieto")
	maker.published(admin, aGame(quiet, "1.0.0", map[string]any{"permissions": []string{"storage"}, "leaderboards": []any{}}))
	zuri.call("POST", "/api/creations/"+quiet+"/scores", map[string]any{"board": "time", "score": 5000}).says(403, "not_asked_for")
	zuri.call("GET", "/api/creations/"+quiet+"/scores?scope=friends", nil).says(403, "not_asked_for")

	// Many at once from one person: the best one stays.
	var wg sync.WaitGroup
	for i := range 20 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			kieza.call("POST", at, map[string]any{"board": "points", "score": 100 + i*7%20, "chat_id": group}).is(200)
		}()
	}
	wg.Wait()
	if b = kieza.board(id, "?board=points&scope=chat&chat_id="+group.String()); len(b.Rows) != 1 || b.Rows[0].Score != 119 {
		t.Fatalf("the best of twenty = %+v", b)
	}
}

func TestProgress(t *testing.T) {
	w := whole(t)
	maker, admin := w.maker("Ana"), w.member("admin")
	zuri, bento := w.person("Zuri", "ios"), w.person("Bento", "android")
	id := newID("corrida")
	maker.published(admin, aGame(id, "1.0.0", nil))
	at := "/api/creations/" + id + "/save"
	type save struct {
		Data  json.RawMessage
		Turn  int64
		Error string
	}
	var s save
	zuri.call("GET", at, nil).is(200).into(&s)
	if string(s.Data) != "null" || s.Turn != 0 {
		t.Fatalf("before anything = %s", s.Data)
	}
	put := func(p person, data any, turn int64) answer {
		return p.call("PUT", at, map[string]any{"data": data, "turn": turn})
	}
	put(zuri, map[string]any{"nivel": 3, "segredo": "papagaio-dourado"}, 5).is(204)
	// The same one again, because the answer was lost, is no trouble.
	put(zuri, map[string]any{"nivel": 3, "segredo": "papagaio-dourado"}, 5).is(204)
	put(zuri, map[string]any{"nivel": 1}, 5).is(409).into(&s)
	if s.Error != "older" || s.Turn != 5 || !strings.Contains(string(s.Data), "papagaio-dourado") {
		t.Fatalf("another one with the same turn = %+v %s", s, s.Data)
	}
	put(zuri, map[string]any{"nivel": 1}, 4).is(409)
	put(zuri, map[string]any{"nivel": 4, "segredo": "papagaio-dourado"}, 6).is(204)
	put(zuri, 1, 0).says(400, "invalid_request")
	put(zuri, 1, -3).says(400, "invalid_request")
	zuri.call("PUT", at, map[string]any{"turn": 7}).says(400, "invalid_request")
	put(zuri, strings.Repeat("a", 64<<10), 7).says(413, "too_big")
	put(zuri, strings.Repeat("a", 200<<10), 7).says(413, "too_big")
	put(zuri, strings.Repeat("a", 64<<10-2), 7).is(204)
	put(zuri, map[string]any{"nivel": 4, "segredo": "papagaio-dourado"}, 8).is(204)
	bento.call("GET", at, nil).is(200).into(&s)
	if string(s.Data) != "null" {
		t.Fatalf("somebody else reads %s", s.Data)
	}

	// The database says neither who, nor in what, nor anything of what it is.
	if n := w.one(`SELECT COUNT(*) FROM creation_saves WHERE data LIKE '%papagaio%' OR data LIKE '%nivel%' OR person = sha256($1::bytea) OR creation = sha256($2::bytea)`, []byte(zuri.id.String()), []byte(id)); n != 0 {
		t.Fatal("what a game keeps can be read in the database")
	}
	// Two phones at once: the later one stays, whichever comes first.
	var wg sync.WaitGroup
	for i := range 20 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if a := put(zuri, map[string]int64{"n": int64(100 + i)}, int64(100+i)); a.Status != 204 && a.Status != 409 {
				t.Errorf("= %d %s", a.Status, a.Raw)
			}
		}()
	}
	wg.Wait()
	zuri.call("GET", at, nil).is(200).into(&s)
	if s.Turn != 119 || string(s.Data) != `{"n":119}` {
		t.Fatalf("after two phones = %d %s", s.Turn, s.Data)
	}

	// Ours keep it too, and a mod or a game that did not ask does not.
	zuri.call("PUT", "/api/creations/trumuno/save", map[string]any{"data": 1, "turn": 1}).is(204)
	mod := newID("mod")
	maker.published(admin, aMod(mod, "1.0.0", nil))
	zuri.call("PUT", "/api/creations/"+mod+"/save", map[string]any{"data": 1, "turn": 1}).says(403, "not_asked_for")

	// Whoever tests one keeps their progress in it as well.
	test := newID("teste")
	maker.send("beta", aGame(test, "0.1.0", nil))
	zuri.call("PUT", "/api/creations/"+test+"/save", map[string]any{"data": 1, "turn": 1}).says(404, "not_found")
	zuri.call("POST", "/api/testing/invites/"+maker.link(test, nil).Code, nil).is(204)
	zuri.call("PUT", "/api/creations/"+test+"/save", map[string]any{"data": 1, "turn": 1}).is(204)
	zuri.call("POST", "/api/creations/"+test+"/scores", map[string]any{"board": "points", "score": 5}).is(200)

	// It goes after two years without playing. Whoever only opened it played.
	kept := func() int64 {
		return w.one(`SELECT COUNT(*) FROM creation_saves WHERE updated_at < NOW() - INTERVAL '1 year'`)
	}
	w.exec(`UPDATE creation_saves SET updated_at = NOW() - INTERVAL '23 months'`)
	before := kept()
	zuri.call("GET", "/api/creations/"+test+"/save", nil).is(200)
	if after := kept(); after != before-1 {
		t.Fatalf("of %d that nobody opened for long there are %d, after one was opened", before, after)
	}
}

// Whoever tests a version of a game that is out has two of them, and what is new in the
// one under test works. It does not change what everybody else has.
func TestWhatIsNewInATestWorks(t *testing.T) {
	w := whole(t)
	ana, admin, zuri, bento := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios"), w.person("Bento", "ios")
	id := newID("corrida")
	points := func(most int) []map[string]any {
		return []map[string]any{{"id": "points", "name": map[string]string{"pt": "Pontos", "en": "Points"}, "order": "desc", "min": 0, "max": most}}
	}
	ana.published(admin, aGame(id, "1.0.0", map[string]any{"permissions": []string{"rooms"}, "leaderboards": []any{}}))
	ana.send("beta", aGame(id, "1.1.0", map[string]any{"leaderboards": points(1000)}))
	zuri.call("POST", "/api/testing/invites/"+ana.link(id, nil).Code, nil).is(204)
	save, scores := "/api/creations/"+id+"/save", "/api/creations/"+id+"/scores"
	result := func(n float64) map[string]any { return map[string]any{"board": "points", "score": n} }
	zuri.call("PUT", save, map[string]any{"data": 1, "turn": 1}).is(204)
	zuri.call("GET", save, nil).is(200)
	zuri.call("POST", scores, result(5)).is(200)
	if b := zuri.board(id, "?board=points"); len(b.Rows) != 1 || b.Rows[0].Score != 5 {
		t.Fatalf("the new board = %+v", b)
	}
	bento.call("PUT", save, map[string]any{"data": 1, "turn": 1}).says(403, "not_asked_for")
	bento.call("POST", scores, result(5)).says(403, "not_asked_for")

	// It comes out, and the next test allows more. Whoever has the one of the gallery sees
	// only what is possible in it.
	ana.published(admin, aGame(id, "1.1.0", map[string]any{"leaderboards": points(1000)}))
	ana.send("beta", aGame(id, "1.2.0", map[string]any{"leaderboards": points(5000)}))
	w.exec(`INSERT INTO play_settings (user_id, ranking) VALUES ($1, 'everyone')`, zuri.id)
	zuri.call("POST", scores, result(3000)).is(200)
	bento.call("POST", scores, result(3000)).says(422, "impossible_score")
	bento.call("POST", scores, result(900)).is(200)
	if b := bento.board(id, "?board=points&scope=all"); len(b.Rows) != 1 || b.Rows[0].Score != 900 || b.Rows[0].Rank != 1 {
		t.Fatalf("a result that only a test allows is on the board of everybody = %+v", b)
	}
	if b := zuri.board(id, "?board=points"); len(b.Rows) != 1 || b.Rows[0].Score != 3000 {
		t.Fatalf("for whoever tests it = %+v", b)
	}
	// Whoever leaves the test is back to the one that everybody has.
	zuri.call("DELETE", "/api/testing/"+id, nil).is(204)
	zuri.call("POST", scores, result(3000)).says(422, "impossible_score")
	zuri.call("PUT", save, map[string]any{"data": 2, "turn": 2}).is(204)
}

// What the page of a permission says: whoever is in the chat sees a result that was
// played from it, and so does whoever has a chat of two with that person. Nobody else,
// unless they chose so.
func TestWhoSeesAResult(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	zuri, bento, kieza, nobody := w.person("Zuri", "ios"), w.person("Bento", "ios"), w.person("Kieza", "ios"), w.person("Fora", "ios")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", nil))
	group := w.chat("group", zuri, kieza)
	w.chat("direct", zuri, bento)
	w.chat("group", zuri, nobody)
	zuri.call("POST", "/api/creations/"+id+"/scores", map[string]any{"board": "points", "score": 7, "chat_id": group}).is(200)
	sees := func(p person, query string) bool {
		return slices.Contains(p.board(id, "?board=points&"+query).people(), zuri.id)
	}
	here := "scope=chat&chat_id=" + group.String()
	for name, c := range map[string]struct {
		ranking string
		who     person
		query   string
		want    bool
	}{
		"in the group": {"friends", kieza, here, true}, "with a chat of two": {"friends", bento, "scope=friends", true}, "only in another group": {"friends", nobody, "scope=friends", false},
		"anybody": {"friends", nobody, "scope=all", false}, "anybody, if they chose so": {"everyone", nobody, "scope=all", true},
		"with a chat of two, if they chose nobody": {"nobody", bento, "scope=friends", false}, "in the group, if they chose nobody": {"nobody", kieza, here, true},
	} {
		w.exec(`INSERT INTO play_settings (user_id, ranking) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET ranking = EXCLUDED.ranking`, zuri.id, c.ranking)
		if got := sees(c.who, c.query); got != c.want {
			t.Errorf("%s sees it: %v", name, got)
		}
	}
	nobody.call("GET", "/api/creations/"+id+"/scores?board=points&"+here, nil).says(404, "not_found")
	// And the words of the permission do not speak of the group alone.
	for _, lang := range []string{"pt", "en"} {
		if says := creations.Means("leaderboard").In(lang); strings.Contains(says, "grupo") || strings.Contains(says, "group") {
			t.Errorf("%s: %s", lang, says)
		}
	}
}
