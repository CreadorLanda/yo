package media

import (
	"os"
	"path/filepath"
	"testing"
)

func TestReadStaysInsideTheFolder(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "a.webp"), []byte("a"), 0o600); err != nil {
		t.Fatal(err)
	}
	s := &Service{rootDir: root}
	if got := string(s.read("a.webp")); got != "a" {
		t.Fatalf("read %q, want a", got)
	}
	for _, path := range []string{"../a.webp", "gone.webp"} {
		if s.read(path) != nil {
			t.Errorf("%s was read", path)
		}
	}
}
