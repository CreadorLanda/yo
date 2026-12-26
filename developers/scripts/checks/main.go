// Reads the check of the server (server/internal/platform/creations) and writes, in
// JSON, every rule that it has: its level, what it says in both languages and what to do.
// The page of the checks is made from this, so it cannot say something else.
//
//	go run main.go ../../../server/internal/platform/creations
//	go run main.go ../../../server/internal/platform/creations help
package main

import (
	"cmp"
	"encoding/json"
	"fmt"
	"go/ast"
	"go/constant"
	"go/importer"
	"go/parser"
	"go/token"
	"go/types"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

type text struct {
	PT string `json:"pt"`
	EN string `json:"en"`
}
type said struct {
	Rule  string `json:"rule"`
	Level string `json:"level"`
	Say   text   `json:"say"`
	Fix   text   `json:"fix"`
}

type reader struct {
	info *types.Info
	help map[string]text
	out  []said
	// What a name holds in the function that is being read: `fix := Text{…}` may be written over in a `case`.
	names map[string][]held
	file  string
}

// held is one thing that a name was given, and the `case` that it was given in.
type held struct {
	is ast.Expr
	in ast.Node
}
type pair struct {
	text
	in ast.Node
}

var (
	verb = regexp.MustCompile(`%(?:\.\d+)?[a-z]`)
	dots = regexp.MustCompile(`…{2,}`)
)

func main() {
	fset := token.NewFileSet()
	packages, err := parser.ParseDir(fset, os.Args[1], func(f os.FileInfo) bool { return !strings.HasSuffix(f.Name(), "_test.go") }, 0)
	if err != nil {
		panic(err)
	}
	pkg := packages["creations"]
	var files []*ast.File
	for _, name := range slices.Sorted(func(yield func(string) bool) {
		for n := range pkg.Files {
			if !yield(n) {
				return
			}
		}
	}) {
		files = append(files, pkg.Files[name])
	}
	r := &reader{info: &types.Info{Types: map[ast.Expr]types.TypeAndValue{}}, help: map[string]text{}}
	// Only for what the constants are worth. What it imports from elsewhere may be missing.
	conf := types.Config{Importer: importer.Default(), Error: func(error) {}}
	_, _ = conf.Check("creations", fset, files, r.info)

	for _, f := range files {
		for _, d := range f.Decls {
			if g, ok := d.(*ast.GenDecl); ok {
				r.table(g)
			}
		}
	}
	// With "help", only what each field of the manifest is.
	if len(os.Args) > 2 && os.Args[2] == "help" {
		write(r.help)
		return
	}
	for _, f := range files {
		r.file = filepath.Base(fset.Position(f.Pos()).Filename)
		for _, d := range f.Decls {
			if fn, ok := d.(*ast.FuncDecl); ok && fn.Body != nil {
				r.function(fn)
			}
		}
	}
	slices.SortStableFunc(r.out, func(a, b said) int { return cmp.Compare(a.Rule, b.Rule) })
	var out []said
	for _, it := range r.out {
		if !slices.Contains(out, it) {
			out = append(out, it)
		}
	}
	write(out)
}

func write(v any) {
	e := json.NewEncoder(os.Stdout)
	e.SetEscapeHTML(false)
	e.SetIndent("", " ")
	if err := e.Encode(v); err != nil {
		panic(err)
	}
}

// table reads `help`, and the words that the names of creations are searched for.
func (r *reader) table(g *ast.GenDecl) {
	for _, s := range g.Specs {
		v, ok := s.(*ast.ValueSpec)
		if !ok || len(v.Values) != 1 {
			continue
		}
		list, ok := v.Values[0].(*ast.CompositeLit)
		if !ok {
			continue
		}
		switch v.Names[0].Name {
		case "help":
			for _, e := range list.Elts {
				kv := e.(*ast.KeyValueExpr)
				r.help[r.one(kv.Key)] = r.pair(kv.Value.(*ast.CompositeLit))
			}
		case "watched":
			for _, e := range list.Elts {
				it := e.(*ast.CompositeLit).Elts
				why := r.pair(it[2].(*ast.CompositeLit))
				say := text{"“…”, em “…”, " + why.PT + ". Quem revê vai olhar para isto.", "“…”, in “…”, " + why.EN + ". Whoever reviews it will look at this."}
				r.out = append(r.out, said{r.one(it[0]), "warning", say, r.pair(it[3].(*ast.CompositeLit))})
			}
		}
	}
}

func (r *reader) function(fn *ast.FuncDecl) {
	r.names = map[string][]held{}
	var clauses []ast.Node
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		if c, ok := n.(*ast.CaseClause); ok {
			clauses = append(clauses, c)
		}
		return true
	})
	// The innermost one that something is in.
	in := func(n ast.Node) (it ast.Node) {
		for _, c := range clauses {
			if c.Pos() <= n.Pos() && n.End() <= c.End() {
				it = c
			}
		}
		return
	}
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		if a, ok := n.(*ast.AssignStmt); ok && len(a.Lhs) == len(a.Rhs) {
			for i, l := range a.Lhs {
				if id, ok := l.(*ast.Ident); ok {
					r.names[id.Name] = append(r.names[id.Name], held{a.Rhs[i], in(a)})
				}
			}
		}
		// for _, need := range []struct{…}{{"entry", …}, …}
		if s, ok := n.(*ast.RangeStmt); ok {
			if id, ok := s.Value.(*ast.Ident); ok {
				if list, ok := s.X.(*ast.CompositeLit); ok {
					for _, e := range list.Elts {
						r.names[id.Name] = append(r.names[id.Name], held{e, nil})
					}
				}
			}
		}
		return true
	})
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		c, ok := n.(*ast.CallExpr)
		if !ok {
			return true
		}
		called := ""
		switch f := c.Fun.(type) {
		case *ast.SelectorExpr:
			called = f.Sel.Name
		case *ast.Ident:
			called = f.Name
		}
		a := c.Args
		switch {
		case called == "add" && len(a) == 6:
			r.say(a[0], r.many(a[1]), r.texts(a[4]), r.texts(a[5]))
		case called == "once" && len(a) == 5:
			r.say(a[0], r.many(a[1]), r.texts(a[3]), r.texts(a[4]))
		case called == "wrong" && len(a) == 4 && fn.Name.Name != "wrong":
			// Inside a board, a field is called by where it is.
			name := r.many(a[0])
			if x, ok := c.Fun.(*ast.SelectorExpr).X.(*ast.Ident); ok && x.Name == "in" {
				name = []string{"leaderboards"}
			}
			for _, n := range name {
				r.put("manifest."+n, "error", text{r.one(a[2]), r.one(a[3])}, r.help[n])
			}
			if name == nil {
				r.put("manifest.*", "error", text{r.one(a[2]), r.one(a[3])}, text{"", ""})
			}
		case called == "say" && len(a) == 4 && fn.Name.Name != "wrong":
			for _, n := range r.many(a[1]) {
				for _, t := range r.texts(a[3]) {
					r.put("manifest."+n, r.level(a[0]), t.text, r.help[n])
				}
			}
		case (called == "bad") && len(a) == 5:
			rule := "theme.shape"
			if r.file == "filter.go" {
				rule = "filter.shape"
			}
			r.put(rule, "error", text{r.one(a[1]), r.one(a[2])}, text{r.one(a[3]), r.one(a[4])})
		}
		return true
	})
}

func (r *reader) say(level ast.Expr, rules []string, says, fixes []pair) {
	for n, rule := range rules {
		for _, s := range says {
			fix := text{}
			switch {
			case len(rules) > 1 && len(fixes) == len(rules):
				fix = fixes[n].text
			case len(fixes) > 0:
				// What to do is said in the same case as what is wrong, or before all of them.
				fix = fixes[0].text
				for _, f := range fixes {
					if f.in != nil && f.in == s.in {
						fix = f.text
					}
				}
			}
			r.put(rule, r.level(level), s.text, fix)
		}
	}
}
func (r *reader) put(rule, level string, say, fix text) {
	if strings.Trim(say.EN, " …") == "" {
		return
	}
	say.PT, say.EN = dots.ReplaceAllString(say.PT, "…"), dots.ReplaceAllString(say.EN, "…")
	r.out = append(r.out, said{rule, level, say, fix})
}

func (r *reader) level(e ast.Expr) string {
	switch id, _ := e.(*ast.Ident); {
	case id == nil:
		// A key is an error, but for the ones that are made to be seen.
		return "error"
	case id.Name == "Error" || id.Name == "Warning" || id.Name == "Hint":
		return strings.ToLower(id.Name)
	case len(r.names[id.Name]) > 0:
		return r.level(r.names[id.Name][0].is)
	}
	return "error"
}

// texts is every pair of words that an expression may be.
func (r *reader) texts(e ast.Expr) []pair {
	switch v := e.(type) {
	case *ast.CompositeLit:
		return []pair{{r.pair(v), nil}}
	case *ast.Ident:
		var out []pair
		for _, it := range r.names[v.Name] {
			for _, t := range r.texts(it.is) {
				out = append(out, pair{t.text, it.in})
			}
		}
		return out
	case *ast.IndexExpr:
		var out []pair
		for _, name := range r.many(v.Index) {
			out = append(out, pair{r.help[name], nil})
		}
		return out
	}
	return nil
}
func (r *reader) pair(c *ast.CompositeLit) text {
	if len(c.Elts) != 2 {
		return text{}
	}
	return text{dots.ReplaceAllString(r.one(c.Elts[0]), "…"), dots.ReplaceAllString(r.one(c.Elts[1]), "…")}
}

// many is every text that an expression may be: a name of a range has as many as the list.
func (r *reader) many(e ast.Expr) []string {
	switch v := e.(type) {
	case *ast.BinaryExpr:
		var out []string
		for _, a := range r.many(v.X) {
			for _, b := range r.many(v.Y) {
				out = append(out, a+b)
			}
		}
		return out
	case *ast.SelectorExpr:
		id, ok := v.X.(*ast.Ident)
		if !ok {
			return nil
		}
		var out []string
		for _, it := range r.names[id.Name] {
			if c, ok := it.is.(*ast.CompositeLit); ok && len(c.Elts) > 0 {
				out = append(out, r.one(c.Elts[0]))
			}
		}
		return out
	case *ast.BasicLit:
		return []string{r.one(v)}
	}
	return nil
}

func (r *reader) one(e ast.Expr) string {
	if v := r.info.Types[e].Value; v != nil {
		if v.Kind() == constant.String {
			return constant.StringVal(v)
		}
		return v.ExactString()
	}
	switch v := e.(type) {
	case *ast.BasicLit:
		s, _ := strconv.Unquote(v.Value)
		return s
	case *ast.BinaryExpr:
		return r.one(v.X) + r.one(v.Y)
	case *ast.CallExpr:
		if f, ok := v.Fun.(*ast.Ident); ok && f.Name == "weight" {
			if n := r.info.Types[v.Args[0]].Value; n != nil {
				i, _ := constant.Int64Val(constant.ToInt(n))
				if i >= 1<<20 {
					return strings.TrimSuffix(fmt.Sprintf("%.1f", float64(i)/(1<<20)), ".0") + " MB"
				}
				return fmt.Sprintf("%d KB", i>>10)
			}
		}
		if f, ok := v.Fun.(*ast.SelectorExpr); ok && f.Sel.Name == "Sprintf" {
			i := 0
			return verb.ReplaceAllStringFunc(r.one(v.Args[0]), func(which string) string {
				i++
				it := "…"
				if i < len(v.Args) {
					it = r.one(v.Args[i])
				}
				if which == "%q" {
					return "“" + it + "”"
				}
				return it
			})
		}
	}
	return "…"
}
