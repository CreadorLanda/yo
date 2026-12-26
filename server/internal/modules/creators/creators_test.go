package creators

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/packstore"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

// ── what needs nothing around it ────────────────────────────────────────────

func TestCodes(t *testing.T) {
	seen := map[string]bool{}
	for range 1000 {
		code := newCode()
		if len(code) != 8 || strings.Trim(code, letters) != "" || seen[code] {
			t.Fatalf("a code = %q", code)
		}
		seen[code] = true
	}
	for raw, want := range map[string]string{"K7QD-93FM": "K7QD93FM", " k7qd 93fm ": "K7QD93FM", "K7QD–93FM": "K7QD93FM", "k7qd93fm": "K7QD93FM"} {
		if a, b, ok := readCode(raw); !ok || a+b != want {
			t.Errorf("%q = %s%s, %v", raw, a, b, ok)
		}
	}
	for _, raw := range []string{"", "K7QD-93F", "K7QD-93FMX", "O7QD-93FM", "17QD-93FM", "К7QD-93FM"} {
		if _, _, ok := readCode(raw); ok {
			t.Errorf("%q is a code", raw)
		}
	}
	s := secrets{[]byte("a")}
	id := uuid.New()
	if code := s.inviteCode(id); !inviteShape.MatchString(code) || code != s.inviteCode(id) || code == (secrets{[]byte("b")}).inviteCode(id) {
		t.Errorf("the code of an invite = %q", code)
	}
	// Two marks of one thing each are not one mark of the two.
	if bytes.Equal(s.mark("x", "ab", "c"), s.mark("x", "a", "bc")) || bytes.Equal(s.mark("x", "a"), s.mark("y", "a")) {
		t.Error("two things have the same mark")
	}
}

func TestNetworks(t *testing.T) {
	for _, c := range []struct {
		a, b string
		same bool
	}{
		{"41.63.10.7", "41.63.10.200", true}, {"41.63.10.7", "41.63.11.7", false}, {"2001:db8:1:2::1", "2001:db8:1:2:ffff::9", true}, {"2001:db8:1:2::1", "2001:db8:1:3::1", false},
		{"::ffff:41.63.10.7", "41.63.10.9", true},
	} {
		if got := network(c.a) == network(c.b); got != c.same {
			t.Errorf("%s and %s: %v", c.a, c.b, got)
		}
	}
	if network("nonsense") != "" {
		t.Error("nonsense is a network")
	}
}

func TestPlacesOfAList(t *testing.T) {
	for _, p := range []place{{0, "papagaio"}, {1 << 60, "ao.exemplo.corrida"}, {-5, "ao.exemplo.corrida"}} {
		if got, err := readPlace(p.String()); err != nil || *got != p {
			t.Errorf("%v = %v, %v", p, got, err)
		}
	}
	for _, raw := range []string{"x", "MSBhLidiJw", "%%", "MQ", strings.Repeat("A", 400)} {
		if _, err := readPlace(raw); !errors.Is(err, ErrInvalid) {
			t.Errorf("%q = %v", raw, err)
		}
	}
	at := moment{time.Date(2026, 12, 25, 20, 0, 0, 123456000, time.UTC), "12"}
	if got, err := readMoment(at.String(), isNumber); err != nil || !got.at.Equal(at.at) || got.id != "12" {
		t.Errorf("a moment = %v, %v", got, err)
	}
	id := uuid.NewString()
	if got, err := readMoment("2026-12-25T20:00:00Z_"+id, isUUID); err != nil || got.id != id {
		t.Errorf("a moment = %v, %v", got, err)
	}
	for _, raw := range []string{"x", "2026-12-25T20:00:00Z", "2026-12-25T20:00:00Z_", "2026-12-25T20:00:00Z_x", "0000-01-01T00:00:00Z_12", "9999-12-31T23:59:59Z_12", "_12", "2026-12-25T20:00:00Z_" + strings.Repeat("9", 40)} {
		if _, err := readMoment(raw, isNumber); !errors.Is(err, ErrInvalid) {
			t.Errorf("%q = %v", raw, err)
		}
	}
	if _, err := readMoment(at.String(), isUUID); !errors.Is(err, ErrInvalid) {
		t.Errorf("a number for a uuid = %v", err)
	}
	if literally(`50%_\`) != `50\%\_\\` {
		t.Error(literally(`50%_\`))
	}
}

func TestWhichWarningsAreNew(t *testing.T) {
	w := func(rule, path string) creations.Finding {
		return creations.Finding{Rule: rule, Level: creations.Warning, Path: path}
	}
	was := []creations.Finding{w("code.eval", "js/app.3f2a.js"), w("code.eval", "js/app.3f2a.js"), {Rule: "manifest.tags", Level: creations.Hint}}
	for name, c := range map[string]struct {
		now []creations.Finding
		new bool
	}{
		"the same with another name": {[]creations.Finding{w("code.eval", "js/app.9b1c.js"), w("code.eval", "js/app.9b1c.js")}, false},
		"fewer":                      {[]creations.Finding{w("code.eval", "js/app.9b1c.js")}, false},
		"none":                       {nil, false},
		"one more":                   {append(slices.Clone(was), w("code.eval", "js/x.js")), true},
		"in another folder":          {[]creations.Finding{w("code.eval", "x.js")}, true},
		"of another kind":            {[]creations.Finding{w("code.host", "js/app.js")}, true},
		"only a hint":                {[]creations.Finding{{Rule: "x", Level: creations.Hint}}, false},
	} {
		if got := moreWarnings(was, c.now); got != c.new {
			t.Errorf("%s: %v", name, got)
		}
	}
}

func TestNoticesHaveBothLanguages(t *testing.T) {
	for kind := range noticeKinds {
		w, ok := noticeWords[kind]
		if !ok || w.title.PT == "" || w.title.EN == "" || w.body.PT == "" || w.body.EN == "" || w.title.PT == w.title.EN {
			t.Errorf("%s is not said in both languages", kind)
		}
		for _, lang := range []string{"pt-AO", "en", ""} {
			title, body := noticeText(kind, lang, "Corrida", "Ana", "Copiou o jogo")
			if strings.ContainsAny(title+body, "{}!") {
				t.Errorf("%s in %q: %s / %s", kind, lang, title, body)
			}
		}
	}
	if title, body := noticeText(noticeStrike, "pt", "", "", "Copiou o jogo"); title != "Um aviso na sua conta de criador" || body != "Copiou o jogo. Ao terceiro, a conta fecha." {
		t.Errorf("a strike = %s / %s", title, body)
	}
	// What a creator called something is not an order to the words around it.
	if title, _ := noticeText(noticeInvite, "en", "{by}{text}", "{name}", "x"); title != "{name} invites you to test {by}{text}" {
		t.Errorf("names with marks = %s", title)
	}
}

func TestWhatChanged(t *testing.T) {
	e := func(path, hash string) creations.Entry { return creations.Entry{Path: path, SHA256: hash} }
	d := diffFiles([]creations.Entry{e("a", "1"), e("b", "1"), e("c", "1")}, []creations.Entry{e("a", "1"), e("b", "2"), e("d", "1")})
	if !slices.Equal(d.Added, []string{"d"}) || !slices.Equal(d.Changed, []string{"b"}) || !slices.Equal(d.Removed, []string{"c"}) {
		t.Errorf("%+v", d)
	}
	p := diff([]string{"storage", "share"}, []string{"share", "rooms"})
	if !slices.Equal(p.Added, []string{"rooms"}) || !slices.Equal(p.Removed, []string{"storage"}) {
		t.Errorf("%+v", p)
	}
}

func TestTheSameErrorIsOne(t *testing.T) {
	a := markOf("TypeError: x", "at go (https://api.zwosocial.com/g/ao.a.b/abc-def/js/game.js:12:34)\nat run (https://api.zwosocial.com/g/ao.a.b/abc-def/js/game.js:1:2)")
	b := markOf("TypeError: x", "at go (http://10.0.2.2:8080/g/ao.a.b/zzz-yyy/js/game.js:12:99)\nat run (http://10.0.2.2:8080/g/ao.a.b/zzz-yyy/js/game.js:1:7)")
	if !bytes.Equal(a, b) {
		t.Error("the same error on two phones is two")
	}
	if bytes.Equal(a, markOf("TypeError: y", "at go (https://api.zwosocial.com/g/ao.a.b/abc-def/js/game.js:12:34)")) {
		t.Error("two errors are one")
	}
}

func TestWhoeverListensSlowlyMissesOnlyTheOldest(t *testing.T) {
	s, id := newSessions(), uuid.New()
	l := s.follow(id, 0)
	if events, _, over := l.next(); len(events) != 0 || over {
		t.Fatalf("before anything = %v", events)
	}
	for i := range 2000 {
		s.publish(id, "log", i)
	}
	events, news, _ := l.next()
	if len(events) != keptEvents || string(events[0].Data) != "1600" || string(events[keptEvents-1].Data) != "1999" {
		t.Fatalf("%d events, from %s", len(events), events[0].Data)
	}
	if events, _, _ = l.next(); len(events) != 0 {
		t.Fatalf("what was heard is heard again: %d", len(events))
	}
	select {
	case <-news:
		t.Fatal("there is nothing new")
	default:
	}
	last := l.after
	s.publish(id, "log", "um")
	<-news
	// Somebody who lost the line in the meantime goes on from the same place.
	for _, l := range []*listener{l, s.follow(id, last)} {
		if events, _, _ = l.next(); len(events) != 1 || string(events[0].Data) != `"um"` {
			t.Fatalf("after the last one = %v", events)
		}
	}
	for range mostEars - 2 {
		if s.follow(id, 0) == nil {
			t.Fatal("there was still a place")
		}
	}
	if s.follow(id, 0) != nil {
		t.Fatal("one too many listens")
	}
	l.stop()
	if s.follow(id, 0) == nil {
		t.Fatal("whoever left keeps their place")
	}
	_, news, _ = l.next()
	s.close(id)
	<-news
	if events, _, over := l.next(); len(events) != 1 || events[0].Name != "closed" || !over {
		t.Fatalf("the end of a session = %v, %v", events, over)
	}
	if len(s.all) != 0 || s.bytes != 0 {
		t.Errorf("a session that is over stays in memory: %d of them, %d bytes", len(s.all), s.bytes)
	}
}

// A server that began again does not say numbers that somebody heard already.
func TestNumbersOfASessionOnlyGoUp(t *testing.T) {
	id := uuid.New()
	before := newSessions()
	before.publish(id, "log", 1)
	time.Sleep(3 * time.Millisecond)
	after := newSessions()
	after.publish(id, "log", 2)
	if events, _, _ := after.follow(id, before.all[id].last).next(); len(events) != 1 {
		t.Fatalf("%d was heard, and now the numbers are at %d", before.all[id].last, after.all[id].last)
	}
}

// Whoever writes without end fills nobody's memory but their own few lines.
func TestWhatIsSaidInASessionIsBounded(t *testing.T) {
	s, id := newSessions(), uuid.New()
	long := strings.Repeat("a", 40<<10)
	for range 100 {
		s.publish(id, "log", long)
	}
	held := func() (n int) {
		for _, f := range s.all {
			sum := 0
			for _, e := range f.kept {
				sum += len(e.Data)
			}
			if sum != f.bytes || sum > keptBytes {
				t.Fatalf("a session holds %d bytes, and says %d", sum, f.bytes)
			}
			n += sum
		}
		if n != s.bytes {
			t.Fatalf("all hold %d bytes, and say %d", n, s.bytes)
		}
		return n
	}
	if n := held(); n < keptBytes*9/10 {
		t.Fatalf("it keeps only %d bytes", n)
	}
	ear := s.follow(id, 0)
	for range 300 {
		other := uuid.New()
		for range 13 {
			s.publish(other, "log", long)
		}
	}
	if n := held(); n > mostBytes {
		t.Fatalf("%d bytes wait for nobody", n)
	}
	if events, _, _ := ear.next(); len(events) == 0 {
		t.Fatal("what somebody listens to was forgotten")
	}
	ear.stop()
	for _, f := range s.all {
		f.at = f.at.Add(-2 * sessionLasts)
	}
	if s.forgetOld(); len(s.all) != 0 || s.bytes != 0 {
		t.Fatalf("%d old sessions stay, with %d bytes", len(s.all), s.bytes)
	}
}

// A page asks for all of its files at once.
func TestAFolderIsLookedUpOnce(t *testing.T) {
	looks := 0
	f := newFolders(func(context.Context, string, string) (Folder, bool, error) {
		looks++
		time.Sleep(10 * time.Millisecond)
		return Folder{Public: true}, true, nil
	})
	done := make(chan bool)
	for range 50 {
		go func() { _, ok, _ := f.get(context.Background(), "ao.a.b", "x"); done <- ok }()
	}
	for range 50 {
		if !<-done {
			t.Fatal("it is not there")
		}
	}
	if looks != 1 {
		t.Fatalf("it was looked up %d times", looks)
	}
	f.forget("ao.a.b")
	if _, _, _ = f.get(context.Background(), "ao.a.b", "x"); looks != 2 {
		t.Fatal("what was forgotten is remembered")
	}
	for i := range 3000 {
		_, _, _ = newlyAsked(f, i)
	}
	if len(f.all) > mostFolders {
		t.Fatalf("whoever asks for what is not there made it hold %d", len(f.all))
	}
	// Nor does whoever asks for many that are as large as can be.
	large := map[string]string{}
	for i := range 2000 {
		large[fmt.Sprint(i)] = "x"
	}
	f.forgetAll()
	f.look = func(context.Context, string, string) (Folder, bool, error) { return Folder{Files: large}, true, nil }
	for i := range 100 {
		_, _, _ = f.get(context.Background(), fmt.Sprint("ao.a.b", i), "x")
		held := 0
		for _, r := range f.all {
			held += len(r.folder.Files)
		}
		if held > mostListed+len(large) {
			t.Fatalf("it holds the names of %d files", held)
		}
	}
}

func TestOnlyAFewAtOnce(t *testing.T) {
	var f few
	a, b := uuid.New(), uuid.New()
	if !f.enter(a, 2) || !f.enter(a, 2) || f.enter(a, 2) {
		t.Fatal("two are not two")
	}
	if !f.enter(b, 2) {
		t.Fatal("somebody else pays for it")
	}
	f.leave(a)
	if !f.enter(a, 2) {
		t.Fatal("whoever left still counts")
	}
	f.leave(a)
	f.leave(a)
	if f.leave(b); len(f.of) != 0 {
		t.Fatalf("it remembers %d for nothing", len(f.of))
	}
}

func newlyAsked(f *folders, i int) (Folder, bool, error) {
	f.look = func(context.Context, string, string) (Folder, bool, error) { return Folder{}, false, nil }
	return f.get(context.Background(), fmt.Sprint("ao.a.b", i), "x")
}

// ── with a database ─────────────────────────────────────────────────────────

type pages struct{}

func (pages) Address(id, tree string, hosts []string, probe bool) string {
	return fmt.Sprintf("/g/%s/%s-%d%v/", id, tree, len(hosts), probe)
}

// tables is somebody playing.
type tables map[uuid.UUID]bool

func (t tables) Playing(_ context.Context, builds []uuid.UUID) (map[uuid.UUID]bool, error) {
	out := map[uuid.UUID]bool{}
	for _, b := range builds {
		out[b] = t[b]
	}
	return out, nil
}

func alone(t *testing.T) (*Service, *pgxpool.Pool) {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	pool, err := postgres.Open(t.Context(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	files, err := packstore.Open(t.TempDir(), 0)
	if err != nil {
		t.Fatal(err)
	}
	shots, err := packstore.Open(t.TempDir(), 0)
	if err != nil {
		t.Fatal(err)
	}
	s := NewService(NewRepository(pool), Config{Open: true, CreatorsOpen: true, MaxBytes: 1 << 30, Secret: []byte("x"), Links: "https://zwosocial.com"}, files, shots, pages{})
	return s.WithKey(creations.KeyFrom("x")), pool
}

// somebody is an account that became a creator.
func somebody(t *testing.T, s *Service, db *pgxpool.Pool) Creator {
	t.Helper()
	ctx := context.Background()
	name := "c" + uuid.NewString()[:8]
	var user uuid.UUID
	if err := db.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, 'x') RETURNING id`, name).Scan(&user); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(ctx, `DELETE FROM users WHERE id = $1`, user) })
	c, err := s.Become(ctx, user, Join{Handle: name, Name: "Ana", Terms: Terms})
	if err != nil {
		t.Fatal(err)
	}
	return c
}

// out writes down a game that is in the gallery, with one file on the disk.
func out(t *testing.T, s *Service, c Creator, id string) (version, string) {
	t.Helper()
	b := []byte("// " + id)
	sum := sha256.Sum256(b)
	hash := hex.EncodeToString(sum[:])
	if _, err := s.files.Append("a", hash, int64(len(b)), 0, bytes.NewReader(b)); err != nil {
		t.Fatal(err)
	}
	files := []creations.Entry{{Path: "game.js", SHA256: hash, Size: int64(len(b))}}
	m := &creations.Manifest{Format: "zwo.game", Version: 1, ID: id, Kind: creations.Game, Release: "1.0.0", Name: "Corrida", Category: "racing", AgeRating: "4+", Permissions: []string{"rooms"}, Players: &creations.Players{Min: 2, Max: 4}}
	now := time.Now()
	v := version{
		Version:   Version{Build: uuid.New(), Creation: id, Kind: creations.Game, Channel: creations.Public, Release: "1.0.0", State: Public, Hash: creations.Tree(files), Size: files[0].Size, Permissions: m.Permissions, Network: []string{}, AgeRating: "4+", Findings: []creations.Finding{}, CreatedAt: now, PublishedAt: &now, Kept: true},
		CreatorID: &c.ID, Number: 1, Manifest: m,
	}
	if err := s.seal(&v, c.Handle, files); err != nil {
		t.Fatal(err)
	}
	if err := s.repo.AddVersion(t.Context(), &v, files, arriving{gone: nameGone("id", id), now: now, decide: func(known) error { return nil },
		card: func() (card, string) { return cardOf(m, v.Hash, v.Size), searchOf(m, c) }}); err != nil {
		t.Fatal(err)
	}
	return v, hash
}

// Whoever leaves does not take the game from under the people who are playing it.
func TestAGameStaysForAsLongAsSomebodyPlaysIt(t *testing.T) {
	s, db := alone(t)
	ctx := t.Context()
	c, player := somebody(t, s, db), somebody(t, s, db)
	id := "ao.t" + uuid.NewString()[:8] + ".corrida"
	v, hash := out(t, s, c, id)
	playing := tables{v.Build: true}
	s.WithTables(playing)

	g, err := s.Game(ctx, player.UserID, id, nil)
	if err != nil || g.Build != v.Build || !g.Rooms || g.Players.Max != 4 || !strings.Contains(g.URL, v.Hash) {
		t.Fatalf("the game of a table = %+v, %v", g, err)
	}
	if err := s.Erase(ctx, c.UserID); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, c.UserID); err != nil {
		t.Fatal(err)
	}
	if err := errors.Join(s.Tidy(ctx), s.Sweep(ctx)); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Get(ctx, player.UserID, id, nil); !errors.Is(err, ErrNotFound) {
		t.Fatalf("it is still in the gallery: %v", err)
	}
	// Somebody who fell comes back to the very same one, with its seal.
	it, err := s.Get(ctx, player.UserID, id, &v.Build)
	if err != nil || it.Seal != v.Sealed.Seal || it.Creator.Handle != "" {
		t.Fatalf("for whoever is playing = %+v, %v", it.Item, err)
	}
	if g, err = s.Game(ctx, player.UserID, id, &v.Build); err != nil || g.Build != v.Build {
		t.Fatalf("for the table = %+v, %v", g, err)
	}
	f, _, err := s.Open(hash, false)
	if err != nil {
		t.Fatalf("its file is gone: %v", err)
	}
	b, _ := io.ReadAll(f)
	_ = f.Close()
	if string(b) != "// "+id {
		t.Fatalf("its file = %q", b)
	}

	// The table closes, and so it goes.
	delete(playing, v.Build)
	if err := s.Tidy(ctx); err != nil {
		t.Fatal(err)
	}
	s.folders.forgetAll()
	if _, err := s.Get(ctx, player.UserID, id, &v.Build); !errors.Is(err, ErrNotFound) {
		t.Fatalf("after the table = %v", err)
	}
	if _, err := s.files.Forget(ctx, []string{hash}, s.repo.WantedFiles); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.Open(hash, false); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("its file stays: %v", err)
	}
}

// What a table began with is opened by who may, and by nobody else.
func TestWhichVersionsATableMayOpen(t *testing.T) {
	s, db := alone(t)
	ctx := t.Context()
	c, player := somebody(t, s, db), somebody(t, s, db)
	id := "ao.t" + uuid.NewString()[:8] + ".corrida"
	v, _ := out(t, s, c, id)
	open := func(user, build uuid.UUID) error {
		_, err := s.Game(ctx, user, id, &build)
		return err
	}
	set := func(q string) {
		t.Helper()
		if _, err := db.Exec(ctx, `UPDATE creation_versions SET `+q+` WHERE build = $1`, v.Build); err != nil {
			t.Fatal(err)
		}
	}
	if err := open(player.UserID, v.Build); err != nil {
		t.Fatal(err)
	}
	if err := open(player.UserID, uuid.New()); !errors.Is(err, ErrNotFound) {
		t.Errorf("another build = %v", err)
	}
	if _, err := s.Game(ctx, player.UserID, "ao.outro.jogo", &v.Build); !errors.Is(err, ErrNotFound) {
		t.Errorf("the build of another game = %v", err)
	}
	for _, state := range []string{"off", "refused", "withdrawn", "expired", "review", "approved"} {
		set(`state = '` + state + `'`)
		if err := open(player.UserID, v.Build); !errors.Is(err, ErrNotFound) {
			t.Errorf("one that is %s = %v", state, err)
		}
	}
	set(`state = 'replaced'`)
	if err := open(player.UserID, v.Build); err != nil {
		t.Errorf("one from before = %v", err)
	}
	// A test is for testers, and a session for whoever opened it.
	set(`state = 'testing', channel = 'beta', expires_at = NOW() + INTERVAL '1 day'`)
	if _, err := db.Exec(ctx, `UPDATE creations SET build = NULL WHERE id = $1`, id); err != nil {
		t.Fatal(err)
	}
	now := func() error { _, err := s.Game(ctx, player.UserID, id, nil); return err }
	if err := now(); !errors.Is(err, ErrNotFound) {
		t.Errorf("a test, for somebody else = %v", err)
	}
	for state, want := range map[string]error{"invited": ErrNotFound, "in": nil} {
		if _, err := db.Exec(ctx, `INSERT INTO creation_testers (creation_id, user_id, state) VALUES ($1, $2, $3) ON CONFLICT (creation_id, user_id) DO UPDATE SET state = EXCLUDED.state`, id, player.UserID, state); err != nil {
			t.Fatal(err)
		}
		if err := now(); !errors.Is(err, want) {
			t.Errorf("a table of what was never in the gallery, for somebody who is %s = %v", state, err)
		}
	}
	if _, err := db.Exec(ctx, `DELETE FROM creation_testers WHERE creation_id = $1`, id); err != nil {
		t.Fatal(err)
	}
	if err := open(player.UserID, v.Build); !errors.Is(err, ErrNotTesting) {
		t.Errorf("a test, for anybody = %v", err)
	}
	if _, err := db.Exec(ctx, `INSERT INTO creation_testers (creation_id, user_id, state) VALUES ($1, $2, 'invited')`, id, player.UserID); err != nil {
		t.Fatal(err)
	}
	if err := open(player.UserID, v.Build); !errors.Is(err, ErrNotTesting) {
		t.Errorf("a test, before a yes = %v", err)
	}
	if err := s.Accept(ctx, player.UserID, id); err != nil {
		t.Fatal(err)
	}
	if err := open(player.UserID, v.Build); err != nil {
		t.Errorf("a test, for a tester = %v", err)
	}
	set(`expires_at = NOW() - INTERVAL '1 second'`)
	if err := open(player.UserID, v.Build); !errors.Is(err, ErrNotFound) {
		t.Errorf("a test that is over = %v", err)
	}
	set(`channel = 'dev', expires_at = NOW() + INTERVAL '1 day'`)
	if err := open(player.UserID, v.Build); !errors.Is(err, ErrNotTesting) {
		t.Errorf("a session of somebody else = %v", err)
	}
	if err := open(c.UserID, v.Build); err != nil {
		t.Errorf("a session of their own = %v", err)
	}
}
