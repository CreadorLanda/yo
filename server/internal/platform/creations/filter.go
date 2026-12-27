package creations

import (
	"bytes"
	"fmt"
	"math"
	"path"
	"regexp"
	"slices"
	"strings"
)

// The most that a recipe of a filter has. It runs for every frame of a camera.
const (
	maxSteps    = 8
	maxControls = 8
	maxImages   = 4
	maxShader   = 16 << 10
	// Of the strip of a table of colours: squares of n, n of them, in a picture of at most 2048.
	minTable = 16
	maxTable = 45
	// Of all its pictures together, each counted once. A phone keeps every one of them open.
	maxPoints = 16_000_000
)

var (
	fits   = []string{"cover", "contain", "fill"}
	blends = []string{"over", "multiply", "screen", "overlay", "darken", "lighten", "add"}

	wordShape  = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]{0,31}$`)
	shaderMain = regexp.MustCompile(`\b(?:half4|float4|vec4)\s+main\s*\(\s*(?:float2|vec2)\b`)
	// What every shader is given (docs/tech/creators.md, 9).
	given = []string{"image", "size", "time", "seed", "touch"}
)

// wordFor says whether a shader may have something by this name. Two underlines
// together are kept for the language of the card.
func wordFor(s string) bool {
	return wordShape.MatchString(s) && !strings.Contains(s, "__") && !slices.Contains(given, s)
}

func (c *checker) filter(file string, src []byte) {
	d := document{c, "filter.shape", file}
	o := d.read(src)
	if o == nil {
		return
	}
	format, _ := o.fields["format"].text()
	version, _ := o.fields["version"].whole()
	if format != "zwo.filter" || version != 1 {
		d.bad(1, "Um filtro é um ficheiro \"format\": \"zwo.filter\", \"version\": 1.", "A filter is a file with \"format\": \"zwo.filter\", \"version\": 1.",
			"Comece por \"zwo new filter-lut\".", "Begin with \"zwo new filter-lut\".")
		return
	}
	controls := d.controls(o)
	steps, _ := o.fields["steps"].list()
	if len(steps) == 0 || len(steps) > maxSteps {
		d.bad(lineOr(o.fields["steps"], 1), fmt.Sprintf("Um filtro tem entre 1 e %d passos.", maxSteps), fmt.Sprintf("A filter has between 1 and %d steps.", maxSteps),
			"Escreva-os em \"steps\", pela ordem em que correm.", "Write them in \"steps\", in the order they run.")
		steps = steps[:min(len(steps), maxSteps)]
	}
	for _, s := range steps {
		d.step(s, controls)
	}
	// Once what each picture is is known.
	c.after = append(c.after, func() { d.points(steps, o.fields["steps"].line) })
	if n := o.fields["thumbnail"]; !n.empty() {
		d.picture(n, "thumbnail", nil)
	}
	c.faceOf(o.fields["thumbnail"])
	d.known(o, []string{"format", "version", "steps", "controls", "thumbnail", "$schema"})
}

// points holds all that a filter draws with to what the memory of a phone can take.
func (d document) points(steps []*node, line int) {
	var names []string
	for _, s := range steps {
		o, ok := s.object()
		if !ok {
			continue
		}
		drawn := []*node{o.fields["lut"], o.fields["picture"]}
		if images, ok := o.fields["images"].object(); ok {
			for _, k := range images.keys {
				drawn = append(drawn, images.fields[k])
			}
		}
		for _, n := range drawn {
			if name, ok := n.text(); ok {
				names = append(names, strings.TrimPrefix(name, "./"))
			}
		}
	}
	slices.Sort(names)
	total := 0
	for _, name := range slices.Compact(names) {
		if p, seen := d.c.pictures[name]; seen {
			total += p.Width * p.Height
		}
	}
	if total > maxPoints {
		many := math.Ceil(float64(total)/1e5) / 10
		d.c.add(Error, "filter.picture", d.path, line,
			Text{fmt.Sprintf("As imagens do filtro têm %g milhões de pontos, e o máximo é %d.", many, maxPoints/1_000_000), fmt.Sprintf("The pictures of the filter have %g million points, and the most is %d.", many, maxPoints/1_000_000)},
			Text{"Diminua-as, ou use a mesma em mais de um passo.", "Make them smaller, or use the same one in more than one step."})
	}
}

// faceOf gives a filter its picture in the gallery: the one that its recipe names,
// or else the first of its page.
func (c *checker) faceOf(thumbnail *node) {
	m := c.manifest
	if name, _ := thumbnail.text(); ValidPath(name) {
		m.Cover = name
	} else if len(m.Screens) > 0 {
		m.Cover = m.Screens[0]
	}
}

func (d document) known(o *object, list []string) {
	for _, k := range o.keys {
		if !slices.Contains(list, k) {
			fix := Text{"Pode apagá-lo.", "You can delete it."}
			if near := nearest(k, list); near != "" {
				fix = Text{fmt.Sprintf("Querias dizer %q?", near), fmt.Sprintf("Did you mean %q?", near)}
			}
			d.c.add(Hint, "filter.unknown", d.path, o.fields[k].line, Text{fmt.Sprintf("Ninguém lê o campo %q.", clip(k)), fmt.Sprintf("Nobody reads the field %q.", clip(k))}, fix)
		}
	}
}

func (d document) controls(o *object) []string {
	n := o.fields["controls"]
	if n.empty() {
		return nil
	}
	var ids []string
	list, ok := n.list()
	if !ok || len(list) > maxControls {
		d.bad(n.line, fmt.Sprintf("\"controls\" é uma lista de até %d.", maxControls), fmt.Sprintf("\"controls\" is a list of up to %d.", maxControls), "Fica com os que mudam mesmo a imagem.", "Keep the ones that really change the picture.")
		return nil
	}
	for _, it := range list {
		in, ok := it.object()
		if !ok {
			in = &object{}
		}
		id, _ := in.fields["id"].text()
		name, _ := in.fields["name"].object()
		low, okLow := in.fields["min"].number()
		high, okHigh := in.fields["max"].number()
		start, okStart := in.fields["start"].number()
		named := name != nil
		for _, lang := range []string{"pt", "en"} {
			if named {
				s, ok := name.fields[lang].text()
				named = ok && strings.TrimSpace(s) != "" && len([]rune(s)) <= maxName && !hidden(s, false)
			}
		}
		if !wordFor(id) || slices.Contains(ids, id) || !named || !okLow || !okHigh || !okStart || low >= high || start < low || start > high {
			d.bad(it.line, "Este controlo não está completo.", "This control is not complete.",
				`Escreva { "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }, com "start" entre os dois.`,
				`Write { "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }, with "start" between the two.`)
			continue
		}
		ids = append(ids, id)
	}
	return ids
}

func (d document) step(n *node, controls []string) {
	o, ok := n.object()
	kinds := []string{"matrix", "lut", "shader", "picture"}
	var kind string
	if ok {
		for _, k := range kinds {
			if !o.fields[k].empty() {
				if kind != "" {
					ok = false
				}
				kind = k
			}
		}
	}
	if !ok || kind == "" {
		d.bad(n.line, "Um passo é uma destas coisas: matrix, lut, shader ou picture.", "A step is one of these: matrix, lut, shader or picture.", "Faça um passo para cada uma.", "Make one step for each.")
		return
	}
	it := o.fields[kind]
	switch kind {
	case "matrix":
		d.known(o, []string{"matrix", "with"})
		list, _ := it.list()
		ok := len(list) == 20
		for _, v := range list {
			f, is := v.number()
			ok = ok && is && math.Abs(f) <= 255
		}
		if !ok {
			d.bad(it.line, "Uma matriz de cor são 20 números: 4 linhas de 5.", "A colour matrix is 20 numbers: 4 rows of 5.", "A que não muda nada é 1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0.", "The one that changes nothing is 1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0.")
		}
	case "lut":
		d.known(o, []string{"lut", "with"})
		d.picture(it, "lut", func(p Picture) {
			// 64 squares of 64 in a square, or one row of n squares of n.
			if n := p.Height; (p.Width != 512 || p.Height != 512) && (p.Width != n*n || n < minTable || n > maxTable) {
				d.bad(it.line, fmt.Sprintf("Esta tabela de cor tem %d por %d.", p.Width, p.Height), fmt.Sprintf("This colour table is %d by %d.", p.Width, p.Height),
					"Use 512 por 512, ou uma tira como 1024 por 32.", "Use 512 by 512, or a strip like 1024 by 32.")
			}
			if p.Type == "jpeg" {
				d.bad(it.line, "Uma tabela de cor em JPEG perde cores.", "A colour table in JPEG loses colours.", "Exporte-a em PNG.", "Export it as PNG.")
			}
		})
	case "shader":
		d.known(o, []string{"shader", "images", "with", "linear"})
		if n := o.fields["linear"]; !n.empty() {
			if _, ok := n.value.(bool); !ok {
				d.bad(n.line, "\"linear\" é true ou false.", "\"linear\" is true or false.", "Use true só para um shader que soma luz, como um brilho.", "Use true only for a shader that adds light, like a glow.")
			}
		}
		d.shader(it, o)
	case "picture":
		d.known(o, []string{"picture", "fit", "blend", "with"})
		d.picture(it, "picture", nil)
		for k, list := range map[string][]string{"fit": fits, "blend": blends} {
			if v := o.fields[k]; !v.empty() {
				if s, _ := v.text(); !slices.Contains(list, s) {
					d.bad(v.line, fmt.Sprintf("%q tem de ser um destes: %s.", k, strings.Join(list, ", ")), fmt.Sprintf("%q has to be one of these: %s.", k, strings.Join(list, ", ")), "Ou apague-o.", "Or delete it.")
				}
			}
		}
	}
	d.with(o.fields["with"], controls, kind == "shader")
}

// with gives values to a step: numbers, or the name of a control after a $. A
// step that is not a shader only has one, how much of it there is.
func (d document) with(n *node, controls []string, shader bool) {
	if n.empty() {
		return
	}
	o, ok := n.object()
	if !ok || len(o.keys) > 16 {
		d.bad(n.line, "\"with\" tem de ser um objeto com até 16 valores.", "\"with\" has to be an object with up to 16 values.", "Por exemplo { \"amount\": \"$strength\" }.", "For example { \"amount\": \"$strength\" }.")
		return
	}
	for _, k := range o.keys {
		it := o.fields[k]
		number, isNumber := it.number()
		list, isList := it.list()
		name, isName := it.text()
		ok := wordFor(k)
		if !shader {
			ok = k == "amount" && !isList
		}
		switch {
		case isNumber:
			ok = ok && math.Abs(number) <= 1e6
		case isList:
			ok = ok && len(list) >= 1 && len(list) <= 4
			for _, v := range list {
				f, is := v.number()
				ok = ok && is && math.Abs(f) <= 1e6
			}
		case isName:
			ok = ok && strings.HasPrefix(name, "$") && slices.Contains(controls, name[1:])
		default:
			ok = false
		}
		if !ok {
			d.bad(it.line, fmt.Sprintf("O valor de %q não serve.", clip(k)), fmt.Sprintf("The value of %q does not work.", clip(k)), "Use um número, até 4 números, ou \"$\" e o id de um controlo. Fora dos shaders só há \"amount\".", "Use a number, up to 4 numbers, or \"$\" and the id of a control. Outside shaders there is only \"amount\".")
		}
	}
}

func (d document) shader(it *node, o *object) {
	name, _ := it.text()
	name = strings.TrimPrefix(name, "./")
	if !ValidPath(name) || path.Ext(name) != ".sksl" {
		d.bad(it.line, "\"shader\" é o caminho de um ficheiro .sksl do pacote.", "\"shader\" is the path of a .sksl file of the package.", "Por exemplo \"grain.sksl\".", "For example \"grain.sksl\".")
		return
	}
	d.c.after = append(d.c.after, func() {
		if !d.c.has(name) {
			d.bad(it.line, fmt.Sprintf("%q não está no pacote.", name), fmt.Sprintf("%q is not in the package.", name), "Veja se o caminho está certo, também nas maiúsculas.", "See whether the path is right, capitals too.")
		}
	})
	if n := o.fields["images"]; !n.empty() {
		images, ok := n.object()
		if !ok || len(images.keys) > maxImages {
			d.bad(n.line, fmt.Sprintf("\"images\" tem até %d imagens, cada uma com o seu nome no shader.", maxImages), fmt.Sprintf("\"images\" has up to %d pictures, each with its name in the shader.", maxImages), "Por exemplo { \"paper\": \"paper.webp\" }.", "For example { \"paper\": \"paper.webp\" }.")
			return
		}
		values, _ := o.fields["with"].object()
		for _, k := range images.keys {
			if !wordFor(k) || values != nil && slices.Contains(values.keys, k) {
				d.bad(images.fields[k].line, fmt.Sprintf("%q não serve como nome de uma imagem.", clip(k)), fmt.Sprintf("%q does not work as the name of a picture.", clip(k)), "Use letras, números e _, e um nome que não esteja em uso.", "Use letters, numbers and _, and a name that is not taken.")
				continue
			}
			d.picture(images.fields[k], k, nil)
		}
	}
}

// sksl looks at a program of the graphics card. Whether it compiles is seen in
// the Studio and by whoever reviews it.
func (c *checker) sksl(file string, src []byte) {
	if len(src) > maxShader {
		c.add(Error, "filter.shader", file, 0, Text{fmt.Sprintf("Este shader pesa %s, e o máximo é %s.", weight(int64(len(src))), weight(maxShader)), fmt.Sprintf("This shader weighs %s, and %s is the most.", weight(int64(len(src))), weight(maxShader))},
			Text{"Divida-o em dois passos.", "Split it in two steps."})
	}
	if !shaderMain.Match(src) {
		c.add(Error, "filter.shader", file, 0, Text{"Falta a função que dá a cor de cada ponto.", "The function that gives the colour of each pixel is missing."},
			Text{"Escreva half4 main(float2 at) { … }.", "Write half4 main(float2 at) { … }."})
	}
	if i := bytes.Index(src, []byte("#version")); i >= 0 {
		c.add(Error, "filter.shader", file, lineAt(src, int64(i)), Text{"Isto é GLSL, e aqui escreve-se SkSL.", "This is GLSL, and SkSL is written here."},
			Text{"Tire #version, e use half4, float2 e image.eval(at).", "Take #version out, and use half4, float2 and image.eval(at)."})
	}
}
