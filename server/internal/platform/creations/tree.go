package creations

import (
	"crypto/sha256"
	"encoding/hex"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// Entry is a file of a package by what is in it.
type Entry struct {
	Path   string `json:"path"`
	SHA256 string `json:"sha256"`
	Size   int64  `json:"size"`
}

var hashShape = regexp.MustCompile(`^[0-9a-f]{64}$`)

// ValidHash says whether a text is a SHA-256 as it is written here: 64 small hex digits.
func ValidHash(s string) bool { return hashShape.MatchString(s) }

// ValidPath says whether a file of a package may be called this. A path that
// passes is safe to join to a folder, to put in an address and in a policy.
func ValidPath(p string) bool {
	if p == "" || len(p) > maxPath {
		return false
	}
	parts := strings.Split(p, "/")
	return len(parts) <= maxDepth+1 && !slices.ContainsFunc(parts, func(s string) bool { return !partShape.MatchString(s) })
}

// Tree is the hash of a package: of one line for each file, in the order of the
// bytes of their paths. Neither the names nor the hashes can have what separates
// them, so two packages never write the same lines.
func Tree(files []Entry) string {
	sorted := slices.Clone(files)
	slices.SortFunc(sorted, func(a, b Entry) int { return strings.Compare(a.Path, b.Path) })
	sum := sha256.New()
	for _, f := range sorted {
		sum.Write([]byte(f.Path + "\x00" + strconv.FormatInt(f.Size, 10) + "\x00" + f.SHA256 + "\n"))
	}
	return hex.EncodeToString(sum.Sum(nil))
}

// IsText says whether a file of a game holds text, by its name.
func IsText(name string) bool {
	switch kindOfFile(Game, name) {
	case script, page, style, data:
		return true
	}
	return false
}

// Allows says whether a kind may have a file with this name, by how it ends.
func Allows(k Kind, name string) bool { return kindOfFile(k, name) >= 0 }
