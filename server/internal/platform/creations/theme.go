package creations

import (
	"fmt"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// A theme is a yo.design document, version 1. The app reads it with
// mobile/data/theme-sdk.ts, and what that refuses is refused here first. The
// lists are the same as there, and a test holds them to it.
var (
	themeColors = []string{"primary", "onPrimary", "background", "surface", "surfaceElevated", "surfaceMuted", "text", "textSecondary", "textMuted",
		"border", "divider", "tint", "icon", "tabIconDefault", "tabIconSelected", "success", "warning", "danger", "info"}
	chatColors = []string{"wallpaper", "bubbleMine", "bubbleTheirs", "textMine", "textTheirs", "metaMine", "metaTheirs", "datePillBg", "datePillText",
		"composerBg", "inputBg", "linkMine", "linkTheirs", "headerBg", "headerFg", "sendBtnBg", "replyBarBg", "replyBarAccent", "selectionBg",
		"typingDot", "systemBg", "systemText", "unreadBadge"}
	designCategories = []string{"official", "neon", "pastel", "minimal", "nature", "midnight", "retro"}
	iconSlots        = []string{"chats", "stories", "discover", "activity", "search", "calls", "settings", "send", "attach", "camera", "mic"}

	layoutChoices = map[string][]string{
		"myBubbleSide": {"left", "right"}, "bubbleShape": {"rounded", "tail", "square", "pill"}, "density": {"compact", "cozy", "roomy"},
		"avatarPosition": {"left", "right", "hidden"}, "selectionCheckSide": {"left", "right"}, "headerStyle": {"brand", "minimal", "colored"},
		"tabBarPosition": {"top", "bottom"}, "tabBarLabels": {"labels", "icons", "both"}, "composerStyle": {"rounded", "flat", "floating"},
		"datePillStyle": {"pill", "text", "hidden"}, "replyStyle": {"quote", "bar", "minimal"}, "sendButtonStyle": {"circle", "pill", "icon"},
		"attachSide": {"left", "right"}, "wallpaperAnimation": {"none", "aurora", "drift", "pulse", "liquid"},
		"iconSet": {"outline", "filled", "sharp", "material"}, "fontFamily": {"system", "inter", "nunito", "lora", "space", "jetbrains"},
		"systemMsgStyle": {"pill", "plain", "banner"}, "unreadBadgeStyle": {"dot", "count", "none"},
	}
	layoutRanges = map[string][2]float64{
		"bubbleRadius": {4, 28}, "fontScale": {0.85, 1.35}, "iconScale": {0.8, 1.4}, "glassIntensity": {10, 100}, "bubbleMaxWidth": {60, 92},
		"bubblePaddingH": {6, 22}, "bubblePaddingV": {4, 18}, "emojiScale": {0.8, 1.6}, "letterSpacing": {-0.5, 1.5}, "lineHeightExtra": {0, 20},
		"bubbleShadowStrength": {0, 1}, "inputRadius": {0, 32}, "listAvatarSize": {20, 96}, "wallpaperDim": {0, 80}, "reactionScale": {0.8, 1.6},
		"metaSize": {10, 14}, "gapAfterGroup": {0, 32},
	}
	layoutSwitches = []string{"showTails", "amoledBlack", "glassChrome", "bubbleShadow", "timestampInside", "showOnlineDot",
		"showHeaderBorder", "wallpaperBlur", "swipeReply", "selectionHighlight", "fullWidthBubbles", "groupSenderBold",
		"hapticsOnReact", "linkUnderline", "showTypingDots", "boldOutgoing", "dimIncoming", "largeTimestamps", "centerDatePills"}

	// Once in the format, and never drawn. A theme that still says one of them is not wrong.
	goneShapes = []string{"wallpaperPattern", "chatHeaderCompact", "enterSends", "squircleCorners"}

	hexColor = regexp.MustCompile(`(?i)^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$`)
	rgbColor = regexp.MustCompile(`(?i)^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$`)
)

// colorOf reads a colour as the app does. It is false for anything else, and
// what comes out of a theme is never more than that.
func colorOf(s string) ([4]float64, bool) {
	if hexColor.MatchString(s) {
		h := s[1:]
		if len(h) < 6 {
			var wide strings.Builder
			for _, r := range h {
				wide.WriteString(strings.Repeat(string(r), 2))
			}
			h = wide.String()
		}
		out := [4]float64{0, 0, 0, 1}
		for i := range len(h) / 2 {
			v, _ := strconv.ParseUint(h[i*2:i*2+2], 16, 8)
			out[i] = float64(v) / 255
		}
		return out, true
	}
	m := rgbColor.FindStringSubmatch(s)
	if m == nil {
		return [4]float64{}, false
	}
	out := [4]float64{0, 0, 0, 1}
	for i := range 3 {
		v, _ := strconv.Atoi(m[i+1])
		if v > 255 {
			return out, false
		}
		out[i] = float64(v) / 255
	}
	if m[4] != "" {
		out[3], _ = strconv.ParseFloat(m[4], 64)
	}
	return out, true
}

// contrast between two colours, from 1 (the same) to 21.
func contrast(a, b [4]float64) float64 {
	light := func(c [4]float64) float64 {
		sum := 0.0
		for i, share := range []float64{0.2126, 0.7152, 0.0722} {
			v := c[i]
			if v <= 0.03928 {
				v /= 12.92
			} else {
				v = math.Pow((v+0.055)/1.055, 2.4)
			}
			sum += v * share
		}
		return sum
	}
	x, y := light(a)+0.05, light(b)+0.05
	return max(x, y) / min(x, y)
}

// document walks a JSON file of the package other than the manifest.
type document struct {
	c    *checker
	rule string
	path string
}

func (d document) bad(line int, pt, en, fixPT, fixEN string) {
	d.c.add(Error, d.rule, d.path, line, Text{pt, en}, Text{fixPT, fixEN})
}

func (d document) read(src []byte) *object {
	root, err := parseJSON(withoutMark(src))
	if err != nil {
		badJSON(&d.c.notes, d.path, err)
		return nil
	}
	o, ok := root.object()
	if !ok {
		d.bad(root.line, "Este ficheiro tem de começar por {.", "This file has to begin with {.", "Veja o modelo que o \"zwo new\" faz.", "Look at the template that \"zwo new\" makes.")
		return nil
	}
	return o
}

// picture notes that a picture of the package is named, to be looked for when
// every file was seen.
func (d document) picture(n *node, name string, look func(p Picture)) string {
	s, ok := n.text()
	s = strings.TrimPrefix(s, "./")
	if !ok || !ValidPath(s) {
		d.bad(n.line, fmt.Sprintf("%q tem de ser o caminho de uma imagem do pacote.", name), fmt.Sprintf("%q has to be the path of a picture of the package.", name),
			"Ponha a imagem no pacote e escreva o caminho, como \"resources/fundo.webp\".", "Put the picture in the package and write its path, like \"resources/back.webp\".")
		return ""
	}
	d.c.after = append(d.c.after, func() {
		p, seen := d.c.pictures[s]
		switch {
		case !d.c.has(s):
			d.bad(n.line, fmt.Sprintf("%q não está no pacote.", s), fmt.Sprintf("%q is not in the package.", s), "Veja se o caminho está certo, também nas maiúsculas.", "See whether the path is right, capitals too.")
		case !seen:
			d.bad(n.line, fmt.Sprintf("%q não é uma imagem que se consiga ler.", s), fmt.Sprintf("%q is not a picture that can be read.", s), "Use PNG, JPEG ou WebP.", "Use PNG, JPEG or WebP.")
		case look != nil:
			look(p)
		}
	})
	return s
}

func (c *checker) theme(file string, src []byte) {
	d := document{c, "theme.shape", file}
	o := d.read(src)
	if o == nil {
		return
	}
	format, _ := o.fields["format"].text()
	version, _ := o.fields["version"].whole()
	if format != "yo.design" || version != 1 {
		d.bad(1, "Um tema é um ficheiro \"format\": \"yo.design\", \"version\": 1.", "A theme is a file with \"format\": \"yo.design\", \"version\": 1.",
			"Exporte-o do editor de temas da app, ou comece por \"zwo new theme\".", "Export it from the theme editor of the app, or begin with \"zwo new theme\".")
		return
	}
	t, ok := o.fields["theme"].object()
	if !ok {
		d.bad(1, "Falta \"theme\", com as cores e as formas.", "\"theme\" is missing, with the colours and the shapes.", "Exporte o tema outra vez.", "Export the theme again.")
		return
	}
	d.themeHead(t, o.fields["theme"].line)
	seen := map[string]map[string][4]float64{}
	for _, part := range []struct {
		name  string
		known []string
		need  bool
	}{{"tokens", themeColors, true}, {"chat", chatColors, false}} {
		n := t.fields[part.name]
		in, ok := n.object()
		if !ok {
			if part.need || !n.empty() {
				d.bad(lineOr(n, 1), fmt.Sprintf("%q tem de ser { \"light\": …, \"dark\": … }.", part.name), fmt.Sprintf("%q has to be { \"light\": …, \"dark\": … }.", part.name),
					"Pode deixar um dos dois de fora.", "You may leave one of the two out.")
			}
			continue
		}
		for _, scheme := range Schemes {
			if n := in.fields[scheme]; n != nil {
				d.colors(n, part.name+"."+scheme, part.known, seen)
			}
		}
	}
	for _, scheme := range Schemes {
		d.readable(seen, scheme)
	}
	if n := t.fields["layout"]; !n.empty() {
		d.layout(n)
	}
	if n := t.fields["icons"]; !n.empty() {
		icons, ok := n.object()
		if !ok {
			d.bad(n.line, "\"icons\" tem de ser um objeto.", "\"icons\" has to be an object.", "Apague-o, ou dê uma imagem a cada ícone.", "Delete it, or give each icon a picture.")
			icons = &object{}
		}
		for _, slot := range icons.keys {
			it := icons.fields[slot]
			if !slices.Contains(iconSlots, slot) {
				d.unknown(it.line, slot, iconSlots)
			} else if s, _ := it.text(); s != "" || it.value != "" {
				d.picture(it, slot, nil)
			}
		}
	}
	if n := t.fields["customCss"]; !n.empty() {
		s, _ := n.text()
		d.css(n.line, s)
	}
}

func lineOr(n *node, line int) int {
	if n == nil {
		return line
	}
	return n.line
}

func (d document) unknown(line int, name string, list []string) {
	fixPT, fixEN := "Apague-o.", "Delete it."
	if near := nearest(name, list); near != "" {
		fixPT, fixEN = fmt.Sprintf("Querias dizer %q?", near), fmt.Sprintf("Did you mean %q?", near)
	}
	d.bad(line, fmt.Sprintf("Um tema não tem %q.", clip(name)), fmt.Sprintf("A theme has no %q.", clip(name)), fixPT, fixEN)
}

// themeHead holds the document to what the app asks of one before it opens it.
func (d document) themeHead(t *object, line int) {
	for _, k := range []string{"id", "name", "author", "description"} {
		s, ok := t.fields[k].text()
		if !ok || (k == "id" || k == "name") && strings.TrimSpace(s) == "" {
			d.bad(lineOr(t.fields[k], line), fmt.Sprintf("Falta o texto %q.", k), fmt.Sprintf("The text %q is missing.", k), "Exporte o tema do editor: ele escreve-o.", "Export the theme from the editor: it writes it.")
		}
	}
	if s, _ := t.fields["category"].text(); !slices.Contains(designCategories, s) {
		d.bad(lineOr(t.fields["category"], line), fmt.Sprintf("A categoria do tema tem de ser uma destas: %s.", strings.Join(designCategories, ", ")), fmt.Sprintf("The category of the theme has to be one of these: %s.", strings.Join(designCategories, ", ")),
			"A da galeria é outra, e está no manifesto.", "The one of the gallery is another, and is in the manifest.")
	}
	for _, k := range []string{"downloads", "likes", "price"} {
		if v, ok := t.fields[k].number(); !ok || v < 0 {
			d.bad(lineOr(t.fields[k], line), fmt.Sprintf("%q tem de ser um número.", k), fmt.Sprintf("%q has to be a number.", k), "Escreva 0.", "Write 0.")
		}
	}
	swatches, ok := t.fields["swatches"].list()
	for _, it := range swatches {
		s, _ := it.text()
		_, isColor := colorOf(s)
		ok = ok && isColor
	}
	if !ok {
		d.bad(lineOr(t.fields["swatches"], line), "\"swatches\" tem de ser uma lista de cores.", "\"swatches\" has to be a list of colours.", "Use cores como \"#5B3DF5\".", "Use colours like \"#5B3DF5\".")
	}
}

func (d document) colors(n *node, name string, known []string, seen map[string]map[string][4]float64) {
	o, ok := n.object()
	if !ok {
		d.bad(n.line, fmt.Sprintf("%q tem de ser um objeto com cores.", name), fmt.Sprintf("%q has to be an object with colours.", name), "Use cores como \"#5B3DF5\".", "Use colours like \"#5B3DF5\".")
		return
	}
	seen[name] = map[string][4]float64{}
	for _, k := range o.keys {
		it := o.fields[k]
		switch {
		case k == "wallpaperImage" && strings.HasPrefix(name, "chat."):
			if s, _ := it.text(); s != "" || it.value != "" {
				d.picture(it, k, nil)
			}
		case !slices.Contains(known, k):
			d.unknown(it.line, k, known)
		default:
			s, _ := it.text()
			color, ok := colorOf(s)
			if !ok {
				d.bad(it.line, fmt.Sprintf("%q não é uma cor.", clip(s)), fmt.Sprintf("%q is not a colour.", clip(s)), "Use \"#5B3DF5\" ou \"rgba(91, 61, 245, 0.5)\".", "Use \"#5B3DF5\" or \"rgba(91, 61, 245, 0.5)\".")
				continue
			}
			seen[name][k] = color
		}
	}
}

// readable warns about words that cannot be read over what is behind them.
func (d document) readable(seen map[string]map[string][4]float64, scheme string) {
	for _, pair := range []struct{ part, over, under string }{
		{"tokens", "text", "background"}, {"tokens", "text", "surface"}, {"tokens", "onPrimary", "primary"}, {"tokens", "textSecondary", "background"},
		{"chat", "textMine", "bubbleMine"}, {"chat", "textTheirs", "bubbleTheirs"}, {"chat", "headerFg", "headerBg"},
	} {
		in := seen[pair.part+"."+scheme]
		a, okA := in[pair.over]
		b, okB := in[pair.under]
		if !okA || !okB || a[3] < 1 || b[3] < 1 {
			continue
		}
		if r := contrast(a, b); r < 3 {
			d.c.add(Warning, "theme.contrast", d.path, 0,
				Text{fmt.Sprintf("Em %s, %q mal se lê sobre %q (%.1f para 1).", scheme, pair.over, pair.under, r), fmt.Sprintf("In %s, %q can hardly be read over %q (%.1f to 1).", scheme, pair.over, pair.under, r)},
				Text{"Afaste as duas cores até 4,5 para 1, ou mais.", "Move the two colours apart, to 4.5 to 1 or more."})
		}
	}
}

func (d document) layout(n *node) {
	o, ok := n.object()
	if !ok {
		d.bad(n.line, "\"layout\" tem de ser um objeto.", "\"layout\" has to be an object.", "Apague-o para ficar com as formas da app.", "Delete it to keep the shapes of the app.")
		return
	}
	var all []string
	for k := range layoutChoices {
		all = append(all, k)
	}
	for k := range layoutRanges {
		all = append(all, k)
	}
	all = append(all, layoutSwitches...)
	for _, k := range o.keys {
		it := o.fields[k]
		if list := layoutChoices[k]; list != nil {
			if s, _ := it.text(); !slices.Contains(list, s) {
				d.bad(it.line, fmt.Sprintf("%q tem de ser um destes: %s.", k, strings.Join(list, ", ")), fmt.Sprintf("%q has to be one of these: %s.", k, strings.Join(list, ", ")), "Ou apague-o.", "Or delete it.")
			}
		} else if r, ok := layoutRanges[k]; ok {
			if v, ok := it.number(); !ok || v < r[0] || v > r[1] {
				d.bad(it.line, fmt.Sprintf("%q tem de ficar entre %g e %g.", k, r[0], r[1]), fmt.Sprintf("%q has to be between %g and %g.", k, r[0], r[1]), "Ou apague-o.", "Or delete it.")
			}
		} else if slices.Contains(layoutSwitches, k) {
			if _, ok := it.value.(bool); !ok {
				d.bad(it.line, fmt.Sprintf("%q tem de ser true ou false.", k), fmt.Sprintf("%q has to be true or false.", k), "Ou apague-o.", "Or delete it.")
			}
		} else if slices.Contains(goneShapes, k) {
			d.c.add(Hint, "theme.gone", d.path, it.line,
				Text{fmt.Sprintf("%q não muda nada na app.", k), fmt.Sprintf("%q changes nothing in the app.", k)},
				Text{"Apague-o.", "Delete it."})
		} else {
			slices.Sort(all)
			d.unknown(it.line, k, all)
		}
	}
}

var (
	cssComment = regexp.MustCompile(`(?s)/\*.*?\*/`)
	cssRoot    = regexp.MustCompile(`(?is)^\s*:root\s*\{([^{}]*)\}\s*$`)
	cssLine    = regexp.MustCompile(`(?i)^--([a-z0-9-]+)\s*:\s*(.+)$`)
	cssNames   = func() map[string]string {
		out := map[string]string{"send-btn": "sendBtnBg"}
		for _, k := range slices.Concat(themeColors, chatColors) {
			out[dashed(k)] = k
		}
		delete(out, "send-btn-bg")
		for css, k := range map[string]string{"bubble-radius": "bubbleRadius", "font-scale": "fontScale", "bubble-max-width": "bubbleMaxWidth", "wallpaper-dim": "wallpaperDim",
			"bubble-padding-h": "bubblePaddingH", "bubble-padding-v": "bubblePaddingV", "emoji-scale": "emojiScale", "letter-spacing": "letterSpacing", "show-tails": "showTails",
			"bubble-shadow": "bubbleShadow", "full-width": "fullWidthBubbles", "my-side": "myBubbleSide", "bubble-shape": "bubbleShape",
			"density": "density", "send-button": "sendButtonStyle", "composer": "composerStyle", "header-style": "headerStyle"} {
			out[css] = k
		}
		return out
	}()
)

func dashed(k string) string {
	var b strings.Builder
	for _, r := range k {
		if r >= 'A' && r <= 'Z' {
			b.WriteByte('-')
			r += 'a' - 'A'
		}
		b.WriteRune(r)
	}
	return b.String()
}

// css reads the few lines of CSS that the theme editor writes
// (mobile/data/theme-css.ts): names it knows, in one :root, and nothing else.
func (d document) css(line int, src string) {
	bad := func(pt, en string) {
		d.bad(line, "customCss: "+pt, "customCss: "+en, "Apague \"customCss\", e escreva as cores em \"tokens\" e \"chat\".", "Delete \"customCss\", and write the colours in \"tokens\" and \"chat\".")
	}
	m := cssRoot.FindStringSubmatch(cssComment.ReplaceAllString(src, " "))
	if m == nil || len(src) > 32_000 {
		bad("só pode ter um bloco :root { … }.", "it can only have one block :root { … }.")
		return
	}
	for _, it := range strings.Split(m[1], ";") {
		if it = strings.TrimSpace(it); it == "" {
			continue
		}
		p := cssLine.FindStringSubmatch(it)
		if p == nil {
			bad(fmt.Sprintf("%q não é uma linha que se conheça.", clip(it)), fmt.Sprintf("%q is not a line that is known here.", clip(it)))
			continue
		}
		if strings.EqualFold(p[1], "wallpaper-pattern") {
			continue
		}
		name, value := cssNames[strings.ToLower(p[1])], strings.Trim(strings.TrimSpace(p[2]), `'"`)
		ok := false
		if list := layoutChoices[name]; list != nil {
			ok = slices.Contains(list, value)
		} else if r, is := layoutRanges[name]; is {
			v, err := strconv.ParseFloat(value, 64)
			ok = err == nil && v >= r[0] && v <= r[1]
		} else if slices.Contains(layoutSwitches, name) {
			ok = value == "true" || value == "false"
		} else if name != "" {
			_, ok = colorOf(value)
		}
		if !ok {
			bad(fmt.Sprintf("%q não serve.", clip(it)), fmt.Sprintf("%q does not work.", clip(it)))
		}
	}
}
