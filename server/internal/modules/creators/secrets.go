package creators

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base32"
	"encoding/base64"
	"fmt"
	"math/big"
	"regexp"
	"strings"

	"github.com/google/uuid"
)

// TokenPrefix marks the token of a computer, so that whoever looks for leaked
// secrets knows one when they see it.
const TokenPrefix = "zwc_"

var tokenShape = regexp.MustCompile(`^zwc_[A-Za-z0-9_-]{43}$`)

func random(n int) []byte {
	b := make([]byte, n)
	// It never fails: the program ends if the system has no randomness to give.
	_, _ = rand.Read(b)
	return b
}

func newToken() string { return TokenPrefix + base64.RawURLEncoding.EncodeToString(random(32)) }

// hashOf is for secrets of 128 bits and more. A slow hash would cost time and
// protect nothing.
func hashOf(secret string) []byte {
	sum := sha256.Sum256([]byte(secret))
	return sum[:]
}

// secrets are keys made out of the one that the server has, each for one thing,
// so that what is told with one says nothing about another.
type secrets struct{ root []byte }

func (s secrets) key(purpose string) []byte {
	m := hmac.New(sha256.New, s.root)
	m.Write([]byte("zwo.creators." + purpose))
	return m.Sum(nil)
}

// mark is a hash that nobody without the key can make again: with it, a short
// code cannot be found by trying all of them, and a person cannot be found by
// trying everybody.
func (s secrets) mark(purpose string, parts ...string) []byte {
	m := hmac.New(sha256.New, s.key(purpose))
	for _, p := range parts {
		fmt.Fprintf(m, "%d:%s", len(p), p)
	}
	return m.Sum(nil)
}

// Letters that nobody takes for another one when they read them from a screen.
const letters = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"

func newCode() string {
	var b strings.Builder
	for range 8 {
		n, _ := rand.Int(rand.Reader, big.NewInt(int64(len(letters))))
		b.WriteByte(letters[n.Int64()])
	}
	return b.String()
}

// spoken is a code as it is read out: K7QD-93FM.
func spoken(code string) string { return code[:4] + "-" + code[4:] }

// readCode takes one as somebody typed it, or nothing when it cannot be one.
func readCode(raw string) (first, second string, ok bool) {
	code := strings.ToUpper(strings.NewReplacer("-", "", " ", "", "\u2013", "").Replace(raw))
	if len(code) != 8 || strings.Trim(code, letters) != "" {
		return "", "", false
	}
	return code[:4], code[4:], true
}

func same(a, b []byte) bool { return subtle.ConstantTimeCompare(a, b) == 1 }

var codeText = base32.NewEncoding("abcdefghijkmnpqrstuvwxyz23456789").WithPadding(base32.NoPadding)

// inviteCode is made from the id of the invite, so that its creator can see it
// again and the database does not have it. 130 bits: nobody guesses one.
func (s secrets) inviteCode(id uuid.UUID) string {
	return codeText.EncodeToString(s.mark("invite", id.String()))[:26]
}

var inviteShape = regexp.MustCompile(`^[a-z2-9]{26}$`)
