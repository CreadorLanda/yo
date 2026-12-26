package server

import (
	"fmt"
	"net/url"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

type found struct {
	Items []item  `json:"items"`
	Next  *string `json:"next"`
}

func (p person) finds(query string) found {
	p.w.t.Helper()
	var f found
	p.call("GET", "/api/creations"+query, nil).is(200).into(&f)
	return f
}

func ids(list []item) []string {
	out := []string{}
	for _, it := range list {
		out = append(out, it.ID)
	}
	return out
}

func TestFindingThings(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	mark := strings.ReplaceAll(uuid.NewString()[:8], "-", "")
	things := map[string]packed{
		"corrida": aGame(newID("corrida"), "1.0.0", map[string]any{"name": "Corrida " + mark, "category": "racing"}),
		"accent":  aGame(newID("oware"), "1.0.0", map[string]any{"name": "Ação " + mark, "category": "cards", "tags": []string{"sementes"}}),
		"percent": aMod(newID("conta"), "1.0.0", map[string]any{"name": "100% " + mark, "category": "tools"}),
	}
	id := map[string]string{}
	for name, p := range things {
		id[name] = ana.published(admin, p).Version.Creation
	}
	q := func(words string) []string { return ids(zuri.finds("?q=" + url.QueryEscape(words)).Items) }
	for words, want := range map[string][]string{
		mark:                      {id["corrida"], id["accent"], id["percent"]},
		"CORRIDA " + mark:         {id["corrida"]},
		"acao " + mark:            {id["accent"]},
		"AÇÃO " + mark:            {id["accent"]},
		mark + " sementes":        {id["accent"]},
		ana.handle + " " + mark:   {id["corrida"], id["accent"], id["percent"]},
		mark + " nada-disto":      {},
		mark + " %":               {id["percent"]},
		mark + " _":               {},
		mark + ` \`:               {},
		mark + " ' OR 1=1 --":     {},
		mark + " corrida\x00":     {id["corrida"]},
		"   " + mark + "   100% ": {id["percent"]},
	} {
		got := q(words)
		slices.Sort(got)
		slices.Sort(want)
		if !slices.Equal(got, want) {
			t.Errorf("%q finds %v, and not %v", words, got, want)
		}
	}
	if got := ids(zuri.finds("?kind=game&category=cards&q=" + mark).Items); !slices.Equal(got, []string{id["accent"]}) {
		t.Errorf("by kind and category = %v", got)
	}
	for _, bad := range []string{"?kind=virus", "?before=nonsense", "?q=" + strings.Repeat("a", 201), "?before=" + strings.Repeat("A", 500)} {
		zuri.call("GET", "/api/creations"+bad, nil).says(400, "invalid_request")
	}
	zuri.finds("?limit=100000")
	zuri.finds("?limit=-1")

	// Ours are among the others, and somebody blocked is not.
	if !slices.Contains(ids(zuri.finds("?q=papagaio").Items), "papagaio") {
		t.Error("ours are not found")
	}
	zuri.call("PUT", "/api/creations/"+id["corrida"]+"/block", nil).is(204)
	if got := q(mark); slices.Contains(got, id["corrida"]) || len(got) != 2 {
		t.Errorf("after hiding one = %v", got)
	}
	if c := zuri.creation(id["corrida"]); !c.Blocked {
		t.Error("whoever hid it cannot undo it from its page")
	}
	zuri.call("PUT", "/api/creators/by/"+ana.handle+"/block", nil).is(204)
	if got := q(mark); len(got) != 0 {
		t.Errorf("after hiding its creator = %v", got)
	}
	var hidden struct {
		Items    []item
		Creators []struct{ Handle string }
	}
	zuri.call("GET", "/api/creations/blocked", nil).is(200).into(&hidden)
	if len(hidden.Items) != 1 || len(hidden.Creators) != 1 || hidden.Creators[0].Handle != ana.handle {
		t.Errorf("what is hidden = %+v", hidden)
	}
	// It is hidden from them alone.
	if got := ids(admin.finds("?q=" + mark).Items); len(got) != 3 {
		t.Errorf("somebody else finds %v", got)
	}
	zuri.call("DELETE", "/api/creators/by/"+ana.handle+"/block", nil).is(204)
	zuri.call("DELETE", "/api/creations/"+id["corrida"]+"/block", nil).is(204)
	if got := q(mark); len(got) != 3 {
		t.Errorf("after showing them again = %v", got)
	}
}

func TestPagesOfTheGalleryMissNothing(t *testing.T) {
	w := whole(t)
	ana, zuri := w.maker("Ana"), w.person("Zuri", "ios")
	mark := "p" + strings.ReplaceAll(uuid.NewString()[:8], "-", "")
	// Many with the same number of people, and some that came at the same moment.
	w.exec(`INSERT INTO creations (id, creator_id, kind, name, category, card, search, users, build, published_at)
		SELECT $1 || '.n' || LPAD(n::text, 3, '0'), c.id, 'game', 'N' || n, 'other', '{"about":{"pt":"a","en":"a"},"release":"1.0.0","age_rating":"4+","icon":"i.png","size":1,"hash":"`+strings.Repeat("a", 64)+`","category":"other"}'::jsonb, $1, (n / 10) * 5, gen_random_uuid(), NOW() - make_interval(secs => (n / 7))
		FROM creators c, generate_series(1, 57) AS n WHERE c.user_id = $2`, "ao."+mark, ana.id)
	for _, sort := range []string{"used", "new"} {
		seen := map[string]bool{}
		order := []item{}
		next := ""
		for pages := 0; pages < 20; pages++ {
			f := zuri.finds("?limit=10&sort=" + sort + "&q=" + mark + next)
			for _, it := range f.Items {
				if seen[it.ID] {
					t.Fatalf("%s: %s came twice", sort, it.ID)
				}
				seen[it.ID] = true
				order = append(order, it)
			}
			if f.Next == nil {
				break
			}
			next = "&before=" + url.QueryEscape(*f.Next)
		}
		if len(seen) != 57 {
			t.Fatalf("%s: %d of 57", sort, len(seen))
		}
		for i := 1; i < len(order) && sort == "used"; i++ {
			if order[i].Users > order[i-1].Users {
				t.Fatalf("%s: %d after %d", sort, order[i].Users, order[i-1].Users)
			}
		}
	}
}

func TestOneNumberAndNobodysName(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	zuri, bento := w.person("Zuri", "ios"), w.person("Bento", "android")
	id := newID("abanar")
	ana.published(admin, aMod(id, "1.0.0", nil))
	for range 3 {
		zuri.call("POST", "/api/creations/"+id+"/installs", nil).is(204)
	}
	bento.call("POST", "/api/creations/"+id+"/installs", nil).is(204)
	bento.call("POST", "/api/creations/ao.nada.aqui/installs", nil).says(404, "not_found")
	if c := zuri.creation(id); c.Users != 2 {
		t.Fatalf("two people = %d", c.Users)
	}
	// No table says who, and neither does what is remembered for a month.
	rows, err := w.pool.Query(t.Context(), `SELECT c.table_name, c.column_name FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.table_name LIKE 'creation%' AND c.udt_name = 'uuid'`)
	if err != nil {
		t.Fatal(err)
	}
	type column struct{ table, name string }
	var columns []column
	for rows.Next() {
		var c column
		if err := rows.Scan(&c.table, &c.name); err != nil {
			t.Fatal(err)
		}
		columns = append(columns, c)
	}
	for _, c := range columns {
		if n := w.one(fmt.Sprintf(`SELECT COUNT(*) FROM %s WHERE %s = $1`, c.table, c.name), zuri.id); n != 0 {
			t.Errorf("%s.%s says that somebody has something", c.table, c.name)
		}
	}
	keys, err := w.srv.rdb.Keys(t.Context(), "*").Result()
	if err != nil {
		t.Fatal(err)
	}
	marks := 0
	for _, k := range keys {
		if strings.HasPrefix(k, "mark:yes:") {
			marks++
			if strings.Contains(k, zuri.id.String()) || strings.Contains(k, id) || len(k) != len("mark:yes:")+64 {
				t.Errorf("what is remembered says who: %s", k)
			}
			if ttl := w.srv.rdb.TTL(t.Context(), k).Val(); ttl <= 0 || ttl.Hours() > 30*24 {
				t.Errorf("it is remembered for %s", ttl)
			}
		}
	}
	if marks < 2 {
		t.Errorf("%d marks", marks)
	}
	// Its creator has the number, and nothing else.
	var st struct {
		Users    int64
		Testers  int
		Versions []struct{}
		Days     []struct{}
	}
	ana.cli("GET", "/api/creators/creations/"+id+"/stats", nil).is(200).into(&st)
	if st.Users != 2 || st.Testers != 0 || len(st.Versions) != 0 || len(st.Days) != 0 {
		t.Fatalf("what a creator sees = %+v", st)
	}
}

func TestFavorites(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("abanar")
	ana.published(admin, aMod(id, "1.0.0", nil))
	zuri.call("PUT", "/api/creations/"+id+"/favorite", nil).is(204)
	zuri.call("PUT", "/api/creations/"+id+"/favorite", nil).is(204)
	zuri.call("PUT", "/api/creations/papagaio/favorite", nil).is(204)
	zuri.call("PUT", "/api/creations/ao.nada.aqui/favorite", nil).says(404, "not_found")
	var f found
	zuri.call("GET", "/api/creations/favorites", nil).is(200).into(&f)
	if got := ids(f.Items); !slices.Equal(got, []string{"papagaio", id}) {
		t.Fatalf("favorites = %v", got)
	}
	if c := zuri.creation(id); !c.Favorite {
		t.Fatal("its page does not say so")
	}
	admin.call("POST", "/api/admin/creations/"+id+"/off", map[string]string{"reason": "x"}).is(204)
	zuri.call("GET", "/api/creations/favorites", nil).is(200).into(&f)
	if len(f.Items) != 1 {
		t.Fatalf("with one switched off = %v", ids(f.Items))
	}
	zuri.call("DELETE", "/api/creations/"+id+"/favorite", nil).is(204)
	zuri.call("DELETE", "/api/creations/papagaio/favorite", nil).is(204)
	zuri.call("GET", "/api/creations/favorites", nil).is(200).into(&f)
	if len(f.Items) != 0 {
		t.Fatalf("after taking them away = %v", ids(f.Items))
	}
}

func TestTheFirstPage(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", nil))
	admin.call("POST", "/api/admin/creations/"+id+"/featured", map[string]bool{"featured": true}).is(204)
	admin.call("POST", "/api/admin/creations/papagaio/featured", map[string]bool{"featured": true}).says(404, "not_found")
	var home struct {
		Open     bool
		Sections []struct {
			ID    string
			Title map[string]string
			Kind  string
			Items []item
		}
	}
	zuri.call("GET", "/api/creations/home", nil).is(200).into(&home)
	seen := map[string][]string{}
	for _, s := range home.Sections {
		seen[s.ID] = ids(s.Items)
		if s.Title["pt"] == "" || s.Title["en"] == "" || len(s.Items) == 0 || len(s.Items) > 20 {
			t.Errorf("the section %s = %v, %d things", s.ID, s.Title, len(s.Items))
		}
	}
	if !home.Open || !slices.Contains(seen["featured"], id) || !slices.Contains(seen["new"], id) || !slices.Contains(seen["games"], id) || slices.Contains(seen["new"], "papagaio") {
		t.Fatalf("the first page = %+v", seen)
	}
}

func TestAGalleryThatIsNotOpen(t *testing.T) {
	w := whole(t, func(c *config.Config) { c.Creations.Open, c.Creations.CreatorsOpen = false, false })
	admin, zuri, bento := w.member("admin"), w.person("Zuri", "ios"), w.person("Bento", "android")

	// Only who was invited becomes a creator.
	var me struct{ Open bool }
	bento.call("GET", "/api/creators/me", nil).is(200).into(&me)
	join := map[string]any{"handle": "h" + uuid.NewString()[:8], "name": "Bento", "terms": 1}
	if me.Open {
		t.Fatal("it is open")
	}
	bento.call("POST", "/api/creators/me", join).says(403, "creators_not_open")
	admin.call("POST", "/api/admin/creators/guests", map[string]string{"username": "ninguem_com_este_nome"}).says(404, "not_found")
	admin.call("POST", "/api/admin/creators/guests", map[string]string{"username": "@" + strings.ToUpper(bento.name)}).is(204)
	var guests struct {
		Items []struct {
			UserID   string `json:"user_id"`
			Username string
		}
	}
	admin.call("GET", "/api/admin/creators/guests", nil).is(200).into(&guests)
	if len(guests.Items) == 0 || guests.Items[0].Username != bento.name {
		t.Fatalf("the guests = %+v", guests)
	}
	bento.call("GET", "/api/creators/me", nil).is(200).into(&me)
	if !me.Open {
		t.Fatal("a guest may not")
	}
	bento.call("POST", "/api/creators/me", join).is(201)
	m := maker{person: bento, handle: join["handle"].(string)}
	m.token = m.computer("x")
	id := newID("corrida")
	m.published(admin, aGame(id, "1.0.0", nil))

	// Everybody else is told that it is not open, and sees ours alone.
	var home struct {
		Open     bool
		Sections []struct{}
	}
	zuri.call("GET", "/api/creations/home", nil).is(200).into(&home)
	if home.Open || len(home.Sections) != 0 {
		t.Fatalf("the first page = %+v", home)
	}
	if f := zuri.finds("?q=corrida"); len(f.Items) != 0 {
		t.Fatalf("a search = %v", ids(f.Items))
	}
	for _, path := range []string{"/api/creations/" + id, "/api/creators/by/" + m.handle} {
		zuri.call("GET", path, nil).says(404, "not_found")
	}
	for _, path := range []string{"/installs", "/reports", "/errors", "/scores"} {
		zuri.call("POST", "/api/creations/"+id+path, map[string]any{"reason": "spam", "score": 1, "build": uuid.New()}).says(404, "not_found")
	}
	zuri.call("PUT", "/api/creations/"+id+"/save", map[string]any{"data": 1, "turn": 1}).says(404, "not_found")
	if c := zuri.creation("papagaio"); !c.House || c.URL == "" {
		t.Fatal("ours are not there")
	}
	// Creators and the team see it, and so does whoever tests something.
	for _, p := range []person{bento, admin} {
		p.call("GET", "/api/creations/home", nil).is(200).into(&home)
		if home.Open || len(home.Sections) == 0 {
			t.Fatalf("for the pilot = %+v", home)
		}
		p.creation(id)
	}
	m.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": zuri.name}).is(204)
	zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	zuri.call("POST", "/api/testing/"+id+"/accept", nil).is(204)
	zuri.creation(id)
}

func TestWithoutAKeyOursGoOn(t *testing.T) {
	w := whole(t, func(c *config.Config) {
		c.Env = "prod"
		c.HTTP.CORSOrigins = nil
	})
	zuri := w.person("Zuri", "ios")
	for _, r := range [][2]string{{"GET", "/api/creators/me"}, {"POST", "/api/creators/me"}, {"GET", "/api/creators/creations"}, {"POST", "/api/creators/uploads"}, {"GET", "/api/testing"}, {"GET", "/api/creations/revoked"}, {"POST", "/api/creators/login"}} {
		zuri.call(r[0], r[1], map[string]any{}).says(503, "creations_off")
	}
	var keys struct{ Keys []string }
	w.get("/api/creations/keys").is(200).into(&keys)
	if keys.Keys == nil || len(keys.Keys) != 0 {
		t.Fatalf("keys = %v", keys.Keys)
	}
	if c := zuri.creation("trumuno"); !c.House {
		t.Fatal("ours are gone")
	}
	w.get(zuri.creation("trumuno").URL + "index.html").is(200)
	zuri.call("PUT", "/api/creations/trumuno/save", map[string]any{"data": map[string]int{"a": 1}, "turn": 1}).is(204)
	w.get("/z").is(200)
}

func TestAModShowsItselfWithItsFirstPicture(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id, plain := newID("contas"), newID("abanar")
	p := aMod(id, "1.0.0", map[string]any{"screens": []string{"um.png", "dois.png"}})
	p["um.png"], p["dois.png"] = pictureOf(540, 1170, 40), pictureOf(540, 1170, 90)
	s := ana.published(admin, p)
	ana.published(admin, aMod(plain, "1.0.0", nil))
	want := "/m/" + id + "/" + s.Version.Hash + "/um.png"
	if c := zuri.creation(id); c.Cover != want {
		t.Fatalf("its page shows %q, want %q", c.Cover, want)
	}
	if c := zuri.creation(plain); c.Cover != "" {
		t.Fatalf("one with no pictures shows %q", c.Cover)
	}
	// Under test it is the same.
	test := aMod(id, "1.1.0", map[string]any{"screens": []string{"dois.png"}})
	test["dois.png"] = p["dois.png"]
	b := ana.send("beta", test)
	ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": zuri.name}).is(204)
	if raw := string(zuri.call("GET", "/api/testing", nil).is(200).Raw); !strings.Contains(raw, "/m/"+id+"/"+b.Version.Hash+"/dois.png") {
		t.Fatalf("the test shows nothing of it: %s", raw)
	}
}
