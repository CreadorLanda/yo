package server

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"maps"
	"os"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// packed is a package in the memory of a test, by path.
type packed map[string][]byte

func pictureOf(w, h int, shade uint8) []byte {
	img := image.NewPaletted(image.Rect(0, 0, w, h), color.Palette{color.Gray{Y: shade}})
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		panic(err)
	}
	return b.Bytes()
}

var (
	anIcon  = pictureOf(256, 256, 40)
	aCover  = pictureOf(540, 1170, 80)
	aLetter = strings.Repeat("a line of a program that gets smaller when it is pressed;\n", 80)
)

// newID is an id that nobody used before.
func newID(name string) string { return "ao.t" + uuid.NewString()[:8] + "." + name }

// aGame is a good one. more goes in its manifest, over what is there.
func aGame(id, release string, more map[string]any) packed {
	m := map[string]any{
		"format": "zwo.game", "version": 1, "id": id, "release": release, "name": "Corrida", "category": "racing",
		"about": map[string]string{"pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal."},
		"icon":  "icon.png", "cover": "cover.png", "entry": "index.html", "engine": "web", "orientation": "portrait", "line": [][2]int{{500, 800}, {480, 500}},
		"players": map[string]int{"min": 1, "max": 4}, "permissions": []string{"storage", "leaderboard", "rooms"}, "network": []string{}, "age_rating": "9+", "locales": []string{"pt", "en"},
		"leaderboards": []map[string]any{
			{"id": "time", "name": map[string]string{"pt": "Melhor tempo", "en": "Best time"}, "order": "asc", "unit": "ms", "min": 1000, "max": 600000},
			{"id": "points", "name": map[string]string{"pt": "Pontos", "en": "Points"}, "order": "desc", "unit": "", "min": 0, "max": 1000},
		},
	}
	maps.Copy(m, more)
	return packed{
		"zwo-game.json": asText(m), "icon.png": anIcon, "cover.png": aCover,
		"index.html": []byte(`<!doctype html><html><head><meta charset="utf-8"><title>Corrida</title></head><body><script src="js/game.js"></script></body></html>`),
		"js/game.js": []byte("// " + id + " " + release + "\n" + aLetter),
	}
}

func aMod(id, release string, more map[string]any) packed {
	m := map[string]any{
		"format": "zwo.mod", "version": 1, "id": id, "kind": "mod", "release": release, "name": "Abanar", "category": "messages",
		"about": map[string]string{"pt": "Abana a conversa toda.", "en": "Shakes the whole chat."},
		"icon":  "icon.png", "script": map[string]string{"entry": "main.js"}, "resources": "resources/",
		"dependencies": []map[string]string{{"module": "@zwosocial/mod/chat", "version": "1.0.0"}},
		"permissions":  []string{"message.send", "chat.effects"}, "network": []string{}, "age_rating": "4+", "locales": []string{"pt", "en"},
	}
	maps.Copy(m, more)
	return packed{"zwo-mod.json": asText(m), "icon.png": anIcon, "main.js": []byte("// " + id + " " + release + "\n" + aLetter), "resources/a.txt": []byte("olá")}
}

func asText(v any) []byte {
	b, err := json.Marshal(v)
	if err != nil {
		panic(err)
	}
	return b
}

func (p packed) with(path string, b string) packed {
	out := maps.Clone(p)
	out[path] = []byte(b)
	return out
}

type listed struct {
	Path   string `json:"path"`
	SHA256 string `json:"sha256"`
	Size   int64  `json:"size"`
}

func hashOf(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func (p packed) list() []listed {
	out := []listed{}
	for _, path := range slices.Sorted(maps.Keys(p)) {
		out = append(out, listed{path, hashOf(p[path]), int64(len(p[path]))})
	}
	return out
}

func (p packed) byHash(hash string) []byte {
	for _, b := range p {
		if hashOf(b) == hash {
			return b
		}
	}
	return nil
}

// tree is what the address of a package has in it.
func (p packed) tree() string {
	var files []creations.Entry
	for _, f := range p.list() {
		files = append(files, creations.Entry{Path: f.Path, SHA256: f.SHA256, Size: f.Size})
	}
	return creations.Tree(files)
}

// maker is somebody who became a creator, with a computer that is signed in.
type maker struct {
	person
	handle string
	// token is the header of the computer.
	token string
}

func (w *world) maker(name string) maker {
	w.t.Helper()
	p := w.person(name, "android")
	m := maker{person: p, handle: strings.ReplaceAll(p.name, "_", "-")}
	p.call("POST", "/api/creators/me", map[string]any{"handle": m.handle, "name": name, "terms": 1}).is(201)
	m.token = m.computer("the laptop of " + name)
	return m
}

// computer signs one in, as the command line does.
func (m maker) computer(name string) string {
	m.w.t.Helper()
	var asked struct{ Code, Secret string }
	m.w.call("", "POST", "/api/creators/login", map[string]string{"name": name}, "X-Forwarded-For", anAddress()).is(200).into(&asked)
	m.person.call("POST", "/api/creators/login/"+asked.Code, map[string]bool{"allow": true}).is(204)
	var in struct{ Token string }
	m.w.call("", "POST", "/api/creators/login/poll", map[string]string{"secret": asked.Secret}).is(200).into(&in)
	return "Creator " + in.Token
}

// cli asks something from the computer.
func (m maker) cli(method, path string, body any, headers ...string) answer {
	m.w.t.Helper()
	return m.w.call(m.token, method, path, body, headers...)
}

type begun struct {
	ID      uuid.UUID `json:"id"`
	Missing []string  `json:"missing"`
	Block   int64     `json:"block"`
}

func (m maker) begin(channel string, p packed, more map[string]any) begun {
	m.w.t.Helper()
	req := map[string]any{"channel": channel, "files": p.list()}
	maps.Copy(req, more)
	var b begun
	m.cli("POST", "/api/creators/uploads", req).is(201).into(&b)
	return b
}

func (m maker) put(b begun, p packed) {
	m.w.t.Helper()
	for _, hash := range b.Missing {
		m.cli("PUT", fmt.Sprintf("/api/creators/uploads/%s/files/%s?offset=0", b.ID, hash), p.byHash(hash)).is(200)
	}
}

func (m maker) finish(b begun) answer {
	m.w.t.Helper()
	return m.cli("POST", "/api/creators/uploads/"+b.ID.String()+"/complete", nil)
}

type sent struct {
	Version struct {
		Build    uuid.UUID `json:"build"`
		Creation string    `json:"creation"`
		State    string    `json:"state"`
		Hash     string    `json:"hash"`
		Release  string    `json:"release"`
	} `json:"version"`
	Findings []creations.Finding `json:"findings"`
}

// send puts a whole version on the server.
func (m maker) send(channel string, p packed) sent {
	m.w.t.Helper()
	b := m.begin(channel, p, nil)
	m.put(b, p)
	var s sent
	m.finish(b).is(200).into(&s)
	return s
}

// member is somebody of the team.
func (w *world) member(role string) person {
	w.t.Helper()
	p := w.person("Equipa", "web")
	w.exec(`UPDATE users SET staff_role = $2 WHERE id = $1`, p.id, role)
	return p
}

// published sends a version, has it approved, and says what came of it.
func (m maker) published(admin person, p packed) sent {
	m.w.t.Helper()
	s := m.send("public", p)
	if s.Version.State == "review" {
		admin.call("POST", "/api/admin/creations/versions/"+s.Version.Build.String()+"/decision", map[string]any{"approve": true, "checklist": map[string]bool{"played": true}}).is(204)
	}
	return s
}

type item struct {
	ID        string            `json:"id"`
	Kind      string            `json:"kind"`
	Name      string            `json:"name"`
	About     map[string]string `json:"about"`
	Release   string            `json:"release"`
	Category  string            `json:"category"`
	Icon      string            `json:"icon"`
	Cover     string            `json:"cover"`
	Users     int64             `json:"users"`
	House     bool              `json:"house"`
	AgeRating string            `json:"age_rating"`
	Line      [][2]int          `json:"line"`
	Creator   struct {
		Handle, Name, Avatar string
		Verified             bool
	} `json:"creator"`
}

type whole1 struct {
	item
	Permissions []string `json:"permissions"`
	Network     []string `json:"network"`
	Seal        string   `json:"seal"`
	Signature   string   `json:"signature"`
	Key         string   `json:"key"`
	URL         string   `json:"url"`
	URLClosed   string   `json:"url_closed"`
	Favorite    bool     `json:"favorite"`
	Blocked     bool     `json:"blocked"`
	Versions    []struct {
		Release string `json:"release"`
	} `json:"versions"`
}

func (p person) creation(id string) whole1 {
	p.w.t.Helper()
	var c whole1
	p.call("GET", "/api/creations/"+id, nil).is(200).into(&c)
	return c
}

// opens does with a seal what a phone does.
func (w *world) opens(c whole1, channel string) creations.Seal {
	w.t.Helper()
	s, err := creations.OpenSeal(c.Seal, c.Signature, []string{creations.KeyFrom(w.cfg.JWT.Secret).Public()})
	if err != nil {
		w.t.Fatalf("the seal of %s does not hold: %v", c.ID, err)
	}
	if s.ID != c.ID || string(s.Channel) != channel || !strings.Contains(c.URL, s.Hash) {
		w.t.Fatalf("the seal of %s is of %s, %s, %s; the address is %s", c.ID, s.ID, s.Channel, s.Hash, c.URL)
	}
	return s
}

// revoked is the list of what is off, opened as a phone does.
func (w *world) revoked() creations.Revoked {
	w.t.Helper()
	var signed struct{ List, Signature, Key string }
	w.call("", "GET", "/api/creations/revoked", nil).is(200).into(&signed)
	r, err := creations.OpenRevoked(signed.List, signed.Signature, []string{creations.KeyFrom(w.cfg.JWT.Secret).Public()})
	if err != nil {
		w.t.Fatal(err)
	}
	return r
}

func isOff(r creations.Revoked, id, build string) bool {
	return slices.ContainsFunc(r.Items, func(o creations.Off) bool { return o.ID == id && o.Build == build })
}

// get asks for a file as a page does, with nothing to sign in with.
func (w *world) get(path string, headers ...string) answer {
	w.t.Helper()
	return w.call("", "GET", strings.TrimPrefix(path, w.url), nil, headers...)
}

var addresses atomic.Int64

// anAddress is another computer each time, for what is limited by address.
func anAddress() string {
	n := addresses.Add(1)
	return fmt.Sprintf("10.%d.%d.%d", n>>16&255, n>>8&255, n&255)
}

func words(t *testing.T, findings []creations.Finding, rule string) creations.Finding {
	t.Helper()
	i := slices.IndexFunc(findings, func(f creations.Finding) bool { return f.Rule == rule })
	if i < 0 {
		t.Fatalf("no %s among %+v", rule, findings)
	}
	return findings[i]
}

// older makes a file of yesterday's.
func (w *world) older(path string) {
	w.t.Helper()
	at := time.Now().Add(-24 * time.Hour)
	if err := os.Chtimes(path, at, at); err != nil {
		w.t.Fatal(err)
	}
}
