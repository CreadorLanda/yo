package creations

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

// node is a value of a JSON file that remembers the line it is on, so that
// what is wrong with it can be pointed at.
type node struct {
	line  int
	value any // string, json.Number, bool, nil, *object or []*node
}

type object struct {
	keys   []string
	fields map[string]*node
}

const deepest = 32

var (
	errTwice = errors.New("the same name twice")
	errDeep  = errors.New("too deep")
)

// jsonError is where a JSON file stops being one.
type jsonError struct {
	line int
	name string // of the field that is there twice
	err  error
}

func (e *jsonError) Error() string { return fmt.Sprintf("line %d: %v", e.line, e.err) }
func (e *jsonError) Unwrap() error { return e.err }

func lineAt(src []byte, at int64) int {
	return 1 + bytes.Count(src[:min(max(at, 0), int64(len(src)))], []byte{'\n'})
}

// parseJSON reads a file whole. A name that is there twice is an error: which of
// the two counts depends on who reads, and what was reviewed has to be what runs.
func parseJSON(src []byte) (*node, *jsonError) {
	var whole json.RawMessage
	if err := json.Unmarshal(src, &whole); err != nil {
		var at *json.SyntaxError
		if errors.As(err, &at) {
			return nil, &jsonError{line: lineAt(src, at.Offset), err: err}
		}
		return nil, &jsonError{line: 1, err: err}
	}
	dec := json.NewDecoder(bytes.NewReader(src))
	dec.UseNumber()
	p := &jsonReader{src: src, dec: dec, line: 1}
	n, err := p.value(0)
	if err != nil {
		var known *jsonError
		if errors.As(err, &known) {
			return nil, known
		}
		return nil, &jsonError{line: p.line, err: err}
	}
	return n, nil
}

type jsonReader struct {
	src  []byte
	dec  *json.Decoder
	at   int64
	line int
}

func (p *jsonReader) token() (json.Token, error) {
	t, err := p.dec.Token()
	to := p.dec.InputOffset()
	p.line += bytes.Count(p.src[p.at:to], []byte{'\n'})
	p.at = to
	return t, err
}

func (p *jsonReader) value(depth int) (*node, error) {
	t, err := p.token()
	if err != nil {
		return nil, err
	}
	return p.rest(t, depth)
}

func (p *jsonReader) rest(t json.Token, depth int) (*node, error) {
	n := &node{line: p.line}
	d, ok := t.(json.Delim)
	if !ok {
		n.value = t
		return n, nil
	}
	if depth >= deepest {
		return nil, &jsonError{line: p.line, err: errDeep}
	}
	if d == '[' {
		list := []*node{}
		for p.dec.More() {
			it, err := p.value(depth + 1)
			if err != nil {
				return nil, err
			}
			list = append(list, it)
		}
		n.value = list
	} else {
		o := &object{fields: map[string]*node{}}
		for p.dec.More() {
			k, err := p.token()
			if err != nil {
				return nil, err
			}
			name, _ := k.(string)
			if o.fields[name] != nil {
				return nil, &jsonError{line: p.line, name: name, err: errTwice}
			}
			it, err := p.value(depth + 1)
			if err != nil {
				return nil, err
			}
			o.keys = append(o.keys, name)
			o.fields[name] = it
		}
		n.value = o
	}
	_, err := p.token()
	return n, err
}

func (n *node) object() (*object, bool) {
	if n == nil {
		return nil, false
	}
	o, ok := n.value.(*object)
	return o, ok
}

func (n *node) list() ([]*node, bool) {
	if n == nil {
		return nil, false
	}
	l, ok := n.value.([]*node)
	return l, ok
}

func (n *node) text() (string, bool) {
	if n == nil {
		return "", false
	}
	s, ok := n.value.(string)
	return s, ok
}

func (n *node) number() (float64, bool) {
	if n == nil {
		return 0, false
	}
	v, ok := n.value.(json.Number)
	if !ok {
		return 0, false
	}
	f, err := v.Float64()
	return f, err == nil
}

func (n *node) whole() (int, bool) {
	f, ok := n.number()
	if !ok || f != float64(int64(f)) || f > 1<<53 || f < -(1<<53) {
		return 0, false
	}
	return int(f), true
}

func (n *node) empty() bool { return n == nil || n.value == nil }

// nearest is the word of a list that somebody most likely meant, or nothing.
func nearest(word string, list []string) string {
	best, least := "", 3
	for _, w := range list {
		if d := distance(strings.ToLower(word), strings.ToLower(w)); d < least && d < max(len(w), 2)/2+1 {
			best, least = w, d
		}
	}
	return best
}

func distance(a, b string) int {
	if len(a) > 64 || len(b) > 64 {
		return 64
	}
	row := make([]int, len(b)+1)
	for i := range row {
		row[i] = i
	}
	for i := 1; i <= len(a); i++ {
		diagonal := row[0]
		row[0] = i
		for j := 1; j <= len(b); j++ {
			cost := diagonal
			if a[i-1] != b[j-1] {
				cost++
			}
			diagonal = row[j]
			row[j] = min(row[j]+1, row[j-1]+1, cost)
		}
	}
	return row[len(b)]
}
