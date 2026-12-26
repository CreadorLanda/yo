// Package packstore keeps the files of what creators make (docs/tech/creators.md),
// each one under the hash of what is in it. Two versions that share a file share
// the bytes, and nothing on the disk can be something else than its name says: a
// file gets its name after it was read back and found to be that.
//
// It is apart from the media of people, which is theirs, expires, and is only
// handed out to whoever may see it. This is handed out to anybody who knows where
// it is. Which files are still wanted is not known here: whoever keeps the
// packages says so when it is time to sweep.
package packstore

import (
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
)

var (
	// ErrOffset: the block does not begin where the last one ended.
	ErrOffset = errors.New("offset")
	// ErrTooMuch: more came than was said.
	ErrTooMuch = errors.New("too_much")
	// ErrHash: all of it came, and it is not what it was said to be. It is gone.
	ErrHash = errors.New("hash")
	// ErrDisk: the disk is nearly full, and what is left is for everything else.
	ErrDisk = errors.New("disk_full")
	// ErrName: not a hash, or not a session. Never let near a path.
	ErrName = errors.New("bad name")
)

var (
	hashShape    = regexp.MustCompile(`^[0-9a-f]{64}$`)
	sessionShape = regexp.MustCompile(`^[0-9a-f-]{1,64}$`)
)

const (
	filesDir = "files"
	partsDir = "parts"
	gz       = ".gz"
	// A copy that is not at least this much smaller is not worth its place.
	worth = 0.9
	// What is looked at to tell whether a file gets smaller at all.
	taste = 128 << 10
)

// Store is one folder of the disk. One process at a time writes to it.
type Store struct {
	root   string
	margin int64
	free   func(string) (int64, error)

	// Held to read by whoever counts on a file being there, and to write while
	// one is taken away.
	gone sync.RWMutex
	busy keyed
	// Compressing takes a whole core for seconds: one at a time.
	press sync.Mutex
}

// Open makes the folder if it is not there. margin is how much of the disk stays
// free whatever comes.
func Open(root string, margin int64) (*Store, error) {
	for _, d := range []string{filesDir, partsDir} {
		if err := os.MkdirAll(filepath.Join(root, d), 0o750); err != nil {
			return nil, fmt.Errorf("packstore: %w", err)
		}
	}
	return &Store{root: root, margin: margin, free: freeSpace}, nil
}

func (s *Store) path(hash string) string { return filepath.Join(s.root, filesDir, hash[:2], hash) }

func (s *Store) part(session, hash string) string {
	return filepath.Join(s.root, partsDir, session, hash)
}

// Size says how long a file is, and whether it is here at all. Whoever asks is
// about to count on it, so it also begins to count again as just arrived, and a
// sweep that is going on leaves it alone.
func (s *Store) Size(hash string) (int64, bool) {
	if !hashShape.MatchString(hash) {
		return 0, false
	}
	s.gone.RLock()
	defer s.gone.RUnlock()
	st, err := os.Stat(s.path(hash))
	if err != nil {
		return 0, false
	}
	now := time.Now()
	_ = os.Chtimes(s.path(hash), now, now)
	return st.Size(), true
}

// Received is how much of a file has come in a session: what a client asks
// after a break, and goes on from.
func (s *Store) Received(session, hash string) int64 {
	if !sessionShape.MatchString(session) || !hashShape.MatchString(hash) {
		return 0
	}
	st, err := os.Stat(s.part(session, hash))
	if err != nil {
		return 0
	}
	return st.Size()
}

// Append adds a block to a file that is coming in a session, at exactly offset,
// and answers with how much there is. When the last one is in, the whole is read
// back and either gets its name or is thrown away with ErrHash.
//
// Each session has a copy of its own, so two people who send the same file at
// once cannot write into each other's, and neither has to be told that the other
// one exists.
func (s *Store) Append(session, hash string, size, offset int64, from io.Reader) (int64, error) {
	if !sessionShape.MatchString(session) || !hashShape.MatchString(hash) || size < 0 {
		return 0, ErrName
	}
	defer s.busy.lock(session + "/" + hash)()
	at := s.Received(session, hash)
	if offset != at {
		return at, ErrOffset
	}
	if free, err := s.free(s.root); err != nil {
		return at, fmt.Errorf("packstore: %w", err)
	} else if free-(size-at) < s.margin {
		return at, ErrDisk
	}
	name := s.part(session, hash)
	if err := os.MkdirAll(filepath.Dir(name), 0o750); err != nil {
		return at, fmt.Errorf("packstore: %w", err)
	}
	f, err := os.OpenFile(name, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o640)
	if err != nil {
		return at, fmt.Errorf("packstore: %w", err)
	}
	// One byte past the end, to tell what just fits from what does not.
	n, err := io.Copy(f, io.LimitReader(from, size-at+1))
	if n > size-at {
		_ = f.Close()
		_ = os.Truncate(name, at)
		return at, ErrTooMuch
	}
	if err = errors.Join(err, f.Close()); err != nil {
		// What came stays: the next block begins where this one was cut.
		return at + n, fmt.Errorf("packstore: %w", err)
	}
	if at+n < size {
		return at + n, nil
	}
	return s.finish(name, hash, size)
}

func (s *Store) finish(part, hash string, size int64) (int64, error) {
	if is, err := hashOf(part); err != nil {
		return size, fmt.Errorf("packstore: %w", err)
	} else if is != hash {
		_ = os.Remove(part)
		return 0, ErrHash
	}
	if err := s.keep(part, hash); err != nil {
		return size, err
	}
	return size, nil
}

// keep gives a file its name, with a smaller copy beside it when there is one.
// The copy comes first: whoever finds the file finds both, or only the file.
func (s *Store) keep(from, hash string) error {
	to := s.path(hash)
	if err := os.MkdirAll(filepath.Dir(to), 0o750); err != nil {
		return fmt.Errorf("packstore: %w", err)
	}
	if err := s.squeeze(from, to+gz); err != nil {
		return fmt.Errorf("packstore: %w", err)
	}
	// Only now, because a large file is pressed for seconds and nobody waits for that.
	s.gone.RLock()
	defer s.gone.RUnlock()
	if err := os.Rename(from, to); err != nil {
		return fmt.Errorf("packstore: %w", err)
	}
	return nil
}

func hashOf(name string) (string, error) {
	f, err := os.Open(name)
	if err != nil {
		return "", err
	}
	defer f.Close() //nolint:errcheck
	// It is about to be handed out for years: the disk has to have it, not the memory.
	if err := f.Sync(); err != nil {
		return "", err
	}
	sum := sha256.New()
	if _, err := io.Copy(sum, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(sum.Sum(nil)), nil
}

func (s *Store) squeeze(from, to string) error {
	if _, err := os.Stat(to); err == nil {
		return nil
	}
	f, err := os.Open(from)
	if err != nil {
		return err
	}
	defer f.Close() //nolint:errcheck
	st, err := f.Stat()
	if err != nil {
		return err
	}
	if st.Size() < 256 {
		return nil
	}
	s.press.Lock()
	defer s.press.Unlock()
	var little counter
	if err := pressed(&little, io.LimitReader(f, taste)); err != nil {
		return err
	}
	if float64(little) > float64(min(st.Size(), taste))*worth {
		return nil
	}
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(to), "tmp-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name()) //nolint:errcheck
	err = errors.Join(pressed(tmp, f), tmp.Chmod(0o640), tmp.Sync())
	small, sized := tmp.Stat()
	if err = errors.Join(err, sized, tmp.Close()); err != nil {
		return err
	}
	if float64(small.Size()) > float64(st.Size())*worth {
		return nil
	}
	return os.Rename(tmp.Name(), to)
}

func pressed(to io.Writer, from io.Reader) error {
	w, err := gzip.NewWriterLevel(to, gzip.BestCompression)
	if err != nil {
		return err
	}
	_, err = io.Copy(w, from)
	return errors.Join(err, w.Close())
}

type counter int64

func (c *counter) Write(b []byte) (int, error) { *c += counter(len(b)); return len(b), nil }

// Open opens a file, or its smaller copy (gzip) when squeezed is asked for and
// there is one. fs.ErrNotExist is for one that is not here.
func (s *Store) Open(hash string, squeezed bool) (f *os.File, isSqueezed bool, err error) {
	if !hashShape.MatchString(hash) {
		return nil, false, fs.ErrNotExist
	}
	if squeezed {
		if f, err := os.Open(s.path(hash) + gz); err == nil {
			return f, true, nil
		}
	}
	f, err = os.Open(s.path(hash))
	return f, false, err
}

// Drop forgets what came in a session and was not finished.
func (s *Store) Drop(session string) error {
	if !sessionShape.MatchString(session) {
		return ErrName
	}
	return os.RemoveAll(filepath.Join(s.root, partsDir, session))
}

// Kept answers which of these are still wanted.
type Kept func(ctx context.Context, names []string) (map[string]bool, error)

const batch = 500

// Sweep takes away every file that nobody wants any more and that was not just
// put here or asked about. It says how many went, and how much they weighed.
func (s *Store) Sweep(ctx context.Context, older time.Duration, kept Kept) (n int, bytes int64, err error) {
	limit := time.Now().Add(-older)
	var names []string
	flush := func() error {
		wanted, err := kept(ctx, names)
		if err != nil {
			return err
		}
		for _, hash := range names {
			if !wanted[hash] {
				if size, ok := s.remove(hash, limit); ok {
					n, bytes = n+1, bytes+size
				}
			}
		}
		names = names[:0]
		return nil
	}
	err = filepath.WalkDir(filepath.Join(s.root, filesDir), func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return ignoreGone(err)
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		info, err := d.Info()
		if err != nil {
			return ignoreGone(err)
		}
		if info.ModTime().After(limit) {
			return nil
		}
		name := d.Name()
		if !hashShape.MatchString(name) {
			// The copy goes with its file. What else is here was left by a crash.
			if hash, isCopy := strings.CutSuffix(name, gz); isCopy && hashShape.MatchString(hash) {
				if _, err := os.Stat(strings.TrimSuffix(p, gz)); err == nil {
					return nil
				}
			}
			return ignoreGone(os.Remove(p))
		}
		if names = append(names, name); len(names) >= batch {
			return flush()
		}
		return nil
	})
	if err == nil && len(names) > 0 {
		err = flush()
	}
	if err != nil {
		return n, bytes, fmt.Errorf("packstore: sweep: %w", err)
	}
	return n, bytes, nil
}

// Forget takes away these files now, those that nobody wants any more. One that
// somebody asked about since stays.
func (s *Store) Forget(ctx context.Context, hashes []string, kept Kept) (n int, err error) {
	limit := time.Now()
	for some := range slices.Chunk(hashes, batch) {
		wanted, err := kept(ctx, some)
		if err != nil {
			return n, fmt.Errorf("packstore: forget: %w", err)
		}
		for _, hash := range some {
			if !hashShape.MatchString(hash) || wanted[hash] {
				continue
			}
			if _, ok := s.remove(hash, limit); ok {
				n++
			}
		}
	}
	return n, nil
}

func ignoreGone(err error) error {
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	return err
}

func (s *Store) remove(hash string, limit time.Time) (int64, bool) {
	s.gone.Lock()
	defer s.gone.Unlock()
	st, err := os.Stat(s.path(hash))
	// Somebody asked about it since it was listed, and counts on it.
	if err != nil || st.ModTime().After(limit) {
		return 0, false
	}
	size := st.Size()
	if small, err := os.Stat(s.path(hash) + gz); err == nil {
		size += small.Size()
	}
	if err := os.Remove(s.path(hash)); err != nil {
		return 0, false
	}
	_ = os.Remove(s.path(hash) + gz)
	return size, true
}

// Sessions are the ones that still have something unfinished here.
func (s *Store) Sessions() ([]string, error) {
	dirs, err := os.ReadDir(filepath.Join(s.root, partsDir))
	if err != nil {
		return nil, fmt.Errorf("packstore: %w", err)
	}
	out := make([]string, 0, len(dirs))
	for _, d := range dirs {
		out = append(out, d.Name())
	}
	return out, nil
}

// DropOlder forgets the sessions that nothing came in for a while. It is for a store
// whose sessions are written down nowhere else, after a crash.
func (s *Store) DropOlder(older time.Duration) error {
	names, err := s.Sessions()
	if err != nil {
		return err
	}
	limit := time.Now().Add(-older)
	for _, name := range names {
		st, stat := os.Stat(filepath.Join(s.root, partsDir, name))
		if stat == nil && st.ModTime().Before(limit) {
			err = errors.Join(err, s.Drop(name))
		}
	}
	return err
}

// keyed is a lock for each name, that is gone when nobody waits for it.
type keyed struct {
	mu  sync.Mutex
	all map[string]*held
}

type held struct {
	mu      sync.Mutex
	waiting int
}

func (k *keyed) lock(name string) (unlock func()) {
	k.mu.Lock()
	if k.all == nil {
		k.all = map[string]*held{}
	}
	h := k.all[name]
	if h == nil {
		h = &held{}
		k.all[name] = h
	}
	h.waiting++
	k.mu.Unlock()
	h.mu.Lock()
	return func() {
		h.mu.Unlock()
		k.mu.Lock()
		if h.waiting--; h.waiting == 0 {
			delete(k.all, name)
		}
		k.mu.Unlock()
	}
}
