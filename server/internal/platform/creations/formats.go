// Package creations is what a creation is (docs/tech/creators.md): the formats
// of its manifest, the limits of its files, the checks it has to pass, and the
// seal that a phone trusts.
//
// It knows no database and no network, and depends on the standard library
// alone: the same code goes to the laptop of whoever creates, compiled to
// WebAssembly (cmd/creations-wasm), so that `zwo check` says there exactly what
// the server will say.
package creations

import "slices"

// Kind is what a creation is.
type Kind string

const (
	Game   Kind = "game"
	Mod    Kind = "mod"
	Theme  Kind = "theme"
	Filter Kind = "filter"
)

// Kinds in the order people see them.
var Kinds = []Kind{Game, Mod, Filter, Theme}

func (k Kind) Valid() bool { return slices.Contains(Kinds, k) }

// The manifest at the root of a package says which of the two formats it is.
const (
	GameManifest  = "zwo-game.json"
	ModManifest   = "zwo-mod.json"
	formatGame    = "zwo.game"
	formatMod     = "zwo.mod"
	formatVersion = 1
)

// ManifestPath is the name of the manifest of a kind.
func (k Kind) ManifestPath() string {
	if k == Game {
		return GameManifest
	}
	return ModManifest
}

const mb = 1 << 20

// Limits of a package of one kind. Script is 0 where there is none.
type Limits struct {
	Files  int   `json:"files"`
	All    int64 `json:"all"`
	One    int64 `json:"one"`
	Script int64 `json:"script"`
}

var limits = map[Kind]Limits{
	Game:   {Files: 2000, All: 120 * mb, One: 80 * mb},
	Mod:    {Files: 200, All: 12 * mb, One: 5 * mb, Script: 1 * mb},
	Theme:  {Files: 40, All: 12 * mb, One: 5 * mb},
	Filter: {Files: 60, All: 16 * mb, One: 8 * mb},
}

func LimitsOf(k Kind) Limits { return limits[k] }

var categories = map[Kind][]string{
	Game:   {"action", "racing", "puzzle", "sports", "cards", "words", "party", "adventure", "other"},
	Mod:    {"messages", "group", "games", "tools", "fun", "other"},
	Theme:  {"minimal", "colorful", "dark", "africa", "seasonal", "other"},
	Filter: {"color", "retro", "beauty", "fun", "background", "seasonal", "other"},
}

func CategoriesOf(k Kind) []string { return slices.Clone(categories[k]) }

var (
	// Ages from the youngest up. The gallery takes nothing above the last one.
	Ages         = []string{"4+", "9+", "13+", "16+"}
	engines      = []string{"web", "phaser", "pixi", "three", "babylon", "playcanvas", "godot", "unity", "other"}
	orientations = []string{"portrait", "landscape", "any"}
	// Hues are twelve, thirty degrees apart from the violet of the house, and one
	// for a theme without colour. games/covers.mjs makes the pictures.
	Hues    = []string{"0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "n"}
	Schemes = []string{"light", "dark"}
)

// Text is something said in the two languages of the app.
type Text struct {
	PT string `json:"pt"`
	EN string `json:"en"`
}

// In is the text in a language, English when it is neither.
func (t Text) In(lang string) string {
	if lang == "pt" {
		return t.PT
	}
	return t.EN
}

// Permission is something a creation may ask for.
type Permission struct {
	Name  string `json:"name"`
	Kinds []Kind `json:"kinds"`
	// Means is what whoever installs it is told.
	Means Text `json:"means"`
}

// Network is the permission that opens the hosts in the manifest.
const Network = "network"

// Permissions in the order they are shown.
var Permissions = []Permission{
	{"profile.basic", []Kind{Game, Mod}, Text{"Saber o seu primeiro nome, e ver a sua foto e o seu boneco", "Know your first name, and see your picture and your character"}},
	{"storage", []Kind{Game}, Text{"Guardar o seu progresso", "Keep your progress"}},
	{"storage.local", []Kind{Mod}, Text{"Guardar dados seus neste telemóvel", "Keep data of its own on this phone"}},
	{"share", []Kind{Game}, Text{"Propor um cartão para a conversa. O envio é feito por si", "Suggest a card for the chat. You are the one who sends it"}},
	{"rooms", []Kind{Game}, Text{"Jogar com outras pessoas", "Play with other people"}},
	{"leaderboard", []Kind{Game}, Text{"Pôr os seus resultados nos quadros do jogo", "Put your results on the boards of the game"}},
	{Network, []Kind{Game, Mod}, Text{"Falar com os sites que declara", "Talk to the sites it names"}},
	{"chat.context", []Kind{Mod}, Text{"Saber o nome da conversa aberta e de quem está nela", "Know the name of the open chat and of who is in it"}},
	{"message.send", []Kind{Mod}, Text{"Enviar mensagens na conversa aberta, com o nome do mod à vista", "Send messages to the open chat, with the name of the mod on them"}},
	{"message.selected", []Kind{Mod}, Text{"Ler a mensagem em que tocar, quando o escolher", "Read the message you touch, when you pick it"}},
	{"message.compose", []Kind{Mod}, Text{"Ler e mudar o que escreve, antes de enviar", "Read and change what you write, before you send it"}},
	{"chat.effects", []Kind{Mod}, Text{"Mostrar efeitos e tocar sons por cima da conversa", "Show effects and play sounds over the chat"}},
	{"app.screens", []Kind{Mod}, Text{"Abrir ecrãs seus na app", "Open screens of its own in the app"}},
	{"media.camera", []Kind{Mod}, Text{"Pedir-lhe uma foto, uma de cada vez", "Ask you for a photo, one at a time"}},
	{"media.mic", []Kind{Mod}, Text{"Pedir-lhe uma gravação, uma de cada vez", "Ask you for a recording, one at a time"}},
	{"location", []Kind{Mod}, Text{"Perguntar-lhe onde está, uma vez de cada vez", "Ask you where you are, once at a time"}},
}

func permission(name string) (Permission, bool) {
	for _, p := range Permissions {
		if p.Name == name {
			return p, true
		}
	}
	return Permission{}, false
}

// Means is what a permission is called in front of people.
func Means(name string) Text {
	p, ok := permission(name)
	if !ok {
		return Text{name, name}
	}
	return p.Means
}

// The kinds of file, by what is done with them here.
type fileKind int

const (
	opaque fileKind = iota
	script
	page
	style
	data // JSON and other text that no browser opens as a page
	picture
	packed // the bundle of an engine: what people left in its projects is inside
)

var gameFiles = map[string]fileKind{
	".html": page, ".htm": page,
	".js": script, ".mjs": script,
	".css": style,
	// Text that a browser could open as a page of its own goes out as plain text
	// (webgames/closed), so a game may carry it.
	".json": data, ".txt": data, ".md": data, ".csv": data, ".tsv": data, ".xml": data, ".xhtml": data, ".svg": data,
	".yaml": data, ".yml": data, ".toml": data, ".ini": data, ".cfg": data, ".webmanifest": data, ".map": data,
	".glsl": data, ".vert": data, ".frag": data, ".vs": data, ".fs": data, ".wgsl": data, ".gltf": data, ".mtl": data, ".obj": data,
	".atlas": data, ".fnt": data, ".plist": data, ".tmx": data, ".tsx": data, ".tmj": data, ".tsj": data, ".ldtk": data, ".skel": opaque,
	".png": picture, ".jpg": picture, ".jpeg": picture, ".webp": picture,
	".gif": opaque, ".avif": opaque, ".ico": opaque, ".bmp": opaque, ".hdr": opaque, ".exr": opaque, ".tga": opaque,
	".ktx": opaque, ".ktx2": opaque, ".basis": opaque, ".dds": opaque, ".pvr": opaque, ".astc": opaque,
	".glb": opaque, ".fbx": opaque, ".drc": opaque, ".ply": opaque, ".splat": opaque, ".babylon": data, ".env": opaque, ".vrm": opaque,
	".wasm": opaque, ".pck": packed, ".data": packed, ".bin": packed, ".mem": opaque, ".dat": packed, ".zip": opaque,
	".unityweb": opaque, ".gz": opaque, ".br": opaque, ".symbols": data,
	".mp3": opaque, ".ogg": opaque, ".oga": opaque, ".opus": opaque, ".wav": opaque, ".m4a": opaque, ".aac": opaque, ".flac": opaque, ".mid": opaque,
	".mp4": opaque, ".webm": opaque, ".ogv": opaque, ".m4v": opaque,
	".woff2": opaque, ".woff": opaque, ".ttf": opaque, ".otf": opaque,
}

var modFiles = map[string]fileKind{
	".js": script, ".json": data, ".txt": data, ".md": data,
	".png": picture, ".jpg": picture, ".jpeg": picture, ".webp": picture,
	".mp3": opaque, ".m4a": opaque, ".ogg": opaque, ".wav": opaque, ".aac": opaque,
	".ttf": opaque, ".otf": opaque, ".woff2": opaque,
}

var themeFiles = map[string]fileKind{
	".json": data, ".txt": data, ".md": data,
	".png": picture, ".jpg": picture, ".jpeg": picture, ".webp": picture,
}

var filterFiles = map[string]fileKind{
	".json": data, ".sksl": data, ".txt": data, ".md": data,
	".png": picture, ".jpg": picture, ".jpeg": picture, ".webp": picture,
}

var filesOf = map[Kind]map[string]fileKind{Game: gameFiles, Mod: modFiles, Theme: themeFiles, Filter: filterFiles}

// The rest of the numbers of the formats.
const (
	maxDepth       = 8
	maxPath        = 200
	minID, maxID   = 5, 64
	maxName        = 40
	maxAbout       = 80
	maxDescription = 2000
	maxNews        = 500
	maxTags        = 8
	maxTag         = 24
	maxScreens     = 6
	maxHosts       = 10
	maxPlayers     = 8
	maxBoards      = 8
	maxLine        = 64
	maxLocales     = 20
	maxModules     = 20
	minIcon        = 256
	maxIcon        = 1024
	minCover       = 540
	// A picture is unpacked on a phone at four bytes a point, whatever its file weighs.
	maxSide = 4096
	// CoverShape is how tall a cover is for its width: a phone's.
	coverWide, coverTall = 9, 19.5
)

// Formats is everything above, for whoever is not written in Go. There is no
// second copy of any of it.
type Formats struct {
	Kinds        []Kind              `json:"kinds"`
	Manifests    map[Kind]string     `json:"manifests"`
	Categories   map[Kind][]string   `json:"categories"`
	Permissions  []Permission        `json:"permissions"`
	Limits       map[Kind]Limits     `json:"limits"`
	Files        map[Kind][]string   `json:"files"`
	Ages         []string            `json:"ages"`
	Engines      []string            `json:"engines"`
	Orientations []string            `json:"orientations"`
	Hues         []string            `json:"hues"`
	Schemes      []string            `json:"schemes"`
	Fields       map[string]int      `json:"fields"`
	Theme        map[string][]string `json:"theme"`
}

// Known is the formats as this version of the package has them.
func Known() Formats {
	files := map[Kind][]string{}
	manifests := map[Kind]string{}
	for k, m := range filesOf {
		for ext := range m {
			files[k] = append(files[k], ext)
		}
		slices.Sort(files[k])
		manifests[k] = k.ManifestPath()
	}
	return Formats{
		Kinds: Kinds, Manifests: manifests, Categories: categories, Permissions: Permissions, Limits: limits, Files: files,
		Ages: Ages, Engines: engines, Orientations: orientations, Hues: Hues, Schemes: Schemes,
		Fields: map[string]int{
			"path": maxPath, "folders": maxDepth, "id_min": minID, "id": maxID, "name": maxName, "about": maxAbout,
			"description": maxDescription, "news": maxNews, "tags": maxTags, "tag": maxTag, "screens": maxScreens,
			"network": maxHosts, "players": maxPlayers, "leaderboards": maxBoards, "line": maxLine,
			"icon_min": minIcon, "icon": maxIcon, "cover_min": minCover, "side": maxSide,
		},
		Theme: map[string][]string{"colors": themeColors, "chat": chatColors, "icons": iconSlots, "categories": designCategories},
	}
}
