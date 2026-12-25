package creations

import (
	"bytes"
	"strings"
)

// element is a tag that opens something in a page, with what a script or a
// style has inside.
type element struct {
	name       string
	attributes map[string]string
	// The tag is at src[at:begin], and what is in it at src[begin:end].
	at, begin, end int
}

func isTagEnd(b byte) bool { return isSpace(b) || b == '\f' || b == '/' || b == '>' }

// elements goes through the tags of a page as a browser does: what looks like a
// tag inside a comment, a title or a script is none.
func elements(src []byte, visit func(element)) {
	for i := 0; i < len(src); {
		open := bytes.IndexByte(src[i:], '<')
		if open < 0 {
			return
		}
		i += open
		rest := src[i:]
		switch {
		case bytes.HasPrefix(rest, []byte("<!--")):
			i += commentEnd(rest)
		case len(rest) > 1 && (rest[1] == '!' || rest[1] == '?' || rest[1] == '/'):
			i += after(rest, 1, '>')
		case len(rest) > 1 && (rest[1]|0x20 >= 'a' && rest[1]|0x20 <= 'z'):
			e := element{at: i}
			i = e.read(src)
			e.begin, e.end = i, i
			switch e.name {
			case "script":
				e.end = scriptEnd(src, i)
			case "style", "title", "textarea", "xmp", "noembed", "noframes", "iframe":
				e.end = closing(src, i, e.name)
			case "plaintext":
				e.end = len(src)
			}
			i = e.end
			visit(e)
		default:
			i++
		}
	}
}

// after is how far the first b is, counting it, or all there is.
func after(src []byte, from int, b byte) int {
	if n := bytes.IndexByte(src[from:], b); n >= 0 {
		return from + n + 1
	}
	return len(src)
}

func commentEnd(src []byte) int {
	for _, early := range []string{"<!-->", "<!--->"} {
		if bytes.HasPrefix(src, []byte(early)) {
			return len(early)
		}
	}
	end := len(src)
	for _, mark := range []string{"-->", "--!>"} {
		if n := bytes.Index(src[4:], []byte(mark)); n >= 0 {
			end = min(end, 4+n+len(mark))
		}
	}
	return end
}

// read takes the name and the attributes of a tag, and says where it ends. Of an
// attribute that is there twice, the first one counts.
func (e *element) read(src []byte) int {
	i := e.at + 1
	for i < len(src) && !isTagEnd(src[i]) {
		i++
	}
	e.name = strings.ToLower(string(src[e.at+1 : i]))
	e.attributes = map[string]string{}
	for i < len(src) {
		if isSpace(src[i]) || src[i] == '\f' || src[i] == '/' {
			i++
			continue
		}
		if src[i] == '>' {
			return i + 1
		}
		from := i
		for i++; i < len(src) && !isTagEnd(src[i]) && src[i] != '='; i++ {
		}
		name, value := strings.ToLower(string(src[from:i])), ""
		at := i
		for at < len(src) && (isSpace(src[at]) || src[at] == '\f') {
			at++
		}
		if at < len(src) && src[at] == '=' {
			for i = at + 1; i < len(src) && (isSpace(src[i]) || src[i] == '\f'); i++ {
			}
			from = i
			switch {
			case i < len(src) && (src[i] == '"' || src[i] == '\''):
				quote := src[i]
				i += after(src[i:], 1, quote)
				value = string(src[from+1 : max(from+1, i-1)])
			default:
				for i < len(src) && !isSpace(src[i]) && src[i] != '>' {
					i++
				}
				value = string(src[from:i])
			}
		}
		if _, twice := e.attributes[name]; !twice {
			e.attributes[name] = value
		}
	}
	return i
}

// closing is where the end of an element is written.
func closing(src []byte, from int, name string) int {
	for at := from; ; at++ {
		n := bytes.Index(src[at:], []byte("</"))
		if n < 0 {
			return len(src)
		}
		if at += n; isTag(src[at+1:], "/"+name) {
			return at
		}
	}
}

func isTag(src []byte, name string) bool {
	return len(src) > len(name) && bytes.EqualFold(src[:len(name)], []byte(name)) && isTagEnd(src[len(name)])
}

// scriptEnd is where a script ends. Inside "<!--", which was there for browsers
// that knew no scripts, one that opens another has to close it first.
func scriptEnd(src []byte, from int) int {
	hidden, twice := false, false
	for at := from; at < len(src); at++ {
		switch src[at] {
		case '<':
			rest := src[at+1:]
			switch {
			case !hidden && bytes.HasPrefix(rest, []byte("!--")):
				hidden = true
			case isTag(rest, "/script"):
				if !twice {
					return at
				}
				twice = false
			case hidden && isTag(rest, "script"):
				twice = true
			}
		case '-':
			if hidden && bytes.HasPrefix(src[at:], []byte("-->")) {
				hidden, twice = false, false
			}
		}
	}
	return len(src)
}

// isProgram says whether a browser runs a script with this type.
func isProgram(kind string) bool {
	kind, _, _ = strings.Cut(strings.ToLower(strings.TrimSpace(kind)), ";")
	return kind == "" || kind == "module" || strings.HasSuffix(kind, "/javascript") || strings.HasSuffix(kind, "/ecmascript")
}

// MaxInline is how many programs a page may have written inside it. Each one is
// named in the policy that the page goes out with, which is a header.
const MaxInline = 40

// InlineScripts are the programs that are written inside a page, as a browser
// will take their hash: the lines of a page all end the same way in it. What is
// in a script and is no program is left out: rules to fetch pages ahead of time,
// for one, are a way out of a closed page.
func InlineScripts(page []byte) [][]byte {
	var out [][]byte
	elements(page, func(e element) {
		if e.name != "script" || e.end == e.begin || len(out) == MaxInline {
			return
		}
		kind := e.attributes["type"]
		if _, file := e.attributes["src"]; file || !isProgram(kind) && !strings.EqualFold(kind, "importmap") {
			return
		}
		inside := bytes.ReplaceAll(page[e.begin:e.end], []byte("\r\n"), []byte("\n"))
		inside = bytes.ReplaceAll(inside, []byte("\r"), []byte("\n"))
		out = append(out, bytes.ToValidUTF8(inside, []byte("\ufffd")))
	})
	return out
}

// OpenErrors lets each script that a page brings in say what went wrong in it.
// The page of a game has no origin, so its own files are strangers to it, and of
// an error in a stranger a browser says "Script error." and nothing else.
func OpenErrors(page []byte) []byte {
	const tag, more = "<script", " crossorigin"
	var out []byte
	done := 0
	elements(page, func(e element) {
		_, file := e.attributes["src"]
		if _, said := e.attributes["crossorigin"]; e.name == "script" && file && !said {
			at := e.at + len(tag)
			out = append(append(out, page[done:at]...), more...)
			done = at
		}
	})
	if done == 0 {
		return page
	}
	return append(out, page[done:]...)
}
