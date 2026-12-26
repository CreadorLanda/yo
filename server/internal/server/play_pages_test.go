package server

import (
	"net/url"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/livekit/protocol/auth"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

// aTable is one as somebody at it reads it.
type aTable struct {
	ID     uuid.UUID `json:"id"`
	Game   string    `json:"game"`
	Opened bool      `json:"opened"`
	Web    *struct {
		ID, Build, Name string
		Seats           int
	} `json:"web"`
	MaxPlayers int `json:"max_players"`
	People     []struct {
		UserID uuid.UUID `json:"user_id"`
		Seat   int       `json:"seat"`
	} `json:"people"`
}

// A game that a creator made, at a table: everybody there has the build that it
// began with, whatever comes out or goes meanwhile, and nobody goes on with one
// that the team switched off.
func TestACreatorsGameAtATable(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	bia, caio, dina := w.person("Bia", "android"), w.person("Caio", "ios"), w.person("Dina", "web")
	chat := w.chat("group", bia, caio, dina)
	meet := "/api/play/chats/" + chat.String() + "?web=1"
	id := newID("corrida")
	first := ana.published(admin, aGame(id, "1.0.0", nil))

	alone := newID("sozinho")
	ana.published(admin, aGame(alone, "1.0.0", map[string]any{"permissions": []string{"storage"}, "leaderboards": []any{}}))
	for _, game := range []string{alone, newID("nada"), "papagaio", id + "/../x"} {
		bia.call("POST", meet, map[string]string{"game": "web:" + game}).says(400, "unknown_game")
	}

	var at aTable
	bia.call("POST", meet, map[string]string{"game": "web:" + id}).is(200).into(&at)
	if !at.Opened || at.Web == nil || at.Web.ID != id || at.Web.Name != "Corrida" || at.Web.Seats != 4 || at.Web.Build != first.Version.Build.String() {
		t.Fatalf("the table = %+v with %+v", at, at.Web)
	}
	table := "/api/play/tables/" + at.ID.String()

	// Another version comes out. Whoever arrives plays the one of the table, and can fetch that very one.
	second := ana.published(admin, aGame(id, "1.1.0", nil))
	if c := caio.creation(id); c.Release != "1.1.0" {
		t.Fatalf("in the gallery = %s", c.Release)
	}
	var same aTable
	caio.call("POST", meet, map[string]string{"game": "web:" + id}).is(200).into(&same)
	if same.ID != at.ID || same.Opened || same.Web.Build != at.Web.Build || len(same.People) != 2 {
		t.Fatalf("met at %+v", same)
	}
	var c whole1
	caio.call("GET", "/api/creations/"+id+"?build="+url.QueryEscape(same.Web.Build), nil).is(200).into(&c)
	if c.Release != "1.0.0" || !strings.Contains(c.URL, first.Version.Hash) {
		t.Fatalf("the version of the table = %s at %s", c.Release, c.URL)
	}
	w.get(c.URL + "index.html").is(200)

	// The first one is switched off, and the second is not: those people stop, and the next table is of the second.
	caio.call("POST", table+"/heartbeat", nil).is(200)
	admin.call("POST", "/api/admin/creations/"+id+"/off", map[string]any{"reason": "x", "build": first.Version.Build}).is(204)
	dina.call("POST", table+"/join", nil).says(400, "unknown_game")
	caio.call("POST", table+"/heartbeat", nil).says(404, "not_at_table")
	bia.call("POST", table+"/heartbeat", nil).says(404, "not_at_table")
	bia.call("GET", table+"?web=1", nil).says(404, "no_table")
	dina.call("POST", meet, map[string]string{"game": "web:" + id}).is(200).into(&at)
	if !at.Opened || at.Web.Build != second.Version.Build.String() {
		t.Fatalf("the next table = %+v with %+v", at, at.Web)
	}

	// Ana erases her account. What she made goes from the gallery, and the ones who are playing finish.
	dina.call("GET", "/api/creations/"+id, nil).is(200).into(&c)
	ana.call("DELETE", "/api/users/me", map[string]any{}).is(204)
	dina.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	dina.call("POST", "/api/play/tables/"+at.ID.String()+"/heartbeat", nil).is(200)
	w.get(c.URL + "index.html").is(200)
}

// The wire of a table is a room of its own on LiveKit, and only for who is there.
func TestTheWireOfATable(t *testing.T) {
	w := whole(t, func(c *config.Config) {
		c.LiveKit = config.LiveKitConfig{URL: "ws://127.0.0.1:1", APIKey: "key", APISecret: strings.Repeat("s", 32)}
	})
	ana, admin := w.maker("Ana"), w.member("admin")
	bia, caio := w.person("Bia", "android"), w.person("Caio", "ios")
	chat := w.chat("direct", bia, caio)
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", map[string]any{"players": map[string]int{"min": 1, "max": 1}}))
	var at aTable
	bia.call("POST", "/api/play/chats/"+chat.String()+"?web=1", map[string]string{"game": "web:" + id}).is(200).into(&at)
	table := "/api/play/tables/" + at.ID.String()
	caio.call("GET", table+"/wire", nil).says(404, "not_at_table")
	caio.call("POST", table+"/join", nil).is(200)

	for who, sends := range map[*person]bool{&bia: true, &caio: false} {
		var wire struct {
			URL, Token, Room string
			Seat             *int
		}
		who.call("GET", table+"/wire", nil).is(200).into(&wire)
		v, err := auth.ParseAPIToken(wire.Token)
		if err != nil {
			t.Fatal(err)
		}
		_, grants, err := v.Verify(strings.Repeat("s", 32))
		if err != nil {
			t.Fatal(err)
		}
		g := grants.Video
		if wire.Room != "game:"+at.ID.String() || g.Room != wire.Room || !g.RoomJoin || v.Identity() != who.id.String() || grants.Name != "" || (wire.Seat != nil) != sends {
			t.Errorf("%s was let into %+v with %+v", who.name, wire, g)
		}
		if g.GetCanPublishData() != sends || g.GetCanPublish() || !g.GetCanSubscribe() || g.RoomAdmin || g.RoomCreate {
			t.Errorf("%s may do %+v", who.name, g)
		}
	}
}

// A version under test has tables too, for whoever may run it. The others are told
// that it is under test and by whom it is made, and nothing of it opens for them.
func TestATableForAVersionUnderTest(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	bia, caio, dina := w.person("Bia", "android"), w.person("Caio", "ios"), w.person("Dina", "web")
	chat := w.chat("group", ana.person, bia, caio, dina)
	w.chat("direct", ana.person, bia)
	w.chat("direct", ana.person, caio)
	w.chat("direct", bia, caio)
	id := newID("corrida")
	first := ana.send("beta", aGame(id, "0.1.0", nil))
	build := first.Version.Build.String()
	invite := func(p person) {
		ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": p.name}).is(204)
	}
	invite(bia)
	invite(caio)
	bia.call("POST", "/api/testing/"+id+"/accept", nil).is(204)

	meet := "/api/play/chats/" + chat.String() + "?web=1"
	game := map[string]string{"game": "web:" + id, "build": build}
	// It is not in the gallery, so without saying which version there is none for whoever does not test it. Whoever was only invited is not in yet.
	dina.call("POST", meet, map[string]string{"game": "web:" + id}).says(400, "unknown_game")
	for _, who := range []person{caio, dina} {
		who.call("POST", meet, game).says(403, "test_only")
		who.call("POST", "/api/play/tables", game).says(403, "test_only")
	}
	bia.call("POST", meet, map[string]string{"game": "web:" + newID("outra"), "build": build}).says(400, "unknown_game")
	bia.call("POST", meet, map[string]string{"game": "web:" + id, "build": uuid.NewString()}).says(400, "unknown_game")

	var at struct {
		aTable
		Web struct{ Build, Channel, By, Name string } `json:"web"`
	}
	bia.call("POST", meet, game).is(200).into(&at)
	if !at.Opened || at.Web.Build != build || at.Web.Channel != "beta" || at.Web.By != "Ana" {
		t.Fatalf("the table = %+v", at)
	}
	table := "/api/play/tables/" + at.ID.String()
	// Whoever makes it sits down without being a tester of theirs.
	ana.person.call("POST", table+"/join", nil).is(200)
	var c whole1
	ana.person.call("GET", "/api/creations/"+id+"?build="+build, nil).is(200).into(&c)
	if c.Seal == "" {
		t.Fatal("its creator has no seal for it")
	}

	door := func(p person) string {
		t.Helper()
		var in struct {
			Tables []struct {
				Can string
				Web struct{ Channel, By, Name string }
			}
		}
		p.call("GET", meet, nil).is(200).into(&in)
		var card struct{ Can string }
		p.call("GET", table+"/card?web=1", nil).is(200).into(&card)
		if len(in.Tables) != 1 || in.Tables[0].Can != card.Can || in.Tables[0].Web.Name != "Corrida" || in.Tables[0].Web.By != "Ana" {
			t.Fatalf("what is seen of it = %+v and %+v", in, card)
		}
		return card.Can
	}
	for who, can := range map[*person]string{&bia: "in", &caio: "testing", &dina: "testing"} {
		if got := door(*who); got != can {
			t.Errorf("%s: %s", who.name, got)
		}
	}
	for _, who := range []person{caio, dina} {
		who.call("POST", table+"/join", nil).says(403, "test_only")
		who.call("GET", table+"/wire", nil).says(404, "not_at_table")
		who.call("GET", "/api/creations/"+id+"?build="+build, nil).says(404, "not_found")
	}
	// On the home page of a friend it is there for whoever may run it, and nobody else hears of it.
	shown := func(p person) int {
		t.Helper()
		var home struct {
			Tables []struct{ ID uuid.UUID }
		}
		p.call("GET", "/api/play/home?web=1", nil).is(200).into(&home)
		return len(home.Tables)
	}
	bia.call("PATCH", table, map[string]string{"access": "ask"}).is(204)
	if n := shown(caio); n != 0 {
		t.Fatalf("somebody who is not in the test has %d tables at home", n)
	}
	// Nobody is called to a door that will not open for them.
	ana.person.call("POST", table+"/invite", map[string]any{"user_ids": []uuid.UUID{caio.id}}).says(403, "test_only")
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1 AND kind = 'game_invite'`, caio.id); n != 0 {
		t.Fatalf("they were called %d times", n)
	}
	caio.call("POST", "/api/testing/"+id+"/accept", nil).is(204)
	if n := shown(caio); n != 1 {
		t.Fatalf("in the test, there are %d at home", n)
	}
	if got := door(caio); got != "join" {
		t.Fatalf("in the test, and at the door: %s", got)
	}

	// Another version goes to the test. Whoever is at the table goes on with theirs, and whoever comes gets that one.
	second := ana.send("beta", aGame(id, "0.2.0", nil))
	caio.call("POST", table+"/join", nil).is(200)
	caio.call("GET", "/api/creations/"+id+"?build="+build, nil).is(200)
	// With the new one on the screen it is another table, in the same chat.
	var other struct {
		aTable
		Web struct{ Build string } `json:"web"`
	}
	bia.call("POST", meet, map[string]string{"game": "web:" + id, "build": second.Version.Build.String()}).is(200).into(&other)
	if other.ID == at.ID || !other.Opened || other.Web.Build != second.Version.Build.String() {
		t.Fatalf("met at %+v", other)
	}

	// Taken out of the test, there is no seat to keep.
	w.exec(`DELETE FROM creation_testers WHERE creation_id = $1 AND user_id = $2`, id, caio.id)
	caio.call("POST", table+"/heartbeat", nil).says(404, "not_at_table")

	// In the gallery, the table of the test and the one of everybody are not the same one.
	ana.published(w.member("admin"), aGame(id, "1.0.0", nil))
	dina.call("POST", meet, map[string]string{"game": "web:" + id}).is(200).into(&other)
	if !other.Opened {
		t.Fatal("whoever has it from the gallery was put at a table of the test")
	}
}

// What is on the computer of whoever makes it opens on their phone alone, and so
// does its table.
func TestATableForWhatIsOnTheComputer(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.maker("Bento")
	chat := w.chat("direct", ana.person, bento.person)
	var s struct{ Session string }
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "game", "name": "Corrida"}).is(201).into(&s)
	id := newID("corrida")
	turn := func(release string) string {
		p := aGame(id, release, nil)
		b := ana.begin("dev", p, map[string]any{"session": s.Session})
		ana.put(b, p)
		var out sent
		ana.finish(b).is(200).into(&out)
		return out.Version.Build.String()
	}
	build := turn("0.0.1")
	game := map[string]string{"game": "web:" + id, "build": build}
	bento.person.call("POST", "/api/play/tables", game).says(403, "test_only")
	var at struct {
		aTable
		Web struct{ Build, Channel, By string } `json:"web"`
	}
	ana.person.call("POST", "/api/play/chats/"+chat.String()+"?web=1", game).is(200).into(&at)
	if at.Web.Channel != "dev" || at.Web.By != "Ana" || at.Web.Build != build {
		t.Fatalf("the table = %+v", at)
	}
	table := "/api/play/tables/" + at.ID.String()
	bento.person.call("POST", table+"/join", nil).says(403, "test_only")
	// The same creation in the test lets nobody into the one of the computer: two versions do not play together.
	ana.send("beta", aGame(id, "0.1.0", nil))
	ana.cli("POST", "/api/creators/creations/"+id+"/testers", map[string]string{"username": bento.person.name}).is(204)
	bento.person.call("POST", "/api/testing/"+id+"/accept", nil).is(204)
	bento.person.call("POST", table+"/join", nil).says(403, "test_only")
	var card struct{ Can string }
	bento.person.call("GET", table+"/card?web=1", nil).is(200).into(&card)
	if card.Can != "testing" {
		t.Fatalf("at the door: %s", card.Can)
	}
	// Saved again, the one that is open goes on until whoever makes it opens the new one.
	next := turn("0.0.2")
	ana.person.call("POST", table+"/heartbeat", nil).is(200)
	ana.person.call("POST", "/api/play/tables", map[string]string{"game": "web:" + id, "build": next}).is(200).into(&at)
	if at.Web.Build != next {
		t.Fatalf("the next one = %+v", at)
	}
	ana.person.call("GET", table+"?web=1", nil).says(404, "no_table")
}
