package creations

import "slices"

// What a stretch of a script is.
type stretch int

const (
	code stretch = iota
	literal
	comment
	pattern
)

// The words after which a slash begins a pattern, and does not divide.
var beforePattern = map[string]bool{
	"return": true, "typeof": true, "case": true, "in": true, "of": true, "delete": true, "void": true, "throw": true, "new": true,
	"else": true, "do": true, "instanceof": true, "yield": true, "await": true,
}

// The words whose parentheses are followed by a statement.
var beforeStatement = map[string]bool{"if": true, "while": true, "for": true, "with": true}

func isWord(b byte) bool {
	return b >= 'a' && b <= 'z' || b >= 'A' && b <= 'Z' || b >= '0' && b <= '9' || b == '_' || b == '$' || b >= 0x80
}

func isSpace(b byte) bool { return b == ' ' || b == '\n' || b == '\t' || b == '\r' }

// lexJS tells code from what is only text in it, in one pass and with no memory
// to speak of: a bundle can weigh tens of megabytes. It does not understand the
// language. It is false when the file ended in the middle of something, and then
// nothing it said can be trusted.
func lexJS(src []byte, visit func(what stretch, from, to int)) bool {
	var (
		start  int      // of the code that was not told yet
		last   byte     // the last letter of code that is not a space
		word   string   // the last word, when last ends one
		parens []bool   // for each one open, whether a statement comes after it
		closed bool     // the last parenthesis to close was one of those
		braces []string // "" for a block, "`" for the hole of a template
	)
	tell := func(to int) {
		if to > start {
			visit(code, start, to)
		}
	}
	text := func(i int) (int, bool) { // the inside of a template, from i
		for from := i; i < len(src); i++ {
			switch src[i] {
			case '\\':
				i++
			case '`':
				visit(literal, from, i)
				return i + 1, true
			case '$':
				if i+1 < len(src) && src[i+1] == '{' {
					visit(literal, from, i)
					braces = append(braces, "`")
					return i + 2, true
				}
			}
		}
		return i, false
	}
	for i := 0; i < len(src); {
		b := src[i]
		switch {
		case isSpace(b):
			i++
		case isWord(b):
			from := i
			for i < len(src) && isWord(src[i]) {
				i++
			}
			// Longer than any word of the language is a name, whichever it is.
			if word = ""; i-from <= 10 {
				word = string(src[from:i])
			}
			last = 'a'
		case b == '"' || b == '\'':
			tell(i)
			from := i + 1
			for i++; i < len(src) && src[i] != b; i++ {
				if src[i] == '\\' {
					i++
				} else if src[i] == '\n' {
					// A text cannot go on to the next line: this was read wrong before,
					// and here is where to find the way again.
					break
				}
			}
			if i >= len(src) {
				return false
			}
			visit(literal, from, i)
			i++
			start, last = i, '"'
		case b == '`':
			tell(i)
			var ok bool
			if i, ok = text(i + 1); !ok {
				return false
			}
			start, last = i, '"'
			if src[i-1] == '{' {
				last = '{'
			}
		case b == '/' && i+1 < len(src) && src[i+1] == '/':
			tell(i)
			from := i
			for i < len(src) && src[i] != '\n' {
				i++
			}
			visit(comment, from, i)
			start = i
		case b == '/' && i+1 < len(src) && src[i+1] == '*':
			tell(i)
			from := i
			for i += 2; i+1 < len(src) && (src[i] != '*' || src[i+1] != '/'); i++ {
			}
			if i+1 >= len(src) {
				return false
			}
			i += 2
			visit(comment, from, i)
			start = i
		case b == '/' && (last == 0 || last == 'a' && beforePattern[word] || last == ')' && closed || last != 'a' && last != ')' && last != ']' && last != '"'):
			end := patternEnd(src, i)
			if end < 0 {
				// It divides after all.
				i++
				last = '/'
				continue
			}
			tell(i)
			visit(pattern, i, end)
			i = end
			start, last = i, ')'
			closed = false
		default:
			switch b {
			case '(':
				parens = append(parens, last == 'a' && beforeStatement[word])
			case ')':
				closed = false
				if n := len(parens); n > 0 {
					closed, parens = parens[n-1], parens[:n-1]
				}
			case '{':
				braces = append(braces, "")
			case '}':
				if n := len(braces); n > 0 {
					hole := braces[n-1] == "`"
					if braces = braces[:n-1]; hole {
						tell(i)
						var ok bool
						if i, ok = text(i + 1); !ok {
							return false
						}
						start, last = i, '"'
						if src[i-1] == '{' {
							last = '{'
						}
						continue
					}
				}
			}
			last = b
			i++
		}
	}
	tell(len(src))
	return !slices.Contains(braces, "`")
}

// patternEnd is where a pattern that begins at i ends, or -1 when it is none.
func patternEnd(src []byte, i int) int {
	set := false
	for i++; i < len(src); i++ {
		switch src[i] {
		case '\n':
			return -1
		case '\\':
			i++
		case '[':
			set = true
		case ']':
			set = false
		case '/':
			if set {
				continue
			}
			for i++; i < len(src) && isWord(src[i]); i++ {
			}
			return i
		}
	}
	return -1
}
