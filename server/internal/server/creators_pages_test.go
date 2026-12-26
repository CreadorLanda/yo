package server

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

func TestPublicPages(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	id := newID("corrida")
	ana.person.call("PATCH", "/api/creators/me", map[string]any{"about": "Faço <b>jogos</b>.", "site": "https://exemplo.ao/jogos"}).is(200)
	ana.published(admin, aGame(id, "1.0.0", map[string]any{
		"name": "Corrida & <Luanda>", "network": []string{"api.exemplo.ao"}, "permissions": []string{"storage", "network"}, "leaderboards": []any{},
	}))

	page := w.get("/z/"+id, "Accept-Language", "pt-PT").is(200)
	body := string(page.Raw)
	for _, want := range []string{
		`lang="pt"`, "Corrida &amp; &lt;Luanda&gt;", "Chega primeiro", "Jogo", "9&#43;", "Guardar o teu progresso", "Falar com api.exemplo.ao", "O que pode fazer",
		`href="zwosocial://z/` + id + `"`, `href="/z/@` + ana.handle + `"`, `src="/z/` + id + `/picture"`, `/z/` + id + `/picture">`, "Abrir na app",
	} {
		if !strings.Contains(body, want) {
			t.Errorf("the page has no %q", want)
		}
	}
	if strings.Contains(body, "<Luanda>") || strings.Contains(body, "noindex") || page.Header.Get("X-Robots-Tag") != "" {
		t.Error("the page is not escaped, or not for search engines")
	}
	if csp := page.Header.Get("Content-Security-Policy"); !strings.Contains(csp, "default-src 'none'") || strings.Contains(csp, "script-src") {
		t.Errorf("the policy of the page = %s", csp)
	}
	if en := string(w.get("/z/"+id, "Accept-Language", "en").Raw); !strings.Contains(en, "What it may do") || !strings.Contains(en, "Be first to the Marginal.") {
		t.Error("the page in English is not in English")
	}
	picture := w.get("/z/" + id + "/picture").is(200)
	if picture.Header.Get("Content-Type") != "image/png" || string(picture.Raw) != string(anIcon) {
		t.Errorf("the picture is %s", picture.Header.Get("Content-Type"))
	}

	// All of it, with a link to each, for people and for machines. Ours come first.
	index := string(w.get("/z", "Accept-Language", "pt").is(200).Raw)
	if !strings.Contains(index, `href="/z/`+id+`"`) || !strings.Contains(index, `href="/z/papagaio"`) || strings.Contains(index, "noindex") {
		t.Error("the index does not have everything")
	}
	var list struct {
		Items []struct {
			ID, Kind, Link string
			About          map[string]string
			Creator        map[string]any
		}
		Next *string
	}
	w.get("/z/index.json").is(200).into(&list)
	found := false
	for _, it := range list.Items {
		if it.ID == id {
			found = it.Link == "https://zwosocial.com/z/"+id && it.Kind == "game" && it.Creator["handle"] == ana.handle && it.About["pt"] != ""
		}
	}
	if !found {
		t.Errorf("the index for machines = %+v", list)
	}
	w.get("/z/papagaio").is(200)
	if p := w.get("/z/papagaio/picture").is(200); p.Header.Get("Content-Type") != "image/webp" || len(p.Raw) < 1000 {
		t.Error("one of ours has no picture")
	}

	who := string(w.get("/z/@"+ana.handle, "Accept-Language", "pt").is(200).Raw)
	for _, want := range []string{"Faço &lt;b&gt;jogos&lt;/b&gt;.", `href="https://exemplo.ao/jogos" rel="nofollow ugc noopener"`, `href="/z/` + id + `"`, `href="zwosocial://z/@` + ana.handle + `"`} {
		if !strings.Contains(who, want) {
			t.Errorf("the page of a creator has no %q", want)
		}
	}

	// The pages of codes look nothing up: one that exists is like one that does not.
	for _, path := range []string{"/z/login/K7QD-93FM", "/z/dev/" + uuid.NewString(), "/z/test/" + strings.Repeat("a", 26)} {
		p := w.get(path).is(200)
		if !strings.Contains(string(p.Raw), `href="zwosocial:/`+path+`"`) || p.Header.Get("X-Robots-Tag") != "noindex" || p.Header.Get("Cache-Control") != "no-store" {
			t.Errorf("%s = %v %s", path, p.Header, clip(p.Raw))
		}
	}
	for _, path := range []string{"/z/login/nope", "/z/login/K7QD93F", "/z/dev/1", "/z/test/short", "/z/test/" + strings.Repeat("A", 26), "/z/ao.nada.aqui", "/z/@ninguem-aqui", "/z/%3Cscript%3E", "/z/@%3Cb%3E", "/z/" + id + "%22%3E"} {
		p := w.get(path).is(404)
		if strings.Contains(string(p.Raw), "<script") || strings.Contains(string(p.Raw), "og:") || p.Header.Get("X-Robots-Tag") != "noindex" {
			t.Errorf("%s = %s", path, clip(p.Raw))
		}
	}
	w.get("/z?after=nonsense").is(404)

	// Out of the lists it is not here, and nor is its picture. It comes back whole.
	for _, listed := range []bool{false, true} {
		ana.cli("POST", "/api/creators/creations/"+id+"/listed", map[string]bool{"listed": listed}).is(204)
		status := map[bool]int{false: 404, true: 200}[listed]
		w.get("/z/" + id).is(status)
		w.get("/z/" + id + "/picture").is(status)
		w.get("/z/@" + ana.handle).is(status)
	}

	// Switched off, it is gone from here too.
	admin.call("POST", "/api/admin/creations/"+id+"/off", map[string]string{"reason": "Partia telemóveis."}).is(204)
	w.get("/z/" + id).is(404)
	w.get("/z/" + id + "/picture").is(404)
	w.get("/z/@" + ana.handle).is(404)
	if strings.Contains(string(w.get("/z").is(200).Raw), id) {
		t.Error("the index has what was switched off")
	}
}

func TestPublicPagesSayNothingOfWhatIsNotOpen(t *testing.T) {
	w := whole(t, func(c *config.Config) { c.Creations.Open = false })
	ana, admin := w.maker("Ana"), w.member("admin")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", nil))
	w.get("/z/" + id).is(404)
	w.get("/z/" + id + "/picture").is(404)
	w.get("/z/@" + ana.handle).is(404)
	index := string(w.get("/z").is(200).Raw)
	if strings.Contains(index, id) || !strings.Contains(index, "/z/papagaio") {
		t.Error("the index of a gallery that is not open")
	}
	var list struct{ Items []struct{ ID string } }
	w.get("/z/index.json").is(200).into(&list)
	for _, it := range list.Items {
		if strings.Contains(it.ID, ".") {
			t.Errorf("%s is in the index for machines", it.ID)
		}
	}
}

func TestLinksOfCreationsOpenTheApp(t *testing.T) {
	w := whole(t, func(c *config.Config) { c.HTTP.IOSAppID = "TEAM.app.yo.messenger" })
	var doc json.RawMessage
	a := w.get("/.well-known/apple-app-site-association").is(http.StatusOK)
	a.into(&doc)
	if !strings.Contains(string(doc), `"/z/*"`) {
		t.Fatalf("the links of iOS = %s", doc)
	}
}
