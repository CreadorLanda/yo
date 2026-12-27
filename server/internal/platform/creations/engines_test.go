package creations

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// What real engines export has nothing to be refused for. They weigh too much
// to be kept here: CREATIONS_SAMPLES is a folder with one folder for each game.
// Of an engine alone, whatever a page needs around it is made up.
func TestRealEngines(t *testing.T) {
	root := os.Getenv("CREATIONS_SAMPLES")
	if root == "" {
		root = "../../modules/webgames/content"
	}
	dirs, err := os.ReadDir(root)
	if err != nil {
		t.Fatal(err)
	}
	for _, d := range dirs {
		if !d.IsDir() {
			continue
		}
		t.Run(d.Name(), func(t *testing.T) {
			f := folder{}
			at := filepath.Join(root, d.Name())
			err := filepath.WalkDir(at, func(p string, e os.DirEntry, err error) error {
				if err != nil || e.IsDir() {
					return err
				}
				name, _ := filepath.Rel(at, p)
				f[filepath.ToSlash(name)], err = os.ReadFile(p)
				return err
			})
			if err != nil {
				t.Fatal(err)
			}
			delete(f, "zwo-game.json") // the ones of the house say other things
			for name, b := range good(Game) {
				if _, there := f[name]; !there {
					f[name] = b
				}
			}
			begin := time.Now()
			r := check(t, Game, f)
			t.Logf("%d files, %s, %v\n%s", len(r.Files), weight(r.Size), time.Since(begin).Round(time.Millisecond), rules(r.Findings))
			if HasErrors(r.Findings) {
				t.Error("it was refused")
			}
		})
	}
}
