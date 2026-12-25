package server

import (
	"fmt"
	"strings"
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// The whole road, as somebody walks it: an account, a computer, a game that is
// sent, looked at, published, found, opened, changed, taken back.
func TestFromNothingToTheGallery(t *testing.T) {
	w := whole(t)
	yara := w.person("Yara", "android")

	var me struct {
		Creator *struct{ Handle, Name string }
		Open    bool
		Terms   int
	}
	yara.call("GET", "/api/creators/me", nil).is(200).into(&me)
	if me.Creator != nil || !me.Open || me.Terms != 1 {
		t.Fatalf("somebody who is not a creator = %+v", me)
	}
	ana, admin := w.maker("Ana"), w.member("admin")
	ana.call("GET", "/api/creators/me", nil).is(200).into(&me)
	if me.Creator == nil || me.Creator.Handle != ana.handle {
		t.Fatalf("a creator = %+v", me)
	}

	id := newID("corrida")
	first := aGame(id, "1.0.0", nil)
	b := ana.begin("public", first, map[string]any{"notes": "Um jogo de corridas."})
	if len(b.Missing) != 5 || b.Block != 8<<20 {
		t.Fatalf("what is to come = %+v", b)
	}
	// Two blocks of one file, with a break between.
	script := first["js/game.js"]
	at := fmt.Sprintf("/api/creators/uploads/%s/files/%s?offset=", b.ID, hashOf(script))
	var got struct {
		Received, Size int64
		Error          string
	}
	ana.cli("PUT", at+"0", script[:1000]).is(200).into(&got)
	if got.Received != 1000 || got.Size != int64(len(script)) {
		t.Fatalf("after a block = %+v", got)
	}
	ana.cli("PUT", at+"0", script).is(409).into(&got)
	if got.Error != "offset" || got.Received != 1000 {
		t.Fatalf("a block for another place = %+v", got)
	}
	var incomplete struct {
		Error   string
		Missing []string
	}
	ana.finish(b).is(409).into(&incomplete)
	if incomplete.Error != "incomplete" || len(incomplete.Missing) != 5 {
		t.Fatalf("too soon = %+v", incomplete)
	}
	ana.cli("PUT", at+"1000", script[1000:]).is(200)
	for _, f := range []string{"zwo-game.json", "index.html", "icon.png", "cover.png"} {
		ana.cli("PUT", fmt.Sprintf("/api/creators/uploads/%s/files/%s", b.ID, hashOf(first[f])), first[f]).is(200)
	}
	var s sent
	ana.finish(b).is(200).into(&s)
	if s.Version.State != "review" || s.Version.Hash != first.tree() || s.Version.Creation != id {
		t.Fatalf("a first version = %+v", s.Version)
	}
	ana.finish(b).says(404, "not_found")

	// Nobody sees it yet, and nobody fetches it.
	yara.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	w.get("/m/" + id + "/" + first.tree() + "/icon.png").is(404)

	var queue struct {
		Items []struct {
			Build   string
			Release string
			Name    string
			First   bool
			Notes   string
			Creator struct{ Handle string }
		}
		Total int
	}
	admin.call("GET", "/api/admin/creations/queue?state=review&limit=100", nil).is(200).into(&queue)
	found := false
	for _, q := range queue.Items {
		if q.Build == s.Version.Build.String() {
			found = q.First && q.Creator.Handle == ana.handle && q.Notes == "Um jogo de corridas."
		}
	}
	if !found {
		t.Fatalf("the queue does not have it as it should: %+v", queue)
	}
	var review struct {
		Seal, Signature, URL string
		Manifest             creations.Manifest
		Previous             *struct{}
		Changes              struct {
			Files struct{ Added, Changed, Removed []string }
		}
	}
	admin.call("GET", "/api/admin/creations/versions/"+s.Version.Build.String(), nil).is(200).into(&review)
	if review.Previous != nil || len(review.Changes.Files.Added) != 5 || review.Manifest.ID != id {
		t.Fatalf("a review = %+v", review)
	}
	// Whoever reviews runs it, as a test and for a day.
	seal, err := creations.OpenSeal(review.Seal, review.Signature, []string{creations.KeyFrom(w.cfg.JWT.Secret).Public()})
	if err != nil || seal.Channel != creations.Beta || seal.ExpiresAt == nil {
		t.Fatalf("the seal of a review = %+v, %v", seal, err)
	}
	if page := w.get(review.URL + "index.html").is(200); !strings.Contains(string(page.Raw), "securitypolicyviolation") {
		t.Fatal("the page of a review has no probe")
	}

	admin.call("POST", "/api/admin/creations/versions/"+s.Version.Build.String()+"/decision", map[string]any{"approve": true}).is(204)
	c := yara.creation(id)
	w.opens(c, "public")
	if c.Creator.Handle != ana.handle || c.Release != "1.0.0" || len(c.Line) != 2 || c.Favorite || c.Users != 0 || !strings.HasPrefix(c.URL, "/g/"+id+"/"+first.tree()+"-") || c.URLClosed != "" {
		t.Fatalf("in the gallery = %+v", c)
	}
	page := w.get(c.URL + "index.html").is(200)
	if strings.Contains(string(page.Raw), "securitypolicyviolation") || !strings.Contains(string(page.Raw), "<script") {
		t.Fatal("a page of the gallery has the probe, or no guard")
	}
	if script2 := w.get(c.URL + "js/game.js").is(200); string(script2.Raw) != string(script) {
		t.Fatal("the game that goes out is another one")
	}
	w.get(c.Icon).is(200)
	w.get(c.Cover).is(200)

	// One that asks for nothing new goes by the checks alone, and somebody looks at it after.
	second := aGame(id, "1.1.0", nil)
	b = ana.begin("public", second, nil)
	if len(b.Missing) != 2 {
		t.Fatalf("a second version sends %d files, and only two changed", len(b.Missing))
	}
	ana.put(b, second)
	ana.finish(b).is(200).into(&s)
	if s.Version.State != "public" {
		t.Fatalf("a second version is %s", s.Version.State)
	}
	if c = yara.creation(id); c.Release != "1.1.0" || len(c.Versions) != 2 {
		t.Fatalf("after it = %+v", c)
	}
	admin.call("GET", "/api/admin/creations/queue?state=sample&limit=100", nil).is(200)

	// Going back is one step.
	var mine struct {
		Versions []struct{ Build, Release, State string }
		Counts   struct{ Users int64 }
	}
	ana.cli("GET", "/api/creators/creations/"+id, nil).is(200).into(&mine)
	if len(mine.Versions) != 2 || mine.Versions[1].Release != "1.0.0" || mine.Versions[1].State != "replaced" {
		t.Fatalf("what is mine = %+v", mine)
	}
	ana.cli("POST", "/api/creators/versions/"+mine.Versions[1].Build+"/publish", nil).is(204)
	if c = yara.creation(id); c.Release != "1.0.0" {
		t.Fatalf("after going back it is %s", c.Release)
	}
	w.opens(c, "public")

	// What is sent next has to be above all that were there.
	b = ana.begin("public", aGame(id, "1.1.0", map[string]any{"name": "Outra"}), nil)
	ana.put(b, aGame(id, "1.1.0", map[string]any{"name": "Outra"}))
	var low struct{ Error, Last string }
	ana.finish(b).is(409).into(&low)
	if low.Error != "release_too_low" || low.Last != "1.1.0" {
		t.Fatalf("a release that was there = %+v", low)
	}

	// Out of the lists, and still there for whoever has it.
	inList := func() bool {
		var p struct{ Items []item }
		yara.call("GET", "/api/creations?q="+id, nil).is(200).into(&p)
		return len(p.Items) == 1
	}
	if !inList() {
		t.Fatal("a search by its id does not find it")
	}
	ana.cli("POST", "/api/creators/creations/"+id+"/listed", map[string]bool{"listed": false}).is(204)
	if inList() {
		t.Fatal("it is in the lists after it was taken out")
	}
	yara.creation(id)
}
