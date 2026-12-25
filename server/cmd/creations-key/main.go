// Command creations-key makes the pair of keys that games, mods, themes and
// filters are signed with (docs/tech/deployment.md).
//
//	go run ./cmd/creations-key            a new pair
//	go run ./cmd/creations-key -public    the public half of the private one it reads
//
// The private half is for CREATIONS_SIGNING_KEY of the server, and for a copy that
// is kept somewhere safe. The public one is built into the app.
package main

import (
	"crypto/rand"
	"encoding/base64"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

func main() {
	public := flag.Bool("public", false, "read a private key and write its public half")
	flag.Parse()
	if err := run(os.Stdin, os.Stdout, *public); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(in io.Reader, out io.Writer, public bool) error {
	var private string
	if public {
		b, err := io.ReadAll(io.LimitReader(in, 1024))
		if err != nil {
			return fmt.Errorf("read the key: %w", err)
		}
		private = strings.TrimSpace(string(b))
	} else {
		seed := make([]byte, 32)
		_, _ = rand.Read(seed)
		private = base64.StdEncoding.EncodeToString(seed)
	}
	key, err := creations.ParseKey(private)
	if err != nil {
		return err
	}
	if public {
		_, err = fmt.Fprintln(out, key.Public())
		return err
	}
	_, err = fmt.Fprintf(out, `# For the server, and nowhere else. Keep a copy somewhere safe: without it nothing new can be signed.
CREATIONS_SIGNING_KEY=%s

# For the app, when it is built (mobile/.env). With more than one, separate them with a comma.
EXPO_PUBLIC_CREATION_KEYS=%s

# It is called %s beside each signature.
`, private, key.Public(), key.ID())
	return err
}
