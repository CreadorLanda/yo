package creators

import (
	"context"
	"os"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── handing out files ───────────────────────────────────────────────────────
//
// The files of a version are for anybody who knows its address: the page of a
// game has nothing to sign in with, and a phone checks every file against the
// seal. The address has the whole hash in it, so knowing it means having been told.

// Folder is a package as it may be handed out now.
type Folder struct {
	Kind  creations.Kind
	Files map[string]string // hashes, by path
	Hosts []string
	// Public is for a version that anybody may open: in the gallery, or one from
	// before that a table still plays. Tested is for one that is being tried or
	// looked at.
	Public, Tested bool
}

// Folder finds a package by its id and the hash of its tree. It is false for one
// that is not there, or that was switched off.
func (s *Service) Folder(ctx context.Context, id, tree string) (Folder, bool, error) {
	if !creations.ValidID(id) || !creations.ValidHash(tree) || !s.On() {
		return Folder{}, false, nil
	}
	return s.folders.get(ctx, id, tree)
}

// Open opens one of its files by the hash, or its smaller copy.
func (s *Service) Open(hash string, squeezed bool) (*os.File, bool, error) {
	return s.files.Open(hash, squeezed)
}

func (s *Service) lookUpFolder(ctx context.Context, id, tree string) (Folder, bool, error) {
	return s.repo.Folder(ctx, id, tree, s.now())
}

// folders remembers for a moment what is in a package: a page asks for all of its
// files at once, and there can be two thousand. What is switched off here is
// forgotten at once, and a server beside this one forgets it in that moment.
type folders struct {
	look func(ctx context.Context, id, tree string) (Folder, bool, error)
	mu   sync.Mutex
	all  map[[2]string]*remembered
}

type remembered struct {
	once   sync.Once
	at     time.Time
	files  int
	folder Folder
	ok     bool
	err    error
}

const (
	folderLasts = 20 * time.Second
	mostFolders = 256
	// mostListed is how many files they may have between them.
	mostListed = 50_000
)

func newFolders(look func(ctx context.Context, id, tree string) (Folder, bool, error)) *folders {
	return &folders{look: look, all: map[[2]string]*remembered{}}
}

func (f *folders) get(ctx context.Context, id, tree string) (Folder, bool, error) {
	key := [2]string{id, tree}
	f.mu.Lock()
	r := f.all[key]
	if r == nil || time.Since(r.at) > folderLasts {
		listed := 0
		for k, old := range f.all {
			if time.Since(old.at) > folderLasts {
				delete(f.all, k)
			}
			listed += old.files
		}
		// Whoever asks for things that are not there, or for all the large ones,
		// cannot make it grow.
		if len(f.all) >= mostFolders || listed > mostListed {
			clear(f.all)
		}
		r = &remembered{at: time.Now()}
		f.all[key] = r
	}
	f.mu.Unlock()
	r.once.Do(func() {
		// Not with the request of whoever came first: if they leave, the others still wait for it.
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
		defer cancel()
		r.folder, r.ok, r.err = f.look(ctx, id, tree)
		f.mu.Lock()
		r.files = len(r.folder.Files)
		f.mu.Unlock()
	})
	if r.err != nil {
		f.mu.Lock()
		if f.all[key] == r {
			delete(f.all, key)
		}
		f.mu.Unlock()
	}
	return r.folder, r.ok, r.err
}

func (f *folders) forget(id string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for k := range f.all {
		if k[0] == id {
			delete(f.all, k)
		}
	}
}

func (f *folders) forgetAll() {
	f.mu.Lock()
	defer f.mu.Unlock()
	clear(f.all)
}

// ── what is kept ────────────────────────────────────────────────────────────

// Folder is every version of an id with this tree, put together: the same files
// may be tested by some and be in the gallery for all.
func (r *Repository) Folder(ctx context.Context, id, tree string, now time.Time) (Folder, bool, error) {
	rows, err := r.db.Query(ctx, `
		SELECT v.build, v.kind, v.network, v.state, v.channel, COALESCE(v.sample, ''), v.seal IS NOT NULL FROM creation_versions v
		WHERE v.creation_id = $1 AND v.hash = $2 AND v.kept AND v.state IN ('public', 'replaced', 'approved', 'testing', 'review')
		  AND (v.expires_at IS NULL OR v.expires_at > $3)
		ORDER BY v.created_at DESC`, id, tree, now)
	type found struct {
		build   uuid.UUID
		kind    creations.Kind
		network []string
		state   State
		channel creations.Channel
		sample  string
		sealed  bool
	}
	list, err := collect(rows, err, "folder", func(rows pgx.Rows) (f found, err error) {
		return f, rows.Scan(&f.build, &f.kind, &f.network, &f.state, &f.channel, &f.sample, &f.sealed)
	})
	if err != nil || len(list) == 0 {
		return Folder{}, false, err
	}
	out := Folder{Kind: list[0].kind, Hosts: list[0].network}
	for _, f := range list {
		switch {
		case f.state == Testing, f.state == InReview:
			out.Tested = true
		case !f.sealed:
			// It was replaced while it waited. Nobody said yes to it.
		case f.channel == creations.Beta:
			// Somebody may have the one before open while the next one comes.
			out.Tested = true
		case f.channel == creations.Public:
			out.Public = true
			// Whoever looks at it after it is out sees what it says too.
			out.Tested = out.Tested || f.sample == "due"
		}
	}
	files, err := r.Files(ctx, list[0].build)
	if err != nil {
		return Folder{}, false, err
	}
	out.Files = make(map[string]string, len(files))
	for _, f := range files {
		out.Files[f.Path] = f.SHA256
	}
	return out, out.Public || out.Tested, nil
}
