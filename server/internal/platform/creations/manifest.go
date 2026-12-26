package creations

import (
	"errors"
	"fmt"
	"math"
	"path"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Manifest is either of the two formats, read into one shape. What a kind does
// not have is empty.
type Manifest struct {
	Format        string   `json:"format"`
	Version       int      `json:"version"`
	ID            string   `json:"id"`
	Kind          Kind     `json:"kind"`
	Release       string   `json:"release"`
	Name          string   `json:"name"`
	About         Text     `json:"about"`
	Description   Text     `json:"description"`
	News          Text     `json:"news"`
	Category      string   `json:"category"`
	Tags          []string `json:"tags"`
	Icon          string   `json:"icon"`
	Screens       []string `json:"screens"`
	Permissions   []string `json:"permissions"`
	Network       []string `json:"network"`
	AgeRating     string   `json:"age_rating"`
	MinAppVersion string   `json:"min_app_version"`
	Locales       []string `json:"locales"`

	// Games.
	Entry       string `json:"entry,omitempty"`
	Engine      string `json:"engine,omitempty"`
	Orientation string `json:"orientation,omitempty"`
	// Cover is one picture, or the name of 26 with {hue} and {scheme} in it.
	Cover string `json:"cover,omitempty"`
	// Line is drawn over the cover, in thousandths across and down.
	Line         [][2]int `json:"line,omitempty"`
	Players      *Players `json:"players,omitempty"`
	Leaderboards []Board  `json:"leaderboards,omitempty"`

	// Mods, themes and filters.
	Script       string   `json:"script,omitempty"`
	Resources    string   `json:"resources,omitempty"`
	Dependencies []Module `json:"dependencies,omitempty"`
	Bot          string   `json:"bot,omitempty"`
	Theme        string   `json:"theme,omitempty"`
	Filter       string   `json:"filter,omitempty"`
}

type Players struct {
	Min int `json:"min"`
	Max int `json:"max"`
}

// Board is a table of results. What is outside Min and Max did not happen.
type Board struct {
	ID    string  `json:"id"`
	Name  Text    `json:"name"`
	Order string  `json:"order"`
	Unit  string  `json:"unit"`
	Min   float64 `json:"min"`
	Max   float64 `json:"max"`
}

// Better says whether a result beats another one on this board.
func (b Board) Better(a, than float64) bool {
	if b.Order == "asc" {
		return a < than
	}
	return a > than
}

// Module is a part of the SDK that a mod uses, and the version it was made for.
type Module struct {
	Module  string `json:"module"`
	Version string `json:"version"`
}

// Covers are the names of the pictures of a game's cover.
func (m *Manifest) Covers() []string {
	if !strings.Contains(m.Cover, "{") {
		return []string{m.Cover}
	}
	out := make([]string, 0, len(Hues)*len(Schemes))
	for _, hue := range Hues {
		for _, scheme := range Schemes {
			out = append(out, CoverIn(m.Cover, hue, scheme))
		}
	}
	return out
}

// CoverIn is the name of one of them.
func CoverIn(cover, hue, scheme string) string {
	return strings.NewReplacer("{hue}", hue, "{scheme}", scheme).Replace(cover)
}

// Asks says whether the manifest has a permission in it.
func (m *Manifest) Asks(permission string) bool { return slices.Contains(m.Permissions, permission) }

// Board is one of its boards, or false.
func (m *Manifest) Board(id string) (Board, bool) {
	i := slices.IndexFunc(m.Leaderboards, func(b Board) bool { return b.ID == id })
	if i < 0 {
		return Board{}, false
	}
	return m.Leaderboards[i], true
}

var (
	idShape      = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?){1,4}$`)
	houseShape   = regexp.MustCompile(`^[a-z][a-z0-9-]{1,30}[a-z0-9]$`)
	releaseShape = regexp.MustCompile(`^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$`)
	boardShape   = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,31}$`)
	unitShape    = regexp.MustCompile(`^[\p{L}%°/]{1,8}$`)
	localeShape  = regexp.MustCompile(`^[a-z]{2,3}(-[A-Z]{2})?$`)
	moduleShape  = regexp.MustCompile(`^@zwosocial/mod/[a-z][a-z0-9-]{0,30}$`)
	botShape     = regexp.MustCompile(`^[a-z0-9_]{3,32}$`)
	partShape    = regexp.MustCompile(`^[A-Za-z0-9_][A-Za-z0-9._-]*$`)
	coverShape   = regexp.MustCompile(`\{[a-z]*\}`)
)

// Reserved ids are the team's: nobody else may look like it.
var Reserved = []string{"zwo.", "com.zwo", "app.zwo", "app.yo.", "com.zwosocial"}

// ValidID says whether a creator's creation may be called this. The house games
// have short names of their own.
func ValidID(id string) bool {
	return len(id) >= minID && len(id) <= maxID && idShape.MatchString(id)
}

// HouseID says whether this is the name of a game of the team's.
func HouseID(id string) bool { return houseShape.MatchString(id) }

// TeamID says whether an id is kept for the team.
func TeamID(id string) bool {
	return slices.ContainsFunc(Reserved, func(p string) bool { return strings.HasPrefix(id, p) })
}

// ReleaseNumber puts releases in order. It is false for what is not one.
func ReleaseNumber(release string) (int64, bool) {
	m := releaseShape.FindStringSubmatch(release)
	if m == nil {
		return 0, false
	}
	n := int64(0)
	for _, part := range m[1:] {
		v, _ := strconv.ParseInt(part, 10, 64)
		n = n*10_000 + v
	}
	return n, true
}

// fields reads one object of a manifest. What was asked for is known, and what
// is left at the end nobody will read.
type fields struct {
	n    *notes
	path string
	// rule is what findings about it are called, and in is where it is: "players.".
	rule, in string
	line     int
	of       *object
	known    []string
}

func (f *fields) say(level Level, name string, line int, message Text) {
	rule, fix := f.rule, help[f.rule]
	if rule == "" {
		rule, fix = name, help[name]
	}
	f.n.add(level, "manifest."+rule, f.path, line, message, fix)
}

func (f *fields) wrong(name string, line int, pt, en string) {
	f.say(Error, name, line, Text{pt, en})
}

func (f *fields) get(name string) *node {
	f.known = append(f.known, name)
	n := f.of.fields[name]
	if n.empty() {
		return nil
	}
	return n
}

func (f *fields) missing(name string) {
	f.wrong(name, f.line, fmt.Sprintf("Falta o campo %q.", f.in+name), fmt.Sprintf("The field %q is missing.", f.in+name))
}

func (f *fields) text(name string, most int, need, lines bool) string {
	n := f.get(name)
	if n == nil {
		if need {
			f.missing(name)
		}
		return ""
	}
	return f.words(n, name, most, need, lines)
}

func (f *fields) words(n *node, name string, most int, need, lines bool) string {
	s, ok := n.text()
	s = strings.TrimSpace(s)
	switch {
	case !ok:
		f.wrong(name, n.line, fmt.Sprintf("%q tem de ser um texto.", f.in+name), fmt.Sprintf("%q has to be a text.", f.in+name))
	case s == "" && need:
		f.wrong(name, n.line, fmt.Sprintf("%q está vazio.", f.in+name), fmt.Sprintf("%q is empty.", f.in+name))
	case utf8.RuneCountInString(s) > most:
		f.wrong(name, n.line,
			fmt.Sprintf("%q tem %d caracteres, e cabem %d.", f.in+name, utf8.RuneCountInString(s), most),
			fmt.Sprintf("%q has %d characters, and %d fit.", f.in+name, utf8.RuneCountInString(s), most))
	case hidden(s, lines):
		f.n.add(Error, "manifest.letters", f.path, n.line,
			Text{fmt.Sprintf("%q tem caracteres que não se veem, ou que mudam o sentido do texto à volta.", f.in+name),
				fmt.Sprintf("%q has characters that do not show, or that turn around the text next to them.", f.in+name)},
			Text{"Apague o texto e volte a escrevê-lo à mão, sem o colar de outro sítio.",
				"Delete the text and type it again, without pasting it from somewhere else."})
	default:
		return s
	}
	return ""
}

// hidden finds letters that a reader does not see and that change what they
// think they read. The two joiners stay: several scripts and emoji need them.
func hidden(s string, lines bool) bool {
	return strings.ContainsFunc(s, func(r rune) bool {
		switch {
		case r == '\n' && lines, r == '\u200c', r == '\u200d':
			return false
		case r == '\u2028', r == '\u2029', r == utf8.RuneError, r >= 0xe0000 && r <= 0xe0fff:
			return true
		}
		return unicode.In(r, unicode.Cc, unicode.Cf, unicode.Co)
	})
}

func (f *fields) oneOf(name string, list []string, need bool) string {
	n := f.get(name)
	if n == nil {
		if need {
			f.missing(name)
		}
		return ""
	}
	s, _ := n.text()
	if !slices.Contains(list, s) {
		f.not(Error, name, n.line, s, list)
		return ""
	}
	return s
}

func (f *fields) not(level Level, name string, line int, was string, list []string) {
	pt := fmt.Sprintf("%q não pode ser %q. Escolha entre: %s.", f.in+name, clip(was), strings.Join(list, ", "))
	en := fmt.Sprintf("%q cannot be %q. Choose one of: %s.", f.in+name, clip(was), strings.Join(list, ", "))
	if near := nearest(was, list); near != "" {
		pt, en = pt+fmt.Sprintf(" Querias dizer %q?", near), en+fmt.Sprintf(" Did you mean %q?", near)
	}
	f.say(level, name, line, Text{pt, en})
}

// clip keeps what somebody wrote short enough to be said back.
func clip(s string) string {
	r := []rune(strings.ToValidUTF8(s, "?"))
	if len(r) > 60 {
		return string(r[:59]) + "…"
	}
	return string(r)
}

func (f *fields) both(name string, most int, need, lines bool) Text {
	n := f.get(name)
	if n == nil {
		if need {
			f.missing(name)
		}
		return Text{}
	}
	o, ok := n.object()
	if !ok {
		f.wrong(name, n.line,
			fmt.Sprintf("%q tem de estar nas duas línguas: { \"pt\": …, \"en\": … }.", f.in+name),
			fmt.Sprintf("%q has to be in the two languages: { \"pt\": …, \"en\": … }.", f.in+name))
		return Text{}
	}
	in := f.inside(name, n.line, o)
	defer in.rest()
	return Text{PT: in.text("pt", most, need, lines), EN: in.text("en", most, need, lines)}
}

func (f *fields) inside(name string, line int, o *object) *fields {
	rule := f.rule
	if rule == "" {
		rule = name
	}
	return &fields{n: f.n, path: f.path, rule: rule, in: f.in + name + ".", line: line, of: o}
}

func (f *fields) list(name string, most int) []*node {
	n := f.get(name)
	if n == nil {
		return nil
	}
	l, ok := n.list()
	if !ok {
		f.wrong(name, n.line, fmt.Sprintf("%q tem de ser uma lista.", f.in+name), fmt.Sprintf("%q has to be a list.", f.in+name))
		return nil
	}
	if len(l) > most {
		f.wrong(name, n.line, fmt.Sprintf("%q tem %d entradas, e cabem %d.", f.in+name, len(l), most),
			fmt.Sprintf("%q has %d entries, and %d fit.", f.in+name, len(l), most))
		return l[:most]
	}
	return l
}

// rest points at every field that nobody reads: most of them are one that is
// read, with a letter wrong.
func (f *fields) rest() {
	for _, k := range f.of.keys {
		if slices.Contains(f.known, k) || strings.HasPrefix(k, "$") {
			continue
		}
		fix := Text{"Pode apagá-lo.", "You can delete it."}
		if near := nearest(k, f.known); near != "" && f.of.fields[near] == nil {
			fix = Text{fmt.Sprintf("Querias dizer %q?", near), fmt.Sprintf("Did you mean %q?", near)}
		}
		f.n.add(Hint, "manifest.unknown", f.path, f.of.fields[k].line,
			Text{fmt.Sprintf("Ninguém lê o campo %q.", clip(f.in+k)), fmt.Sprintf("Nobody reads the field %q.", clip(f.in+k))}, fix)
	}
}

// readManifest reads what it can of a manifest, and notes what is wrong with it.
// It is nil when there is nothing to go on.
func readManifest(n *notes, file string, src []byte, opt Options) *Manifest {
	src = withoutMark(src)
	root, err := parseJSON(src)
	if err != nil {
		badJSON(n, file, err)
		return nil
	}
	o, ok := root.object()
	if !ok {
		n.add(Error, "manifest.json", file, root.line, Text{"O manifesto tem de começar por {.", "The manifest has to begin with {."}, help["format"])
		return nil
	}
	f := &fields{n: n, path: file, line: root.line, of: o}
	defer f.rest()
	f.known = append(f.known, "$schema")
	m := &Manifest{Kind: Game}
	want := formatGame
	if file == ModManifest {
		want, m.Kind = formatMod, Mod
	}
	m.Format, _ = f.get("format").text()
	m.Version, _ = f.get("version").whole()
	if m.Format != want || m.Version != formatVersion {
		line := f.line
		if at := f.of.fields["format"]; at != nil {
			line = at.line
		}
		f.wrong("format", line, fmt.Sprintf("Este ficheiro tem de dizer \"format\": %q e \"version\": %d.", want, formatVersion),
			fmt.Sprintf("This file has to say \"format\": %q and \"version\": %d.", want, formatVersion))
	}
	if kinds := []string{string(Mod), string(Theme), string(Filter)}; want == formatMod {
		if k := Kind(f.oneOf("kind", kinds, false)); k != "" {
			m.Kind = k
		}
	} else {
		f.oneOf("kind", []string{string(Game)}, false)
	}
	f.name(m, opt.Team)
	f.look(m)
	f.asks(m)
	if m.Kind == Game {
		f.game(m)
	} else {
		f.mod(m, opt.Public)
	}
	return m
}

func badJSON(n *notes, file string, err *jsonError) {
	message := Text{"Este ficheiro não é JSON válido a partir daqui.", "From here on, this file is not valid JSON."}
	fix := Text{"Procure uma vírgula a mais ou a menos, ou aspas por fechar, nesta linha ou na de cima.",
		"Look for a comma too many or too few, or quotes left open, on this line or the one above."}
	switch {
	case errors.Is(err, errTwice):
		message = Text{fmt.Sprintf("O campo %q está duas vezes.", clip(err.name)), fmt.Sprintf("The field %q is there twice.", clip(err.name))}
		fix = Text{"Deixe só um.", "Leave only one."}
	case errors.Is(err, errDeep):
		message = Text{"Há listas dentro de listas a mais.", "There are too many lists inside lists."}
		fix = Text{"Simplifica o ficheiro.", "Make the file simpler."}
	}
	n.add(Error, "manifest.json", file, err.line, message, fix)
}

func (f *fields) name(m *Manifest, team bool) {
	if id := f.text("id", 200, true, false); id != "" {
		line := f.of.fields["id"].line
		switch {
		case !ValidID(id):
			f.wrong("id", line, fmt.Sprintf("%q não serve como id.", clip(id)), fmt.Sprintf("%q does not work as an id.", clip(id)))
		case TeamID(id) && !team:
			f.wrong("id", line, fmt.Sprintf("%q começa como os da equipa do Zwo.", clip(id)), fmt.Sprintf("%q begins like the ones of the Zwo team.", clip(id)))
		default:
			m.ID = id
		}
	}
	if r := f.text("release", 40, true, false); r != "" {
		if _, ok := ReleaseNumber(r); ok {
			m.Release = r
		} else {
			f.wrong("release", f.of.fields["release"].line, fmt.Sprintf("%q não é um número de versão.", clip(r)), fmt.Sprintf("%q is not a version number.", clip(r)))
		}
	}
	m.Name = f.text("name", maxName, true, false)
	m.About = f.both("about", maxAbout, true, false)
	m.Description = f.both("description", maxDescription, false, true)
	m.News = f.both("news", maxNews, false, true)
	m.Category = f.oneOf("category", categories[m.Kind], true)
	for _, it := range f.list("tags", maxTags) {
		if tag := strings.ToLower(f.words(it, "tags", maxTag, true, false)); tag != "" && !slices.Contains(m.Tags, tag) {
			m.Tags = append(m.Tags, tag)
		}
	}
	m.AgeRating = f.oneOf("age_rating", Ages, true)
	if v := f.text("min_app_version", 40, false, false); v != "" {
		if _, ok := ReleaseNumber(v); ok {
			m.MinAppVersion = v
		} else {
			f.wrong("min_app_version", f.of.fields["min_app_version"].line, fmt.Sprintf("%q não é um número de versão.", clip(v)), fmt.Sprintf("%q is not a version number.", clip(v)))
		}
	}
	for _, it := range f.list("locales", maxLocales) {
		l, _ := it.text()
		if !localeShape.MatchString(l) {
			f.wrong("locales", it.line, fmt.Sprintf("%q não é o código de uma língua.", clip(l)), fmt.Sprintf("%q is not the code of a language.", clip(l)))
		} else if !slices.Contains(m.Locales, l) {
			m.Locales = append(m.Locales, l)
		}
	}
	if len(m.Locales) == 0 {
		m.Locales = []string{"pt", "en"}
		if f.of.fields["locales"].empty() {
			f.say(Hint, "locales", f.line, Text{"Não diz em que línguas está. Fica como português e inglês.", "It does not say which languages it speaks. It counts as Portuguese and English."})
		}
	}
}

// inPackage reads the name of a file of the package. Whether it is there is
// looked at later, with the files.
func (f *fields) inPackage(name string, need bool) string {
	n := f.get(name)
	if n == nil {
		if need {
			f.missing(name)
		}
		return ""
	}
	return f.file(n, name)
}

func (f *fields) file(n *node, name string) string {
	s, ok := n.text()
	s = strings.TrimPrefix(s, "./")
	// A cover may be the name of many.
	if ok && ValidPath(coverShape.ReplaceAllString(s, "x")) {
		return s
	}
	f.wrong(name, n.line, fmt.Sprintf("%q não é o caminho de um ficheiro do pacote.", clip(s)), fmt.Sprintf("%q is not the path of a file of the package.", clip(s)))
	return ""
}

func (f *fields) look(m *Manifest) {
	m.Icon = f.inPackage("icon", true)
	for _, it := range f.list("screens", maxScreens) {
		if s := f.file(it, "screens"); s != "" && !slices.Contains(m.Screens, s) {
			m.Screens = append(m.Screens, s)
		}
	}
}

func (f *fields) asks(m *Manifest) {
	for _, it := range f.list("permissions", len(Permissions)*2) {
		s, _ := it.text()
		p, ok := permission(s)
		switch {
		case s == "chat.read":
			f.n.add(Error, "permission.chat_read", f.path, it.line,
				Text{"Nesta versão nada do que é publicado lê conversas.", "In this version nothing that is published reads chats."},
				Text{`Tire "chat.read". Para agir sobre uma mensagem, use "message.selected": a pessoa toca nela e o mod recebe só essa.`,
					`Take "chat.read" out. To act on a message, use "message.selected": the person touches it, and the mod gets only that one.`})
		case !ok:
			f.unknownPermission(s, it.line, m.Kind)
		case !slices.Contains(p.Kinds, m.Kind):
			f.n.add(Error, "permission.kind", f.path, it.line,
				Text{fmt.Sprintf("%q não existe para %s.", s, kindName(m.Kind).PT), fmt.Sprintf("%q does not exist for %s.", s, kindName(m.Kind).EN)},
				Text{"Tire-a da lista.", "Take it out of the list."})
		case slices.Contains(m.Permissions, s):
			// Twice is once.
		default:
			m.Permissions = append(m.Permissions, s)
		}
	}
	hosts := f.list("network", maxHosts)
	for _, it := range hosts {
		s, _ := it.text()
		host, why := CheckHost(s)
		if why != nil {
			f.n.add(Error, "network.host", f.path, it.line, *why, help["network"])
			continue
		}
		if !slices.Contains(m.Network, host) {
			m.Network = append(m.Network, host)
		}
	}
	line := f.line
	if at := f.of.fields["network"]; at != nil {
		line = at.line
	}
	switch asked := m.Asks(Network); {
	case len(hosts) > 0 && !asked && (m.Kind == Game || m.Kind == Mod):
		f.n.add(Error, "network.permission", f.path, line,
			Text{`Há sites em "network", e a permissão "network" não está na lista de "permissions".`, `There are sites in "network", and the permission "network" is not in "permissions".`},
			Text{`Junte "network" a "permissions", ou esvazie a lista de sites.`, `Add "network" to "permissions", or empty the list of sites.`})
	case len(hosts) > 0 && !asked:
		f.n.add(Error, "network.permission", f.path, line,
			Text{fmt.Sprintf("A rede não existe para %s.", kindName(m.Kind).PT), fmt.Sprintf("There is no network for %s.", kindName(m.Kind).EN)},
			Text{`Apague o que está em "network".`, `Delete what is in "network".`})
	case len(hosts) == 0 && asked:
		f.n.add(Error, "network.empty", f.path, line,
			Text{`Pede a permissão "network" e não diz com que sites fala.`, `It asks for the permission "network" and does not say which sites it talks to.`},
			Text{`Escreva os sites em "network", ou tire a permissão. Quanto menos pedir, mais gente diz que sim.`,
				`Write the sites in "network", or take the permission out. The less you ask for, the more people say yes.`})
	}
	if m.Permissions == nil {
		m.Permissions = []string{}
	}
	if m.Network == nil {
		m.Network = []string{}
	}
}

func (f *fields) unknownPermission(s string, line int, kind Kind) {
	var names []string
	for _, p := range Permissions {
		if slices.Contains(p.Kinds, kind) {
			names = append(names, p.Name)
		}
	}
	fix := Text{"Tire-a da lista. Estas existem: " + strings.Join(names, ", ") + ".", "Take it out of the list. These exist: " + strings.Join(names, ", ") + "."}
	if len(names) == 0 {
		fix = Text{fmt.Sprintf("Não há permissões para %s: deixe a lista vazia.", kindName(kind).PT), fmt.Sprintf("There are no permissions for %s: leave the list empty.", kindName(kind).EN)}
	} else if near := nearest(s, names); near != "" {
		fix = Text{fmt.Sprintf("Querias dizer %q?", near), fmt.Sprintf("Did you mean %q?", near)}
	}
	f.n.add(Error, "permission.unknown", f.path, line,
		Text{fmt.Sprintf("Não existe a permissão %q.", clip(s)), fmt.Sprintf("There is no permission called %q.", clip(s))}, fix)
}

// kindName is a kind in the plural, as a sentence says it.
func kindName(k Kind) Text {
	switch k {
	case Game:
		return Text{"jogos", "games"}
	case Theme:
		return Text{"temas", "themes"}
	case Filter:
		return Text{"filtros", "filters"}
	}
	return Text{"mods", "mods"}
}

func (f *fields) game(m *Manifest) {
	if m.Entry = f.inPackage("entry", true); m.Entry != "" && kindOfFile(Game, m.Entry) != page {
		f.wrong("entry", f.of.fields["entry"].line, fmt.Sprintf("%q não é uma página.", m.Entry), fmt.Sprintf("%q is not a page.", m.Entry))
	}
	m.Engine = "other"
	if n := f.get("engine"); n != nil {
		if s, _ := n.text(); slices.Contains(engines, s) {
			m.Engine = s
		} else {
			f.not(Hint, "engine", n.line, s, engines)
		}
	}
	m.Orientation = f.oneOf("orientation", orientations, true)
	m.Cover = f.inPackage("cover", true)
	if in := coverShape.FindAllString(m.Cover, -1); len(in) > 0 {
		slices.Sort(in)
		if !slices.Equal(in, []string{"{hue}", "{scheme}"}) {
			f.wrong("cover", f.of.fields["cover"].line, `Uma capa para cada tema tem {hue} e {scheme} no nome, uma vez cada.`, `A cover for each theme has {hue} and {scheme} in its name, once each.`)
			m.Cover = ""
		}
	}
	f.drawn(m)
	m.Players = &Players{1, 1}
	if n := f.get("players"); n != nil {
		f.players(m, n)
	}
	f.boards(m)
}

func (f *fields) drawn(m *Manifest) {
	n := f.get("line")
	if n == nil {
		return
	}
	points, ok := n.list()
	if !ok || len(points) < 2 || len(points) > maxLine {
		f.wrong("line", n.line, fmt.Sprintf("A linha tem de ter entre 2 e %d pontos.", maxLine), fmt.Sprintf("The line has to have between 2 and %d points.", maxLine))
		return
	}
	for _, it := range points {
		at, _ := it.list()
		if len(at) != 2 {
			f.wrong("line", it.line, "Cada ponto da linha são dois números: [x, y].", "Each point of the line is two numbers: [x, y].")
			m.Line = nil
			return
		}
		x, okX := at[0].whole()
		y, okY := at[1].whole()
		if !okX || !okY || x < 0 || x > 1000 || y < 0 || y > 1000 {
			f.wrong("line", it.line, "Um ponto da linha sai da imagem.", "A point of the line leaves the picture.")
			m.Line = nil
			return
		}
		m.Line = append(m.Line, [2]int{x, y})
	}
}

func (f *fields) players(m *Manifest, n *node) {
	o, ok := n.object()
	if !ok {
		f.wrong("players", n.line, `"players" tem de ser { "min": …, "max": … }.`, `"players" has to be { "min": …, "max": … }.`)
		return
	}
	in := f.inside("players", n.line, o)
	defer in.rest()
	low, okLow := in.get("min").whole()
	high, okHigh := in.get("max").whole()
	switch {
	case !okLow || !okHigh || low < 1 || high < low:
		f.wrong("players", n.line, `"min" e "max" têm de ser números a partir de 1, e "max" nunca menor do que "min".`, `"min" and "max" have to be numbers from 1 up, and "max" never less than "min".`)
	case high > maxPlayers:
		f.wrong("players", n.line, fmt.Sprintf("Uma mesa tem %d lugares, e o jogo pede %d. Quem chega depois fica a ver.", maxPlayers, high), fmt.Sprintf("A table has %d seats, and the game asks for %d. Whoever comes later watches.", maxPlayers, high))
	default:
		m.Players = &Players{low, high}
	}
}

func (f *fields) boards(m *Manifest) {
	list := f.list("leaderboards", maxBoards)
	for _, it := range list {
		o, ok := it.object()
		if !ok {
			f.wrong("leaderboards", it.line, `Cada quadro é um objeto com "id", "name", "order", "min" e "max".`, `Each board is an object with "id", "name", "order", "min" and "max".`)
			continue
		}
		in := f.inside("leaderboards", it.line, o)
		b := Board{ID: in.text("id", 32, true, false), Name: in.both("name", maxName, true, false), Order: in.oneOf("order", []string{"asc", "desc"}, true)}
		if unit := in.text("unit", 8, false, false); unit != "" {
			if b.Unit = unit; !unitShape.MatchString(unit) {
				in.wrong("unit", it.line, fmt.Sprintf("%q não serve como unidade.", unit), fmt.Sprintf("%q does not work as a unit.", unit))
			}
		}
		low, okLow := in.get("min").number()
		high, okHigh := in.get("max").number()
		b.Min, b.Max = low, high
		in.rest()
		_, twice := m.Board(b.ID)
		switch {
		case b.ID != "" && !boardShape.MatchString(b.ID):
			in.wrong("id", it.line, fmt.Sprintf("O id %q só pode ter letras minúsculas, números e -.", clip(b.ID)), fmt.Sprintf("The id %q may only have small letters, numbers and -.", clip(b.ID)))
		case twice:
			in.wrong("id", it.line, fmt.Sprintf("Há dois quadros com o id %q.", b.ID), fmt.Sprintf("There are two boards with the id %q.", b.ID))
		case !okLow || !okHigh || low >= high || math.Abs(low) > 1e15 || math.Abs(high) > 1e15:
			in.wrong("max", it.line, `"min" e "max" dizem que resultados são possíveis, e "max" tem de ser maior.`, `"min" and "max" say which results are possible, and "max" has to be greater.`)
		default:
			m.Leaderboards = append(m.Leaderboards, b)
		}
	}
	switch asked := m.Asks("leaderboard"); {
	case asked && len(list) == 0:
		f.n.add(Error, "manifest.leaderboards", f.path, f.line,
			Text{`Pede a permissão "leaderboard" e não tem nenhum quadro.`, `It asks for the permission "leaderboard" and has no board.`}, help["leaderboards"])
	case !asked && len(list) > 0:
		f.n.add(Error, "manifest.leaderboards", f.path, f.of.fields["leaderboards"].line,
			Text{`Tem quadros, e não pede a permissão "leaderboard".`, `It has boards, and does not ask for the permission "leaderboard".`},
			Text{`Junte "leaderboard" a "permissions".`, `Add "leaderboard" to "permissions".`})
	}
}

// firstMajor is 1.0.0. What is before it promises nothing.
const firstMajor = 10_000 * 10_000

// experimental is about a module that has no first version yet. Somebody who tests
// can live with a mod that stops one day. Somebody who installed it cannot.
func (f *fields) experimental(d Module, line int, public bool) {
	level := Warning
	if public {
		level = Error
	}
	f.n.add(level, "module.experimental", f.path, line,
		Text{fmt.Sprintf("O módulo %s (%s) é experimental: pode mudar de uma versão da app para a seguinte, por isso pode ir para quem testa e não para a galeria.", d.Module, d.Version),
			fmt.Sprintf("The module %s (%s) is experimental: it may change from one version of the app to the next, so it can go to testers and not to the gallery.", d.Module, d.Version)},
		Text{"Use-o para experimentar, e envie para a galeria quando o módulo estiver na versão 1.", "Use it to try things, and send it to the gallery when the module is at version 1."})
}

func (f *fields) mod(m *Manifest, public bool) {
	if n := f.get("script"); n != nil {
		if o, ok := n.object(); ok {
			in := f.inside("script", n.line, o)
			m.Script = in.inPackage("entry", true)
			in.rest()
		} else {
			f.wrong("script", n.line, `"script" tem de ser { "entry": "main.js" }.`, `"script" has to be { "entry": "main.js" }.`)
		}
		switch {
		case m.Kind != Mod:
			f.wrong("script", n.line, fmt.Sprintf("Não há código em %s.", kindName(m.Kind).PT), fmt.Sprintf("There is no code in %s.", kindName(m.Kind).EN))
			m.Script = ""
		case m.Script != "" && path.Ext(m.Script) != ".js":
			f.wrong("script", n.line, fmt.Sprintf("%q não é um ficheiro .js.", m.Script), fmt.Sprintf("%q is not a .js file.", m.Script))
		}
	}
	if s, ok := f.get("resources").text(); ok {
		m.Resources = strings.TrimSuffix(strings.TrimPrefix(s, "./"), "/")
		if m.Resources != "" && !ValidPath(m.Resources) {
			f.wrong("resources", f.of.fields["resources"].line, fmt.Sprintf("%q não é uma pasta do pacote.", clip(s)), fmt.Sprintf("%q is not a folder of the package.", clip(s)))
			m.Resources = ""
		}
	}
	for _, it := range f.list("dependencies", maxModules) {
		o, ok := it.object()
		if !ok {
			f.wrong("dependencies", it.line, `Cada módulo é { "module": …, "version": … }.`, `Each module is { "module": …, "version": … }.`)
			continue
		}
		in := f.inside("dependencies", it.line, o)
		d := Module{in.text("module", 80, true, false), in.text("version", 40, true, false)}
		in.rest()
		number, ok := ReleaseNumber(d.Version)
		if d.Module != "" && d.Version != "" && (!ok || !moduleShape.MatchString(d.Module)) {
			f.wrong("dependencies", it.line, fmt.Sprintf("%q na versão %q não é um módulo do SDK.", clip(d.Module), clip(d.Version)), fmt.Sprintf("%q at version %q is not a module of the SDK.", clip(d.Module), clip(d.Version)))
			continue
		}
		if d.Module == "" || d.Version == "" {
			continue
		}
		m.Dependencies = append(m.Dependencies, d)
		if number < firstMajor {
			f.experimental(d, it.line, public)
		}
	}
	if b := f.text("bot", 33, false, false); b != "" {
		if b = strings.TrimPrefix(b, "@"); botShape.MatchString(b) && strings.HasSuffix(b, "bot") {
			m.Bot = b
		} else {
			f.wrong("bot", f.of.fields["bot"].line, fmt.Sprintf("%q não é o nome de um bot.", clip(b)), fmt.Sprintf("%q is not the name of a bot.", clip(b)))
		}
	}
	for _, own := range []struct {
		kind Kind
		into *string
	}{{Theme, &m.Theme}, {Filter, &m.Filter}} {
		name := string(own.kind)
		if m.Kind == own.kind {
			*own.into = f.inPackage(name, true)
		} else if f.get(name) != nil {
			f.wrong(name, f.of.fields[name].line, fmt.Sprintf("Tem %q, e diz que é outra coisa em \"kind\".", name), fmt.Sprintf("It has %q, and \"kind\" says it is something else.", name))
		}
	}
	if m.Kind == Mod && f.of.fields["script"].empty() {
		f.n.add(Error, "manifest.script", f.path, f.line,
			Text{"Este mod não tem código, e por isso não há nada para abrir.", "This mod has no code, so there is nothing to open."}, help["script"])
	}
}

// help is what to write in each field, for whoever left it out or got it wrong.
var help = map[string]Text{
	"format":          {`O manifesto de um jogo é zwo-game.json com "format": "zwo.game". O de um mod, tema ou filtro é zwo-mod.json com "format": "zwo.mod".`, `The manifest of a game is zwo-game.json with "format": "zwo.game". The one of a mod, theme or filter is zwo-mod.json with "format": "zwo.mod".`},
	"kind":            {`Use "mod", "theme" ou "filter".`, `Use "mod", "theme" or "filter".`},
	"id":              {`Use um nome seu ao contrário, com pontos, como "ao.exemplo.corrida": 2 a 5 partes de letras minúsculas, números e -, com 5 a 64 caracteres. Não muda depois de publicar.`, `Use a name of yours backwards, with dots, like "ao.exemplo.corrida": 2 to 5 parts of small letters, numbers and -, with 5 to 64 characters. It does not change after you publish.`},
	"release":         {`Escreva três números com pontos, como "1.0.0". Cada versão enviada tem de ser maior do que a publicada.`, `Write three numbers with dots, like "1.0.0". Each version you send has to be higher than the published one.`},
	"name":            {`Escreva o nome que as pessoas vão ver, com até 40 caracteres.`, `Write the name that people will see, up to 40 characters.`},
	"about":           {`Diga numa frase o que há para fazer, nas duas línguas: { "pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal." }. Até 80 caracteres cada.`, `Say in one sentence what there is to do, in both languages: { "pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal." }. Up to 80 characters each.`},
	"description":     {`Escreva { "pt": …, "en": … }, com até 2000 caracteres cada, ou apague o campo.`, `Write { "pt": …, "en": … }, up to 2000 characters each, or delete the field.`},
	"news":            {`Escreva { "pt": …, "en": … }, com o que mudou nesta versão, até 500 caracteres cada, ou apague o campo.`, `Write { "pt": …, "en": … }, with what changed in this version, up to 500 characters each, or delete the field.`},
	"category":        {`Escolha a que melhor diz o que é. É onde as pessoas o vão procurar.`, `Choose the one that best says what it is. It is where people will look for it.`},
	"tags":            {`São até 8 palavras curtas para a pesquisa, como ["corrida", "luanda"].`, `Up to 8 short words for the search, like ["race", "luanda"].`},
	"icon":            {`Ponha um PNG ou WebP quadrado, de 256 a 1024 pontos, no pacote, e escreva aqui o caminho: "icon.png".`, `Put a square PNG or WebP, 256 to 1024 pixels, in the package, and write its path here: "icon.png".`},
	"screens":         {`São até 6 caminhos de imagens do pacote.`, `Up to 6 paths of pictures of the package.`},
	"permissions":     {`É uma lista, como ["storage", "share"]. Sem nada para pedir, deixe [].`, `It is a list, like ["storage", "share"]. With nothing to ask for, leave [].`},
	"network":         {`São nomes de sites sem https:// nem caminhos, como "api.exemplo.ao". Até 10.`, `Names of sites without https:// or paths, like "api.example.com". Up to 10.`},
	"age_rating":      {`Use "4+", "9+", "13+" ou "16+". Quem é mais novo do que isso não o vê.`, `Use "4+", "9+", "13+" or "16+". Whoever is younger does not see it.`},
	"min_app_version": {`Escreva três números com pontos, como "1.4.0", ou apague o campo.`, `Write three numbers with dots, like "1.4.0", or delete the field.`},
	"locales":         {`É uma lista de línguas, como ["pt", "en"].`, `It is a list of languages, like ["pt", "en"].`},
	"entry":           {`Escreva a página que abre o jogo: "index.html".`, `Write the page that opens the game: "index.html".`},
	"engine":          {`Só serve para dizer às pessoas com que foi feito.`, `It only tells people what it was made with.`},
	"orientation":     {`Use "portrait" (ao alto), "landscape" (deitado) ou "any".`, `Use "portrait", "landscape" or "any".`},
	"cover":           {`Ponha no pacote uma imagem ao alto, de 9 por 19,5 (por exemplo 1080 por 2340), e escreva aqui o caminho: "cover.webp".`, `Put a tall picture in the package, 9 by 19.5 (for example 1080 by 2340), and write its path here: "cover.webp".`},
	"line":            {`São pontos em milésimos da largura e da altura da capa, como [[500, 800], [480, 500]]. Sem ela, a app desenha uma sua.`, `Points in thousandths of the width and height of the cover, like [[500, 800], [480, 500]]. Without it the app draws one of its own.`},
	"players":         {`Escreva quantas pessoas jogam: { "min": 1, "max": 8 }. O máximo é 8.`, `Write how many people play: { "min": 1, "max": 8 }. The most is 8.`},
	"leaderboards":    {`Um quadro escreve-se assim: { "id": "best", "name": { "pt": "Melhor tempo", "en": "Best time" }, "order": "asc", "unit": "ms", "min": 10000, "max": 600000 }.`, `A board is written like this: { "id": "best", "name": { "pt": "Melhor tempo", "en": "Best time" }, "order": "asc", "unit": "ms", "min": 10000, "max": 600000 }.`},
	"script":          {`Escreva "script": { "entry": "main.js" }. Se só são cores e imagens, é um tema: "kind": "theme".`, `Write "script": { "entry": "main.js" }. If it is only colours and pictures, it is a theme: "kind": "theme".`},
	"resources":       {`É a pasta das imagens e sons, como "resources/".`, `It is the folder of the pictures and sounds, like "resources/".`},
	"dependencies":    {`Não precisa de o escrever à mão: "zwo build" escreve-o por si.`, `You do not have to write it by hand: "zwo build" writes it for you.`},
	"bot":             {`Escreva o nome de um bot seu, como "corrida_bot", ou null.`, `Write the name of a bot of yours, like "race_bot", or null.`},
	"theme":           {`Num tema, "theme" é o caminho do ficheiro yo.design: "resources/theme.yo.json".`, `In a theme, "theme" is the path of the yo.design file: "resources/theme.yo.json".`},
	"filter":          {`Num filtro, "filter" é o caminho da receita: "filter.json".`, `In a filter, "filter" is the path of the recipe: "filter.json".`},
}
