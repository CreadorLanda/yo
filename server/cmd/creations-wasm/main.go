//go:build js && wasm

// Command creations-wasm is the check of the server for whoever is not on it:
// `zwo check` runs it on a laptop, and says there exactly what the server will
// say. build.sh makes it.
//
// It puts two functions on globalThis, and each answers with JSON:
//
//	zwoCheck(kind: string | null, files: { path, size, read(): Uint8Array, sha256? }[], options?: { team?: boolean })
//	  → { kind, manifest, hash, size, files: [{ path, sha256, size }], findings } or { error }
//	zwoFormats()
//	  → the categories, permissions, limits, ages and kinds of file of each kind
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"syscall/js"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// scratch holds the bytes of the one file that is being looked at. The memory
// of a WebAssembly program never gets smaller, so it is not asked for again.
var scratch []byte

func main() {
	js.Global().Set("zwoCheck", js.FuncOf(func(_ js.Value, args []js.Value) (out any) {
		defer func() {
			if it := recover(); it != nil {
				out = answer(map[string]string{"error": fmt.Sprint(it)})
			}
		}()
		report, err := check(args)
		if err != nil {
			return answer(map[string]string{"error": err.Error()})
		}
		return answer(report)
	}))
	js.Global().Set("zwoFormats", js.FuncOf(func(js.Value, []js.Value) any { return answer(creations.Known()) }))
	select {}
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
		o.Team = args[2].Get("team").Truthy()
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
	from := file.Call("read")
	if !from.InstanceOf(js.Global().Get("Uint8Array")) {
		return nil, fmt.Errorf("%s: read() has to give a Uint8Array", file.Get("path").String())
	}
	n := from.Get("byteLength").Int()
	if cap(scratch) < n {
		scratch = nil
		scratch = make([]byte, n)
	}
	js.CopyBytesToGo(scratch[:n], from)
	return io.NopCloser(bytes.NewReader(scratch[:n])), nil
}
