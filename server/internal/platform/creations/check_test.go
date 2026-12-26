package creations

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"io"
	"maps"
	"slices"
	"strings"
	"testing"
)

// folder is a package in the memory of a test.
type folder map[string][]byte

func (f folder) files() []File {
	out := []File{}
	for name, b := range f {
		out = append(out, File{Path: name, Size: int64(len(b)), Open: func() (io.ReadCloser, error) { return io.NopCloser(bytes.NewReader(b)), nil }})
	}
	return out
}

func pngOf(w, h int) []byte {
	img := image.NewPaletted(image.Rect(0, 0, w, h), color.Palette{color.Black})
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		panic(err)
	}
	return b.Bytes()
}

func jpegOf(w, h int) []byte {
	var b bytes.Buffer
	if err := jpeg.Encode(&b, image.NewGray(image.Rect(0, 0, w, h)), nil); err != nil {
		panic(err)
	}
	return b.Bytes()
}

// webpOf is a head and nothing after it.
func webpOf(w, h int) []byte {
	b := []byte("RIFF\x00\x00\x00\x00WEBPVP8X\x0a\x00\x00\x00\x00\x00\x00\x00")
	w, h = w-1, h-1
	return append(b, byte(w), byte(w>>8), byte(w>>16), byte(h), byte(h>>8), byte(h>>16))
}

const gameJSON = `{
  "format": "zwo.game", "version": 1,
  "id": "ao.exemplo.corrida", "release": "1.0.0",
  "name": "Corrida de Luanda",
  "about": { "pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal." },
  "category": "racing",
  "icon": "icon.png",
  "entry": "index.html", "engine": "web", "orientation": "landscape",
  "cover": "cover.webp",
  "line": [[500, 800], [480, 500]],
  "players": { "min": 1, "max": 8 },
  "leaderboards": [{ "id": "best", "name": { "pt": "Melhor tempo", "en": "Best time" }, "order": "asc", "unit": "ms", "min": 10000, "max": 600000 }],
  "permissions": ["profile.basic", "rooms", "leaderboard", "storage", "share"],
  "network": [], "age_rating": "9+", "locales": ["pt", "en"]
}`

const modJSON = `{
  "format": "zwo.mod", "version": 1,
  "id": "ao.exemplo.abanar", "kind": "mod", "release": "1.0.0",
  "name": "Abanar",
  "about": { "pt": "Abana a conversa toda.", "en": "Shakes the whole chat." },
  "category": "messages",
  "icon": "icon.png",
  "script": { "entry": "main.js" },
  "resources": "resources/",
  "dependencies": [{ "module": "@zwosocial/mod/chat", "version": "1.0.0" }],
  "permissions": ["message.send", "chat.effects"],
  "network": [], "age_rating": "4+", "locales": ["pt", "en"], "bot": null
}`

const themeJSON = `{
  "format": "zwo.mod", "version": 1,
  "id": "ao.exemplo.poente", "kind": "theme", "release": "1.0.0",
  "name": "Poente",
  "about": { "pt": "As cores do fim da tarde.", "en": "The colours of the end of the day." },
  "category": "africa",
  "icon": "icon.png", "theme": "resources/theme.yo.json",
  "permissions": [], "network": [], "age_rating": "4+", "locales": ["pt", "en"]
}`

const designJSON = `{
  "format": "yo.design", "version": 1,
  "theme": {
    "id": "poente", "name": "Poente", "author": "exemplo", "description": "", "category": "nature",
    "downloads": 0, "likes": 0, "price": 0, "swatches": ["#5B3DF5", "rgba(1, 2, 3, 0.5)"],
    "tokens": { "light": { "text": "#111111", "background": "#ffffff" }, "dark": { "primary": "#fa0" } },
    "chat": { "dark": { "wallpaperImage": "resources/wall.webp", "bubbleMine": "#5B3DF5", "textMine": "#fff" } },
    "layout": { "bubbleRadius": 12, "density": "cozy", "showTails": true, "fontFamily": "lora" },
    "icons": { "send": "resources/send.png", "mic": "" },
    "customCss": ":root { --primary: #fa0; /* warm */ --bubble-radius: 12; --my-side: left; --show-tails: true; }"
  },
  "capabilities": { "semanticTokens": true }
}`

const filterManifest = `{
  "format": "zwo.mod", "version": 1,
  "id": "ao.exemplo.grao", "kind": "filter", "release": "1.0.0",
  "name": "Grão",
  "about": { "pt": "Como um filme antigo.", "en": "Like an old film." },
  "category": "retro",
  "icon": "icon.png", "filter": "filter.json",
  "permissions": [], "network": [], "age_rating": "4+", "locales": ["pt", "en"]
}`

const filterJSON = `{
  "format": "zwo.filter", "version": 1,
  "steps": [
    { "matrix": [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0] },
    { "lut": "lut.png" },
    { "shader": "grain.sksl", "images": { "paper": "paper.webp" }, "with": { "amount": "$strength", "tint": [1, 0.5, 0] } },
    { "picture": "frame.webp", "fit": "cover", "blend": "over" }
  ],
  "controls": [{ "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }],
  "thumbnail": "thumb.webp"
}`

var (
	icon  = pngOf(512, 512)
	cover = webpOf(1080, 2340)
)

// good is a package of a kind with nothing to say about, for a test to spoil.
func good(kind Kind) folder {
	switch kind {
	case Game:
		return folder{GameManifest: []byte(gameJSON), "icon.png": icon, "cover.webp": cover,
			"index.html":     []byte("<!doctype html><html><meta charset=utf-8><title>Corrida</title><script src=\"js/game.js\"></script></html>"),
			"js/game.js":     []byte("const at = 'https://github.com/x/y';\nfunction start() { return at; }\nstart();"),
			"art/car.png":    pngOf(64, 32),
			"data/level.pck": []byte("GDPC")}
	case Mod:
		return folder{ModManifest: []byte(modJSON), "icon.png": icon, "main.js": []byte("import { chat } from '@zwosocial/mod/chat';\nchat.commands.register('abanar', () => {});"),
			"resources/boom.mp3": []byte("ID3")}
	case Theme:
		return folder{ModManifest: []byte(themeJSON), "icon.png": icon, "resources/theme.yo.json": []byte(designJSON),
			"resources/wall.webp": webpOf(1080, 1920), "resources/send.png": pngOf(96, 96)}
	default:
		return folder{ModManifest: []byte(filterManifest), "icon.png": icon, "filter.json": []byte(filterJSON), "lut.png": pngOf(512, 512),
			"grain.sksl": []byte("uniform shader image;\nhalf4 main(float2 at) { return image.eval(at); }"), "paper.webp": webpOf(512, 512),
			"frame.webp": webpOf(1080, 1920), "thumb.webp": webpOf(256, 256)}
	}
}

func check(t *testing.T, kind Kind, f folder) Report {
	t.Helper()
	r, err := Check(kind, f.files(), Options{})
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func rules(list []Finding) string {
	var out []string
	for _, f := range list {
		out = append(out, fmt.Sprintf("%s %s %s:%d", f.Level, f.Rule, f.Path, f.Line))
	}
	return strings.Join(out, "\n")
}

func TestGoodPackagesPass(t *testing.T) {
	for _, kind := range Kinds {
		for _, said := range []Kind{kind, ""} {
			r := check(t, said, good(kind))
			if len(r.Findings) > 0 {
				t.Errorf("%s: %s", kind, rules(r.Findings))
			}
			if r.Kind != kind || r.Manifest == nil || r.Manifest.Kind != kind || !ValidHash(r.Hash) || len(r.Files) != len(good(kind)) {
				t.Errorf("%s: %+v", kind, r)
			}
		}
	}
	m := check(t, Game, good(Game)).Manifest
	if b, ok := m.Board("best"); !ok || !b.Better(100, 200) || b.Name.EN != "Best time" || m.Players.Max != 8 || len(m.Line) != 2 {
		t.Errorf("%+v", m)
	}
	if m := check(t, Mod, good(Mod)).Manifest; m.Script != "main.js" || m.Resources != "resources" || m.Dependencies[0].Module != "@zwosocial/mod/chat" {
		t.Errorf("%+v", m)
	}
}

// in changes a text inside a file of a package.
func in(name, old, with string) func(folder) {
	return func(f folder) {
		if !bytes.Contains(f[name], []byte(old)) {
			panic(name + " does not have " + old)
		}
		f[name] = bytes.Replace(bytes.Clone(f[name]), []byte(old), []byte(with), 1)
	}
}

// What an engine has a hundred times does not cover what somebody wrote once, in the same file.
func TestEvalBesideAnEngine(t *testing.T) {
	f := good(Game)
	f["js/game.js"] = []byte(strings.Repeat("eval_ret=eval(js_code);\n", 100) + "eval(level)")
	if got, want := rules(check(t, Game, f).Findings), "warning code.eval js/game.js:101\nhint engine.eval js/game.js:1"; got != want {
		t.Errorf("got\n%s\nwant\n%s", got, want)
	}
}

func put(name, text string) func(folder)          { return func(f folder) { f[name] = []byte(text) } }
func drop(name string) func(folder)               { return func(f folder) { delete(f, name) } }
func picture2(name string, b []byte) func(folder) { return func(f folder) { f[name] = b } }

type spoiled struct {
	what  string
	kind  Kind
	spoil func(folder)
	want  string // "level rule path:line"
}

var spoils = []spoiled{
	{"no manifest", Game, drop(GameManifest), "error manifest.missing :0"},
	{"two manifests", Game, put(ModManifest, modJSON), "error manifest.two :0"},
	{"not JSON", Game, in(GameManifest, `"version": 1,`, `"version": 1`), "error manifest.json zwo-game.json:3"},
	{"a field twice", Game, in(GameManifest, `"engine": "web"`, `"id": "ao.exemplo.outra"`), "error manifest.json zwo-game.json:8"},
	{"another format", Game, in(GameManifest, `"zwo.game"`, `"zwo.mod"`), "error manifest.format zwo-game.json:2"},
	{"a later version", Game, in(GameManifest, `"version": 1`, `"version": 2`), "error manifest.format zwo-game.json:2"},
	{"an id without dots", Game, in(GameManifest, `ao.exemplo.corrida`, `papagaio`), "error manifest.id zwo-game.json:3"},
	{"an id with capitals", Game, in(GameManifest, `ao.exemplo.corrida`, `ao.Exemplo.corrida`), "error manifest.id zwo-game.json:3"},
	{"an id of six parts", Game, in(GameManifest, `ao.exemplo.corrida`, `a.b.c.d.e.f`), "error manifest.id zwo-game.json:3"},
	{"an id that ends in a dash", Game, in(GameManifest, `ao.exemplo.corrida`, `ao.exemplo-`), "error manifest.id zwo-game.json:3"},
	{"an id of the team", Game, in(GameManifest, `ao.exemplo.corrida`, `com.zwosocial.corrida`), "error manifest.id zwo-game.json:3"},
	{"an id like the team's", Game, in(GameManifest, `ao.exemplo.corrida`, `com.zwo-oficial.corrida`), "error manifest.id zwo-game.json:3"},
	{"half a release", Game, in(GameManifest, `"1.0.0"`, `"1.0"`), "error manifest.release zwo-game.json:3"},
	{"a release with a zero before", Game, in(GameManifest, `"1.0.0"`, `"1.01.0"`), "error manifest.release zwo-game.json:3"},
	{"no name", Game, in(GameManifest, `"Corrida de Luanda"`, `"  "`), "error manifest.name zwo-game.json:4"},
	{"a very long name", Game, in(GameManifest, `Corrida de Luanda`, strings.Repeat("a", 41)), "error manifest.name zwo-game.json:4"},
	{"a name that is a number", Game, in(GameManifest, `"Corrida de Luanda"`, `12`), "error manifest.name zwo-game.json:4"},
	{"a name with a letter that turns it around", Game, in(GameManifest, `Corrida de Luanda`, "Corrida\u202e de Luanda"), "error manifest.letters zwo-game.json:4"},
	{"a name with a letter that does not show", Game, in(GameManifest, `Corrida de Luanda`, "Cor\u200brida"), "error manifest.letters zwo-game.json:4"},
	{"one language", Game, in(GameManifest, `, "en": "Be first to the Marginal."`, ``), "error manifest.about zwo-game.json:5"},
	{"a category of another kind", Game, in(GameManifest, `"racing"`, `"messages"`), "error manifest.category zwo-game.json:6"},
	{"an age nobody checks", Game, in(GameManifest, `"9+"`, `"18+"`), "error manifest.age_rating zwo-game.json:14"},
	{"an entry that is not there", Game, in(GameManifest, `"index.html"`, `"other.html"`), "error manifest.entry zwo-game.json:8"},
	{"an entry outside", Game, in(GameManifest, `"index.html"`, `"../index.html"`), "error manifest.entry zwo-game.json:8"},
	{"an entry that is a program", Game, in(GameManifest, `"index.html"`, `"js/game.js"`), "error manifest.entry zwo-game.json:8"},
	{"an unknown orientation", Game, in(GameManifest, `"landscape"`, `"sideways"`), "error manifest.orientation zwo-game.json:8"},
	{"an unknown engine", Game, in(GameManifest, `"web"`, `"Godot"`), "hint manifest.engine zwo-game.json:8"},
	{"nine seats", Game, in(GameManifest, `"max": 8`, `"max": 9`), "error manifest.players zwo-game.json:11"},
	{"fewer than the least", Game, in(GameManifest, `"min": 1, "max": 8`, `"min": 3, "max": 2`), "error manifest.players zwo-game.json:11"},
	{"a line outside", Game, in(GameManifest, `[480, 500]`, `[480, 1500]`), "error manifest.line zwo-game.json:10"},
	{"a line of one point", Game, in(GameManifest, `, [480, 500]`, ``), "error manifest.line zwo-game.json:10"},
	{"a board with nothing possible", Game, in(GameManifest, `"max": 600000`, `"max": 10000`), "error manifest.leaderboards zwo-game.json:12"},
	{"a board without a way", Game, in(GameManifest, `"asc"`, `"up"`), "error manifest.leaderboards zwo-game.json:12"},
	{"a mod with nothing to run", Mod, in(ModManifest, `"script": { "entry": "main.js" },`, ``), "error manifest.script zwo-mod.json:1"},
	{"a page of scripts", Game, in("index.html", `<title>`, strings.Repeat("<script>1</script>", 41)+`<title>`), "error code.inline index.html:1"},
	{"boards nobody asked for", Game, in(GameManifest, `"leaderboard", `, ``), "error manifest.leaderboards zwo-game.json:12"},
	{"a field with a letter wrong", Game, in(GameManifest, `"locales"`, `"locale"`), "hint manifest.unknown zwo-game.json:14"},

	{"reading chats", Mod, in(ModManifest, `"message.send"`, `"chat.read"`), "error permission.chat_read zwo-mod.json:11"},
	{"a permission of mods in a game", Game, in(GameManifest, `"rooms"`, `"message.send"`), "error permission.kind zwo-game.json:13"},
	{"a permission that does not exist", Game, in(GameManifest, `"rooms"`, `"contacts"`), "error permission.unknown zwo-game.json:13"},
	{"a permission in a theme", Theme, in(ModManifest, `"permissions": []`, `"permissions": ["storage"]`), "error permission.kind zwo-mod.json:8"},
	{"sites without the permission", Game, in(GameManifest, `"network": []`, `"network": ["api.exemplo.ao"]`), "error network.permission zwo-game.json:14"},
	{"the permission without sites", Mod, in(ModManifest, `"message.send"`, `"network"`), "error network.empty zwo-mod.json:12"},

	{"no icon", Game, drop("icon.png"), "error picture.icon zwo-game.json:7"},
	{"an icon that is not square", Game, picture2("icon.png", pngOf(512, 256)), "error picture.icon icon.png:0"},
	{"a small icon", Mod, picture2("icon.png", pngOf(128, 128)), "error picture.icon icon.png:0"},
	{"a huge icon", Mod, picture2("icon.png", pngOf(2048, 2048)), "error picture.icon icon.png:0"},
	{"a program called icon", Game, put("icon.png", "<script>alert(1)</script>"), "error picture.kind icon.png:0"},
	{"an icon in JPEG", Game, picture2("icon.png", jpegOf(512, 512)), "error picture.icon icon.png:0"},
	{"no cover", Game, drop("cover.webp"), "error picture.cover zwo-game.json:9"},
	{"a wide cover", Game, picture2("cover.webp", webpOf(1920, 1080)), "error picture.cover cover.webp:0"},
	{"a small cover", Game, picture2("cover.webp", webpOf(270, 585)), "error picture.cover cover.webp:0"},
	{"a cover for some themes", Game, func(f folder) {
		in(GameManifest, `cover.webp`, `cover-{hue}-{scheme}.webp`)(f)
		f["cover-0-light.webp"] = cover
	}, "error picture.cover zwo-game.json:9"},
	{"a cover with one mark", Game, in(GameManifest, `cover.webp`, `cover-{hue}.webp`), "error manifest.cover zwo-game.json:9"},
	{"a picture for a cinema", Mod, picture2("resources/wall.png", pngOf(5000, 10)), "error picture.size resources/wall.png:0"},
	{"a picture that says another kind", Mod, picture2("resources/wall.png", jpegOf(10, 10)), "warning picture.kind resources/wall.png:0"},

	{"a name with a space", Game, put("my game.js", ""), "error path.shape my game.js:0"},
	{"a name with an accent", Game, put("canção.js", ""), "error path.shape canção.js:0"},
	{"a hidden file", Game, put(".env", "SECRET=1"), "error path.shape .env:0"},
	{"a way out", Game, put("../../etc/passwd.txt", ""), "error path.shape ../../etc/passwd.txt:0"},
	{"ten folders", Game, put("a/b/c/d/e/f/g/h/i/j.js", ""), "error path.shape a/b/c/d/e/f/g/h/i/j.js:0"},
	{"names that differ in capitals", Game, put("js/Game.js", "start()"), "error path.case js/game.js:0"},
	{"a program for a computer", Game, put("run.exe", "MZ"), "error file.kind run.exe:0"},
	{"a file of no kind", Game, put("LICENSE", "MIT"), "error file.kind LICENSE:0"},
	{"a page in a mod", Mod, put("page.html", "<p>"), "error file.kind page.html:0"},
	{"code in a theme", Theme, put("main.js", "1"), "error file.kind main.js:0"},
	{"a second program in a mod", Mod, put("more.js", "1"), "error file.kind more.js:0"},
	{"the source of a mod", Mod, put("main.tsx", "1"), "error file.kind main.tsx:0"},
	{"a program in another alphabet", Game, put("js/game.js", "\xff\xfe\x01\x00"), "error file.text js/game.js:1"},

	{"eval in a game", Game, put("js/game.js", "1;\n\neval('1')"), "warning code.eval js/game.js:3"},
	{"scenes as text in Phaser", Game, put("js/game.js", "\nvar i=eval;this.loader.sceneManager.add(this.key,i(r))"), "hint engine.eval js/game.js:2"},
	{"the same before it is made small", Game, put("js/game.js", "var eval2 = eval;\n\n        this.loader.sceneManager.add(this.key, eval2(code));"), "hint engine.eval js/game.js:1"},
	{"the bridge of Godot", Game, put("js/game.js", "if(g){const global_eval=eval;eval_ret=global_eval(js_code)}else{eval_ret=eval(js_code)}"), "hint engine.eval js/game.js:1"},
	{"the scripts of Unity", Game, put("js/game.js", "function _emscripten_run_script(ptr){eval(UTF8ToString(ptr))}"), "hint engine.eval js/game.js:1"},
	{"an old browser asked for its globalThis", Game, put("js/game.js", `g=(function(){try{return this||new Function("return this")()}catch(e){}})()`), "hint engine.eval js/game.js:1"},
	{"what looks like an engine and is not", Game, put("js/game.js", "var i=eval;i(this.loader.sceneManager.add(this.key))"), "warning code.eval js/game.js:1"},
	{"new Function in a game", Game, put("js/game.js", "new Function('return this.x')()"), "warning code.eval js/game.js:1"},
	{"eval in a mod", Mod, put("main.js", "1;\neval('1')"), "error code.eval main.js:2"},
	{"the eval of an engine in a mod", Mod, put("main.js", "eval_ret=eval(js_code)"), "error code.eval main.js:1"},
	{"another name for eval", Mod, put("main.js", "const e = eval; e('1')"), "error code.eval main.js:1"},
	{"eval of the window", Mod, put("main.js", "globalThis.eval('1')"), "error code.eval main.js:1"},
	{"eval in a hole of a text", Mod, put("main.js", "`a ${eval('1')} b`"), "error code.eval main.js:1"},
	{"new Function", Mod, put("main.js", "new Function('return 1')()"), "error code.eval main.js:1"},
	{"Function without new", Mod, put("main.js", "var g = Function('return this')()"), "error code.eval main.js:1"},
	{"a clock that runs a text", Mod, put("main.js", "setTimeout('go()', 1)"), "error code.eval main.js:1"},
	{"import() in a mod", Mod, put("main.js", "import('./more.js')"), "error code.import main.js:1"},
	{"a program from far", Game, in("index.html", `src="js/game.js"`, `src="https://cdn.jsdelivr.net/npm/three"`), "error code.remote index.html:1"},
	{"a program from far, without https", Game, in("index.html", `src="js/game.js"`, `src=//cdn.jsdelivr.net/npm/three`), "error code.remote index.html:1"},
	{"an import from far", Game, put("js/game.js", "import * as T from 'https://esm.sh/three';"), "error code.remote js/game.js:1"},
	{"an import from far, by a call", Game, put("js/game.js", "await import(`https://esm.sh/three`);"), "error code.remote js/game.js:1"},
	{"letters from far", Game, in("index.html", `<title>`, `<link rel="stylesheet" href="https://fonts.googleapis.com/css2"><title>`), "warning code.remote index.html:1"},
	{"a word to a site before it is needed", Game, in("index.html", `<title>`, `<link rel=preconnect href=https://fonts.gstatic.com><title>`), "error code.remote index.html:1"},
	{"a style from far", Game, put("a.css", "a{}\n@import url(https://exemplo.ao/a.css);"), "warning code.remote a.css:2"},
	{"a call to a site nobody named", Game, put("js/game.js", "fetch('https://api.exemplo.ao/x')"), "warning code.host js/game.js:1"},
	{"a site that is only known", Game, put("js/game.js", "const base = 'https://api.exemplo.ao/x'"), "hint code.host js/game.js:1"},
	{"a tracker by its address", Game, put("js/game.js", "load('https://www.google-analytics.com/analytics.js')"), "error code.tracker js/game.js:1"},
	{"a tracker with its slashes hidden", Game, put("js/game.js", `load("https:\/\/www.googletagmanager.com\/gtag\/js")`), "error code.tracker js/game.js:1"},
	{"a tracker in a page", Game, in("index.html", `src="js/game.js"`, `src="https://www.googletagmanager.com/gtag/js"`), "error code.tracker index.html:1"},
	{"a tracker by its package", Mod, put("main.js", "require('@sentry/browser')"), "error code.tracker main.js:1"},
	{"a window in a page", Game, in("index.html", `<title>`, `<iframe srcdoc="x"></iframe><title>`), "error code.frame index.html:1"},
	{"a window in capitals", Game, in("index.html", `<title>`, `<IFRAME src=x></IFRAME><title>`), "error code.frame index.html:1"},
	{"a window made by a program", Game, put("js/game.js", "document.createElement('iframe')"), "warning code.frame js/game.js:1"},
	{"a page that leaves", Game, in("index.html", `<title>`, `<meta http-equiv=refresh content="0; url=game/index.html"><title>`), "error code.leave index.html:1"},
	{"a handler in a page", Game, in("index.html", `<title>`, `<body onload="go()"><title>`), "hint code.inline index.html:1"},
	{"WebRTC", Game, put("js/game.js", "new RTCPeerConnection()"), "hint code.webrtc js/game.js:1"},
	{"a drawer that is not there", Game, put("js/game.js", "localStorage.setItem('a', 1)"), "hint code.storage js/game.js:1"},
	{"a page that is not there", Mod, put("main.js", "document.title"), "hint code.browser main.js:1"},
	{"a mod that hides", Mod, put("main.js", strings.Repeat("var _0x3fa2=_0x11bc;", 30)), "warning code.hidden main.js:1"},
	{"PixiJS as it comes", Game, put("js/game.js", "throw Error('please use pixi.js/unsafe-eval module')"), "hint engine.pixi js/game.js:1"},
	{"Godot with threads", Game, in("index.html", `<title>`, "<script>const GODOT_THREADS_ENABLED = true;</script><title>"), "error engine.threads index.html:1"},

	{"a private key", Game, put("data/key.txt", "x\n-----BEGIN PRIVATE KEY-----\n"+strings.Repeat("QUJD", 20)), "error secret.key data/key.txt:2"},
	{"a private key on one line", Game, put("js/game.js", `const k = "-----BEGIN RSA PRIVATE KEY-----\n`+strings.Repeat("QUJD", 20)+`"`), "error secret.key js/game.js:1"},
	{"a token of GitHub", Mod, put("main.js", "const t='ghp_"+strings.Repeat("a", 36)+"'"), "error secret.key main.js:1"},
	{"a token of a bot of Zwo", Mod, put("main.js", "const t='zsb_"+strings.Repeat("a", 43)+"'"), "error secret.key main.js:1"},
	{"a key inside the bundle of an engine", Game, put("data/level.pck", "GDPC\x00\x00AKIA"+strings.Repeat("A", 16)+"\x00"), "error secret.key data/level.pck:0"},

	{"a name of a brand", Game, in(GameManifest, `Corrida de Luanda`, `WhatsApp Plus`), "warning words.brand zwo-game.json:4"},
	{"a name of a brand with numbers", Game, in(GameManifest, `Corrida de Luanda`, `Wh4ts4pp`), "warning words.brand zwo-game.json:4"},
	{"a name of a brand all together", Game, in(GameManifest, `Corrida de Luanda`, `MeuWhatsAppPro`), "warning words.brand zwo-game.json:4"},
	{"a name with authority", Mod, in(ModManifest, `Abanar`, `Zwo Oficial`), "warning words.official zwo-mod.json:4"},
	{"a promise of money", Game, in(GameManifest, `Chega primeiro`, `Ganha dinheiro`), "warning words.money zwo-game.json:5"},
	{"two alphabets", Game, in(GameManifest, `Corrida`, "\u0421orrida"), "warning words.letters zwo-game.json:4"},

	{"a colour that is not one", Theme, in("resources/theme.yo.json", `"#111111"`, `"url(x)"`), "error theme.shape resources/theme.yo.json:6"},
	{"a colour nobody knows", Theme, in("resources/theme.yo.json", `"text"`, `"texto"`), "error theme.shape resources/theme.yo.json:6"},
	{"a picture outside the package", Theme, in("resources/theme.yo.json", `resources/wall.webp`, `file:///sdcard/wall.webp`), "error theme.shape resources/theme.yo.json:7"},
	{"a picture that is not there", Theme, drop("resources/wall.webp"), "error theme.shape resources/theme.yo.json:7"},
	{"a corner too round", Theme, in("resources/theme.yo.json", `"bubbleRadius": 12`, `"bubbleRadius": 99`), "error theme.shape resources/theme.yo.json:8"},
	{"a shape nobody knows", Theme, in("resources/theme.yo.json", `"density"`, `"densidade"`), "error theme.shape resources/theme.yo.json:8"},
	{"a shape that nothing draws", Theme, in("resources/theme.yo.json", `"showTails": true,`, `"enterSends": true, "inputRadius": 9,`), "hint theme.gone resources/theme.yo.json:8"},
	{"a style sheet from before", Theme, in("resources/theme.yo.json", `--my-side: left;`, `--my-side: left; --wallpaper-pattern: true;`), ""},
	{"words that cannot be read", Theme, in("resources/theme.yo.json", `"#111111"`, `"#eeeeee"`), "warning theme.contrast resources/theme.yo.json:0"},
	{"CSS that goes out", Theme, in("resources/theme.yo.json", `--primary: #fa0;`, `background: url(https://x.ao);`), "error theme.shape resources/theme.yo.json:10"},
	{"a theme with code", Theme, func(f folder) {
		in(ModManifest, `"theme":`, `"script": { "entry": "main.js" }, "theme":`)(f)
	}, "error manifest.script zwo-mod.json:7"},

	{"a matrix with a number missing", Filter, in("filter.json", `[1,0,0,0,0, `, `[1,0,0,0, `), "error filter.shape filter.json:4"},
	{"a step of two things", Filter, in("filter.json", `"lut": "lut.png"`, `"lut": "lut.png", "picture": "frame.webp"`), "error filter.shape filter.json:5"},
	{"a table of the wrong size", Filter, picture2("lut.png", pngOf(300, 300)), "error filter.shape filter.json:5"},
	{"a shader that is not there", Filter, drop("grain.sksl"), "error filter.shape filter.json:6"},
	{"a control nobody has", Filter, in("filter.json", `$strength`, `$force`), "error filter.shape filter.json:6"},
	{"a way of mixing nobody knows", Filter, in("filter.json", `"blend": "over"`, `"blend": "burn"`), "error filter.shape filter.json:7"},
	{"a control that begins outside", Filter, in("filter.json", `"start": 0.8`, `"start": 8`), "error filter.shape filter.json:9"},
	{"a matrix that is given a tint", Filter, in("filter.json", `0,0,0,1,0] }`, `0,0,0,1,0], "with": { "tint": 1 } }`), "error filter.shape filter.json:4"},
	{"a table with colours for how much", Filter, in("filter.json", `"lut": "lut.png"`, `"lut": "lut.png", "with": { "amount": [1, 0, 0] }`), "error filter.shape filter.json:5"},
	{"a strip that is wider than a picture may be", Filter, picture2("lut.png", pngOf(4096, 64)), "error filter.shape filter.json:5"},
	{"a value named as the picture itself", Filter, in("filter.json", `"amount": "$strength"`, `"image": 1`), "error filter.shape filter.json:6"},
	{"a value with two underlines", Filter, in("filter.json", `"amount": "$strength"`, `"a__b": 1`), "error filter.shape filter.json:6"},
	{"light that is neither yes nor no", Filter, in("filter.json", `"shader": "grain.sksl",`, `"shader": "grain.sksl", "linear": "yes",`), "error filter.shape filter.json:6"},
	{"more steps than a phone runs", Filter, in("filter.json", `{ "lut": "lut.png" },`, strings.Repeat(`{ "lut": "lut.png" }, `, 6)), "error filter.shape filter.json:3"},
	{"a shader that weighs too much", Filter, put("grain.sksl", "uniform shader image;\nhalf4 main(float2 at) { return image.eval(at); }\n"+strings.Repeat("// more\n", 2100)), "error filter.shader grain.sksl:0"},
	{"a shader of another language", Filter, put("grain.sksl", "#version 300 es\nvoid main() {}"), "error filter.shader grain.sksl:1"},
	{"a module that is still experimental", Mod, in(ModManifest, `"version": "1.0.0" }]`, `"version": "0.3.0" }]`), "warning module.experimental zwo-mod.json:10"},
	{"a filter that is said to be a theme", Filter, in(ModManifest, `"kind": "filter"`, `"kind": "theme"`), "error manifest.filter zwo-mod.json:7"},
}

// How much of a step there is, light as it is, and a strip of colours are what a filter may ask for.
func TestFilterAsksForAllItMay(t *testing.T) {
	f := good(Filter)
	in("filter.json", `0,0,0,1,0] }`, `0,0,0,1,0], "with": { "amount": "$strength" } }`)(f)
	in("filter.json", `{ "lut": "lut.png" }`, `{ "lut": "lut.png", "with": { "amount": 0.5 } }`)(f)
	in("filter.json", `"shader": "grain.sksl",`, `"shader": "grain.sksl", "linear": true,`)(f)
	in("filter.json", `"blend": "over"`, `"blend": "over", "with": { "amount": 0.3 }`)(f)
	f["lut.png"] = pngOf(1024, 32)
	r := check(t, Filter, f)
	if len(r.Findings) != 0 {
		t.Fatalf("findings: %+v", r.Findings)
	}
	if r.Manifest.Cover != "thumb.webp" {
		t.Fatalf("shown by %q", r.Manifest.Cover)
	}
	in("filter.json", `,
  "thumbnail": "thumb.webp"`, ``)(f)
	in(ModManifest, `"icon": "icon.png",`, `"icon": "icon.png", "screens": ["frame.webp"],`)(f)
	if r := check(t, Filter, f); r.Manifest.Cover != "frame.webp" {
		t.Fatalf("shown by %q", r.Manifest.Cover)
	}
}

func TestSpoiledPackages(t *testing.T) {
	seen := map[string]bool{}
	for _, s := range spoils {
		f := good(s.kind)
		s.spoil(f)
		r := check(t, "", f)
		if got := rules(r.Findings); !slices.Contains(strings.Split(got, "\n"), s.want) {
			t.Errorf("%s: want %q, got\n%s", s.what, s.want, got)
		}
		for _, f := range r.Findings {
			seen[f.Rule] = true
			for _, s := range []string{f.Message.PT, f.Message.EN, f.Fix.PT, f.Fix.EN} {
				if strings.TrimSpace(s) == "" || strings.ContainsAny(s, "!") && !strings.Contains(s, "<!") || strings.Contains(s, "%!") {
					t.Errorf("%s says %q", f.Rule, s)
				}
			}
		}
	}
	if len(seen) < 45 {
		t.Errorf("only %d rules were seen", len(seen))
	}
}

// What an engine or a library writes all the time is not an accusation.
func TestHarmlessCode(t *testing.T) {
	for name, src := range map[string]string{
		"a method of its own":        "class P { eval(node) { return node } run(n) { return this.eval(n) } }",
		"a method in one line":       "var P={eval(t){return t}};P.eval(1)",
		"a word in a text":           "say('use eval(x) here'); // eval(x)\n/* new Function('x') */",
		"a name of something else":   "const evaluate = 1, medieval = 2; o.eval = 3; ({ eval: 1 })",
		"whether it is a function":   "x instanceof Function || Function.prototype.bind.call(x)",
		"a pattern with a quote":     `if (a) /["'` + "`" + `]/.test(b); const c = 1 / 2; say("eval(1)")`,
		"a pattern after a word":     `const f = s => { return /eval(["'])/.test(s) }`,
		"a text over two lines":      "const s = `line\n eval(1) ${1 + `inner eval(2)`} end`; go()",
		"a clock":                    "setTimeout(() => go(), 10); setTimeout(go, 1)",
		"addresses of documents":     "throw Error('see https://threejs.org/docs and http://www.w3.org/2000/svg')",
		"an address in a comment":    "/* https://some.site.of.nobody/x */ go()",
		"a path that looks like one": "load('//')",
	} {
		for _, kind := range []Kind{Game, Mod} {
			f := good(kind)
			file := map[Kind]string{Game: "js/game.js", Mod: "main.js"}[kind]
			f[file] = []byte(src)
			if r := check(t, "", f); len(r.Findings) > 0 {
				t.Errorf("%s, in a %s:\n%s", name, kind, rules(r.Findings))
			}
		}
	}
	// What the manifest names may be spoken to.
	f := good(Game)
	in(GameManifest, `"network": []`, `"network": ["api.exemplo.ao"]`)(f)
	in(GameManifest, `"storage",`, `"storage", "network",`)(f)
	f["js/game.js"] = []byte("fetch('https://api.exemplo.ao/x'); new WebSocket('wss://api.exemplo.ao')")
	if r := check(t, "", f); len(r.Findings) > 0 {
		t.Error(rules(r.Findings))
	}
	// Our own SDK keeps things in the browser only on a page by itself.
	f = good(Game)
	f["js/game.js"] = []byte("/*! @zwosocial/games 1.0.0 MIT */\nlocalStorage.setItem('zwo', x)")
	if r := check(t, "", f); len(r.Findings) > 0 {
		t.Error(rules(r.Findings))
	}
}

func TestHosts(t *testing.T) {
	for _, ok := range []string{"api.exemplo.ao", "EXEMPLO.ao", "a-b.exemplo.co.ao", "xn--bcher-kva.example.com"} {
		if h, why := CheckHost(ok); why != nil || h != strings.ToLower(ok) {
			t.Errorf("%s: %q %v", ok, h, why)
		}
	}
	for _, bad := range []string{
		"", "https://exemplo.ao", "exemplo.ao/x", "*.exemplo.ao", "exemplo.ao:8080", "localhost", "exemplo", "192.168.1.1", "[::1]", "::1", "0x7f.1", "127.1",
		"router.local", "nas.lan", "casa.home.arpa", "192-168-1-1.sslip.io", "10.0.0.1.nip.io", "zwosocial.com", "api.zwosocial.com",
		"exemplo.ao; script-src *", "exemplo.ao 'unsafe-inline'", "exemplo.ao\nx", "a..ao", "-a.ao", "a_b.ao", "exemplo.ao.", "google-analytics.com", "www.google-analytics.com", "a@b.ao",
	} {
		if h, why := CheckHost(bad); why == nil || h != "" || why.PT == "" || why.EN == "" {
			t.Errorf("%q was let in as %q", bad, h)
		}
	}
}

// The server knows names of its own that are not in this package.
func TestOwnHosts(t *testing.T) {
	f := good(Game)
	in(GameManifest, `"network": []`, `"network": ["api.nossa.ao"]`)(f)
	in(GameManifest, `"storage",`, `"storage", "network",`)(f)
	r, err := Check("", f.files(), Options{Hosts: []string{"nossa.ao"}})
	if err != nil || !HasErrors(r.Findings) || r.Findings[0].Rule != "network.host" {
		t.Errorf("%v %s", err, rules(r.Findings))
	}
}

func TestTeamIDs(t *testing.T) {
	f := good(Mod)
	in(ModManifest, `ao.exemplo.abanar`, `com.zwosocial.abanar`)(f)
	if r, _ := Check("", f.files(), Options{Team: true}); len(r.Findings) > 0 || r.Manifest.ID != "com.zwosocial.abanar" {
		t.Error(rules(r.Findings))
	}
}

// What is experimental goes to testers, who said yes to that, and not to everybody.
func TestExperimentalModules(t *testing.T) {
	f := good(Mod)
	in(ModManifest, `{ "module": "@zwosocial/mod/chat", "version": "1.0.0" }`, `{ "module": "@zwosocial/mod/chat", "version": "1.0.0" },
    { "module": "@zwosocial/mod/canvas", "version": "0.3.0" }`)(f)
	for _, c := range []struct {
		o    Options
		want string
	}{{Options{}, "warning module.experimental zwo-mod.json:11"}, {Options{Public: true}, "error module.experimental zwo-mod.json:11"}} {
		r, err := Check("", f.files(), c.o)
		if got := rules(r.Findings); err != nil || got != c.want || len(r.Manifest.Dependencies) != 2 {
			t.Fatalf("%+v: want %q, got %q, %v", c.o, c.want, got, err)
		}
		for _, s := range []string{r.Findings[0].Message.PT, r.Findings[0].Message.EN} {
			if !strings.Contains(s, "@zwosocial/mod/canvas") || !strings.Contains(s, "0.3.0") {
				t.Errorf("it does not say which one: %s", s)
			}
		}
	}
	// From its first version on it is like any other, and 0.0.1 is before it as much as 0.9999.0 is.
	for version, n := range map[string]int{"1.0.0": 0, "2.3.4": 0, "0.0.1": 1, "0.9999.9999": 1, "0.0.0": 1} {
		f := good(Mod)
		in(ModManifest, `"version": "1.0.0" }]`, `"version": "`+version+`" }]`)(f)
		if r, _ := Check("", f.files(), Options{Public: true}); len(r.Findings) != n {
			t.Errorf("%s: %s", version, rules(r.Findings))
		}
	}
}

func TestLimits(t *testing.T) {
	never := func() (io.ReadCloser, error) { return nil, errors.New("read a file of a package that is too big") }
	with := func(kind Kind, more ...File) Report {
		t.Helper()
		files := append(good(kind).files(), more...)
		r, err := Check("", files, Options{})
		if err != nil {
			t.Fatal(err)
		}
		return r
	}
	many := []File{}
	for i := range 201 {
		many = append(many, File{Path: fmt.Sprintf("node_modules/%d.json", i), Size: 1, Open: never})
	}
	for _, c := range []struct {
		r    Report
		want string
	}{
		{with(Mod, many...), "size.files"},
		{with(Mod, File{Path: "a.mp3", Size: 5<<20 + 1, Open: never}), "size.one"},
		{with(Mod, File{Path: "a.mp3", Size: 5 << 20, Open: never}, File{Path: "b.mp3", Size: 5 << 20, Open: never}, File{Path: "c.mp3", Size: 5 << 20, Open: never}), "size.all"},
		{with(Game, File{Path: "a.pck", Size: 80<<20 + 1, Open: never}), "size.one"},
	} {
		if !slices.ContainsFunc(c.r.Findings, func(f Finding) bool { return f.Rule == c.want && f.Level == Error }) || c.r.Hash != "" {
			t.Errorf("want %s, got %s", c.want, rules(c.r.Findings))
		}
	}
	if f := with(Mod, many...).Findings; !strings.Contains(f[0].Message.EN, "node_modules") {
		t.Error(f[0].Message.EN)
	}
	f := good(Mod)
	f["main.js"] = bytes.Repeat([]byte("go();\n"), 200_000)
	if r := check(t, "", f); !strings.Contains(rules(r.Findings), "error size.script main.js") {
		t.Error(rules(r.Findings))
	}
}

// A thousand times the same thing is not a thousand lines.
func TestFindingsDoNotFlood(t *testing.T) {
	f := good(Game)
	f["js/game.js"] = []byte(strings.Repeat("eval('1');\n", 1000))
	r := check(t, "", f)
	if len(r.Findings) != perFile || !strings.Contains(r.Findings[2].Message.EN, "997 more") {
		t.Errorf("%d findings, %q", len(r.Findings), r.Findings[len(r.Findings)-1].Message.EN)
	}
	f = good(Game)
	for i := range 500 {
		f[fmt.Sprintf("bad/%d.exe", i)] = nil
	}
	if r := check(t, "", f); len(r.Findings) > perReport {
		t.Errorf("%d findings", len(r.Findings))
	}
}

func TestReadingLess(t *testing.T) {
	read := []string{}
	files := good(Game).files()
	for i, f := range files {
		open := f.Open
		files[i].Open = func() (io.ReadCloser, error) { read = append(read, f.Path); return open() }
	}
	r, err := Check(Game, files, Options{})
	if err != nil {
		t.Fatal(err)
	}
	// With the hashes known, what nobody looks inside of is not opened again.
	big := File{Path: "a.wasm", Size: 70 << 20, SHA256: strings.Repeat("a", 64), Open: func() (io.ReadCloser, error) { return nil, errors.New("opened") }}
	for i := range files {
		files[i].SHA256 = r.Files[slices.IndexFunc(r.Files, func(e Entry) bool { return e.Path == files[i].Path })].SHA256
	}
	again, err := Check(Game, append(files, big), Options{})
	if err != nil {
		t.Fatal(err)
	}
	if again.Hash == r.Hash || !maps.Equal(hashes(again.Files[1:]), hashes(r.Files)) {
		t.Error("the hashes that were given are not the ones that came out")
	}
	for i, f := range files {
		other := slices.Clone(files)
		other[i].Size++
		other[i].SHA256 = ""
		if _, err := Check(Game, other, Options{}); !errors.Is(err, ErrChanged) {
			t.Errorf("%s changed while it was read: %v", f.Path, err)
		}
	}
}

func hashes(list []Entry) map[string]string {
	out := map[string]string{}
	for _, e := range list {
		out[e.Path] = e.SHA256
	}
	return out
}

func TestKnownFormats(t *testing.T) {
	b, err := json.Marshal(Known())
	if err != nil {
		t.Fatal(err)
	}
	var out struct {
		Limits      map[string]Limits
		Files       map[string][]string
		Permissions []struct{ Name string }
	}
	if err := json.Unmarshal(b, &out); err != nil || out.Limits["game"].All != 120<<20 || !slices.Contains(out.Files["filter"], ".sksl") || len(out.Permissions) != len(Permissions) {
		t.Errorf("%v %+v", err, out)
	}
	for _, p := range Permissions {
		if p.Means.PT == "" || p.Means.EN == "" || len(p.Kinds) == 0 {
			t.Errorf("%s is not told", p.Name)
		}
	}
}

// Half a megabyte in the package, and half a gigabyte open on a phone.
func TestFilterPicturesTogether(t *testing.T) {
	says := func(side, pictures int) []Finding {
		f := good(Filter)
		var steps []string
		for i := range pictures {
			name := fmt.Sprintf("p%d.webp", i)
			f[name] = webpOf(side, side)
			steps = append(steps, fmt.Sprintf(`{ "picture": %q }`, name))
		}
		f["filter.json"] = []byte(`{ "format": "zwo.filter", "version": 1, "steps": [` + strings.Join(steps, ",") + `] }`)
		var out []Finding
		r, err := Check(Filter, f.files(), Options{})
		if err != nil {
			t.Fatal(err)
		}
		for _, it := range r.Findings {
			if it.Rule == "filter.picture" {
				out = append(out, it)
			}
		}
		return out
	}
	if got := says(2048, 3); len(got) != 0 {
		t.Errorf("twelve million points: %v", got)
	}
	got := says(2048, 4)
	if len(got) != 1 || got[0].Level != Error || got[0].Message.EN != "The pictures of the filter have 16.8 million points, and the most is 16." {
		t.Errorf("seventeen million points: %+v", got)
	}
}
