package webgames

import (
	"bytes"
	"compress/gzip"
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
	"sync"
	"unicode/utf8"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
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

	permissions = []string{"storage", "share", "profile.basic", "rooms", "leaderboard"}
	ages        = []string{"4+", "9+", "12+", "13+", "16+"}
	// What a game is made with, for whoever reads its manifest: the page is the same.
	engines      = []string{"web", "three"}
	orientations = []string{"portrait", "landscape", "any"}

	hues, schemes = creations.Hues, creations.Schemes
)

type pack struct {
	game  Game
	files map[string][]byte
	// small are the packed copies, of the files that are smaller for it.
	small map[string]*packed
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

// Games are the ones to play.
func (l *Library) Games() []Game { return l.those(false) }

// Pages are the ones of the house that are no games.
func (l *Library) Pages() []Game { return l.those(true) }

func (l *Library) those(unlisted bool) []Game {
	some := make([]Game, 0, len(l.packs))
	for _, p := range l.packs {
		if p.game.Unlisted == unlisted {
			some = append(some, p.game)
		}
	}
	return some
}

// packed is a file made smaller with gzip, the first time that somebody asks for it.
type packed struct {
	once sync.Once
	data []byte
}

// Shapes and tables come out at half their size or less. A proxy in front packs text and leaves these alone, and pictures and
// sound are packed already.
var packs = []string{".bin", ".glb", ".json", ".js", ".css", ".svg"}

// findSmall is find for whoever can unpack: nil when the file is not smaller packed.
func (l *Library) findSmall(id, hash, name string) []byte {
	p := l.byID[id]
	if p == nil || p.game.Hash != hash {
		return nil
	}
	it := p.small[name]
	if it == nil {
		return nil
	}
	it.once.Do(func() {
		var b bytes.Buffer
		w, err := gzip.NewWriterLevel(&b, gzip.BestCompression)
		if err != nil {
			return
		}
		if _, err = w.Write(p.files[name]); err != nil || w.Close() != nil {
			return
		}
		if b.Len() < len(p.files[name])*9/10 {
			it.data = b.Bytes()
		}
	})
	return it.data
}

// find answers only to the address of the content that is here now.
func (l *Library) find(id, hash, name string) ([]byte, bool) {
	p := l.byID[id]
	if p == nil || p.game.Hash != hash {
		return nil, false
	}
	data, ok := p.files[name]
	return data, ok
}

func read(root fs.FS, dir string) (*pack, error) {
	entries, err := fs.ReadDir(root, dir)
	if err != nil {
		return nil, err
	}
	if len(entries) > maxFiles {
		return nil, fmt.Errorf("%d files, and %d is the most", len(entries), maxFiles)
	}
	p := &pack{files: make(map[string][]byte, len(entries)), small: map[string]*packed{}}
	sum := sha256.New()
	all, covers := 0, 0
	// ReadDir goes by name, so the same files always give the same hash.
	for _, e := range entries {
		name := e.Name()
		if e.IsDir() || !fileShape.MatchString(name) || !creations.Allows(creations.Game, name) {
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
		p.files[name] = data
		if slices.Contains(packs, path.Ext(name)) {
			p.small[name] = &packed{}
		}
	}
	var m Manifest
	if err := json.Unmarshal(p.files[creations.GameManifest], &m); err != nil {
		return nil, fmt.Errorf("zwo-game.json: %w", err)
	}
	if err := m.check(dir); err != nil {
		return nil, err
	}
	if _, ok := p.files[m.Entry]; !ok || !closed.IsPage(m.Entry) {
		return nil, fmt.Errorf("its entry %q is not a page in it", m.Entry)
	}
	// Every page, and not only the first: a game can go from one to another by itself.
	for name, data := range p.files {
		if !closed.IsPage(name) {
			continue
		}
		if at := creations.FrameIn(data); at != nil {
			return nil, fmt.Errorf("%s has %q in it: a window inside the page would have no guard", name, at)
		}
	}
	for _, hue := range hues {
		if m.Unlisted {
			break
		}
		for _, scheme := range schemes {
			name := creations.CoverIn(m.Cover, hue, scheme)
			data, ok := p.files[name]
			if !ok {
				return nil, fmt.Errorf("the cover %q is missing", name)
			}
			covers += len(data)
		}
	}
	p.game = Game{
		ID: m.ID, Release: m.Release, Name: m.Name, About: m.About, Entry: m.Entry, Cover: m.Cover, Line: m.Line,
		Orientation: m.Orientation, Players: m.Players, Permissions: m.Permissions, AgeRating: m.AgeRating,
		Size: all - covers, Category: m.Category, Leaderboards: m.Leaderboards, Unlisted: m.Unlisted,
	}
	if p.game.Category == "" {
		p.game.Category = "other"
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
	sum.Write([]byte(closed.Rules{Apps: apps}.ID()))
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
	case !slices.Contains(engines, m.Engine):
		return fmt.Errorf("the engine %q", m.Engine)
	case !slices.Contains(orientations, m.Orientation):
		return fmt.Errorf("the orientation %q", m.Orientation)
	case m.Players.Min < 1 || m.Players.Max < m.Players.Min:
		return fmt.Errorf("%d to %d players", m.Players.Min, m.Players.Max)
	case len(m.Network) > 0:
		return errors.New("it asks for the network, and nobody reviews that yet")
	case !slices.Contains(ages, m.AgeRating):
		return fmt.Errorf("the age rating %q", m.AgeRating)
	case m.Category != "" && !slices.Contains(creations.CategoriesOf(creations.Game), m.Category):
		return fmt.Errorf("the category %q", m.Category)
	case slices.ContainsFunc(m.Leaderboards, func(b creations.Board) bool {
		return b.ID == "" || b.Min >= b.Max || b.Order != "asc" && b.Order != "desc"
	}):
		return errors.New("a board that nothing can be on")
	case len(m.Line) == 1 || len(m.Line) > maxLine:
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
