//go:build js && wasm

// Command creations-wasm is the check of the server for whoever is not on it:
// `zwo check` runs it on a laptop, and says there exactly what the server will
// say. build.sh makes it.
//
// It puts three functions on globalThis, and each answers with JSON:
//
//	zwoCheck(kind: string | null, files: { path, size, read(): Uint8Array, sha256? }[], options?: { team?: boolean, public?: boolean })
//	  → { kind, manifest, hash, size, files: [{ path, sha256, size }], findings } or { error }
//	    public is for what is about to go to the gallery: what only testers may
//	    have is then an error, and a warning without it
//	zwoFormats()
//	  → the categories, permissions, limits, ages and kinds of file of each kind
//	zwoPage(path: string, html: Uint8Array | null, { dir, apps?, network?, probe?, more? })
//	  → { rules, headers, html? }: how one file of a game goes out, the page with
//	    what runs before it. dir is host and path, "localhost:4100/g/id/hash-rules/",
//	    and more are scripts of whoever serves it. For a page html is given and
//	    comes back changed; for any other file it is null.
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"syscall/js"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// scratch holds the bytes of the one file that is being looked at. The memory
// of a WebAssembly program never gets smaller, so it is not asked for again.
var scratch []byte

func main() {
	export("zwoCheck", func(args []js.Value) (any, error) { return check(args) })
	export("zwoFormats", func([]js.Value) (any, error) { return creations.Known(), nil })
	export("zwoPage", page)
	select {}
}

// export answers with words when something goes wrong: a program that ends here
// takes every check after it with it.
func export(name string, f func(args []js.Value) (any, error)) {
	js.Global().Set(name, js.FuncOf(func(_ js.Value, args []js.Value) (out any) {
		defer func() {
			if it := recover(); it != nil {
				out = answer(map[string]string{"error": fmt.Sprint(it)})
			}
		}()
		v, err := f(args)
		if err != nil {
			return answer(map[string]string{"error": err.Error()})
		}
		return answer(v)
	}))
}

func answer(v any) string {
	b, err := json.Marshal(v)
	if err != nil {
		return `{"error":"no answer"}`
	}
	return string(b)
}

func check(args []js.Value) (creations.Report, error) {
	if len(args) < 2 || !args[1].InstanceOf(js.Global().Get("Array")) {
		return creations.Report{}, fmt.Errorf("zwoCheck takes a kind, or null, and a list of files")
	}
	kind := creations.Kind("")
	if args[0].Type() == js.TypeString {
		if kind = creations.Kind(args[0].String()); kind != "" && !kind.Valid() {
			return creations.Report{}, fmt.Errorf("there is no kind called %q", string(kind))
		}
	}
	var o creations.Options
	if len(args) > 2 && args[2].Type() == js.TypeObject {
		o.Team, o.Public = args[2].Get("team").Truthy(), args[2].Get("public").Truthy()
	}
	files := make([]creations.File, args[1].Length())
	for i := range files {
		it := args[1].Index(i)
		files[i] = creations.File{Path: it.Get("path").String(), Size: int64(it.Get("size").Float()), Open: func() (io.ReadCloser, error) { return open(it) }}
		if known := it.Get("sha256"); known.Type() == js.TypeString && creations.ValidHash(known.String()) {
			files[i].SHA256 = known.String()
		}
	}
	return creations.Check(kind, files, o)
}

func open(file js.Value) (io.ReadCloser, error) {
	b, err := bytesOf(file.Call("read"))
	if err != nil {
		return nil, fmt.Errorf("%s: read() %w", file.Get("path").String(), err)
	}
	return io.NopCloser(bytes.NewReader(b)), nil
}

func bytesOf(from js.Value) ([]byte, error) {
	if !from.InstanceOf(js.Global().Get("Uint8Array")) {
		return nil, fmt.Errorf("has to give a Uint8Array")
	}
	n := from.Get("byteLength").Int()
	if cap(scratch) < n {
		scratch = nil
		scratch = make([]byte, n)
	}
	js.CopyBytesToGo(scratch[:n], from)
	return scratch[:n], nil
}

func texts(list js.Value) []string {
	if list.Type() != js.TypeObject {
		return nil
	}
	out := make([]string, list.Length())
	for i := range out {
		out[i] = list.Index(i).String()
	}
	return out
}

func page(args []js.Value) (any, error) {
	if len(args) < 3 || args[2].Type() != js.TypeObject {
		return nil, fmt.Errorf("zwoPage takes a path, the bytes of a page, or null, and { dir }")
	}
	name, o := args[0].String(), args[2]
	rules := closed.Rules{Apps: texts(o.Get("apps")), Hosts: texts(o.Get("network")), Probe: o.Get("probe").Truthy(), More: texts(o.Get("more"))}
	kind, encoding := closed.Type(name)
	out := struct {
		Rules   string            `json:"rules"`
		Headers map[string]string `json:"headers"`
		HTML    string            `json:"html,omitempty"`
	}{Rules: rules.ID(), Headers: closed.Always()}
	policy := rules.Policy(o.Get("dir").String(), name)
	if closed.IsPage(name) && !args[1].IsNull() {
		html, err := bytesOf(args[1])
		if err != nil {
			return nil, fmt.Errorf("the page %w", err)
		}
		html, policy = rules.Page(o.Get("dir").String(), html)
		out.HTML = string(html)
	}
	out.Headers["Content-Type"], out.Headers["Content-Security-Policy"] = kind, policy
	if encoding != "" {
		out.Headers["Content-Encoding"] = encoding
	}
	return out, nil
}
