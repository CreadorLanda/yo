package packstore

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"testing/iotest"
	"time"
)

func store(t *testing.T) *Store {
	t.Helper()
	s, err := Open(filepath.Join(t.TempDir(), "packages"), 0)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func sum(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }

func read(t *testing.T, s *Store, hash string, squeezed bool) ([]byte, bool) {
	t.Helper()
	f, small, err := s.Open(hash, squeezed)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close() //nolint:errcheck
	b, err := io.ReadAll(f)
	if err != nil {
		t.Fatal(err)
	}
	return b, small
}

func TestInBlocks(t *testing.T) {
	s := store(t)
	b := bytes.Repeat([]byte("the same words again. "), 10_000)
	hash := sum(b)
	size := int64(len(b))
	if n, err := s.Append("a", hash, size, 0, bytes.NewReader(b[:1000])); n != 1000 || err != nil {
		t.Fatal(n, err)
	}
	if _, ok := s.Size(hash); ok {
		t.Error("half a file has its name")
	}
	// The same block again, because the answer to it was lost.
	if n, err := s.Append("a", hash, size, 0, bytes.NewReader(b[:1000])); n != 1000 || !errors.Is(err, ErrOffset) {
		t.Error(n, err)
	}
	if n, err := s.Append("a", hash, size, 5000, bytes.NewReader(b[5000:])); n != 1000 || !errors.Is(err, ErrOffset) {
		t.Error("a hole was left:", n, err)
	}
	// A line that is cut keeps what came.
	cut := io.MultiReader(bytes.NewReader(b[1000:1500]), iotest.ErrReader(errors.New("gone")))
	if n, err := s.Append("a", hash, size, 1000, cut); n != 1500 || err == nil {
		t.Error(n, err)
	}
	if n := s.Received("a", hash); n != 1500 {
		t.Error(n)
	}
	if n, err := s.Append("a", hash, size, 1500, bytes.NewReader(b[1500:])); n != size || err != nil {
		t.Fatal(n, err)
	}
	if n, ok := s.Size(hash); !ok || n != size {
		t.Error(n, ok)
	}
	if got, small := read(t, s, hash, false); small || !bytes.Equal(got, b) {
		t.Error("another file came back")
	}
	got, small := read(t, s, hash, true)
	if !small || len(got) > len(b)/10 {
		t.Errorf("%d bytes, %v", len(got), small)
	}
	r, err := gzip.NewReader(bytes.NewReader(got))
	if err != nil {
		t.Fatal(err)
	}
	if back, _ := io.ReadAll(r); !bytes.Equal(back, b) {
		t.Error("the small copy is of something else")
	}
}

func TestWhatDoesNotGetSmaller(t *testing.T) {
	s := store(t)
	b := make([]byte, 300_000)
	_, _ = rand.Read(b)
	for _, body := range [][]byte{b, []byte("short"), nil} {
		if _, err := s.Append("a", sum(body), int64(len(body)), 0, bytes.NewReader(body)); err != nil {
			t.Fatal(err)
		}
		if got, small := read(t, s, sum(body), true); small || !bytes.Equal(got, body) {
			t.Errorf("a copy that is no smaller, of %d bytes", len(body))
		}
	}
}

func TestLies(t *testing.T) {
	s := store(t)
	b := []byte("something else")
	other := sum([]byte("what it was said to be"))
	if n, err := s.Append("a", other, int64(len(b)), 0, bytes.NewReader(b)); n != 0 || !errors.Is(err, ErrHash) {
		t.Error(n, err)
	}
	if s.Received("a", other) != 0 {
		t.Error("what lied is still here")
	}
	if _, ok := s.Size(other); ok {
		t.Error("what lied got the name")
	}
	if n, err := s.Append("a", sum(b), 3, 0, bytes.NewReader(b)); n != 0 || !errors.Is(err, ErrTooMuch) {
		t.Error(n, err)
	}
	if n := s.Received("a", sum(b)); n != 0 {
		t.Errorf("%d bytes over what was said stayed", n)
	}
	for _, bad := range []string{"", "..", "../../etc/passwd", strings.Repeat("A", 64), strings.Repeat("a", 63), strings.Repeat("a", 64) + "/x"} {
		if _, err := s.Append("a", bad, 1, 0, strings.NewReader("x")); !errors.Is(err, ErrName) {
			t.Errorf("%q: %v", bad, err)
		}
		if _, _, err := s.Open(bad, false); !errors.Is(err, fs.ErrNotExist) {
			t.Errorf("%q: %v", bad, err)
		}
		if _, ok := s.Size(bad); ok {
			t.Errorf("%q is there", bad)
		}
	}
	for _, bad := range []string{"", "..", "a/b", "A"} {
		if _, err := s.Append(bad, sum(b), 1, 0, strings.NewReader("x")); !errors.Is(err, ErrName) {
			t.Errorf("session %q: %v", bad, err)
		}
		if err := s.Drop(bad); !errors.Is(err, ErrName) {
			t.Errorf("session %q: %v", bad, err)
		}
	}
}

// Many people send the same file, and one sends each block of theirs twice.
func TestAtOnce(t *testing.T) {
	s := store(t)
	b := bytes.Repeat([]byte("0123456789abcdef"), 1<<14)
	hash, size := sum(b), int64(len(b))
	const block = 40_000
	var wg sync.WaitGroup
	for _, session := range []string{"a", "b", "c", "a", "b"} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for at := int64(0); at < size; {
				n, err := s.Append(session, hash, size, at, bytes.NewReader(b[at:min(at+block, size)]))
				if err != nil && !errors.Is(err, ErrOffset) {
					t.Errorf("%s at %d: %v", session, at, err)
					return
				}
				if at = n; n == 0 {
					// The other one with this session finished it.
					return
				}
			}
		}()
	}
	wg.Wait()
	if got, _ := read(t, s, hash, false); !bytes.Equal(got, b) {
		t.Error("they wrote into each other's")
	}
	if len(s.busy.all) != 0 {
		t.Errorf("%d locks were left", len(s.busy.all))
	}
}

func TestFullDisk(t *testing.T) {
	s := store(t)
	s.margin = 100
	s.free = func(string) (int64, error) { return 110, nil }
	b := []byte("eleven byte")
	if _, err := s.Append("a", sum(b), int64(len(b)), 0, bytes.NewReader(b)); !errors.Is(err, ErrDisk) {
		t.Error(err)
	}
	if _, err := s.Append("a", sum(b[:10]), 10, 0, bytes.NewReader(b[:10])); err != nil {
		t.Error("what fits was refused:", err)
	}
	if n, err := freeSpace(t.TempDir()); err != nil || n <= 0 {
		t.Error(n, err)
	}
}

func TestSweep(t *testing.T) {
	s := store(t)
	put := func(text string, old bool) string {
		t.Helper()
		b := []byte(strings.Repeat(text, 100))
		if _, err := s.Append("a", sum(b), int64(len(b)), 0, bytes.NewReader(b)); err != nil {
			t.Fatal(err)
		}
		if old {
			then := time.Now().Add(-2 * time.Hour)
			for _, name := range []string{s.path(sum(b)), s.path(sum(b)) + gz} {
				if err := os.Chtimes(name, then, then); err != nil {
					t.Fatal(err)
				}
			}
		}
		return sum(b)
	}
	wanted, nobodys, fresh, asked := put("wanted", true), put("nobody's", true), put("fresh", false), put("asked about", true)
	left := filepath.Join(filepath.Dir(s.path(wanted)), "tmp-123")
	if err := os.WriteFile(left, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	then := time.Now().Add(-2 * time.Hour)
	_ = os.Chtimes(left, then, then)

	seen := map[string]bool{}
	n, bytes, err := s.Sweep(context.Background(), time.Hour, func(_ context.Context, names []string) (map[string]bool, error) {
		for _, name := range names {
			seen[name] = true
		}
		// In the meantime a new version counts on one of them.
		if _, ok := s.Size(asked); !ok {
			t.Error("it is not there")
		}
		return map[string]bool{wanted: true}, nil
	})
	if err != nil || n != 1 || bytes < 800 {
		t.Errorf("%d files, %d bytes, %v", n, bytes, err)
	}
	if seen[fresh] || !seen[asked] {
		t.Errorf("asked about %v", seen)
	}
	for hash, there := range map[string]bool{wanted: true, nobodys: false, fresh: true, asked: true} {
		if _, ok := s.Size(hash); ok != there {
			t.Errorf("%s: %v", hash[:8], ok)
		}
		if _, err := os.Stat(s.path(hash) + gz); (err == nil) != there {
			t.Errorf("the copy of %s: %v", hash[:8], err)
		}
	}
	if _, err := os.Stat(left); err == nil {
		t.Error("what a crash left is still here")
	}
	// When nobody can say what is wanted, nothing goes.
	_ = os.Chtimes(s.path(wanted), then, then)
	if _, _, err := s.Sweep(context.Background(), time.Hour, func(context.Context, []string) (map[string]bool, error) {
		return nil, errors.New("no database")
	}); err == nil {
		t.Error("it did not say so")
	}
	if _, ok := s.Size(wanted); !ok {
		t.Error("it went without anybody saying so")
	}
}

func TestDrop(t *testing.T) {
	s := store(t)
	b := []byte("unfinished")
	if _, err := s.Append("a1", sum(b), 100, 0, bytes.NewReader(b)); err != nil {
		t.Fatal(err)
	}
	if all, err := s.Sessions(); err != nil || len(all) != 1 || all[0] != "a1" {
		t.Error(all, err)
	}
	if err := s.Drop("a1"); err != nil {
		t.Fatal(err)
	}
	if s.Received("a1", sum(b)) != 0 {
		t.Error("it is still there")
	}
	if err := s.Drop("a1"); err != nil {
		t.Error("twice:", err)
	}
}

// A large file is pressed for seconds. Who sends something else, or erases their
// account, does not wait for it.
func TestNobodyWaitsForALargeFile(t *testing.T) {
	s := store(t)
	here, large := []byte("a file that is here"), bytes.Repeat([]byte("the same words again. "), 10_000)
	if _, err := s.Append("a", sum(here), int64(len(here)), 0, bytes.NewReader(here)); err != nil {
		t.Fatal(err)
	}
	s.press.Lock() // somebody's file is being pressed, and takes long
	done := make(chan error, 1)
	go func() {
		_, err := s.Append("b", sum(large), int64(len(large)), 0, bytes.NewReader(large))
		done <- err
	}()
	for s.Received("b", sum(large)) < int64(len(large)) {
		time.Sleep(time.Millisecond)
	}
	time.Sleep(20 * time.Millisecond) // it was read back by now, and waits its turn
	others := make(chan bool)
	go func() {
		_, before := s.Size(sum(here))
		n, err := s.Forget(context.Background(), []string{sum(here)}, func(context.Context, []string) (map[string]bool, error) { return nil, nil })
		_, after := s.Size(sum(here))
		others <- before && n == 1 && err == nil && !after
	}()
	select {
	case ok := <-others:
		if !ok {
			t.Error("the file that nobody wants is still here")
		}
	case <-time.After(5 * time.Second):
		t.Error("they wait")
	}
	s.press.Unlock()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if b, small := read(t, s, sum(large), true); !small || len(b) >= len(large) {
		t.Error("it was not pressed in the end")
	}
}

func TestWhatACrashLeft(t *testing.T) {
	s := store(t)
	for _, session := range []string{"a", "b"} {
		if _, err := s.Append(session, sum([]byte("ab")), 2, 0, strings.NewReader("a")); err != nil {
			t.Fatal(err)
		}
	}
	old := time.Now().Add(-2 * time.Hour)
	if err := os.Chtimes(filepath.Join(s.root, partsDir, "a"), old, old); err != nil {
		t.Fatal(err)
	}
	if err := s.DropOlder(time.Hour); err != nil {
		t.Fatal(err)
	}
	if left, err := s.Sessions(); err != nil || len(left) != 1 || left[0] != "b" {
		t.Fatalf("what stays = %v, %v", left, err)
	}
}
