package stockfish

import (
	"context"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

func TestFindSaysWhenThereIsNone(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	if _, err := os.Stat("/usr/games/stockfish"); err == nil {
		t.Skip("there is one here")
	}
	if Find("") != nil {
		t.Fatal("found an engine where there is none")
	}
}

// A program that speaks the protocol and always answers the same.
func fake(t *testing.T, script string) *Engine {
	t.Helper()
	path := filepath.Join(t.TempDir(), "engine")
	if err := os.WriteFile(path, []byte("#!/bin/sh\n"+script), 0o700); err != nil { //nolint:gosec // it has to run
		t.Fatal(err)
	}
	e := Find(path)
	if e == nil {
		t.Fatal("not found")
	}
	return e
}

func TestAnswersManyAtTheSameTime(t *testing.T) {
	e := fake(t, `while read -r a b; do case "$a" in isready) echo readyok;; go) echo "info depth 1"; echo "bestmove e7e5 ponder g1f3";; esac; done`)
	var all sync.WaitGroup
	for range 12 {
		all.Add(1)
		go func() {
			defer all.Done()
			if got, err := e.Best(context.Background(), []string{"e2e4"}); err != nil || got != "e7e5" {
				t.Errorf("got %q, %v", got, err)
			}
		}()
	}
	all.Wait()
}

func TestOneThatStopsAnsweringIsReplaced(t *testing.T) {
	dir := t.TempDir()
	// The first one goes quiet when asked. Those after it answer.
	e := fake(t, `n="`+dir+`/was"; while read -r a b; do case "$a" in isready) echo readyok;; go) if [ -e "$n" ]; then echo "bestmove a7a6"; else : > "$n"; sleep 60; fi;; esac; done`)
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	if _, err := e.Best(ctx, nil); err == nil {
		t.Fatal("a quiet engine gave a move")
	}
	for range atOnce {
		if got, err := e.Best(context.Background(), nil); err != nil || got != "a7a6" {
			t.Fatalf("got %q, %v", got, err)
		}
	}
	if gone := fake(t, "exit 1"); gone != nil {
		if _, err := gone.Best(context.Background(), nil); err == nil {
			t.Fatal("a program that ends gave a move")
		}
	}
}

func TestTheRealOneMatesInOne(t *testing.T) {
	e := Find("")
	if e == nil {
		t.Skip("stockfish is not installed")
	}
	// Fool's mate, and it is black's turn to give it.
	began := time.Now()
	got, err := e.Best(context.Background(), []string{"f2f3", "e7e5", "g2g4"})
	if err != nil || got != "d8h4" {
		t.Fatalf("got %q, %v", got, err)
	}
	t.Logf("first answer in %s", time.Since(began))
	began = time.Now()
	if _, err := e.Best(context.Background(), []string{"e2e4"}); err != nil {
		t.Fatal(err)
	}
	if took := time.Since(began); took > time.Second {
		t.Fatalf("took %s", took)
	}
}
