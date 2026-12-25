//go:build !js

package main

import (
	"bytes"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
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
