package creations

import (
	"bytes"
	"fmt"
	"regexp"
	"slices"
	"strings"
)

// frames is what makes a window inside a page, or hides one from the script
// that watches over it. One written in the page itself is there before that
// script has anything to look at (webgames/closed/guard.js).
var frames = regexp.MustCompile(`(?i)<(iframe|frame|frameset|object|embed|fencedframe|portal)\b|srcdoc|shadowroot`)

// FrameIn is the first of those in a page, or nil.
func FrameIn(html []byte) []byte { return frames.Find(html) }

// sdkMark is in every program that uses @zwosocial/games (sdk/games/build.mjs).
// On a page by itself, with no app to ask, that keeps things in localStorage: it
// is not something the game does wrong.
var sdkMark = []byte("@zwosocial/games")

// look reads one file of text for what should not be there. A program can always
// be written so that nobody finds what it does: what holds it is where it runs,
// and who reviews it. This finds what people leave behind without knowing, or
// without thinking.
func (c *checker) look(path string, kind fileKind, src []byte) {
	if bytes.HasPrefix(src, []byte{0xff, 0xfe}) || bytes.HasPrefix(src, []byte{0xfe, 0xff}) {
		c.add(Error, "file.text", path, 1, Text{"Este ficheiro está em UTF-16, e não se consegue ver o que faz.", "This file is in UTF-16, and what it does cannot be looked at."},
			Text{"Grave-o como UTF-8.", "Save it as UTF-8."})
		return
	}
	c.secrets(path, src)
	if kind == packed {
		return
	}
	c.trackers(path, src)
	switch kind {
	case script:
		c.script(path, src, 0)
	case page:
		c.page(path, src)
	case style:
		c.style(path, src, 0)
	}
}

func (c *checker) add(level Level, rule, path string, line int, message, fix Text) {
	c.notes.add(level, rule, path, line, message, fix)
}

// addresses finds the hosts that a text writes down, with where the address begins.
func addresses(src []byte, visit func(at int, host string)) {
	for _, slashes := range [][]byte{[]byte("//"), []byte(`\/\/`)} {
		for at := 0; ; {
			i := bytes.Index(src[at:], slashes)
			if i < 0 {
				break
			}
			i += at
			from := i + len(slashes)
			at = from
			begin := i
			if i > 0 && src[i-1] == ':' {
				begin = i - 1
				for begin > 0 && i-begin < 8 && isWord(src[begin-1]) {
					begin--
				}
				switch strings.ToLower(string(src[begin : i-1])) {
				case "http", "https", "ws", "wss":
				default:
					continue
				}
			} else if i == 0 || !strings.ContainsRune("\"'`(=", rune(src[i-1])) {
				continue
			}
			to := from
			for to < len(src) && (isWord(src[to]) && src[to] < 0x80 && src[to] != '_' && src[to] != '$' || src[to] == '.' || src[to] == '-') {
				to++
			}
			host := strings.Trim(strings.ToLower(string(src[from:to])), ".")
			if strings.Contains(host, ".") && len(host) < 254 {
				visit(begin, host)
			}
		}
	}
}

func (c *checker) trackers(path string, src []byte) {
	addresses(src, func(at int, host string) {
		if name := tracker(host); name != "" {
			c.tracker(path, lineAt(src, int64(at)), name)
		}
	})
}

func (c *checker) tracker(path string, line int, name string) {
	c.add(Error, "code.tracker", path, line,
		Text{fmt.Sprintf("Aqui está o %s, que mede pessoas ou mostra anúncios.", name), fmt.Sprintf("Here is %s, which measures people or shows ads.", name)},
		Text{"Tire-o do seu projeto. No Zwo ninguém é medido por quem cria, nem sem nome.", "Take it out of your project. In Zwo nobody is measured by who creates, not even without a name."})
}

// lines says on which line a place is. It goes through a file once, however many
// times it is asked, as long as the places come in order.
func lines(src []byte, before int) func(at int) int {
	seen, line := 0, before+1
	return func(at int) int {
		if at < seen {
			return before + lineAt(src, int64(at))
		}
		line += bytes.Count(src[seen:at], []byte{'\n'})
		seen = at
		return line
	}
}

// script looks at a program, or at a piece of one that comes after some lines of a page.
func (c *checker) script(path string, src []byte, before int) {
	line := lines(src, before)
	said := map[string]bool{}
	once := func(level Level, rule string, at int, message, fix Text) {
		if !said[rule] {
			said[rule] = true
			c.add(level, rule, path, line(at), message, fix)
		}
	}
	see := func(what stretch, from, to int) {
		switch what {
		case code:
			c.words(src, from, to, line, path, once)
		case literal:
			c.literal(src, from, to, line, path, once)
		}
	}
	if !lexJS(src, see) {
		// It could not be told what is code: all of it counts as such.
		c.words(src, 0, len(src), lines(src, before), path, once)
	}
	if c.kind == Mod {
		c.unreadable(path, src, before)
	}
}

type noter func(level Level, rule string, at int, message, fix Text)

// tail is the end of the code before a place, without spaces.
func tail(src []byte, at, most int) []byte {
	return bytes.TrimRight(src[max(0, at-most):at], " \t\r\n")
}

func nextByte(src []byte, at int) byte {
	for ; at < len(src); at++ {
		if !isSpace(src[at]) {
			return src[at]
		}
	}
	return 0
}

// words goes through the names in a stretch of code.
func (c *checker) words(src []byte, from, to int, line func(int) int, path string, once noter) {
	for i := from; i < to; {
		if !isWord(src[i]) {
			i++
			continue
		}
		at := i
		for i < to && isWord(src[i]) {
			i++
		}
		switch string(src[at:i]) {
		case "eval", "Function":
			name := string(src[at:i])
			if follow := next(src, i); !ownWord(src, at) || follow == definition || name == "Function" && follow != call {
				break
			}
			if c.kind == Game && enginesEval.Match(src[at:min(at+160, len(src))]) {
				// Under a name of its own: only so many of one rule are said of a file, and one that
				// somebody wrote beside the engine has to be among them.
				once(Hint, "engine.eval", at, Text{fmt.Sprintf("O seu motor traz %s, que a página de um jogo não deixa correr.", name), fmt.Sprintf("Your engine brings %s, which the page of a game does not let run.", name)},
					Text{"Não tem de mudar nada: o jogo não precisa dele, a não ser que use JavaScriptBridge.eval no Godot, ou no Phaser cenas que vêm em texto.",
						"There is nothing to change: the game does not need it, unless you use JavaScriptBridge.eval in Godot, or scenes that come as text in Phaser."})
				break
			}
			c.eval(path, line(at), name)
		case "setTimeout", "setInterval":
			if b := bytes.TrimLeft(src[i:min(i+8, len(src))], " "); len(b) > 1 && b[0] == '(' && (b[1] == '"' || b[1] == '\'') {
				c.eval(path, line(at), string(src[at:i]))
			}
		case "import":
			if c.kind == Mod && next(src, i) == call && ownWord(src, at) {
				c.add(Error, "code.import", path, line(at), Text{"Um mod é um só ficheiro: import() não existe.", "A mod is a single file: import() does not exist."},
					Text{`Importe no princípio do ficheiro. "zwo build" junta tudo num só.`, `Import at the top of the file. "zwo build" puts it all in one.`})
			}
		case "RTCPeerConnection", "webkitRTCPeerConnection", "WebTransport":
			once(Hint, "code.webrtc", at, Text{"Ligações diretas entre telemóveis (WebRTC) não existem no Zwo.", "Direct connections between phones (WebRTC) do not exist in Zwo."},
				Text{"Para jogar com outros, use zwo.rooms. Se é o seu motor que traz isto, não faz mal.", "To play with others, use zwo.rooms. If this comes with your engine, it does no harm."})
		case "localStorage", "sessionStorage", "indexedDB":
			if c.kind == Game && !bytes.Contains(src, sdkMark) {
				once(Hint, "code.storage", at, Text{fmt.Sprintf("%s não existe numa página fechada, e usá-lo é um erro.", src[at:i]), fmt.Sprintf("%s does not exist in a closed page, and using it is an error.", src[at:i])},
					Text{"Use zwo.storage: guarda o progresso no telemóvel, e volta noutro.", "Use zwo.storage: it keeps the progress on the phone, and brings it back on another one."})
			}
		case "document", "window", "XMLHttpRequest", "fetch", "WebAssembly":
			if c.kind == Mod && ownWord(src, at) && nextByte(src, i) != ':' {
				once(Hint, "code.browser", at, Text{fmt.Sprintf("Um mod não corre num navegador: %s não existe.", src[at:i]), fmt.Sprintf("A mod does not run in a browser: %s does not exist.", src[at:i])},
					Text{"Use os módulos de @zwosocial/mod para desenhar, guardar e falar com sites.", "Use the modules of @zwosocial/mod to draw, to keep things and to talk to sites."})
			}
		}
	}
}

// ownWord says whether a name stands for the one of the page, and not for a
// part of something else that happens to be called the same.
func ownWord(src []byte, at int) bool {
	before := tail(src, at, 32)
	if len(before) == 0 || before[len(before)-1] != '.' || bytes.HasSuffix(before, []byte("...")) {
		return true
	}
	owner := bytes.TrimSuffix(before, []byte("?."))
	owner = bytes.TrimRight(owner, ". \n")
	from := len(owner)
	for from > 0 && isWord(owner[from-1]) {
		from--
	}
	return slices.Contains([]string{"window", "globalThis", "self", "global", "top", "parent"}, string(owner[from:]))
}

type follows int

const (
	other follows = iota
	call
	definition
)

// next is what a name is there for, by what comes after it.
func next(src []byte, at int) follows {
	for at < len(src) && isSpace(src[at]) {
		at++
	}
	if at >= len(src) {
		return other
	}
	switch src[at] {
	case ':':
		return definition
	case '(':
	default:
		return other
	}
	// A method of somebody's own, eval(node) { … }, is not the one of the page.
	for i, open := at, 0; i < min(at+400, len(src)); i++ {
		if src[i] == '(' {
			open++
		} else if src[i] == ')' {
			if open--; open == 0 {
				if nextByte(src, i+1) == '{' {
					return definition
				}
				break
			}
		}
	}
	return call
}

// enginesEval is what engines have, as each of them writes it, for it is most
// often in one file with what somebody made: scenes that come as text in Phaser,
// JavaScriptBridge.eval in Godot, emscripten_run_script in Unity, and the way in
// which many tools ask an old browser for its globalThis.
var enginesEval = regexp.MustCompile("^(?:" + strings.Join([]string{
	`eval\s*[;,]\s*this\.loader\.sceneManager\.add\(\s*this\.key\s*,`,
	`eval\s*;\s*eval_ret\s*=\s*global_eval\(js_code\)`,
	`eval\(js_code\)`,
	`eval\(UTF8ToString\([\w$]{1,12}\)\)`,
	`Function\(\s*["']return this["']\s*\)`,
}, "|") + ")")

func (c *checker) eval(path string, line int, name string) {
	if c.kind == Mod {
		c.add(Error, "code.eval", path, line, Text{fmt.Sprintf("%s faz código a partir de texto, e o motor dos mods não o tem.", name), fmt.Sprintf("%s makes code out of text, and the engine of mods does not have it.", name)},
			Text{`Escreva o código no próprio ficheiro. Se vem de uma biblioteca, troque-a por outra; "return this" passa a ser globalThis.`,
				`Write the code in the file itself. If it comes from a library, use another one; "return this" becomes globalThis.`})
		return
	}
	c.add(Warning, "code.eval", path, line, Text{fmt.Sprintf("%s faz código a partir de texto, e a página de um jogo não o deixa correr.", name), fmt.Sprintf("%s makes code out of text, and the page of a game does not let it run.", name)},
		Text{"Se é o seu motor que o traz e o jogo funciona no Studio, não faz mal. Se é seu, escreva o código no próprio ficheiro.",
			"If your engine brings it and the game works in the Studio, it does no harm. If it is yours, write the code in the file itself."})
}

// The calls that go out to the address that comes next.
var goesOut = regexp.MustCompile(`(?:\bfetch|\bnew WebSocket|\bnew EventSource|\bsendBeacon|\bnew Worker|\bnew SharedWorker|\.open)\($|\.open\(["'][A-Z]+["'],$`)

// The words that bring in a program from the address that comes next.
var bringsIn = regexp.MustCompile(`(?:^|[^\w$.])(?:import|from|importScripts)\s*\(?$`)

// literal looks at a text inside a program.
func (c *checker) literal(src []byte, from, to int, line func(int) int, path string, once noter) {
	text := src[from:to]
	if len(text) < 4 || len(text) > 4096 {
		// Longer than that it is the data of something. In a mod it should be a file.
		if c.kind == Mod && len(text) > 20_000 && !slices.ContainsFunc(text, func(b byte) bool { return !inBase64(b) }) {
			c.hidden(path, line(from))
		}
		return
	}
	if bytes.Contains(text, []byte("pixi.js/unsafe-eval")) {
		once(Hint, "engine.pixi", from, Text{"O PixiJS faz código a partir de texto, e uma página fechada não o deixa: sem uma linha a mais, não desenha nada.", "PixiJS makes code out of text, and a closed page does not let it: without one more line, it draws nothing."},
			Text{"Escreva import 'pixi.js/unsafe-eval' antes de tudo o resto. Se já lá está, não faz mal.", "Write import 'pixi.js/unsafe-eval' before anything else. If it is there already, it does no harm."})
	}
	if len(text) < 80 {
		s := string(text)
		if name := kits[s]; name != "" {
			c.tracker(path, line(from), name)
		} else if strings.Contains(s, ".") && !strings.ContainsAny(s, " /:") {
			if name := tracker(strings.ToLower(s)); name != "" {
				c.tracker(path, line(from), name)
			}
		}
		if s == "iframe" && bytes.HasSuffix(tail(src, from-1, 24), []byte("createElement(")) {
			once(Warning, "code.frame", from, Text{"Uma janela dentro da página de um jogo é tirada assim que aparece.", "A window inside the page of a game is taken out as soon as it appears."},
				Text{"Desenhe o que precisa na própria página.", "Draw what you need in the page itself."})
		}
	}
	// With the quote before it, by which an address without a scheme is known.
	addresses(src[from-1:to], func(at int, host string) {
		if at > 1 || tracker(host) != "" {
			return
		}
		before := tail(src, from-1, 48)
		switch {
		case bringsIn.Match(before):
			c.remote(path, line(from), host)
		case c.reaches(host):
		case goesOut.Match(before):
			c.add(Warning, "code.host", path, line(from), Text{fmt.Sprintf("Fala com %s, que não está em \"network\": não vai chegar lá.", host), fmt.Sprintf("It talks to %s, which is not in \"network\": it will not get there.", host)},
				Text{fmt.Sprintf("Junte %q a \"network\" e a permissão \"network\", ou tire a chamada.", host), fmt.Sprintf("Add %q to \"network\" and the permission \"network\", or take the call out.", host)})
		case !under(host, quietHosts):
			c.unnamed(path, line(from), host)
		}
	})
}

// unnamed notes a site that a program knows and the manifest does not. Each one
// is said once: engines and libraries name many, and call none.
func (c *checker) unnamed(path string, line int, host string) {
	if c.hosts[host] || len(c.hosts) >= 12 {
		return
	}
	c.hosts[host] = true
	c.add(Hint, "code.host", path, line, Text{fmt.Sprintf("Este ficheiro conhece %s, que não está em \"network\".", host), fmt.Sprintf("This file knows %s, which is not in \"network\".", host)},
		Text{"Se o jogo precisa de falar com esse site, junte-o a \"network\". Se é só texto de uma biblioteca, não faz mal.",
			"If the game has to talk to that site, add it to \"network\". If it is only text of a library, it does no harm."})
}

func (c *checker) reaches(host string) bool {
	return c.manifest != nil && slices.Contains(c.manifest.Network, host)
}

func (c *checker) remote(path string, line int, host string) {
	c.add(Error, "code.remote", path, line, Text{fmt.Sprintf("Traz um programa de %s. Só corre o que está no pacote, porque é o que foi revisto.", host), fmt.Sprintf("It brings a program from %s. Only what is in the package runs, because that is what was reviewed.", host)},
		Text{"Descarregue esse ficheiro para a sua pasta e use o caminho dele.", "Download that file into your folder and use its path."})
}

func inBase64(b byte) bool {
	return isWord(b) && b < 0x80 && b != '$' && b != '_' || b == '+' || b == '/' || b == '='
}

var (
	hiddenNames = regexp.MustCompile(`\b_0x[0-9a-f]{4,}\b`)
	hiddenTexts = regexp.MustCompile(`(?:\\x[0-9a-fA-F]{2}){24,}`)
)

// unreadable finds a mod that was made hard to read. Small letters are fine:
// every bundler leaves them. Hiding is not, because somebody has to review it.
func (c *checker) unreadable(path string, src []byte, before int) {
	if all := hiddenNames.FindAllIndex(src, 40); len(all) >= 40 {
		c.hidden(path, before+lineAt(src, int64(all[0][0])))
	} else if one := hiddenTexts.FindIndex(src); one != nil {
		c.hidden(path, before+lineAt(src, int64(one[0])))
	}
}

func (c *checker) hidden(path string, line int) {
	c.add(Warning, "code.hidden", path, line, Text{"Este código foi escondido, e quem o revê tem de o conseguir ler.", "This code was hidden, and whoever reviews it has to be able to read it."},
		Text{"Envie o que o seu empacotador faz, sem o passar por um ofuscador. O que for dados, ponha num ficheiro à parte.", "Send what your bundler makes, without passing it through an obfuscator. What is data, put in a file of its own."})
}

var remoteStyle = regexp.MustCompile(`(?i)(?:url\(\s*["']?|@import\s+["'])(?:https?:)?//([a-z0-9.-]+)`)

func (c *checker) style(path string, src []byte, before int) {
	for _, m := range remoteStyle.FindAllSubmatchIndex(src, perFile+1) {
		host := strings.ToLower(string(src[m[2]:m[3]]))
		c.away(path, before+lineAt(src, int64(m[0])), host)
	}
}

// away is for pictures, letters and styles that live somewhere else.
func (c *checker) away(path string, line int, host string) {
	if tracker(host) != "" {
		return
	}
	c.add(Warning, "code.remote", path, line, Text{fmt.Sprintf("Vai buscar um ficheiro a %s, e a página de um jogo não o deixa sair.", host), fmt.Sprintf("It fetches a file from %s, and the page of a game does not let it out.", host)},
		Text{"Ponha esse ficheiro no pacote e use o caminho dele.", "Put that file in the package and use its path."})
}

var threads = regexp.MustCompile(`GODOT_THREADS_ENABLED\s*=\s*true`)

// page looks at an HTML page of a game.
func (c *checker) page(path string, src []byte) {
	if at := frames.FindIndex(src); at != nil {
		what := clip(string(src[at[0]:at[1]]))
		c.add(Error, "code.frame", path, lineAt(src, int64(at[0])), Text{fmt.Sprintf("%q abre uma janela dentro da página, e essa ninguém consegue fechar.", what), fmt.Sprintf("%q opens a window inside the page, and nobody can close that one.", what)},
			Text{"Tire-a, e desenhe o que precisa na própria página.", "Take it out, and draw what you need in the page itself."})
	}
	if at := threads.FindIndex(src); at != nil {
		c.add(Error, "engine.threads", path, lineAt(src, int64(at[0])), Text{"Este jogo do Godot foi exportado com threads, e uma página fechada não as tem: não abre.", "This Godot game was exported with threads, and a closed page does not have them: it does not open."},
			Text{`Na exportação para a web, desligue "Thread Support" e exporte outra vez.`, `In the web export, turn "Thread Support" off and export again.`})
	}
	line, handlers, inside := lines(src, 0), false, 0
	elements(src, func(e element) {
		at := line(e.at)
		if e.name == "script" && e.end > e.begin {
			if inside++; inside == MaxInline+1 {
				c.add(Error, "code.inline", path, at, Text{fmt.Sprintf("Esta página tem mais de %d scripts escritos dentro dela, e os que vêm depois não correm.", MaxInline), fmt.Sprintf("This page has more than %d scripts written inside it, and the ones that come after do not run.", MaxInline)},
					Text{"Junte-os num ficheiro .js.", "Put them together in a .js file."})
			}
		}
		for name := range e.attributes {
			if strings.HasPrefix(name, "on") && len(name) > 3 && !handlers {
				handlers = true
				c.add(Hint, "code.inline", path, at, Text{fmt.Sprintf("O que está em %s=\"…\" não corre numa página fechada.", clip(name)), fmt.Sprintf("What is in %s=\"…\" does not run in a closed page.", clip(name))},
					Text{"Use addEventListener num ficheiro .js.", "Use addEventListener in a .js file."})
			}
		}
		c.element(path, at, src, e)
	})
}

func (c *checker) element(path string, line int, src []byte, e element) {
	away := func(address string) string {
		host := hostOf(address)
		if tracker(host) != "" {
			return "" // said already
		}
		return host
	}
	switch e.name {
	case "script":
		if from, file := e.attributes["src"]; !file {
			if isProgram(e.attributes["type"]) {
				c.script(path, src[e.begin:e.end], lineAt(src, int64(e.begin))-1)
			}
		} else if host := away(from); host != "" {
			c.remote(path, line, host)
		}
	case "style":
		c.style(path, src[e.begin:e.end], lineAt(src, int64(e.begin))-1)
	case "link":
		host := away(e.attributes["href"])
		if host == "" {
			return
		}
		switch rel := strings.ToLower(e.attributes["rel"]); {
		case strings.Contains(rel, "preconnect"), strings.Contains(rel, "dns-prefetch"):
			// No rule of a page stops these two, and a name can carry a few letters out.
			c.add(Error, "code.remote", path, line, Text{fmt.Sprintf("Avisa %s de que alguém abriu o jogo.", host), fmt.Sprintf("It tells %s that somebody opened the game.", host)},
				Text{"Apague esta linha: nada do jogo vem de lá.", "Delete this line: nothing of the game comes from there."})
		case rel != "canonical" && rel != "license" && rel != "author":
			c.away(path, line, host)
		}
	case "img", "audio", "video", "source", "track", "image", "use":
		for _, name := range []string{"src", "poster", "href", "xlink:href"} {
			if host := away(e.attributes[name]); host != "" {
				c.away(path, line, host)
			}
		}
	case "meta":
		if strings.EqualFold(e.attributes["http-equiv"], "refresh") && strings.Contains(strings.ToLower(e.attributes["content"]), "url") {
			c.add(Error, "code.leave", path, line, Text{"Esta página vai sozinha para outra.", "This page goes to another one by itself."},
				Text{`Abra logo a página do jogo: escreva-a em "entry".`, `Open the page of the game right away: write it in "entry".`})
		}
	}
}

// hostOf is the site of an address, or nothing when it is a path of the package.
func hostOf(address string) string {
	address = strings.TrimSpace(address)
	for _, p := range []string{"https://", "http://", "//"} {
		if len(address) > len(p) && strings.EqualFold(address[:len(p)], p) {
			host, _, _ := strings.Cut(address[len(p):], "/")
			host, _, _ = strings.Cut(host, "?")
			return strings.ToLower(clip(host))
		}
	}
	return ""
}
