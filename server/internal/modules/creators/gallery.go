package creators

import (
	"context"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── the gallery ─────────────────────────────────────────────────────────────

// card is what the lists need of the version in the gallery. It has paths and no
// addresses: those change with the rules of the page.
type card struct {
	About     Words    `json:"about"`
	Release   string   `json:"release"`
	AgeRating string   `json:"age_rating"`
	Icon      string   `json:"icon"`
	Cover     string   `json:"cover,omitempty"`
	Design    string   `json:"design,omitempty"`
	Line      [][2]int `json:"line,omitempty"`
	Size      int64    `json:"size"`
	Hash      string   `json:"hash"`
	Network   []string `json:"network,omitempty"`
	Category  string   `json:"category"`
}

func cardOf(m *creations.Manifest, hash string, size int64) card {
	return card{Size: size, About: m.About, Release: m.Release, AgeRating: m.AgeRating, Icon: m.Icon, Cover: coverOf(m), Design: m.Theme, Line: m.Line, Hash: hash, Network: m.Network, Category: m.Category}
}

// coverOf is the picture that something shows itself with. A game says which. Of
// anything else it is the first of its pictures, if it has any.
func coverOf(m *creations.Manifest) string {
	if m.Cover == "" && len(m.Screens) > 0 {
		return m.Screens[0]
	}
	return m.Cover
}

// searchOf is what a search looks in.
func searchOf(m *creations.Manifest, c Creator) string {
	return creations.Fold(strings.Join(append([]string{m.Name, m.About.PT, m.About.EN, m.ID, c.Name, c.Handle}, m.Tags...), " \n "))
}

// base is the folder where the files of a version are.
func (s *Service) base(kind creations.Kind, id, hash string, network []string, probe bool) string {
	if kind == creations.Game {
		return s.pages.Address(id, hash, network, probe)
	}
	return "/m/" + id + "/" + hash + "/"
}

func (s *Service) item(c creation, by Maker) Item {
	it := Item{ID: c.ID, Kind: c.Kind, Name: c.Name, Creator: by, Users: c.Users, UpdatedAt: c.UpdatedAt.UTC()}
	if c.CreatorID == nil {
		return s.houseItem(it)
	}
	k := *c.Card
	at := s.base(c.Kind, c.ID, k.Hash, k.Network, false)
	it.About, it.Category, it.Release, it.AgeRating, it.Size = k.About, k.Category, k.Release, k.AgeRating, k.Size
	it.Icon, it.Line = at+k.Icon, k.Line
	if k.Cover != "" {
		it.Cover = at + k.Cover
	}
	if k.Design != "" {
		it.Design = at + k.Design
	}
	return it
}

func (s *Service) houseItem(it Item) Item {
	g, _ := s.houseGame(it.ID)
	it.Name, it.About, it.Category, it.Release, it.AgeRating, it.Size = g.Name, g.About, g.Category, g.Release, g.AgeRating, g.Size
	it.Cover, it.Line, it.Creator, it.House = g.URL+g.Cover, g.Line, house, true
	return it
}

func (s *Service) houseGame(id string) (HouseGame, bool) {
	i := slices.IndexFunc(s.house, func(g HouseGame) bool { return g.ID == id })
	if i < 0 {
		return HouseGame{}, false
	}
	return s.house[i], true
}

// SyncHouse puts the games that this server carries among the others, so that they
// are found, counted and kept in the same way.
func (s *Service) SyncHouse(ctx context.Context) error {
	ids := make([]string, len(s.house))
	for i, g := range s.house {
		ids[i] = g.ID
		words := creations.Fold(strings.Join([]string{g.Name, g.About.PT, g.About.EN, g.ID, house.Name}, " \n "))
		if err := s.repo.PutHouse(ctx, g, words); err != nil {
			return err
		}
	}
	return s.repo.DropHouse(ctx, ids)
}

// Home is what somebody sees when they go in.
type Home struct {
	Open     bool      `json:"open"`
	Sections []Section `json:"sections"`
}

type Section struct {
	ID    string         `json:"id"`
	Title Words          `json:"title"`
	Kind  creations.Kind `json:"kind,omitempty"`
	Items []Item         `json:"items"`
}

// Query is what somebody looks for.
type Query struct {
	Kind     creations.Kind
	Category string
	Words    []string
	// New is by when they came, and otherwise it is by how many people use them.
	New   bool
	After *place
	Limit int

	// Featured keeps the ones that the team points at.
	Featured bool
	// Creator keeps the ones of one creator.
	Creator *uuid.UUID
	// House also has the games of the team.
	House bool
}

// place is where a list goes on from.
type place struct {
	N  int64 // how many people, or when, in microseconds
	ID string
}

func (p place) String() string {
	return base64.RawURLEncoding.EncodeToString([]byte(strconv.FormatInt(p.N, 10) + " " + p.ID))
}

func readPlace(raw string) (*place, error) {
	if raw == "" {
		return nil, nil
	}
	b, err := base64.RawURLEncoding.DecodeString(raw)
	n, id, ok := strings.Cut(string(b), " ")
	at, bad := strconv.ParseInt(n, 10, 64)
	if err != nil || !ok || bad != nil || !creations.ValidID(id) && !creations.HouseID(id) {
		return nil, ErrInvalid
	}
	return &place{N: at, ID: id}, nil
}

const (
	pageShort = 20
	pageLong  = 50
)

// inside says whether somebody sees what creators made. While the gallery is not
// open it is for creators, for whoever tests something, and for the team.
func (s *Service) inside(ctx context.Context, user uuid.UUID) (bool, error) {
	if !s.On() {
		return false, nil
	}
	if s.cfg.Open {
		return true, nil
	}
	return s.repo.InPilot(ctx, user)
}

// Home is in few parts, each one a door to the rest of it.
func (s *Service) Home(ctx context.Context, user uuid.UUID) (Home, error) {
	h := Home{Open: s.cfg.Open && s.On(), Sections: []Section{}}
	in, err := s.inside(ctx, user)
	if err != nil || !in {
		return h, err
	}
	for _, sec := range []struct {
		Section
		q Query
	}{
		{Section{ID: "featured", Title: Words{PT: "Em destaque", EN: "Featured"}}, Query{Featured: true, New: true, Limit: 10}},
		{Section{ID: "new", Title: Words{PT: "Novidades", EN: "New"}}, Query{New: true, Limit: pageShort}},
		{Section{ID: "used", Title: Words{PT: "Os mais usados", EN: "Most used"}}, Query{Limit: pageShort, House: true}},
		{Section{ID: "games", Title: Words{PT: "Jogos", EN: "Games"}, Kind: creations.Game}, Query{Kind: creations.Game, Limit: pageShort, House: true}},
		{Section{ID: "mods", Title: Words{PT: "Mods", EN: "Mods"}, Kind: creations.Mod}, Query{Kind: creations.Mod, Limit: pageShort}},
		{Section{ID: "filters", Title: Words{PT: "Filtros", EN: "Filters"}, Kind: creations.Filter}, Query{Kind: creations.Filter, Limit: pageShort}},
		{Section{ID: "themes", Title: Words{PT: "Temas", EN: "Themes"}, Kind: creations.Theme}, Query{Kind: creations.Theme, Limit: pageShort}},
	} {
		list, err := s.repo.Gallery(ctx, &user, sec.q)
		if err != nil {
			return h, err
		}
		if len(list) == 0 {
			continue
		}
		sec.Items = s.items(list)
		h.Sections = append(h.Sections, sec.Section)
	}
	return h, nil
}

func (s *Service) items(list []listed) []Item {
	out := make([]Item, len(list))
	for i, l := range list {
		out[i] = s.item(l.creation, l.by.maker())
	}
	return out
}

// Browse is one page of what there is.
func (s *Service) Browse(ctx context.Context, user uuid.UUID, q Query) (Page[Item], error) {
	if in, err := s.inside(ctx, user); err != nil || !in {
		return Page[Item]{Items: []Item{}}, err
	}
	q.House = true
	return s.browse(ctx, &user, q)
}

func (s *Service) browse(ctx context.Context, user *uuid.UUID, q Query) (Page[Item], error) {
	if q.Limit <= 0 || q.Limit > pageLong {
		q.Limit = pageShort
	}
	q.Limit++
	list, err := s.repo.Gallery(ctx, user, q)
	if err != nil {
		return Page[Item]{}, err
	}
	p := Page[Item]{}
	if len(list) == q.Limit {
		list = list[:q.Limit-1]
		last := list[len(list)-1]
		next := place{N: last.Users, ID: last.ID}
		if q.New {
			next.N = last.PublishedAt.UnixMicro()
		}
		at := next.String()
		p.Next = &at
	}
	p.Items = s.items(list)
	return p, nil
}

// words takes a search apart. Every word has to be there, in any order.
func words(q string) []string {
	out := strings.Fields(creations.Fold(q))
	return out[:min(len(out), 6)]
}

// Of is a creator with what they have in the gallery.
func (s *Service) Of(ctx context.Context, user uuid.UUID, handle string) (Profile, []Item, bool, error) {
	if strings.TrimPrefix(strings.ToLower(handle), "@") == house.Handle {
		if _, err := s.repo.CreatorByHandle(ctx, house.Handle); errors.Is(err, ErrNotFound) {
			return s.houseProfile(ctx, &user)
		}
	}
	c, err := s.ByHandle(ctx, handle)
	if err != nil {
		return Profile{}, nil, false, err
	}
	if in, err := s.inside(ctx, user); err != nil {
		return Profile{}, nil, false, err
	} else if !in {
		return Profile{}, nil, false, ErrNotFound
	}
	list, err := s.repo.Gallery(ctx, nil, Query{Creator: &c.ID, New: true, Limit: maxOwned})
	if err != nil {
		return Profile{}, nil, false, err
	}
	blocked, err := s.repo.BlocksCreator(ctx, user, c.ID)
	return c.profile(), s.items(list), blocked, err
}

func (s *Service) houseProfile(ctx context.Context, user *uuid.UUID) (Profile, []Item, bool, error) {
	list, err := s.repo.Gallery(ctx, user, Query{Kind: creations.Game, House: true, Limit: pageLong})
	list = slices.DeleteFunc(list, func(l listed) bool { return l.CreatorID != nil })
	return Profile{Handle: house.Handle, Name: house.Name, Verified: true, Site: s.cfg.Links}, s.items(list), false, err
}

// ── one creation ────────────────────────────────────────────────────────────

// find is a creation that this person may see: one in the gallery, for whoever is
// let into it, and any of ours.
func (s *Service) find(ctx context.Context, user uuid.UUID, id string) (listed, error) {
	if !creations.ValidID(id) && !creations.HouseID(id) {
		return listed{}, ErrNotFound
	}
	l, err := s.repo.Shown(ctx, id)
	if err != nil {
		return l, err
	}
	if l.CreatorID == nil {
		if _, ok := s.houseGame(id); !ok {
			return l, ErrNotFound
		}
		return l, nil
	}
	in, err := s.inside(ctx, user)
	if err == nil && !in {
		err = ErrNotFound
	}
	return l, err
}

// Get is all there is to know of a creation before saying yes to it. One that is
// not in the lists is still there for whoever has it or has its link. build is for
// a version that was there before, which the people of a table go on playing.
func (s *Service) Get(ctx context.Context, user uuid.UUID, id string, build *uuid.UUID) (Creation, error) {
	if build != nil {
		return s.getBuild(ctx, user, id, *build)
	}
	l, err := s.find(ctx, user, id)
	if err != nil {
		return Creation{}, err
	}
	out := Creation{Item: s.item(l.creation, l.by.maker()), Tags: []string{}, Screens: []string{}, Permissions: []string{}, Network: []string{}, Versions: []Past{}}
	if out.Favorite, out.Blocked, err = s.repo.Marks(ctx, user, id); err != nil {
		return Creation{}, err
	}
	if l.CreatorID == nil {
		g, _ := s.houseGame(id)
		out.Permissions, out.Leaderboards, out.Players, out.URL, out.Engine = g.Permissions, g.Leaderboards, &g.Players, g.URL, "web"
		return out, nil
	}
	v, err := s.repo.Version(ctx, *l.Build)
	if err != nil {
		return Creation{}, err
	}
	s.fill(&out, v, false)
	out.Versions, err = s.repo.PastOf(ctx, id)
	return out, err
}

func (s *Service) getBuild(ctx context.Context, user uuid.UUID, id string, build uuid.UUID) (Creation, error) {
	v, by, err := s.openable(ctx, user, build)
	if err != nil {
		return Creation{}, err
	}
	if v.Creation != id {
		return Creation{}, ErrNotFound
	}
	out := Creation{Item: s.versionItem(v, by, v.Channel != creations.Public), Versions: []Past{}}
	s.fill(&out, v, v.Channel != creations.Public)
	out.Favorite, out.Blocked, err = s.repo.Marks(ctx, user, id)
	return out, err
}

// openable is a version that this person may open now: one that is or was in the
// gallery, for whoever is let into it; one that they are testing; or one of their own
// sessions. What was switched off, or has no seal, nobody opens.
func (s *Service) openable(ctx context.Context, user, build uuid.UUID) (version, Creator, error) {
	if !s.On() {
		return version{}, Creator{}, ErrNotFound
	}
	v, err := s.repo.Version(ctx, build)
	if err != nil {
		return v, Creator{}, err
	}
	if !v.Kept || v.Sealed.Seal == "" || v.ExpiresAt != nil && !v.ExpiresAt.After(s.now()) || !slices.Contains([]State{Public, Replaced, Testing}, v.State) {
		return v, Creator{}, ErrNotFound
	}
	// Whoever made it may be gone, while others are still at it.
	by := Creator{}
	if v.CreatorID != nil {
		if by, err = s.repo.CreatorByID(ctx, *v.CreatorID); err != nil {
			return v, Creator{}, err
		}
	}
	may := false
	switch v.Channel {
	case creations.Public:
		may, err = s.inside(ctx, user)
	case creations.Beta:
		// Whoever makes it is in their own test without being asked.
		if may = v.CreatorID != nil && by.UserID == user; !may {
			may, err = s.repo.IsTester(ctx, user, v.Creation)
		}
	case creations.Dev:
		may = v.CreatorID != nil && by.UserID == user
	}
	if err == nil && !may {
		err = ErrNotFound
	}
	return v, by, err
}

// versionItem shows a version that is not the one in the gallery as if it were.
func (s *Service) versionItem(v version, by Creator, probe bool) Item {
	m := v.Manifest
	at := s.base(v.Kind, v.Creation, v.Hash, v.Network, probe)
	it := Item{ID: m.ID, Kind: m.Kind, Name: m.Name, About: m.About, Category: m.Category, Release: m.Release, AgeRating: m.AgeRating,
		Icon: at + m.Icon, Line: m.Line, Creator: by.maker(), Size: v.Size, UpdatedAt: v.CreatedAt}
	if cover := coverOf(m); cover != "" {
		it.Cover = at + cover
	}
	if m.Theme != "" {
		it.Design = at + m.Theme
	}
	return it
}

// Game is what a table has to know of a game, to seat people at it.
type Game struct {
	ID      string
	Build   uuid.UUID
	Release string
	Name    string
	URL     string
	// Rooms says that it asks to be played with others.
	Rooms   bool
	Players creations.Players
	// Channel is beta or dev for a version under test, and By who makes it.
	Channel creations.Channel
	By      string
}

// underTest is a version that somebody else may open now. One that was switched off
// is in another state.
func (s *Service) underTest(v version) bool {
	return v.Channel != creations.Public && v.State == Testing && v.Kept && v.Sealed.Seal != "" && (v.ExpiresAt == nil || v.ExpiresAt.After(s.now()))
}

// Game is the one that this person would open: the version in the gallery or,
// with a build, that very one if it may still be opened by them. It is for the
// tables (play), which keep the build they began with. Only there is it said that
// a build is under test: whoever asks for it has seen the table that has it.
func (s *Service) Game(ctx context.Context, user uuid.UUID, id string, build *uuid.UUID) (Game, error) {
	if build == nil {
		l, err := s.find(ctx, user, id)
		if err != nil && !errors.Is(err, ErrNotFound) {
			return Game{}, err
		}
		if build = l.Build; err != nil || build == nil {
			// What was never in the gallery is there for whoever tests it.
			t, state, err := s.repo.TestOf(ctx, user, id, s.now())
			if err != nil {
				return Game{}, err
			}
			if state != "in" {
				return Game{}, ErrNotFound
			}
			build = &t.version.Build
		}
	}
	v, by, err := s.openable(ctx, user, *build)
	if errors.Is(err, ErrNotFound) && v.Creation == id && s.underTest(v) {
		err = ErrNotTesting
	}
	if err != nil {
		return Game{}, err
	}
	if v.Creation != id || v.Kind != creations.Game {
		return Game{}, ErrNotFound
	}
	g := Game{ID: id, Build: v.Build, Release: v.Release, Name: v.Manifest.Name, URL: s.base(v.Kind, id, v.Hash, v.Network, v.Channel != creations.Public), Rooms: v.Manifest.Asks("rooms"), Players: creations.Players{Min: 1, Max: 1}}
	if v.Channel != creations.Public {
		g.Channel, g.By = v.Channel, by.Name
	}
	if v.Manifest.Players != nil {
		g.Players = *v.Manifest.Players
	}
	return g, nil
}

// fill adds what the manifest of a version says, and its seal.
func (s *Service) fill(out *Creation, v version, probe bool) {
	m := v.Manifest
	at := s.base(v.Kind, v.Creation, v.Hash, v.Network, probe)
	out.Description, out.News, out.Bot, out.Engine, out.Players, out.Leaderboards, out.MinAppVersion = m.Description, m.News, m.Bot, m.Engine, m.Players, m.Leaderboards, m.MinAppVersion
	out.Tags, out.Permissions, out.Network, out.Sealed, out.URL = append([]string{}, m.Tags...), v.Permissions, v.Network, v.Sealed, at
	out.Screens = make([]string, len(m.Screens))
	for i, p := range m.Screens {
		out.Screens[i] = at + p
	}
	if v.Kind == creations.Game && len(v.Network) > 0 {
		out.URLClosed = s.base(v.Kind, v.Creation, v.Hash, nil, probe)
	}
}

// Installed adds one to the number of people who said yes. It is told once by
// each phone, and counted once for each person in a month: the mark that says so
// is a hash with a key that is not beside it, it is gone after thirty days, and
// it is the only trace there is.
func (s *Service) Installed(ctx context.Context, user uuid.UUID, id string) error {
	if _, err := s.find(ctx, user, id); err != nil {
		return err
	}
	if s.memory == nil {
		return nil
	}
	first, err := s.memory.First(ctx, "yes:"+hex.EncodeToString(s.secrets.mark("yes", id, user.String())), 30*24*time.Hour)
	if err != nil || !first {
		// A number that is one short is better than one that anybody can push up.
		return nil
	}
	return s.repo.AddUser(ctx, id)
}

// Favorite marks a creation for somebody, or takes the mark away.
func (s *Service) Favorite(ctx context.Context, user uuid.UUID, id string, on bool) error {
	return s.mark(ctx, user, id, "creation_favorites", on)
}

// Block hides a creation from somebody, or shows it again.
func (s *Service) Block(ctx context.Context, user uuid.UUID, id string, on bool) error {
	return s.mark(ctx, user, id, "creation_blocks", on)
}

func (s *Service) mark(ctx context.Context, user uuid.UUID, id, table string, on bool) error {
	if on {
		if _, err := s.find(ctx, user, id); err != nil {
			return err
		}
	}
	return s.repo.SetMark(ctx, table, user, id, on)
}

// Favorites are what somebody marked, the last one first.
func (s *Service) Favorites(ctx context.Context, user uuid.UUID) ([]Item, error) {
	return s.marked(ctx, user, "creation_favorites")
}

// BlockedByMe is what somebody hid: creations, and creators whole.
func (s *Service) BlockedByMe(ctx context.Context, user uuid.UUID) ([]Item, []Maker, error) {
	items, err := s.marked(ctx, user, "creation_blocks")
	if err != nil {
		return nil, nil, err
	}
	list, err := s.repo.BlockedCreators(ctx, user)
	makers := make([]Maker, len(list))
	for i, c := range list {
		makers[i] = c.maker()
	}
	return items, makers, err
}

func (s *Service) marked(ctx context.Context, user uuid.UUID, table string) ([]Item, error) {
	in, err := s.inside(ctx, user)
	if err != nil {
		return nil, err
	}
	list, err := s.repo.Marked(ctx, table, user)
	if err != nil {
		return nil, err
	}
	return s.items(slices.DeleteFunc(list, func(l listed) bool {
		_, ours := s.houseGame(l.ID)
		return l.CreatorID == nil && !ours || l.CreatorID != nil && !in
	})), nil
}

// Report tells the team about a creation. Telling it again changes what was said.
func (s *Service) Report(ctx context.Context, user uuid.UUID, id, reason, note string) error {
	t, state, err := s.repo.TestOf(ctx, user, id, s.now())
	if err != nil && !errors.Is(err, ErrNotFound) {
		return err
	}
	// Whoever tests it says it of the version they have.
	if state == "in" {
		return s.report(ctx, user, id, &t.version.Build, reason, note)
	}
	l, err := s.find(ctx, user, id)
	// An invitation to something that was never in the gallery can be told of before it is accepted.
	if errors.Is(err, ErrNotFound) && state != "" {
		return s.report(ctx, user, id, &t.version.Build, reason, note)
	}
	// So can what phones still have after its creator left.
	if errors.Is(err, ErrNotFound) {
		left, err := s.repo.Left(ctx, id)
		if err != nil {
			return err
		}
		if left {
			return s.report(ctx, user, id, nil, reason, note)
		}
	}
	if err != nil {
		return err
	}
	return s.report(ctx, user, id, l.Build, reason, note)
}

var reportReasons = []string{"privacy", "unsafe", "sexual", "hate", "spam", "copy", "broken", "other"}

func (s *Service) report(ctx context.Context, user uuid.UUID, id string, build *uuid.UUID, reason, note string) error {
	note, err := short(note, maxNote, true)
	if err != nil || !slices.Contains(reportReasons, reason) {
		return ErrInvalid
	}
	return s.repo.AddReport(ctx, user, id, build, reason, note)
}

// ── what is kept ────────────────────────────────────────────────────────────

// listed is a creation with who made it. Of ours, nobody is said.
type listed struct {
	creation
	by Creator
}

const listedColumns = creationColumns + `, c.id, COALESCE(c.handle, ''), COALESCE(c.name, ''), c.avatar_id, COALESCE(u.verification <> 'none', FALSE)`
const listedFrom = ` FROM creations n LEFT JOIN creators c ON c.id = n.creator_id LEFT JOIN users u ON u.id = c.user_id `

func scanListed(row pgx.Row) (listed, error) {
	var l listed
	var creator *uuid.UUID
	var err error
	l.creation, err = scanCreation(row, &creator, &l.by.Handle, &l.by.Name, &l.by.AvatarID, &l.by.Verified)
	if creator != nil {
		l.by.ID = *creator
	}
	return l, err
}

// Gallery is a list of what is shown, for one person or, without one, for anybody.
func (r *Repository) Gallery(ctx context.Context, viewer *uuid.UUID, q Query) ([]listed, error) {
	where, args := []string{"n.shown"}, []any{}
	arg := func(v any) string { args = append(args, v); return "$" + strconv.Itoa(len(args)) }
	if viewer != nil {
		me := arg(*viewer)
		where = append(where,
			`NOT EXISTS (SELECT 1 FROM creation_blocks b WHERE b.user_id = `+me+` AND b.creation_id = n.id)`,
			`NOT EXISTS (SELECT 1 FROM creator_blocks b WHERE b.user_id = `+me+` AND b.creator_id = n.creator_id)`)
	}
	if !q.House {
		where = append(where, `n.creator_id IS NOT NULL`)
	}
	if q.Kind != "" {
		where = append(where, `n.kind = `+arg(string(q.Kind)))
	}
	if q.Category != "" {
		where = append(where, `n.category = `+arg(q.Category))
	}
	if q.Featured {
		where = append(where, `n.featured_at IS NOT NULL`)
	}
	if q.Creator != nil {
		where = append(where, `n.creator_id = `+arg(*q.Creator))
	}
	for _, w := range q.Words {
		where = append(where, `n.search LIKE `+arg("%"+literally(w)+"%"))
	}
	by := `n.users`
	if q.New {
		by = `n.published_at`
	}
	if q.After != nil {
		at := any(q.After.N)
		if q.New {
			at = time.UnixMicro(q.After.N).UTC()
		}
		where = append(where, `(`+by+`, n.id) < (`+arg(at)+`, `+arg(q.After.ID)+`)`)
	}
	rows, err := r.db.Query(ctx, `SELECT `+listedColumns+listedFrom+`WHERE `+strings.Join(where, ` AND `)+
		` ORDER BY `+by+` DESC, n.id DESC LIMIT `+arg(q.Limit), args...)
	return collect(rows, err, "gallery", func(rows pgx.Rows) (listed, error) { return scanListed(rows) })
}

// literally is a word for LIKE with its own % and _ meaning nothing.
func literally(w string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(w)
}

// Shown is a creation that is in the gallery, or that was only taken out of its lists.
func (r *Repository) Shown(ctx context.Context, id string) (listed, error) {
	return scanListed(r.db.QueryRow(ctx, `SELECT `+listedColumns+listedFrom+`
		WHERE n.id = $1 AND n.off_at IS NULL AND n.card IS NOT NULL AND (n.build IS NOT NULL OR n.creator_id IS NULL)`, id))
}

func (r *Repository) InPilot(ctx context.Context, user uuid.UUID) (yes bool, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM creators WHERE user_id = $1 AND closed_at IS NULL)
		    OR EXISTS (SELECT 1 FROM creation_testers WHERE user_id = $1 AND state = 'in')
		    OR EXISTS (SELECT 1 FROM users WHERE id = $1 AND staff_role IS NOT NULL)`, user).Scan(&yes)
	return yes, missing(err, "in the pilot")
}

func (r *Repository) PutHouse(ctx context.Context, g HouseGame, words string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO creations (id, kind, name, category, card, search, published_at)
		VALUES ($1, 'game', $2, $3, '{}'::jsonb, $4, NOW())
		ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, search = EXCLUDED.search, listed = TRUE
		WHERE creations.creator_id IS NULL`, g.ID, g.Name, g.Category, words)
	return missing(err, "put a house game")
}

// DropHouse hides the games that this server does not carry any more. What people
// did in them stays, for the day they are back.
func (r *Repository) DropHouse(ctx context.Context, carried []string) error {
	_, err := r.db.Exec(ctx, `UPDATE creations SET listed = FALSE WHERE creator_id IS NULL AND listed AND NOT (id = ANY($1::text[]))`, carried)
	return missing(err, "drop house games")
}

func (r *Repository) PastOf(ctx context.Context, id string) ([]Past, error) {
	rows, err := r.db.Query(ctx, `
		SELECT release, published_at, COALESCE(manifest->'news'->>'pt', ''), COALESCE(manifest->'news'->>'en', '')
		FROM creation_versions WHERE creation_id = $1 AND published_at IS NOT NULL AND state <> 'off' ORDER BY published_at DESC LIMIT $2`, id, keptReleases)
	return collect(rows, err, "past versions", func(rows pgx.Rows) (p Past, err error) {
		err = rows.Scan(&p.Release, &p.PublishedAt, &p.News.PT, &p.News.EN)
		p.PublishedAt = p.PublishedAt.UTC()
		return p, err
	})
}

func (r *Repository) Marks(ctx context.Context, user uuid.UUID, id string) (favorite, blocked bool, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM creation_favorites WHERE user_id = $1 AND creation_id = $2),
		       EXISTS (SELECT 1 FROM creation_blocks WHERE user_id = $1 AND creation_id = $2)
		       OR EXISTS (SELECT 1 FROM creator_blocks b JOIN creations n ON n.creator_id = b.creator_id WHERE b.user_id = $1 AND n.id = $2)`, user, id).Scan(&favorite, &blocked)
	return favorite, blocked, missing(err, "marks")
}

func (r *Repository) AddUser(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `UPDATE creations SET users = users + 1 WHERE id = $1`, id)
	return missing(err, "count a yes")
}

// SetMark is for the two tables of marks. Its name never comes from outside.
func (r *Repository) SetMark(ctx context.Context, table string, user uuid.UUID, id string, on bool) error {
	q := `DELETE FROM ` + table + ` WHERE user_id = $1 AND creation_id = $2`
	if on {
		q = `INSERT INTO ` + table + ` (user_id, creation_id) SELECT $1, $2 WHERE (SELECT COUNT(*) FROM ` + table + ` WHERE user_id = $1) < 1000 ON CONFLICT DO NOTHING`
	}
	_, err := r.db.Exec(ctx, q, user, id)
	return missing(err, "mark a creation")
}

func (r *Repository) Marked(ctx context.Context, table string, user uuid.UUID) ([]listed, error) {
	rows, err := r.db.Query(ctx, `SELECT `+listedColumns+listedFrom+`JOIN `+table+` m ON m.creation_id = n.id AND m.user_id = $1
		WHERE n.off_at IS NULL AND n.card IS NOT NULL AND (n.build IS NOT NULL OR n.creator_id IS NULL) ORDER BY m.created_at DESC, n.id LIMIT 200`, user)
	return collect(rows, err, "marked creations", func(rows pgx.Rows) (listed, error) { return scanListed(rows) })
}

func (r *Repository) BlocksCreator(ctx context.Context, user, creator uuid.UUID) (yes bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creator_blocks WHERE user_id = $1 AND creator_id = $2)`, user, creator).Scan(&yes)
	return yes, missing(err, "blocked creator")
}

func (r *Repository) BlockedCreators(ctx context.Context, user uuid.UUID) ([]Creator, error) {
	rows, err := r.db.Query(ctx, `SELECT `+creatorColumns+` FROM creator_blocks b JOIN creators c ON c.id = b.creator_id JOIN users u ON u.id = c.user_id
		WHERE b.user_id = $1 ORDER BY b.created_at DESC, c.id LIMIT 200`, user)
	return collect(rows, err, "blocked creators", func(rows pgx.Rows) (Creator, error) { return scanCreator(rows) })
}

// Left says whether an id was of somebody who left.
func (r *Repository) Left(ctx context.Context, id string) (yes bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM creator_names_gone WHERE name_hash = $1)`, nameGone("id", id)).Scan(&yes)
	return yes, missing(err, "what is gone")
}

func (r *Repository) AddReport(ctx context.Context, user uuid.UUID, id string, build *uuid.UUID, reason, note string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO creation_reports (creation_id, name, build, reporter_id, reason, note) VALUES ($1, COALESCE((SELECT name FROM creations WHERE id = $1), ''), $2, $3, $4, $5)
		ON CONFLICT (creation_id, reporter_id) WHERE closed_at IS NULL
		DO UPDATE SET build = EXCLUDED.build, reason = EXCLUDED.reason, note = EXCLUDED.note`, id, build, user, reason, note)
	if err != nil {
		return fmt.Errorf("report a creation: %w", err)
	}
	return nil
}
