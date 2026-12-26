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
