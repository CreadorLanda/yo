package creations

import (
	"cmp"
	"fmt"
	"slices"
)

// Level is what a finding does to a version.
type Level string

const (
	// Error: the version is refused.
	Error Level = "error"
	// Warning: whoever reviews it looks at this.
	Warning Level = "warning"
	// Hint: something that would make it better. Nothing waits for it.
	Hint Level = "hint"
)

func (l Level) rank() int { return slices.Index([]Level{Error, Warning, Hint}, l) }

// Finding is one thing that a check has to say. Rule is stable, for machines;
// the words are for people who may be publishing something for the first time.
type Finding struct {
	Rule  string `json:"rule"`
	Level Level  `json:"level"`
	// Path is empty when it is about the package as a whole, and Line is 0 when
	// it is about a whole file.
	Path    string `json:"path"`
	Line    int    `json:"line"`
	Message Text   `json:"message"`
	Fix     Text   `json:"fix"`
}

const (
	// The same thing wrong a thousand times is said a few times, and counted.
	perFile   = 3
	perReport = 200
)

// notes collects findings.
type notes struct {
	list []Finding
	more map[[2]string]int
}

func (n *notes) add(level Level, rule, path string, line int, message, fix Text) {
	if n.more == nil {
		n.more = map[[2]string]int{}
	}
	at := [2]string{rule, path}
	if n.more[at]++; n.more[at] > perFile {
		return
	}
	n.list = append(n.list, Finding{Rule: rule, Level: level, Path: path, Line: line, Message: message, Fix: fix})
}

// sorted is what is worst first, and then in the order of the files.
func (n *notes) sorted() []Finding {
	last := map[[2]string]int{}
	for i, f := range n.list {
		last[[2]string{f.Rule, f.Path}] = i
	}
	for at, i := range last {
		if over := n.more[at] - perFile; over > 0 {
			m := &n.list[i].Message
			m.PT += fmt.Sprintf(" Há mais %d assim neste ficheiro.", over)
			m.EN += fmt.Sprintf(" There are %d more like this in the file.", over)
		}
	}
	out := slices.Clone(n.list)
	slices.SortStableFunc(out, func(a, b Finding) int {
		return cmp.Or(cmp.Compare(a.Level.rank(), b.Level.rank()), cmp.Compare(a.Path, b.Path), cmp.Compare(a.Line, b.Line))
	})
	if len(out) > perReport {
		out = out[:perReport]
	}
	if out == nil {
		out = []Finding{}
	}
	return out
}

// HasErrors says whether a report refuses its package.
func HasErrors(list []Finding) bool {
	return slices.ContainsFunc(list, func(f Finding) bool { return f.Level == Error })
}
