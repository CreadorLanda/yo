package play

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"strconv"
	"strings"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

// helioBook is how Hélio begins: for each position what he plays, and how often.
// It was made from his own games by server/tools/openings, against every named
// opening, and each move was looked at by the engine: he plays as he does, and
// nothing in it is a mistake.
//
//go:embed helio.book
var helioBook []byte

// Openings is what somebody plays in the first moves of a game of chess.
type Openings struct {
	at map[string][]opening
}

type opening struct {
	move  string
	often int
}

// HelioOpenings are those of the founder.
func HelioOpenings() (*Openings, error) { return readOpenings(helioBook) }

// readOpenings: a line for each position, its name and then moves with how often
// each is played, as "e2e4:70".
func readOpenings(raw []byte) (*Openings, error) {
	o := &Openings{at: map[string][]opening{}}
	for s := bufio.NewScanner(bytes.NewReader(raw)); s.Scan(); {
		if s.Text() == "" || s.Text()[0] == '#' {
			continue
		}
		f := strings.Fields(s.Text())
		for _, it := range f[1:] {
			move, often, ok := strings.Cut(it, ":")
			n, err := strconv.Atoi(often)
			if !ok || err != nil || n < 1 {
				return nil, fmt.Errorf("openings: %q", s.Text())
			}
			o.at[f[0]] = append(o.at[f[0]], opening{move, n})
		}
	}
	return o, nil
}

// positionName is short, for there are thousands of them.
func positionName(key string) string {
	sum := sha256.Sum256([]byte(key))
	return base64.RawURLEncoding.EncodeToString(sum[:9])
}

// next is a move for this position, not always the same one. Empty when it is not
// one of those that he knows.
func (o *Openings) next(state json.RawMessage, rnd func() *rand.Rand) string {
	if o == nil {
		return ""
	}
	key, err := engine.ChessKey(state)
	if err != nil {
		return ""
	}
	some := o.at[positionName(key)]
	all := 0
	for _, it := range some {
		all += it.often
	}
	if all == 0 {
		return ""
	}
	n := rand.IntN(all)
	if rnd != nil {
		n = rnd().IntN(all)
	}
	for _, it := range some {
		if n -= it.often; n < 0 {
			return it.move
		}
	}
	return ""
}
