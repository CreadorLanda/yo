package server

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/base64"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

func TestFilesOfAMod(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	id := newID("abanar")
	p := aMod(id, "1.0.0", nil)
	s := ana.published(admin, p)
	dir := "/m/" + id + "/" + s.Version.Hash + "/"
	script := w.get(dir + "main.js").is(200)
	h := script.Header
	if !bytes.Equal(script.Raw, p["main.js"]) || h.Get("Content-Type") != "text/plain; charset=utf-8" || h.Get("Cache-Control") != "public, max-age=31536000, immutable" ||
		h.Get("Access-Control-Allow-Origin") != "*" || !strings.HasPrefix(h.Get("Content-Security-Policy"), "sandbox; default-src 'none'") || h.Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("a script = %v", h)
	}
	// Smaller, for whoever can open that. A piece is a piece of the file itself.
	small := w.get(dir+"main.js", "Accept-Encoding", "br, gzip").is(200)
	if small.Header.Get("Content-Encoding") != "gzip" || len(small.Raw) >= len(script.Raw)/2 || small.Header.Get("ETag") == h.Get("ETag") || !strings.Contains(small.Header.Get("Vary"), "Accept-Encoding") {
		t.Fatalf("a smaller copy = %v, %d bytes", small.Header, len(small.Raw))
	}
	z, err := gzip.NewReader(bytes.NewReader(small.Raw))
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := io.ReadAll(z); !bytes.Equal(b, script.Raw) {
		t.Fatal("the smaller copy is of something else")
	}
	piece := w.get(dir+"main.js", "Accept-Encoding", "gzip", "Range", "bytes=10-19").is(206)
	if !bytes.Equal(piece.Raw, script.Raw[10:20]) || piece.Header.Get("Content-Encoding") != "" {
		t.Fatalf("a piece = %q", piece.Raw)
	}
	w.get(dir+"main.js", "If-None-Match", h.Get("ETag")).is(304)
	for name, kind := range map[string]string{"icon.png": "image/png", "zwo-mod.json": "application/json; charset=utf-8", "resources/a.txt": "text/plain; charset=utf-8"} {
		if a := w.get(dir + name).is(200); a.Header.Get("Content-Type") != kind {
			t.Errorf("%s goes as %s", name, a.Header.Get("Content-Type"))
		}
	}
	for _, path := range []string{dir, dir + "resources", dir + "resources/", dir + "nothing.js", dir + "MAIN.JS", dir + "%2e%2e/main.js", "/m/" + id + "/" + strings.ToUpper(s.Version.Hash) + "/main.js",
		"/m/" + id + "/" + s.Version.Hash[:63] + "0/main.js", "/m/ao.outro.mod/" + s.Version.Hash + "/main.js", "/g/" + id + "/" + s.Version.Hash + "-0000000000000000/main.js"} {
		if a := w.get(path); a.Status != 404 && a.Status != 301 && a.Status != 307 {
			t.Errorf("%s = %d", path, a.Status)
		}
	}
	// A game goes out with the rules of its page and in no other way.
	game := newID("corrida")
	g := ana.published(admin, aGame(game, "1.0.0", nil))
	w.get("/m/" + game + "/" + g.Version.Hash + "/index.html").is(404)
	w.get("/m/" + game + "/" + g.Version.Hash + "/icon.png").is(404)
}

func TestAGameThatTalksToASite(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("corrida")
	s := ana.published(admin, aGame(id, "1.0.0", map[string]any{"network": []string{"api.exemplo.ao"}, "permissions": []string{"network"}, "leaderboards": []any{}}))
	c := zuri.creation(id)
	policy := func(url string) string {
		return w.get(url + "index.html").is(200).Header.Get("Content-Security-Policy")
	}
	if !strings.Contains(policy(c.URL), "https://api.exemplo.ao wss://api.exemplo.ao") {
		t.Fatal("it cannot talk to its site")
	}
	// Whoever says no to that has the same game with the way shut.
	if c.URLClosed == "" || strings.Contains(policy(c.URLClosed), "exemplo.ao wss") {
		t.Fatalf("the shut one = %s", c.URLClosed)
	}
	// Nobody makes an address with other rules: not with the probe, not with a rule that is not there any more.
	at := "/g/" + id + "/" + s.Version.Hash + "-"
	under := func(r closed.Rules) string { return at + r.ID() + "/" }
	if under(closed.Rules{Hosts: []string{"api.exemplo.ao"}, Inside: true}) != c.URL {
		t.Fatal("this test makes addresses of its own, and not like the server")
	}
	for name, r := range map[string]closed.Rules{
		"under test": {Hosts: []string{"api.exemplo.ao"}, Inside: true, Probe: true}, "to another site": {Hosts: []string{"evil.example"}, Inside: true}, "in any browser": {Hosts: []string{"api.exemplo.ao"}},
	} {
		if a := w.get(under(r) + "index.html"); a.Status != 404 {
			t.Errorf("%s = %d", name, a.Status)
		}
	}
	w.get(at + "0123456789abcdef/index.html").is(404)
	w.get("/g/" + id + "/" + s.Version.Hash + "/index.html").is(404)
}

// onDisk is how many files there are, by what they are kept for.
func (w *world) onDisk(what string) int {
	w.t.Helper()
	n := 0
	if err := filepath.WalkDir(filepath.Join(w.cfg.Creations.Dir, what), func(_ string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() && !strings.HasSuffix(d.Name(), ".gz") {
			n++
		}
		return err
	}); err != nil {
		w.t.Fatal(err)
	}
	return n
}

func (w *world) keeps(b []byte) bool {
	hash := hashOf(b)
	_, err := os.Stat(filepath.Join(w.cfg.Creations.Dir, "creations", "files", hash[:2], hash))
	return !errors.Is(err, fs.ErrNotExist)
}

func TestAnAccountTakesWhatItMadeWithIt(t *testing.T) {
	w := whole(t)
	ana, bento, admin, zuri := w.maker("Ana"), w.maker("Bento"), w.member("admin"), w.person("Zuri", "ios")
	id, other := newID("corrida"), newID("outra")
	mine := aGame(id, "1.0.0", nil)
	ana.published(admin, mine)
	ana.send("public", aGame(id, "2.0.0", map[string]any{"name": "Outra"})) // waits
	ana.send("beta", aGame(newID("teste"), "0.1.0", nil))
	half := aMod(newID("metade"), "1.0.0", nil)
	b := ana.begin("public", half, nil)
	ana.cli("PUT", putAt(b, hashOf(half["main.js"]), 0), half["main.js"][:100]).is(200)
	bento.published(admin, aGame(other, "1.0.0", nil)) // with the same icon and cover
	c := zuri.creation(id)
	zuri.call("PUT", "/api/creations/"+id+"/save", map[string]any{"data": 1, "turn": 1}).is(204)
	zuri.call("PUT", "/api/creations/"+id+"/favorite", nil).is(204)
	ana.person.call("PUT", "/api/creations/trumuno/save", map[string]any{"data": "dela", "turn": 1}).is(204)
	saves := w.one(`SELECT COUNT(*) FROM creation_saves`)

	ana.person.call("DELETE", "/api/users/me", nil).is(204)
	zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	zuri.call("GET", "/api/creators/by/"+ana.handle, nil).says(404, "not_found")
	w.get(c.URL + "index.html").is(404)
	ana.cli("GET", "/api/creators/creations", nil).says(401, "invalid_token")
	if w.keeps(mine["js/game.js"]) || w.keeps(mine["zwo-game.json"]) {
		t.Fatal("its files are still on the disk")
	}
	if !w.keeps(anIcon) {
		t.Fatal("a file that somebody else has too went with it")
	}
	w.get(zuri.creation(other).Icon).is(200)
	if n := w.one(`SELECT COUNT(*) FROM creation_saves`); n != saves-1 {
		t.Fatalf("of %d, %d saves stay", saves, n)
	}
	if n := w.one(`SELECT (SELECT COUNT(*) FROM creations WHERE id = $1) + (SELECT COUNT(*) FROM creation_versions WHERE creation_id = $1) + (SELECT COUNT(*) FROM creation_favorites WHERE creation_id = $1)`, id); n != 0 {
		t.Fatalf("%d rows of it stay", n)
	}
	// What was half sent goes with the sweep, which does not wait for anybody.
	w.tidy()
	if parts, _ := os.ReadDir(filepath.Join(w.cfg.Creations.Dir, "creations", "parts")); len(parts) != 0 {
		t.Fatalf("%d halves stay", len(parts))
	}

	// Nobody takes its names: a phone that has something of it would take the next one for a new version.
	kieza := w.person("Kieza", "ios")
	kieza.call("POST", "/api/creators/me", map[string]any{"handle": ana.handle, "name": "Kieza", "terms": 1}).says(409, "handle_taken")
	p := aGame(id, "3.0.0", nil)
	b = bento.begin("public", p, nil)
	bento.put(b, p)
	bento.finish(b).says(409, "id_taken")
	var s struct{ Session string }
	bento.cli("POST", "/api/creators/dev", map[string]string{"kind": "game", "name": "x"}).is(201).into(&s)
	b = bento.begin("dev", p, map[string]any{"session": s.Session})
	bento.put(b, p)
	bento.finish(b).says(409, "id_taken")
	if n := w.one(`SELECT COUNT(*) FROM creator_names_gone WHERE encode(name_hash, 'escape') LIKE '%' || $1 || '%'`, ana.handle); n != 0 {
		t.Fatal("the names that are gone can be read")
	}
}

// tidy does now all that the clock would.
func (w *world) tidy() {
	w.t.Helper()
	if err := w.srv.creations.Once(context.Background()); err != nil {
		w.t.Fatal(err)
	}
}

// ages makes a version older than it is, and all that happened to it with it.
func (w *world) ages(build uuid.UUID, interval string) {
	w.exec(`UPDATE creation_versions SET created_at = created_at - $2::interval, decided_at = decided_at - $2::interval, published_at = published_at - $2::interval,
		expires_at = expires_at - $2::interval, state_at = state_at - $2::interval WHERE build = $1`, build, interval)
}

// What was sent long ago and changes today, changed today: nobody loses files that
// they had yesterday, and what comes back has them.
func TestFilesAreLetGoOfFromWhenTheyWereNotWanted(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id, test := newID("abanar"), newID("teste")
	s := ana.published(admin, aMod(id, "1.0.0", nil))
	w.ages(s.Version.Build, "181 days")
	script := "/m/" + id + "/" + s.Version.Hash + "/main.js"
	account := "/api/admin/creators/" + w.creatorID(ana)
	admin.call("POST", account+"/close", map[string]string{"reason": "Por engano."}).is(204)
	w.tidy()
	admin.call("POST", account+"/open", nil).is(204)
	zuri.creation(id)
	w.get(script).is(200)

	// A test that was out for a month, when the next one comes.
	ana.token = ana.computer("the same laptop")
	first := ana.send("beta", aGame(test, "0.1.0", nil))
	zuri.call("POST", "/api/testing/invites/"+ana.link(test, nil).Code, nil).is(204)
	var c whole1
	zuri.call("GET", "/api/testing/"+test, nil).is(200).into(&c)
	w.ages(first.Version.Build, "31 days")
	ana.send("beta", aGame(test, "0.2.0", nil))
	w.tidy()
	w.get(c.URL + "index.html").is(200)
	w.ages(first.Version.Build, "31 days")
	w.tidy()
	if n := w.one(`SELECT COUNT(*) FROM creation_versions WHERE build = $1 AND kept`, first.Version.Build); n != 0 {
		t.Fatal("a month after the next one its files are still here")
	}

	// Half a year after it was switched off its files are gone. It may be right again,
	// and still it is not in the gallery, where there would be nothing to open.
	admin.call("POST", "/api/admin/creations/"+id+"/off", map[string]string{"reason": "Fazia mal."}).is(204)
	w.ages(s.Version.Build, "181 days")
	w.tidy()
	admin.call("POST", "/api/admin/creations/"+id+"/on", map[string]any{}).is(204)
	zuri.call("GET", "/api/creations/"+id, nil).says(404, "not_found")
	if state := w.state(s.Version.Build); state != "replaced" {
		t.Fatalf("what came back with no files is %s", state)
	}
	if next := ana.send("public", aMod(id, "1.0.1", nil)); next.Version.State != "review" {
		t.Fatalf("the next one is %s, with nothing in the gallery", next.Version.State)
	}
}

func TestWhatGoesWithTime(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id := newID("abanar")
	all := map[string]packed{}
	var builds []sent
	for i := range 13 {
		p := aMod(id, "1."+string(rune('0'+i/10))+string(rune('0'+i%10))+".0", nil)
		if i < 10 {
			p = aMod(id, "1."+string(rune('0'+i))+".0", nil)
		}
		s := ana.published(admin, p)
		all[s.Version.Release] = p
		builds = append(builds, s)
	}
	test := newID("teste")
	beta := aGame(test, "0.1.0", nil)
	tested := ana.send("beta", beta)
	zuri.call("POST", "/api/testing/invites/"+ana.link(test, nil).Code, nil).is(204)
	refused := aMod(newID("nao"), "1.0.0", nil)
	r := ana.send("public", refused)
	admin.call("POST", decision(r.Version.Build), map[string]any{"approve": false, "reason": "x"}).is(204)

	// The last ten that were out can be gone back to, and the files of older ones go, a
	// week after the one that took their place.
	w.tidy()
	if kept := w.one(`SELECT COUNT(*) FROM creation_versions WHERE build = $1 AND kept`, builds[0].Version.Build); kept != 1 {
		t.Error("what was in the gallery a moment ago has no files")
	}
	for _, b := range builds {
		w.exec(`UPDATE creation_versions SET state_at = state_at - INTERVAL '8 days' WHERE build = $1`, b.Version.Build)
	}
	w.tidy()
	state := func(b sent) (kept bool) {
		_ = w.pool.QueryRow(t.Context(), `SELECT kept FROM creation_versions WHERE build = $1`, b.Version.Build).Scan(&kept)
		return kept
	}
	for i, b := range builds {
		if want := i >= 3; state(b) != want {
			t.Errorf("release %s: its files are kept: %v", b.Version.Release, !want)
		}
	}
	w.get("/m/" + id + "/" + builds[0].Version.Hash + "/main.js").is(404)
	w.get("/m/" + id + "/" + builds[3].Version.Hash + "/main.js").is(200)
	ana.cli("POST", "/api/creators/versions/"+builds[0].Version.Build.String()+"/publish", nil).says(410, "files_gone")
	ana.cli("POST", "/api/creators/versions/"+builds[3].Version.Build.String()+"/publish", nil).is(204)
	if !state(r) {
		t.Error("what was refused today is gone today")
	}

	// A test is over after ninety days, for whoever has it too: its seal says so.
	w.ages(tested.Version.Build, "91 days")
	zuri.call("GET", "/api/testing/"+test, nil).says(404, "not_found")
	w.tidy()
	if w.state(tested.Version.Build) != "expired" || !state(tested) {
		t.Errorf("a test that is over is %s", w.state(tested.Version.Build))
	}
	w.ages(tested.Version.Build, "31 days")
	w.ages(r.Version.Build, "31 days")
	w.tidy()
	if state(tested) || state(r) {
		t.Error("the files of what is over stay")
	}

	// Nothing on the disk but what something here speaks of, once it is old enough to be sure.
	old := func() {
		_ = filepath.WalkDir(filepath.Join(w.cfg.Creations.Dir, "creations", "files"), func(p string, d fs.DirEntry, _ error) error {
			if !d.IsDir() {
				w.older(p)
			}
			return nil
		})
	}
	old()
	w.tidy()
	if w.keeps(all["1.0.0"]["main.js"]) || w.keeps(beta["js/game.js"]) || w.keeps(refused["main.js"]) {
		t.Error("the disk has what nothing speaks of")
	}
	if !w.keeps(all["1.9.0"]["main.js"]) || !w.keeps(anIcon) {
		t.Error("the sweep took what is still wanted")
	}
	// The versions stay in the list of their creator.
	var mine struct {
		Versions []struct {
			Release string
			Kept    bool
		}
	}
	ana.cli("GET", "/api/creators/creations/"+id, nil).is(200).into(&mine)
	if len(mine.Versions) != 13 {
		t.Errorf("%d versions in the list", len(mine.Versions))
	}
}

func TestANewKeySignsWhatTheOldOneDid(t *testing.T) {
	w := whole(t)
	ana, admin, zuri := w.maker("Ana"), w.member("admin"), w.person("Zuri", "ios")
	id, forged := newID("um"), newID("dois")
	s := ana.published(admin, aMod(id, "1.0.0", nil))
	f := ana.published(admin, aMod(forged, "1.0.0", nil))
	// One whose signature somebody changed in the database.
	w.exec(`UPDATE creation_versions SET seal = REPLACE(seal, '"message.send"', '"media.mic"') WHERE build = $1`, f.Version.Build)
	old := creations.KeyFrom(w.cfg.JWT.Secret)
	seed := base64.StdEncoding.EncodeToString(bytes.Repeat([]byte("k"), 32))
	next, err := creations.ParseKey(seed)
	if err != nil {
		t.Fatal(err)
	}
	// The same server, started again with another key.
	dir := w.cfg.Creations.Dir
	w = whole(t, func(c *config.Config) {
		c.Creations.Dir, c.Creations.SigningKey, c.Creations.OldKeys = dir, seed, []string{old.Public()}
	})
	zuri.w = w
	w.tidy()
	c := zuri.creation(id)
	if c.Key != next.ID() {
		t.Fatalf("it is still signed by %s", c.Key)
	}
	seal, err := creations.OpenSeal(c.Seal, c.Signature, []string{next.Public()})
	if err != nil || seal.Build != s.Version.Build.String() {
		t.Fatalf("the seal = %+v, %v", seal, err)
	}
	if c = zuri.creation(forged); c.Key != old.ID() {
		t.Fatal("a seal that nobody of ours made was signed")
	}
	if _, err := creations.OpenSeal(c.Seal, c.Signature, []string{next.Public(), old.Public()}); err == nil {
		t.Fatal("it holds")
	}
	var keys struct{ Keys []string }
	w.get("/api/creations/keys").is(200).into(&keys)
	if !slices.Equal(keys.Keys, []string{next.Public(), old.Public()}) {
		t.Fatalf("the keys = %v", keys.Keys)
	}
}

// pages collects what the server writes, from every request at once.
type pages struct {
	mu   sync.Mutex
	text strings.Builder
}

func (p *pages) Write(b []byte) (int, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.text.Write(b)
}

func (p *pages) String() string {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.text.String()
}

// The log has the address that asked. Beside the name of a game, a creator or a
// search, it would be the list of who uses what that no table is.
func TestTheLogDoesNotSayWhoUsesWhat(t *testing.T) {
	var log pages
	was := gin.DefaultWriter
	gin.DefaultWriter = &log
	defer func() { gin.DefaultWriter = was }()
	w := whole(t)
	zuri := w.person("Zuri", "android")
	params, ours := regexp.MustCompile(`[:*][a-z_0-9]+`), regexp.MustCompile(`^/(g|m|z|api/(creations|creators|testing))(/|$)`)
	asked := 0
	for _, r := range w.srv.router.(*gin.Engine).Routes() {
		if !ours.MatchString(r.Path) {
			continue
		}
		path := params.ReplaceAllString(r.Path, "canary") + "?q=canary"
		// Somebody whose token is no longer good is somebody too.
		for _, who := range []string{"", zuri.auth} {
			asked++
			w.call(who, r.Method, path, map[string]any{})
		}
	}
	w.get("/g/canary")
	asked++
	for range 100 {
		if strings.Count(log.String(), "[GIN] ") >= asked {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	said := log.String()
	if n := strings.Count(said, "[GIN] "); asked < 80 || n < asked {
		t.Fatalf("%d lines for %d requests", n, asked)
	}
	for line := range strings.Lines(said) {
		if strings.Contains(line, "canary") {
			t.Errorf("the log says %s", line)
		}
	}
}
