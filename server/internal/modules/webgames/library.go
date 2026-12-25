package webgames

import (
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"
)

//go:embed content
var own embed.FS

const (
	maxPackage = 25 << 20
	maxFiles   = 200
	maxName    = 40
	maxAbout   = 80
	maxLine    = 64
)

// ErrPackage is what every package that is not let in fails with.
var ErrPackage = errors.New("game package refused")

var (
	idShape   = regexp.MustCompile(`^[a-z][a-z0-9-]{1,30}[a-z0-9]$`)
	fileShape = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$`)
	release   = regexp.MustCompile(`^\d{1,4}\.\d{1,4}\.\d{1,4}$`)

	// The kinds of file a game may have, and what the browser is told they are.
	kinds = map[string]string{
		".html":  "text/html; charset=utf-8",
		".js":    "text/javascript; charset=utf-8",
		".css":   "text/css; charset=utf-8",
		".json":  "application/json; charset=utf-8",
		".wasm":  "application/wasm",
		".webp":  "image/webp",
		".png":   "image/png",
		".jpg":   "image/jpeg",
		".woff2": "font/woff2",
		".mp3":   "audio/mpeg",
		".ogg":   "audio/ogg",
		".bin":   "application/octet-stream",
	}
	permissions = []string{"storage", "share"}
	ages        = []string{"4+", "9+", "12+"}

	// Twelve hues, thirty degrees apart from the violet of the house, and one for
	// a theme without colour. games/covers.mjs makes the pictures.
	hues    = []string{"0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "n"}
	schemes = []string{"light", "dark"}
)

type file struct {
	kind string
	data []byte
}

type pack struct {
	game  Game
	files map[string]file
	// sum is of the files as they came.
	sum []byte
}

// Library is every game that the server hands out, in the order of their ids.
type Library struct {
	packs []*pack
	byID  map[string]*pack
}

// Own is the games in the server's own binary.
func Own() (*Library, error) {
	root, err := fs.Sub(own, "content")
	if err != nil {
		return nil, fmt.Errorf("own games: %w", err)
	}
	return Load(root)
}

// Load reads one package from each folder of root. A package with something
// wrong stops the whole: the server is not to start with half its games.
func Load(root fs.FS) (*Library, error) {
	dirs, err := fs.ReadDir(root, ".")
	if err != nil {
		return nil, fmt.Errorf("games: %w", err)
	}
	lib := &Library{byID: map[string]*pack{}}
	for _, d := range dirs {
		if !d.IsDir() {
			continue
		}
		p, err := read(root, d.Name())
		if err != nil {
			return nil, fmt.Errorf("%w: %s: %w", ErrPackage, d.Name(), err)
		}
		lib.packs = append(lib.packs, p)
		lib.byID[p.game.ID] = p
	}
	return lib, nil
}

func (l *Library) Games() []Game {
	games := make([]Game, len(l.packs))
	for i, p := range l.packs {
		games[i] = p.game
	}
	return games
}

// find answers only to the address of the content that is here now.
func (l *Library) find(id, hash, name string) (*pack, file, bool) {
	p := l.byID[id]
	if p == nil || p.game.Hash != hash {
		return nil, file{}, false
	}
	f, ok := p.files[name]
	return p, f, ok
}

func read(root fs.FS, dir string) (*pack, error) {
	entries, err := fs.ReadDir(root, dir)
	if err != nil {
		return nil, err
	}
	if len(entries) > maxFiles {
		return nil, fmt.Errorf("%d files, and %d is the most", len(entries), maxFiles)
	}
	p := &pack{files: make(map[string]file, len(entries))}
	sum := sha256.New()
	all, covers := 0, 0
	// ReadDir goes by name, so the same files always give the same hash.
	for _, e := range entries {
		name := e.Name()
		kind := kinds[path.Ext(name)]
		if e.IsDir() || !fileShape.MatchString(name) || kind == "" {
			return nil, fmt.Errorf("%q is not a file a game may have", name)
		}
		data, err := fs.ReadFile(root, path.Join(dir, name))
		if err != nil {
			return nil, err
		}
		if all += len(data); all > maxPackage {
			return nil, fmt.Errorf("more than %d MB", maxPackage>>20)
		}
		fmt.Fprintf(sum, "%s\x00%d\x00", name, len(data))
		sum.Write(data)
		p.files[name] = file{kind: kind, data: data}
	}
	var m Manifest
	if err := json.Unmarshal(p.files["zwo-game.json"].data, &m); err != nil {
		return nil, fmt.Errorf("zwo-game.json: %w", err)
	}
	if err := m.check(dir); err != nil {
		return nil, err
	}
	if _, ok := p.files[m.Entry]; !ok || path.Ext(m.Entry) != ".html" {
		return nil, fmt.Errorf("its entry %q is not a page in it", m.Entry)
	}
	// Every page, and not only the first: a game can go from one to another by itself.
	for name, f := range p.files {
		if path.Ext(name) != ".html" {
			continue
		}
		if at := inner.Find(f.data); at != nil {
			return nil, fmt.Errorf("%s has %q in it: a window inside the page would have no guard", name, at)
		}
		f.data = guarded(f.data)
		p.files[name] = f
	}
	for _, hue := range hues {
		for _, scheme := range schemes {
			name := strings.NewReplacer("{hue}", hue, "{scheme}", scheme).Replace(m.Cover)
			f, ok := p.files[name]
			if !ok {
				return nil, fmt.Errorf("the cover %q is missing", name)
			}
			covers += len(f.data)
		}
	}
	p.game = Game{
		ID: m.ID, Release: m.Release, Name: m.Name, About: m.About, Entry: m.Entry, Cover: m.Cover, Line: m.Line,
		Orientation: m.Orientation, Players: m.Players, Permissions: m.Permissions, AgeRating: m.AgeRating,
		Size: all - covers,
	}
	p.sum = sum.Sum(nil)
	p.address(nil)
	return p, nil
}

// address is where the files are. It says what is in them and under which rules
// they go out, to whom: a phone keeps both for a year, and a rule that changed
// has to reach it too.
func (p *pack) address(apps []string) {
	sum := sha256.New()
	sum.Write(p.sum)
	fmt.Fprintf(sum, "%s\x00%s", policy("", apps), features)
	p.game.Hash = hex.EncodeToString(sum.Sum(nil))[:16]
	p.game.Path = "/g/" + p.game.ID + "/" + p.game.Hash + "/"
}

// shownIn is the same library for a server whose pages may be shown inside apps.
func (l *Library) shownIn(apps []string) *Library {
	out := &Library{byID: make(map[string]*pack, len(l.packs))}
	for _, p := range l.packs {
		q := *p
		q.address(apps)
		out.packs = append(out.packs, &q)
		out.byID[q.game.ID] = &q
	}
	return out
}

func (m Manifest) check(dir string) error {
	short := func(s string, most int) bool {
		return strings.TrimSpace(s) != "" && utf8.RuneCountInString(s) <= most
	}
	switch {
	case m.Format != "zwo.game" || m.Version != 1:
		return fmt.Errorf("%s version %d is not a format known here", m.Format, m.Version)
	case m.ID != dir || !idShape.MatchString(m.ID):
		return fmt.Errorf("the id %q", m.ID)
	case !release.MatchString(m.Release):
		return fmt.Errorf("the release %q", m.Release)
	case !short(m.Name, maxName):
		return fmt.Errorf("the name %q", m.Name)
	case !short(m.About["pt"], maxAbout) || !short(m.About["en"], maxAbout):
		return errors.New("about has to be there in pt and en, and short")
	case m.Engine != "web":
		return fmt.Errorf("the engine %q", m.Engine)
	case m.Orientation != "portrait" && m.Orientation != "landscape":
		return fmt.Errorf("the orientation %q", m.Orientation)
	case m.Players.Min < 1 || m.Players.Max < m.Players.Min:
		return fmt.Errorf("%d to %d players", m.Players.Min, m.Players.Max)
	case len(m.Network) > 0:
		return errors.New("it asks for the network, and nobody reviews that yet")
	case !slices.Contains(ages, m.AgeRating):
		return fmt.Errorf("the age rating %q", m.AgeRating)
	case len(m.Line) < 2 || len(m.Line) > maxLine:
		return fmt.Errorf("a line of %d points", len(m.Line))
	}
	for _, at := range m.Line {
		if at[0] < 0 || at[0] > 1000 || at[1] < 0 || at[1] > 1000 {
			return fmt.Errorf("the line leaves the picture at %v", at)
		}
	}
	for _, p := range m.Permissions {
		if !slices.Contains(permissions, p) {
			return fmt.Errorf("the permission %q", p)
		}
	}
	return nil
}
