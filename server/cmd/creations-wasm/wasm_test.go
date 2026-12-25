//go:build !js

package main

import (
	"bytes"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	// What the program is made of. Without these and the files read below, Go would
	// say that nothing changed since the last time this passed.
	_ "github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
	_ "github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// The program for the command line is made here, twice, and run in Node.
func TestInNode(t *testing.T) {
	if testing.Short() {
		t.Skip("it builds a program for another machine")
	}
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("there is no Node here")
	}
	for _, name := range []string{"main.go", "build.sh", "check.test.mjs"} {
		if _, err := os.ReadFile(name); err != nil {
			t.Fatal(err)
		}
	}
	out := t.TempDir()
	build := func(to string) []byte {
		t.Helper()
		if said, err := exec.Command("sh", "build.sh", to).CombinedOutput(); err != nil {
			t.Fatalf("%v\n%s", err, said)
		}
		b, err := os.ReadFile(filepath.Join(to, "check.wasm"))
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	first := build(out)
	if !bytes.Equal(first, build(filepath.Join(out, "again"))) {
		t.Error("the same source gave two programs")
	}
	if said, err := exec.Command(node, "check.test.mjs", out).CombinedOutput(); err != nil {
		t.Fatalf("%v\n%s", err, said)
	}
}
