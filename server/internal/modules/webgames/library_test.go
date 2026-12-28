package webgames

import (
	"encoding/json"
	"io/fs"
	"strings"
	"testing"
	"testing/fstest"
)

const manifest = `{"format":"zwo.game","version":1,"id":"vento","release":"1.0.0","name":"Vento",
	"about":{"pt":"Sobe","en":"Climb"},"entry":"index.html","cover":"cover-{hue}-{scheme}.webp",
	"line":[[500,800],[500,500]],"engine":"web","orientation":"portrait","players":{"min":1,"max":1},
	"permissions":["storage","share"],"network":[],"age_rating":"4+","locales":["pt","en"]}`

// folder is a package that is right in everything, for a test to spoil.
func folder(change func(fstest.MapFS)) fs.FS {
	f := fstest.MapFS{
		"vento/zwo-game.json": {Data: []byte(manifest)},
		"vento/index.html":    {Data: []byte(`<!doctype html><html lang="pt"><title>x</title><script src="game.js"></script>`)},
		"vento/game.js":       {Data: []byte(`console.log(1)`)},
	}
	for _, hue := range hues {
		for _, scheme := range schemes {
			f["vento/cover-"+hue+"-"+scheme+".webp"] = &fstest.MapFile{Data: []byte("RIFF")}
		}
	}
	if change != nil {
		change(f)
	}
	return f
}

func swap(old, with string) func(fstest.MapFS) {
	return func(f fstest.MapFS) {
		if !strings.Contains(manifest, old) {
			panic("not in the manifest: " + old)
		}
		f["vento/zwo-game.json"] = &fstest.MapFile{Data: []byte(strings.Replace(manifest, old, with, 1))}
	}
}

// page puts more in the page of the game.
func page(more string) func(fstest.MapFS) {
	return func(f fstest.MapFS) {
		f["vento/index.html"] = &fstest.MapFile{Data: append([]byte("<!doctype html><html><title>x</title>"), more...)}
	}
}

// A game can go from one page of its folder to another by itself.
func TestEveryPageHasTheGuard(t *testing.T) {
	r, lib := openWith(t, folder(func(f fstest.MapFS) {
		f["vento/two.html"] = &fstest.MapFile{Data: []byte(`<!doctype html><script src="game.js"></script>`)}
	}), "")
	const guard = "A game cannot do this in Zwo"
	for _, name := range []string{"index.html", "two.html"} {
		page := get(r, lib.Games()[0].Path+name).Body.String()
		if strings.Count(page, guard) != 1 || strings.Index(page, guard) > strings.Index(page, "game.js") {
			t.Errorf("%s has no guard", name)
		}
	}
}

func TestLoad(t *testing.T) {
	lib, err := Load(folder(nil))
	if err != nil {
		t.Fatal(err)
	}
	games := lib.Games()
	if len(games) != 1 || games[0].ID != "vento" || games[0].Name != "Vento" || games[0].About["en"] != "Climb" {
		t.Fatalf("%+v", games)
	}
	g := games[0]
	if g.Path != "/g/vento/"+g.Hash+"/" || len(g.Hash) != 16 || g.Size == 0 {
		t.Errorf("path %q hash %q size %d", g.Path, g.Hash, g.Size)
	}
}

// The address of a game says what is in it, so that a phone can keep it for
// good and still get the new one the day there is a new one.
func TestHashFollowsTheContent(t *testing.T) {
	hash := func(change func(fstest.MapFS)) string {
		lib, err := Load(folder(change))
		if err != nil {
			t.Fatal(err)
		}
		return lib.Games()[0].Hash
	}
	first := hash(nil)
	if first != hash(nil) {
		t.Error("the same files gave two addresses")
	}
	if first == hash(func(f fstest.MapFS) { f["vento/game.js"] = &fstest.MapFile{Data: []byte(`console.log(2)`)} }) {
		t.Error("another program, the same address")
	}
	if first == hash(func(f fstest.MapFS) { f["vento/more.js"] = &fstest.MapFile{Data: nil} }) {
		t.Error("one more file, the same address")
	}
}

func TestLoadRefuses(t *testing.T) {
	for name, change := range map[string]func(fstest.MapFS){
		"no manifest":          func(f fstest.MapFS) { delete(f, "vento/zwo-game.json") },
		"not JSON":             func(f fstest.MapFS) { f["vento/zwo-game.json"] = &fstest.MapFile{Data: []byte("{")} },
		"another format":       swap(`"zwo.game"`, `"zwo.mod"`),
		"a later version":      swap(`"version":1`, `"version":2`),
		"another id":           swap(`"id":"vento"`, `"id":"outro"`),
		"no name":              swap(`"name":"Vento"`, `"name":" "`),
		"a very long name":     swap(`"name":"Vento"`, `"name":"`+strings.Repeat("a", 41)+`"`),
		"no words in English":  swap(`,"en":"Climb"`, ``),
		"an entry not there":   swap(`"entry":"index.html"`, `"entry":"other.html"`),
		"an entry outside":     swap(`"entry":"index.html"`, `"entry":"../x/index.html"`),
		"a line outside":       swap(`[500,500]]`, `[500,1500]]`),
		"a line of one point":  swap(`[[500,800],[500,500]]`, `[[500,800]]`),
		"unknown permission":   swap(`"share"`, `"contacts"`),
		"the network":          swap(`"network":[]`, `"network":["https://example.com"]`),
		"an unknown engine":    swap(`"engine":"web"`, `"engine":"native"`),
		"an age nobody checks": swap(`"4+"`, `"18+"`),
		"a cover missing":      func(f fstest.MapFS) { delete(f, "vento/cover-n-dark.webp") },
		"a kind of file":       func(f fstest.MapFS) { f["vento/run.exe"] = &fstest.MapFile{Data: []byte("MZ")} },
		"a frame in its page":  page(`<iframe srcdoc="x"></iframe>`),
		"a frame in capitals":  page(`<IFRAME src=x>`),
		"an object":            page(`<object data=x></object>`),
		"a shadow in its page": page(`<div><template shadowrootmode="closed"></template></div>`),
		"a frame in another page": func(f fstest.MapFS) {
			f["vento/two.html"] = &fstest.MapFile{Data: []byte(`<html><iframe srcdoc="x"></iframe>`)}
		},
		"a hidden file": func(f fstest.MapFS) { f["vento/.env"] = &fstest.MapFile{Data: []byte("x")} },
		"too much": func(f fstest.MapFS) {
			f["vento/big.webp"] = &fstest.MapFile{Data: make([]byte, maxPackage+1)}
		},
	} {
		if _, err := Load(folder(change)); err == nil {
			t.Errorf("%s: it was let in", name)
		}
	}
}

// What the server really carries.
func TestOurOwn(t *testing.T) {
	lib, err := Own()
	if err != nil {
		t.Fatal(err)
	}
	var ids []string
	for _, g := range lib.Games() {
		ids = append(ids, g.ID)
		most := 3 << 20
		if g.ID == "leba" {
			// Scanned rocks, trees and cars seen from close. A person brings about 12 MB of it: of the garage, only the car they choose.
			most = 25 << 20
		}
		if g.ID == "tombo" {
			// Its people are shapes of its own, each in four sizes. What is sent is packed, and is about half of it.
			most = 5 << 20
		}
		if g.ID == "trumuno" {
			// Seventeen faces, and every hair, hat, pair of glasses and earring that a character of Zwo can have, so that whoever
			// shoots is theirs. With them a street and a goat, and their light worked out before. Packed, as it is sent, it is less.
			most = 11 << 20
		}
		if g.Size > most {
			t.Errorf("%s is %d bytes: it is downloaded on a phone's data", g.ID, g.Size)
		}
	}
	if strings.Join(ids, " ") != "kalandula leba papagaio tombo trumuno" {
		t.Errorf("%v", ids)
	}
	if _, err := json.Marshal(lib.Games()); err != nil {
		t.Error(err)
	}
}

// A page of the house that is no game needs no cover, and is told apart from the games.
func TestAPageThatIsNoGame(t *testing.T) {
	unlisted := func(f fstest.MapFS) {
		swap(`"cover":"cover-{hue}-{scheme}.webp"`, `"cover":"","unlisted":true`)(f)
		for name := range f {
			if strings.Contains(name, "/cover-") {
				delete(f, name)
			}
		}
	}
	r, lib := openWith(t, folder(unlisted), "")
	if len(lib.Games()) != 0 || len(lib.Pages()) != 1 {
		t.Fatalf("%d games and %d pages", len(lib.Games()), len(lib.Pages()))
	}
	if w := get(r, lib.Pages()[0].Path+"index.html"); w.Code != 200 {
		t.Fatalf("its page answers %d", w.Code)
	}
	own, err := Own()
	if err != nil {
		t.Fatal(err)
	}
	for _, g := range own.Games() {
		if g.ID == "espelho" {
			t.Error("the mirror is among the games")
		}
	}
	if pages := own.Pages(); len(pages) != 1 || pages[0].ID != "espelho" {
		t.Errorf("the pages of the house are %v", pages)
	}
}
