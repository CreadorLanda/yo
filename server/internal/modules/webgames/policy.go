package webgames

import (
	"bytes"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"regexp"
	"strings"
)

// The rules are in files because the tests of /games hold a hostile page to
// the very same ones in a real browser.
var (
	//go:embed closed/policy.txt
	policyFile string
	//go:embed closed/features.txt
	featuresFile string
	//go:embed closed/guard.js
	guard string

	policyRules = strings.Join(lines(policyFile), "; ")
	features    = strings.Join(lines(featuresFile), "=(), ") + "=()"
	guardHash   = func() string {
		sum := sha256.Sum256([]byte(guard))
		return "'sha256-" + base64.StdEncoding.EncodeToString(sum[:]) + "'"
	}()
)

// lines leaves out what is empty or a comment.
func lines(file string) []string {
	var out []string
	for line := range strings.Lines(file) {
		if line = strings.TrimSpace(line); line != "" && line[0] != '#' {
			out = append(out, line)
		}
	}
	return out
}

// policy is what the page of a game may do, for a game whose files are at dir
// and that is shown inside apps.
func policy(dir string, apps []string) string {
	who := "'none'"
	if len(apps) > 0 {
		who = strings.Join(apps, " ")
	}
	return strings.NewReplacer("{dir}", dir, "{guard}", guardHash, "{apps}", who).Replace(policyRules)
}

// inner is what makes a window inside a page, or hides one from the guard. The
// guard takes out those that a script makes; written in the page itself, they
// would be there before it had anything to look at.
var inner = regexp.MustCompile(`(?i)<(iframe|frame|frameset|object|embed|fencedframe|portal)\b|srcdoc|shadowroot`)

var opening = regexp.MustCompile(`(?i)^\s*(<!doctype[^>]*>)?\s*(<html[^>]*>)?`)

// guarded puts the guard in front of everything that a page runs.
func guarded(page []byte) []byte {
	at := opening.FindIndex(page)[1]
	return bytes.Join([][]byte{page[:at], []byte("<script>" + guard + "</script>"), page[at:]}, nil)
}
