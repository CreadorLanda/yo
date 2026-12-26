package creations

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"path"
	"slices"
	"strings"
)

// File is one file of a package, wherever it is kept.
type File struct {
	Path string
	Size int64
	// SHA256 is set when somebody already took it from every byte. Empty, the
	// check takes it.
	SHA256 string
	// Open is asked for only when the bytes matter, and for one file at a time.
	Open func() (io.ReadCloser, error)
}

// Options are what the check cannot know by itself.
type Options struct {
	// Team lets in the ids that are kept for the team.
	Team bool
	// Public says that it is for the gallery, and not to be tested first. What
	// testers may have and everybody may not is then an error.
	Public bool
	// Hosts are more names of this server's, which no creation talks to.
	Hosts []string
}

// Report is what a check says of a package.
type Report struct {
	Kind     Kind      `json:"kind"`
	Manifest *Manifest `json:"manifest"`
	// Hash and Files are empty when the package is not one, by its names or its size.
	Hash     string    `json:"hash"`
	Size     int64     `json:"size"`
	Files    []Entry   `json:"files"`
	Findings []Finding `json:"findings"`
}

// ErrChanged is for a file that is not as long as it was said to be.
var ErrChanged = errors.New("a file changed while it was read")

type checker struct {
	notes
	kind     Kind
	manifest *Manifest
	lines    map[string]int
	sizes    map[string]int64
	pictures map[string]Picture
	shown    []string
	hosts    map[string]bool
	// what a theme or a filter names, to be looked for when every file was seen
	after []func()
}

func (c *checker) has(name string) bool { _, ok := c.sizes[name]; return ok }

// kindOfFile is what is done with a file, or -1 for one that a kind may not have.
func kindOfFile(k Kind, name string) fileKind {
	kind, ok := filesOf[k][strings.ToLower(path.Ext(name))]
	if !ok {
		return -1
	}
	return kind
}

// Check looks at a whole package. kind is what it was said to be, or empty to
// go by its manifest. An error is about reading the files, and never about what
// is in them.
func Check(kind Kind, files []File, o Options) (Report, error) {
	c := &checker{kind: kind, sizes: map[string]int64{}, pictures: map[string]Picture{}, hosts: map[string]bool{}}
	files = slices.Clone(files)
	slices.SortFunc(files, func(a, b File) int { return strings.Compare(a.Path, b.Path) })
	report := Report{Kind: kind, Files: []Entry{}}
	for _, f := range files {
		report.Size += f.Size
	}
	manifest := c.whichManifest(files)
	if manifest != nil && manifest.Size > maxManifest {
		c.add(Error, "manifest.json", manifest.Path, 0, Text{fmt.Sprintf("O manifesto pesa %s, e o máximo são %s.", weight(manifest.Size), weight(maxManifest)), fmt.Sprintf("The manifest weighs %s, and %s is the most.", weight(manifest.Size), weight(maxManifest))},
			Text{"Deixa nele só os campos do formato.", "Leave in it only the fields of the format."})
		manifest = nil
	}
	if manifest != nil {
		src, err := read(*manifest)
		if err != nil {
			return Report{}, err
		}
		if c.manifest = readManifest(&c.notes, manifest.Path, src, o); c.manifest != nil {
			c.lines = linesOf(src)
			c.ownHosts(o.Hosts)
			if kind != "" && kind != c.manifest.Kind {
				c.add(Error, "manifest.kind", manifest.Path, c.lines["kind"],
					Text{fmt.Sprintf("O manifesto é de %s, e isto foi enviado como %s.", kindName(c.manifest.Kind).PT, kindName(kind).PT),
						fmt.Sprintf("The manifest is of %s, and this was sent as %s.", kindName(c.manifest.Kind).EN, kindName(kind).EN)}, help["kind"])
			}
			c.kind = c.manifest.Kind
		}
	}
	if report.Kind, report.Manifest = c.kind, c.manifest; c.kind == "" {
		c.kind = Game
	}
	c.names(files)
	c.weigh(files, report.Size)
	if !c.sound() {
		// Too big, or with names that nobody could serve: its files are not read.
		report.Findings = c.sorted()
		return report, nil
	}
	for _, f := range files {
		e, err := c.file(f)
		if err != nil {
			return Report{}, fmt.Errorf("%s: %w", f.Path, err)
		}
		report.Files = append(report.Files, e)
	}
	if c.manifest != nil {
		c.whole()
	}
	report.Hash = Tree(report.Files)
	report.Findings = c.sorted()
	return report, nil
}

const maxManifest = 256 << 10

func (c *checker) whichManifest(files []File) *File {
	var found []*File
	for i := range files {
		if p := files[i].Path; p == GameManifest || p == ModManifest {
			found = append(found, &files[i])
		}
	}
	switch len(found) {
	case 1:
		return found[0]
	case 0:
		fix := help["format"]
		for _, f := range files {
			if base := path.Base(f.Path); base == GameManifest || base == ModManifest {
				fix = Text{fmt.Sprintf("Há um em %s: envia essa pasta, e não a de cima.", path.Dir(f.Path)), fmt.Sprintf("There is one in %s: send that folder, and not the one above.", path.Dir(f.Path))}
				break
			}
		}
		c.add(Error, "manifest.missing", "", 0, Text{"Não há manifesto na raiz do pacote.", "There is no manifest at the root of the package."}, fix)
	default:
		c.add(Error, "manifest.two", "", 0, Text{"Há dois manifestos, e um pacote é uma coisa só.", "There are two manifests, and a package is one thing."},
			Text{"Fica com zwo-game.json num jogo, e com zwo-mod.json em tudo o resto.", "Keep zwo-game.json for a game, and zwo-mod.json for everything else."})
	}
	return nil
}

func (c *checker) ownHosts(hosts []string) {
	for _, h := range c.manifest.Network {
		if under(h, hosts) {
			c.add(Error, "network.host", c.kind.ManifestPath(), c.lines["network"], Text{fmt.Sprintf("%q é do Zwo. O que precisas do Zwo vem pelo SDK.", h), fmt.Sprintf("%q belongs to Zwo. What you need from Zwo comes through the SDK.", h)}, help["network"])
		} else if under(h, codeHosts) {
			c.add(Warning, "network.code", c.kind.ManifestPath(), c.lines["network"], Text{fmt.Sprintf("%q serve para distribuir programas, e só corre o que está no pacote.", h), fmt.Sprintf("%q is there to give out programs, and only what is in the package runs.", h)},
				Text{"Põe no pacote o que vais lá buscar.", "Put in the package what you fetch from there."})
		}
	}
}

// names looks at what the files are called.
func (c *checker) names(files []File) {
	seen := map[string]string{}
	for _, f := range files {
		if !ValidPath(f.Path) {
			fix := Text{fmt.Sprintf("Usa letras sem acentos, números, ., _ e -, sem espaços, com até %d pastas e %d caracteres.", maxDepth, maxPath),
				fmt.Sprintf("Use letters without accents, numbers, ., _ and -, without spaces, up to %d folders deep and %d characters.", maxDepth, maxPath)}
			if strings.HasPrefix(path.Base(f.Path), ".") {
				fix = Text{"Os nomes que começam por ponto são do teu computador ou têm segredos: deixa este de fora.", "Names that begin with a dot belong to your computer or hold secrets: leave this one out."}
			}
			c.add(Error, "path.shape", clip(f.Path), 0, Text{"Este nome não serve num pacote.", "This name does not work in a package."}, fix)
			continue
		}
		low := strings.ToLower(f.Path)
		if other, twice := seen[low]; twice {
			c.add(Error, "path.case", f.Path, 0, Text{fmt.Sprintf("Há outro ficheiro com o mesmo nome: %s.", other), fmt.Sprintf("There is another file with the same name: %s.", other)},
				Text{"Muda o nome de um deles. Há sistemas que não distinguem maiúsculas.", "Rename one of them. Some systems do not tell capitals apart."})
		}
		seen[low] = f.Path
		if kindOfFile(c.kind, f.Path) < 0 {
			c.unknownFile(f.Path)
		}
	}
}

func (c *checker) unknownFile(name string) {
	ext := strings.ToLower(path.Ext(name))
	in := kindName(c.kind)
	message := Text{fmt.Sprintf("Ficheiros %s não entram em %s.", ext, in.PT), fmt.Sprintf("%s files do not go into %s.", ext, in.EN)}
	fix := Text{"Tira-o do pacote. Se é um ficheiro de dados do teu motor, dá-lhe um nome que acabe em .bin.", "Take it out of the package. If it is a data file of your engine, give it a name that ends in .bin."}
	switch {
	case ext == "":
		message = Text{"Este ficheiro não diz de que tipo é.", "This file does not say what kind it is."}
	case c.kind == Mod && (ext == ".html" || ext == ".htm"):
		message = Text{"Um mod não tem páginas: a app é que desenha os ecrãs dele.", "A mod has no pages: the app draws its screens."}
		fix = Text{"Faz os ecrãs com os componentes de @zwosocial/mod/ui. Se queres uma página, faz um jogo web.", "Make the screens with the components of @zwosocial/mod/ui. If you want a page, make a web game."}
	case c.kind == Mod && (ext == ".ts" || ext == ".tsx" || ext == ".jsx"):
		message = Text{"Este é o código que escreves, e não o que corre.", "This is the code you write, and not the one that runs."}
		fix = Text{`Envia o que "zwo build" faz.`, `Send what "zwo build" makes.`}
	case c.kind != Game:
		fix = Text{"Tira-o do pacote.", "Take it out of the package."}
	}
	c.add(Error, "file.kind", name, 0, message, fix)
}

// weigh holds a package to the limits of its kind.
func (c *checker) weigh(files []File, all int64) {
	most := limits[c.kind]
	if len(files) > most.Files {
		in, n := fullest(files)
		c.add(Error, "size.files", "", 0,
			Text{fmt.Sprintf("Tem %d ficheiros, e cabem %d. Só em %s estão %d.", len(files), most.Files, in, n), fmt.Sprintf("It has %d files, and %d fit. %s alone has %d.", len(files), most.Files, in, n)},
			Text{"Envia a pasta que o teu motor exporta, e não a do projeto.", "Send the folder that your engine exports, and not the one of the project."})
	}
	if all > most.All {
		c.add(Error, "size.all", "", 0,
			Text{fmt.Sprintf("Pesa %s, e o máximo são %s.", weight(all), weight(most.All)), fmt.Sprintf("It weighs %s, and %s is the most.", weight(all), weight(most.All))},
			Text{"Comprime imagens em WebP e sons em OGG ou M4A, e tira o que não usas.", "Compress pictures to WebP and sounds to OGG or M4A, and take out what you do not use."})
	} else if c.kind == Game && all > 40*mb {
		c.add(Hint, "size.heavy", "", 0,
			Text{fmt.Sprintf("Pesa %s. Em dados móveis, muita gente desiste antes de abrir.", weight(all)), fmt.Sprintf("It weighs %s. On mobile data many people give up before it opens.", weight(all))},
			Text{"Comprime imagens em WebP e sons em OGG ou M4A.", "Compress pictures to WebP and sounds to OGG or M4A."})
	}
	for _, f := range files {
		c.sizes[f.Path] = f.Size
		if f.Size > most.One {
			c.add(Error, "size.one", f.Path, 0,
				Text{fmt.Sprintf("Este ficheiro pesa %s, e o máximo são %s.", weight(f.Size), weight(most.One)), fmt.Sprintf("This file weighs %s, and %s is the most.", weight(f.Size), weight(most.One))},
				Text{"Divide-o ou comprime-o.", "Split it or compress it."})
		}
	}
	if m := c.manifest; m != nil && most.Script > 0 && c.sizes[m.Script] > most.Script {
		c.add(Error, "size.script", m.Script, 0,
			Text{fmt.Sprintf("O código pesa %s, e o máximo é %s.", weight(c.sizes[m.Script]), weight(most.Script)), fmt.Sprintf("The code weighs %s, and %s is the most.", weight(c.sizes[m.Script]), weight(most.Script))},
			Text{"Tira bibliotecas de que não precisas, e põe imagens e dados em ficheiros à parte.", "Take out libraries that you do not need, and put pictures and data in files of their own."})
	}
}

func fullest(files []File) (string, int) {
	count := map[string]int{}
	for _, f := range files {
		in, _, deep := strings.Cut(f.Path, "/")
		if !deep {
			in = "/"
		}
		count[in]++
	}
	best, most := "/", 0
	for in, n := range count {
		if n > most || n == most && in < best {
			best, most = in, n
		}
	}
	return clip(best), most
}

// sound says whether the files can be read at all: that there are not too many,
// that they are not too big, and that each has a name.
func (c *checker) sound() bool {
	return !slices.ContainsFunc(c.list, func(f Finding) bool {
		return f.Rule == "size.files" || f.Rule == "size.all" || f.Rule == "size.one" || f.Rule == "path.shape"
	})
}

func read(f File) ([]byte, error) {
	r, err := f.Open()
	if err != nil {
		return nil, err
	}
	defer r.Close() //nolint:errcheck
	buf := bytes.NewBuffer(make([]byte, 0, f.Size+bytes.MinRead))
	if _, err := io.Copy(buf, io.LimitReader(r, f.Size+1)); err != nil {
		return nil, err
	}
	if int64(buf.Len()) != f.Size {
		return nil, ErrChanged
	}
	return buf.Bytes(), nil
}

// length counts what is written to it.
type length int64

func (n *length) Write(b []byte) (int, error) { *n += length(len(b)); return len(b), nil }

// file reads one file as little as it can, and takes its hash if nobody did.
func (c *checker) file(f File) (Entry, error) {
	e := Entry{Path: f.Path, SHA256: f.SHA256, Size: f.Size}
	kind := kindOfFile(c.kind, f.Path)
	if kind == opaque || kind < 0 || kind == picture {
		if f.SHA256 != "" && kind != picture {
			return e, nil
		}
		r, err := f.Open()
		if err != nil {
			return e, err
		}
		defer r.Close() //nolint:errcheck
		if f.SHA256 != "" {
			c.picture(f.Path, r)
			return e, nil
		}
		sum, n := sha256.New(), length(0)
		all := io.TeeReader(r, io.MultiWriter(sum, &n))
		if kind == picture {
			c.picture(f.Path, all)
		}
		if _, err := io.Copy(io.Discard, all); err != nil {
			return e, err
		}
		if int64(n) != f.Size {
			return e, ErrChanged
		}
		e.SHA256 = hex.EncodeToString(sum.Sum(nil))
		return e, nil
	}
	src, err := read(f)
	if err != nil {
		return e, err
	}
	if f.SHA256 == "" {
		sum := sha256.Sum256(src)
		e.SHA256 = hex.EncodeToString(sum[:])
	}
	c.look(f.Path, kind, src)
	if path.Ext(f.Path) == ".sksl" {
		c.sksl(f.Path, src)
	}
	if m := c.manifest; m != nil && f.Path != m.Kind.ManifestPath() {
		switch f.Path {
		case m.Theme:
			c.theme(f.Path, src)
		case m.Filter:
			c.filter(f.Path, src)
		}
	}
	return e, nil
}

// whole is what can only be said when every file was seen.
func (c *checker) whole() {
	m := c.manifest
	file := m.Kind.ManifestPath()
	for _, need := range []struct{ field, name string }{{"entry", m.Entry}, {"script", m.Script}, {"theme", m.Theme}, {"filter", m.Filter}} {
		if need.name != "" && !c.has(need.name) {
			c.add(Error, "manifest."+need.field, file, c.lines[need.field],
				Text{fmt.Sprintf("%q não está no pacote.", need.name), fmt.Sprintf("%q is not in the package.", need.name)}, help[need.field])
		}
	}
	if m.Kind == Mod {
		for name := range c.sizes {
			if path.Ext(name) == ".js" && name != m.Script {
				c.add(Error, "file.kind", name, 0, Text{"Um mod tem um só ficheiro de código, e este não é o que o manifesto diz.", "A mod has a single file of code, and this is not the one the manifest names."},
					Text{`"zwo build" junta tudo num só.`, `"zwo build" puts it all in one.`})
			}
		}
	}
	for _, f := range c.after {
		f()
	}
	c.faces()
	c.said()
}

// linesOf is where each field of a manifest is.
func linesOf(src []byte) map[string]int {
	out := map[string]int{}
	if root, err := parseJSON(withoutMark(src)); err == nil {
		if o, ok := root.object(); ok {
			for k, n := range o.fields {
				out[k] = n.line
			}
		}
	}
	return out
}

// withoutMark takes away what some editors put before the first letter.
func withoutMark(src []byte) []byte { return bytes.TrimPrefix(src, []byte("\xef\xbb\xbf")) }
