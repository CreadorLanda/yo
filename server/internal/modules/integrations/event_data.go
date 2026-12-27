package integrations

import (
	"bytes"
	"encoding/json"
	"maps"
	"slices"
	"strings"
)

// data is what a service said about an event. The provider keeps the shape the
// service gave it, so every field may be missing.
type data map[string]any

// text is the first of the fields that holds something. A dot goes one level
// down: "author.name". True is "true", and false is nothing.
func (d data) text(paths ...string) string {
	for _, p := range paths {
		var v any = map[string]any(d)
		for _, key := range strings.Split(p, ".") {
			m, _ := v.(map[string]any)
			v = m[key]
		}
		switch x := v.(type) {
		case string:
			if s := oneLine(x); s != "" {
				return s
			}
		case json.Number:
			return x.String()
		case bool:
			if x {
				return "true"
			}
		}
	}
	return ""
}

// oneLine takes line breaks and doubled spaces out of what someone wrote.
func oneLine(s string) string { return strings.Join(strings.Fields(s), " ") }

// said is "Ana: the thing", or whichever half there is.
func said(who, what string) string {
	if who == "" || what == "" {
		return who + what
	}
	return who + ": " + what
}

// list is a field that holds several things.
func (d data) list(key string) []data {
	all, _ := d[key].([]any)
	var out []data
	for _, v := range all {
		if m, ok := v.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

// find is the first of the paths that leads somewhere, from the outside in:
// providers wrap answers differently, and what is asked for is near the top.
func find(raw json.RawMessage, paths ...string) string {
	level := []any{decode(raw)}
	for len(level) > 0 {
		var next []any
		for _, v := range level {
			switch x := v.(type) {
			case map[string]any:
				if s := data(x).text(paths...); s != "" {
					return s
				}
				for _, k := range slices.Sorted(maps.Keys(x)) {
					next = append(next, x[k])
				}
			case []any:
				next = append(next, x...)
			}
		}
		level = next
	}
	return ""
}

func decode(raw json.RawMessage) any {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var v any
	if dec.Decode(&v) != nil {
		return nil
	}
	return v
}
