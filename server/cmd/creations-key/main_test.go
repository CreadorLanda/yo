package main

import (
	"regexp"
	"strings"
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

func TestAPairOfKeys(t *testing.T) {
	var out strings.Builder
	if err := run(strings.NewReader(""), &out, false); err != nil {
		t.Fatal(err)
	}
	of := func(name string) string {
		m := regexp.MustCompile(`(?m)^` + name + `=(\S+)$`).FindStringSubmatch(out.String())
		if m == nil {
			t.Fatalf("no %s in %s", name, out.String())
		}
		return m[1]
	}
	private, public := of("CREATIONS_SIGNING_KEY"), of("EXPO_PUBLIC_CREATION_KEYS")
	key, err := creations.ParseKey(private)
	if err != nil || key.Public() != public {
		t.Fatalf("the halves are not of the same key: %v", err)
	}
	text := "{}"
	if _, err := creations.OpenRevoked(text, key.SignRevoked(text), []string{public}); err != nil {
		t.Fatal(err)
	}
	var again strings.Builder
	if err := run(strings.NewReader(private+"\n"), &again, true); err != nil || strings.TrimSpace(again.String()) != public {
		t.Fatalf("the public half of it = %q, %v", again.String(), err)
	}
	if err := run(strings.NewReader("nonsense"), &again, true); err == nil {
		t.Fatal("nonsense is a key")
	}
	var other strings.Builder
	if _ = run(strings.NewReader(""), &other, false); other.String() == out.String() {
		t.Fatal("two pairs are the same")
	}
}
