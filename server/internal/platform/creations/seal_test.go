package creations

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestTree(t *testing.T) {
	files := []Entry{{"b.js", strings.Repeat("b", 64), 2}, {"a/x.js", strings.Repeat("a", 64), 10}, {"B.js", strings.Repeat("c", 64), 0}}
	// Written out by hand, as section 3 of the contract says it.
	want := sha256.Sum256([]byte("B.js\x000\x00" + strings.Repeat("c", 64) + "\n" + "a/x.js\x0010\x00" + strings.Repeat("a", 64) + "\n" + "b.js\x002\x00" + strings.Repeat("b", 64) + "\n"))
	if got := Tree(files); got != hex.EncodeToString(want[:]) {
		t.Error(got)
	}
	if files[0].Path != "b.js" {
		t.Error("it changed the list it was given")
	}
	files[1].Size = 11
	if Tree(files) == hex.EncodeToString(want[:]) {
		t.Error("another size, the same hash")
	}
}

func TestPaths(t *testing.T) {
	for _, ok := range []string{"a.js", "A_b-c.1.js", "_x/9.js", "a/b/c/d/e/f/g/h/i.js", strings.Repeat("a", 200)} {
		if !ValidPath(ok) {
			t.Errorf("%q is a good path", ok)
		}
	}
	for _, bad := range []string{"", "/a", "a/", "a//b", ".", "..", "a/../b", "a/./b", ".a", "a/.b", "-a", "a b", "a\\b", "a\x00", "a\n", "é", "a?b", "a#b", "a%2e", "a;b", "a'b", `a"b`, "a/b/c/d/e/f/g/h/i/j", strings.Repeat("a", 201)} {
		if ValidPath(bad) {
			t.Errorf("%q was let in", bad)
		}
	}
}

func TestReleases(t *testing.T) {
	last := int64(-1)
	for _, r := range []string{"0.0.1", "0.1.0", "0.1.10", "0.2.0", "1.0.0", "1.0.9999", "1.1.0", "10.0.0", "9999.9999.9999"} {
		n, ok := ReleaseNumber(r)
		if !ok || n <= last {
			t.Errorf("%s is %d, after %d", r, n, last)
		}
		last = n
	}
	for _, bad := range []string{"", "1", "1.0", "1.0.0.0", "v1.0.0", "1.0.0-beta", "01.0.0", "1.0.10000", "1.0.-1", " 1.0.0", "1.0.0\n"} {
		if _, ok := ReleaseNumber(bad); ok {
			t.Errorf("%q was let in", bad)
		}
	}
}

func sealed(t *testing.T) (*Key, string, string) {
	t.Helper()
	k, err := ParseKey(base64.StdEncoding.EncodeToString([]byte(strings.Repeat("k", 32))))
	if err != nil {
		t.Fatal(err)
	}
	m := &Manifest{ID: "ao.exemplo.corrida", Kind: Game, Release: "1.2.0", Permissions: []string{"rooms"}, AgeRating: "9+"}
	at := time.Date(2026, 12, 25, 20, 0, 0, 123, time.FixedZone("Luanda", 3600))
	until := at.Add(90 * 24 * time.Hour)
	text, err := NewSeal(m, []Entry{{"index.html", strings.Repeat("a", 64), 812}}, 812, "0b1f", Beta, "exemplo", at, &until).Text()
	if err != nil {
		t.Fatal(err)
	}
	return k, text, k.SignSeal(text)
}

func TestSeal(t *testing.T) {
	k, text, sig := sealed(t)
	keys := []string{"not a key", k.Public()}
	s, err := OpenSeal(text, sig, keys)
	if err != nil {
		t.Fatal(err)
	}
	if s.ID != "ao.exemplo.corrida" || s.Files["index.html"].Size != 812 || s.SealedAt.Format(time.RFC3339) != "2026-12-25T19:00:00Z" || s.ExpiresAt == nil {
		t.Errorf("%+v", s)
	}
	// What the contract shows, to the letter.
	for _, part := range []string{`"files":{"index.html":["` + strings.Repeat("a", 64) + `",812]}`, `"sealed_at":"2026-12-25T19:00:00Z"`, `"network":[]`, `"channel":"beta"`} {
		if !strings.Contains(text, part) {
			t.Errorf("%s is not in %s", part, text)
		}
	}
	if len(k.ID()) != 8 {
		t.Error(k.ID())
	}
	public, _ := base64.StdEncoding.DecodeString(k.Public())
	raw, _ := base64.StdEncoding.DecodeString(sig)
	if !ed25519.Verify(public, []byte("zwo.seal.v1\n"+text), raw) {
		t.Error("the signature is over something else than what the contract says")
	}
}

func TestSealDoesNotOpen(t *testing.T) {
	k, text, sig := sealed(t)
	other := KeyFrom("another secret")
	for what, c := range map[string]struct {
		text, sig string
		keys      []string
	}{
		"with a letter changed":           {strings.Replace(text, `"9+"`, `"4+"`, 1), sig, []string{k.Public()}},
		"with another key":                {text, other.SignSeal(text), []string{k.Public()}},
		"with no key known":               {text, sig, nil},
		"with no signature":               {text, "", []string{k.Public()}},
		"with half a signature":           {text, sig[:40], []string{k.Public()}},
		"signed as a list of what is off": {text, k.SignRevoked(text), []string{k.Public()}},
	} {
		if _, err := OpenSeal(c.text, c.sig, c.keys); !errors.Is(err, ErrSignature) {
			t.Errorf("%s: %v", what, err)
		}
	}
	// Signed, and lying about its own files.
	lie := strings.Replace(text, `",812]`, `",813]`, 1)
	if _, err := OpenSeal(lie, k.SignSeal(lie), []string{k.Public()}); !errors.Is(err, ErrSeal) {
		t.Errorf("a hash of other files: %v", err)
	}
}

func TestRevoked(t *testing.T) {
	k := KeyFrom("secret")
	text, err := Revoked{Seq: 7, At: time.Unix(0, 0), Items: []Off{{"ao.exemplo.corrida", "*", "x"}}}.Text()
	if err != nil {
		t.Fatal(err)
	}
	if text != `{"seq":7,"at":"1970-01-01T00:00:00Z","items":[{"id":"ao.exemplo.corrida","build":"*","reason":"x"}]}` {
		t.Error(text)
	}
	r, err := OpenRevoked(text, k.SignRevoked(text), []string{k.Public()})
	if err != nil || r.Seq != 7 || len(r.Items) != 1 {
		t.Errorf("%+v %v", r, err)
	}
	if _, err := OpenRevoked(text, k.SignSeal(text), []string{k.Public()}); !errors.Is(err, ErrSignature) {
		t.Errorf("signed as a seal: %v", err)
	}
	if text, _ := (Revoked{}).Text(); !strings.Contains(text, `"items":[]`) {
		t.Error(text)
	}
}

func TestKeys(t *testing.T) {
	for _, bad := range []string{"", "x", base64.StdEncoding.EncodeToString([]byte("short")), strings.Repeat("a", 64)} {
		if _, err := ParseKey(bad); !errors.Is(err, ErrKey) {
			t.Errorf("%q: %v", bad, err)
		}
	}
	if KeyFrom("a").ID() == KeyFrom("b").ID() || KeyFrom("a").ID() != KeyFrom("a").ID() {
		t.Error("the key does not follow the secret")
	}
	b, err := json.Marshal(SealedFile{"x", 1})
	if err != nil || string(b) != `["x",1]` {
		t.Errorf("%s %v", b, err)
	}
}
