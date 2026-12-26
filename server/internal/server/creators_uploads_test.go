package server

import (
	"bytes"
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

func putAt(b begun, hash string, offset int) string {
	return fmt.Sprintf("/api/creators/uploads/%s/files/%s?offset=%d", b.ID, hash, offset)
}

func TestAnUploadTakesOnlyWhatWasSaid(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.maker("Bento")
	p := aMod(newID("mod"), "1.0.0", nil)
	b := ana.begin("public", p, nil)
	script := p["main.js"]
	hash := hashOf(script)

	// Somebody else's upload is not there.
	bento.cli("PUT", putAt(b, hash, 0), script).says(404, "not_found")
	bento.finish(b).says(404, "not_found")
	ana.cli("PUT", putAt(b, hashOf([]byte("another")), 0), script).says(404, "not_found")
	ana.cli("PUT", putAt(b, "nonsense", 0), script).says(404, "not_found")
	ana.cli("PUT", putAt(b, "..%2f..%2fetc", 0), script).is(404)
	ana.cli("PUT", putAt(b, hash, -1), script).says(400, "invalid_request")
	ana.cli("PUT", putAt(b, hash, 5), script).says(409, "offset")
	ana.cli("PUT", putAt(b, hash, 0), "as text").says(415, "octet_stream")

	// Bytes that are not what the hash says are thrown away, all of them, and it begins again.
	lie := slices.Clone(script)
	lie[0] ^= 1
	ana.cli("PUT", putAt(b, hash, 0), lie[:100]).is(200)
	ana.cli("PUT", putAt(b, hash, 100), lie[100:]).says(422, "hash")
	var got struct{ Received int64 }
	ana.cli("PUT", putAt(b, hash, 100), script[100:]).says(409, "offset").into(&got)
	if got.Received != 0 {
		t.Fatalf("after a wrong hash there are %d bytes", got.Received)
	}
	// More than was said does not come in, and what was there before it stays.
	ana.cli("PUT", putAt(b, hash, 0), script[:50]).is(200)
	ana.cli("PUT", putAt(b, hash, 50), append(slices.Clone(script[50:]), 'x')).says(413, "too_much")
	ana.cli("PUT", putAt(b, hash, 50), script[50:]).is(200)
	// A file that is here already is not written again.
	ana.cli("PUT", putAt(b, hash, 0), lie).is(200)
	ana.cli("PUT", putAt(b, hash, 0), make([]byte, 8<<20+1), "Expect", "100-continue").says(413, "too_big")
	ana.put(b, p)
	ana.finish(b).is(200)
}

// falls gives all of a block, and with its last byte the line goes.
type falls struct {
	from *bytes.Reader
	cut  context.CancelFunc
}

func (f falls) Read(p []byte) (int, error) {
	n, err := f.from.Read(p)
	if f.from.Len() == 0 {
		f.cut()
	}
	return n, err
}

func TestAFileThatArrivedIsNotAskedForAgain(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	p := aMod(newID("mod"), "1.0.0", nil)
	b := ana.begin("public", p, nil)
	hash := hashOf(p["main.js"])

	// All of it came, and whoever sent it was gone before they were told.
	ctx, cut := context.WithCancel(context.Background())
	req := httptest.NewRequestWithContext(ctx, http.MethodPut, putAt(b, hash, 0), falls{bytes.NewReader(p["main.js"]), cut})
	req.Header.Set("Authorization", ana.token)
	req.Header.Set("Content-Type", "application/octet-stream")
	got := httptest.NewRecorder()
	w.srv.Handler().ServeHTTP(got, req)
	if ctx.Err() == nil {
		t.Fatalf("the line did not fall: %d %s", got.Code, got.Body)
	}
	if n := w.one(`SELECT COUNT(*) FROM creation_upload_files WHERE upload_id = $1 AND sha256 = $2 AND sent`, b.ID, hash); n != 1 {
		t.Fatal("a file that is here would be sent a second time")
	}
}

func TestTheListOfAnUploadIsReadWithCare(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	h := func(n byte) string { return strings.Repeat(string("0123456789abcdef"[n&15]), 64) }
	file := func(path, hash string, size int64) listed { return listed{path, hash, size} }
	many := []listed{}
	for i := range 2001 {
		many = append(many, file(fmt.Sprintf("f%d", i), h(1), 1))
	}
	for name, c := range map[string]struct {
		files  []listed
		status int
	}{
		"none":              {nil, 400},
		"a way out":         {[]listed{file("../x", h(1), 1)}, 400},
		"from the root":     {[]listed{file("/etc/passwd", h(1), 1)}, 400},
		"of windows":        {[]listed{file(`a\b`, h(1), 1)}, 400},
		"hidden":            {[]listed{file(".env", h(1), 1)}, 400},
		"twice":             {[]listed{file("a.js", h(1), 1), file("A.JS", h(2), 1)}, 400},
		"no hash":           {[]listed{file("a.js", "abc", 1)}, 400},
		"a hash in capital": {[]listed{file("a.js", strings.ToUpper(h(10)), 1)}, 400},
		"less than nothing": {[]listed{file("a.js", h(1), -1)}, 400},
		"two sizes":         {[]listed{file("a.js", h(1), 1), file("b.js", h(1), 2)}, 400},
		"too many":          {many, 413},
		"too big":           {[]listed{file("a.js", h(1), 80<<20+1)}, 413},
		"too big in all":    {[]listed{file("a.js", h(1), 70<<20), file("b.js", h(2), 70<<20)}, 413},
		"a sum that turns":  {[]listed{file("a.js", h(1), 1<<62), file("b.js", h(2), 1<<62), file("c.js", h(3), 1<<62)}, 413},
	} {
		if a := ana.cli("POST", "/api/creators/uploads", map[string]any{"channel": "public", "files": c.files}); a.Status != c.status {
			t.Errorf("%s = %d %s, want %d", name, a.Status, a.Raw, c.status)
		}
	}
	good := aMod(newID("mod"), "1.0.0", nil).list()
	for name, req := range map[string]map[string]any{
		"no channel": {"files": good}, "another channel": {"channel": "review", "files": good}, "a dev without a session": {"channel": "dev", "files": good},
		"a session that is not for dev": {"channel": "public", "files": good, "session": uuid.New()}, "long notes": {"channel": "public", "files": good, "notes": strings.Repeat("a", 1001)},
	} {
		if a := ana.cli("POST", "/api/creators/uploads", req); a.Status != 400 {
			t.Errorf("%s = %d %s", name, a.Status, a.Raw)
		}
	}
	ana.cli("POST", "/api/creators/uploads", map[string]any{"channel": "dev", "files": good, "session": uuid.New()}).says(404, "not_found")
	ana.cli("POST", "/api/creators/uploads", "{").says(400, "invalid_request")
	ana.cli("POST", "/api/creators/uploads", strings.Repeat(" ", 1<<20+10), "Expect", "100-continue").is(413)
}

// A hash is no way to a file, nor to know that somebody has it.
func TestAHashGivesNobodyAFile(t *testing.T) {
	w := whole(t)
	ana, bento, admin := w.maker("Ana"), w.maker("Bento"), w.member("admin")
	id := newID("segredo")
	secret := aMod(id, "1.0.0", nil)
	s := ana.send("public", secret) // waits for the review: nobody may see it

	hers := secret["main.js"]
	p := aMod(newID("ladrao"), "1.0.0", nil)
	p["main.js"] = hers
	b := bento.begin("public", p, nil)
	if !slices.Contains(b.Missing, hashOf(hers)) {
		t.Fatal("the server says that it has a file that nobody may see")
	}
	for path, content := range p {
		if path != "main.js" {
			bento.cli("PUT", putAt(b, hashOf(content), 0), content)
		}
	}
	var incomplete struct{ Missing []string }
	bento.finish(b).says(409, "incomplete").into(&incomplete)
	if !slices.Equal(incomplete.Missing, []string{hashOf(hers)}) {
		t.Fatalf("what is missing = %v", incomplete.Missing)
	}
	// Nor does it make an address: that has the hash of all of the files in it.
	for _, hash := range []string{hashOf(hers), hashOf(secret["zwo-mod.json"]), strings.Repeat("0", 64)} {
		w.get("/m/" + id + "/" + hash + "/main.js").is(404)
	}

	// Once anybody can fetch it, nobody has to send it again.
	admin.call("POST", "/api/admin/creations/versions/"+s.Version.Build.String()+"/decision", map[string]any{"approve": true}).is(204)
	if b = bento.begin("public", p, nil); slices.Contains(b.Missing, hashOf(hers)) {
		t.Fatal("a file that anybody can fetch is asked for again")
	}
}

func TestTwoAtOnceDoNotCorruptEachOther(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	p := aMod(newID("mod"), "1.0.0", nil)
	big := []byte(strings.Repeat("0123456789abcdef", 1<<16)) // a megabyte
	p["resources/big.txt"] = big
	hash := hashOf(big)

	// The same file in the same upload, by four at once: whoever is late hears where it is.
	b := ana.begin("public", p, nil)
	var wg sync.WaitGroup
	for range 4 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			at := 0
			for tries := 0; at < len(big) && tries < 2000; tries++ {
				var got struct{ Received int }
				a := ana.cli("PUT", putAt(b, hash, at), big[at:min(at+100_000, len(big))])
				if a.Status != 200 && a.Status != 409 {
					t.Errorf("a block at %d = %d %s", at, a.Status, a.Raw)
					return
				}
				a.into(&got)
				at = got.Received
			}
		}()
	}
	wg.Wait()
	ana.put(b, p)

	// And the end of it by five at once: one of them ends it.
	got := make([]int, 5)
	for i := range got {
		wg.Add(1)
		go func() { defer wg.Done(); got[i] = ana.finish(b).Status }()
	}
	wg.Wait()
	good := 0
	for _, status := range got {
		if status == 200 {
			good++
		} else if status != 409 && status != 404 {
			t.Errorf("the end of an upload = %d", status)
		}
	}
	if n := w.one(`SELECT COUNT(*) FROM creation_versions v JOIN creators c ON c.id = v.creator_id WHERE c.user_id = $1`, ana.id); good != 1 || n != 1 {
		t.Fatalf("%d of five ended it, and there are %d versions", good, n)
	}
}

func TestAPackageThatDoesNotPassIsNotKept(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	id := newID("mod")
	bad := aMod(id, "1.0.0", nil).with("main.js", `eval("1"); fetch("https://www.google-analytics.com/collect");`)
	b := ana.begin("public", bad, nil)
	ana.put(b, bad)
	var out sent
	ana.finish(b).says(422, "refused").into(&out)
	f := words(t, out.Findings, "code.eval")
	if f.Path != "main.js" || f.Line != 1 || f.Message.PT == "" || f.Message.EN == "" || f.Fix.PT == "" {
		t.Fatalf("a finding = %+v", f)
	}
	words(t, out.Findings, "code.tracker")
	if n := w.one(`SELECT (SELECT COUNT(*) FROM creations WHERE id = $1) + (SELECT COUNT(*) FROM creation_versions WHERE creation_id = $1)`, id); n != 0 {
		t.Fatal("what was refused by the checks is written down")
	}
	// Only what was put right goes again.
	good := aMod(id, "1.0.0", nil)
	b = ana.begin("public", good, nil)
	if !slices.Equal(b.Missing, []string{hashOf(good["main.js"])}) {
		t.Fatalf("after putting it right, %d files are missing", len(b.Missing))
	}
	ana.put(b, good)
	ana.finish(b).is(200)

	// The checks know what only the server knows: whose a bot is, and what is ours.
	p := aMod(newID("mod"), "1.0.0", map[string]any{"bot": "umbot_bot"})
	b = ana.begin("public", p, nil)
	ana.put(b, p)
	ana.finish(b).says(422, "refused").into(&out)
	words(t, out.Findings, "manifest.bot")
	p = aMod("zwo.teste.mod", "1.0.0", nil)
	b = ana.begin("public", p, nil)
	ana.put(b, p)
	ana.finish(b).says(422, "refused").into(&out)
	words(t, out.Findings, "manifest.id")
}

// A module that is still experimental goes to testers and to one's own phone, and not
// to the gallery.
func TestExperimentalModulesStayOutOfTheGallery(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	id := newID("mod")
	p := aMod(id, "0.1.0", map[string]any{"dependencies": []map[string]string{{"module": "@zwosocial/mod/canvas", "version": "0.3.0"}}})
	b := ana.begin("public", p, nil)
	ana.put(b, p)
	var out sent
	ana.finish(b).says(422, "refused").into(&out)
	if f := words(t, out.Findings, "module.experimental"); f.Level != creations.Error || f.Path != "zwo-mod.json" || f.Message.PT == "" || f.Fix.EN == "" {
		t.Fatalf("on its way to the gallery = %+v", f)
	}
	if n := w.one(`SELECT COUNT(*) FROM creations WHERE id = $1`, id); n != 0 {
		t.Fatal("what was refused is written down")
	}
	s := ana.send("beta", p)
	if f := words(t, s.Findings, "module.experimental"); s.Version.State != "testing" || f.Level != creations.Warning {
		t.Fatalf("for testers = %s, %+v", s.Version.State, f)
	}
	var d struct{ Session string }
	ana.cli("POST", "/api/creators/dev", map[string]string{"kind": "mod", "name": "x"}).is(201).into(&d)
	b = ana.begin("dev", p, map[string]any{"session": d.Session})
	ana.put(b, p)
	ana.finish(b).is(200)

	p = aMod(id, "1.0.0", map[string]any{"dependencies": []map[string]string{{"module": "@zwosocial/mod/canvas", "version": "1.0.0"}}})
	if s = ana.send("public", p); s.Version.State != "review" || len(s.Findings) != 0 {
		t.Fatalf("at its first version = %s, %+v", s.Version.State, s.Findings)
	}
}

func TestLimitsOfWhatACreatorSends(t *testing.T) {
	w := whole(t, func(c *config.Config) { c.Creations.MaxBytes = 300 << 10 })
	ana := w.maker("Ana")
	small := aMod(newID("mod"), "1.0.0", nil)
	ana.send("beta", small)
	big := aMod(newID("mod"), "1.0.0", nil)
	big["resources/a.txt"] = []byte(strings.Repeat("a", 290<<10))
	ana.cli("POST", "/api/creators/uploads", map[string]any{"channel": "beta", "files": big.list()}).says(507, "storage_full")

	// The oldest unfinished one makes room for a sixth.
	var ids []begun
	for range 6 {
		ids = append(ids, ana.begin("beta", small, nil))
	}
	ana.finish(ids[0]).says(404, "not_found")
	ana.finish(ids[5]).is(200)

	// So many a day, whatever becomes of them.
	w.exec(`INSERT INTO creation_versions (creation_id, creator_id, channel, kind, release, number, state, manifest, hash, size, age_rating)
		SELECT $1, id, 'beta', 'mod', '0.0.1', 1, 'withdrawn', '{}', $2, 1, '4+' FROM creators, generate_series(1, 28) WHERE user_id = $3`, newID("x"), strings.Repeat("0", 64), ana.id)
	next := aMod(newID("mod"), "1.0.0", nil)
	b := ana.begin("beta", next, nil)
	ana.put(b, next)
	ana.finish(b).says(409, "too_many")
}

func TestAnIDIsOfWhoeverCameFirst(t *testing.T) {
	w := whole(t)
	id := newID("disputa")
	people := []maker{w.maker("Ana"), w.maker("Bento"), w.maker("Kieza")}
	got := make([]int, len(people))
	var wg sync.WaitGroup
	for i, m := range people {
		p := aMod(id, "1.0.0", map[string]any{"name": "De " + m.handle})
		b := m.begin("public", p, nil)
		m.put(b, p)
		wg.Add(1)
		go func() { defer wg.Done(); got[i] = m.finish(b).Status }()
	}
	wg.Wait()
	first := slices.Index(got, 200)
	slices.Sort(got)
	if !slices.Equal(got, []int{200, 409, 409}) {
		t.Fatalf("three for one id = %v", got)
	}
	owner, other := people[first], people[(first+1)%3]
	other.cli("GET", "/api/creators/creations/"+id, nil).says(404, "not_found")
	other.cli("POST", "/api/creators/creations/"+id+"/listed", map[string]bool{"listed": false}).says(404, "not_found")
	other.cli("GET", "/api/creators/creations/"+id+"/stats", nil).says(404, "not_found")
	for _, channel := range []string{"public", "beta"} {
		p := aMod(id, "9.0.0", nil)
		b := other.begin(channel, p, nil)
		other.put(b, p)
		other.finish(b).says(409, "id_taken")
	}
	// It stays the kind of thing that it was.
	g := aGame(id, "2.0.0", nil)
	b := owner.begin("public", g, nil)
	owner.put(b, g)
	owner.finish(b).says(409, "kind_changed")
}

// Two versions of one creation at once: both are written down, and one is the last.
func TestTwoVersionsAtOnce(t *testing.T) {
	w := whole(t)
	ana, admin := w.maker("Ana"), w.member("admin")
	id := newID("corrida")
	ana.published(admin, aGame(id, "1.0.0", nil))
	var wg sync.WaitGroup
	got := make([]int, 4)
	for i := range got {
		p := aGame(id, fmt.Sprintf("1.%d.0", i+1), nil)
		b := ana.begin("public", p, nil)
		ana.put(b, p)
		wg.Add(1)
		go func() { defer wg.Done(); got[i] = ana.finish(b).Status }()
	}
	wg.Wait()
	if !slices.Contains(got, 200) {
		t.Fatalf("four at once = %v", got)
	}
	for _, status := range got {
		if status != 200 && status != 409 {
			t.Errorf("four at once = %v", got)
		}
	}
	if n := w.one(`SELECT COUNT(*) FROM creation_versions WHERE creation_id = $1 AND state = 'public'`, id); n != 1 {
		t.Fatalf("%d versions are the public one", n)
	}
	if n := w.one(`SELECT COUNT(*) FROM creations n JOIN creation_versions v ON v.build = n.build WHERE n.id = $1 AND v.state = 'public' AND n.card->>'release' = v.release`, id); n != 1 {
		t.Fatal("the gallery shows another one than the public one")
	}
	w.opens(admin.creation(id), "public")
}

// Two things that got the same id by accident: the second does not take the place of
// the first in the queue without anybody hearing of it.
func TestWhatWaitsKeepsItsPlace(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	id := newID("o-meu-tema-de-luanda")
	first := ana.send("public", aMod(id, "1.0.0", map[string]any{"name": "O meu tema de Luanda 1"}))
	for _, release := range []string{"1.0.0", "0.9.0"} {
		p := aMod(id, release, map[string]any{"name": "O meu tema de Luanda 2"})
		b := ana.begin("public", p, nil)
		ana.put(b, p)
		var no struct{ Last string }
		if ana.finish(b).says(409, "release_too_low").into(&no); no.Last != "1.0.0" {
			t.Errorf("%s: the last one is %q", release, no.Last)
		}
	}
	if state := w.state(first.Version.Build); state != "review" {
		t.Fatalf("the first is %s", state)
	}
	// A later one is somebody putting right what they sent, and one that was taken back waits for nothing.
	second := ana.send("public", aMod(id, "1.0.1", nil))
	if a, b := w.state(first.Version.Build), w.state(second.Version.Build); a != "replaced" || b != "review" {
		t.Fatalf("after a later one they are %s and %s", a, b)
	}
	ana.cli("POST", "/api/creators/versions/"+second.Version.Build.String()+"/withdraw", nil).is(204)
	if s := ana.send("public", aMod(id, "1.0.0", nil)); s.Version.State != "review" {
		t.Fatalf("after taking it back it is %s", s.Version.State)
	}
}
