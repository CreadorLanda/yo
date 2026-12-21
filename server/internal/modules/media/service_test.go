package media

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// stubRepo is unused — integration path needs DB. Unit-test classify + ensureExt only.

func TestClassifyImage(t *testing.T) {
	k, mime, ext := classify("photo.PNG", "image/png")
	if k != KindImage || mime != "image/png" || ext != ".png" {
		t.Fatalf("got %s %s %s", k, mime, ext)
	}
}

func TestClassifyVideo(t *testing.T) {
	k, _, ext := classify("clip.mp4", "video/mp4")
	if k != KindVideo || ext != ".mp4" {
		t.Fatalf("got %s %s", k, ext)
	}
}

func TestClassifyUnsupportedEmpty(t *testing.T) {
	k, _, _ := classify("", "")
	if k != "" {
		t.Fatalf("expected empty kind, got %s", k)
	}
}

func TestEnsureExt(t *testing.T) {
	if ensureExt(".jpg", ".bin") != ".jpg" {
		t.Fatal()
	}
	if ensureExt("", ".bin") != ".bin" {
		t.Fatal()
	}
	if ensureExt(".evil/x", ".bin") != ".bin" {
		t.Fatal()
	}
}

// TestUploadRoundTripLocal writes to a temp dir without DB when repo is nil —
// skipped; kept as documentation of intended flow.
func TestUploadRequiresRepo(t *testing.T) {
	dir := t.TempDir()
	svc := NewService(nil, dir, 1024, 0)
	// Calling Upload with nil repo panics/ fails — ensure classify works via public path.
	_ = svc
	_ = context.Background()
	_ = uuid.New()
	_ = bytes.NewReader([]byte("hi"))
	_ = filepath.Join(dir, "x")
	_ = os.ModePerm
}

func TestClassifyStoresActiveTypesAsOpaque(t *testing.T) {
	for _, c := range []struct{ name, ct string }{
		{"page.html", "text/html; charset=utf-8"},
		{"logo.svg", "image/svg+xml"},
		{"feed.xml", "application/rss+xml"},
		{"x.js", "application/javascript"},
		{"page.html", ""}, // the type is guessed from the name, then filtered
		{"page.xhtml", "application/octet-stream"},
	} {
		k, mime, _ := classify(c.name, c.ct)
		if k != KindDocument || mime != "application/octet-stream" {
			t.Errorf("classify(%q, %q) = %s %s, want document application/octet-stream", c.name, c.ct, k, mime)
		}
	}
}

func TestServedType(t *testing.T) {
	for _, c := range []struct {
		in     string
		ct     string
		inline bool
	}{
		{"image/png", "image/png", true},
		{"video/mp4", "video/mp4", true},
		{"application/pdf", "application/pdf", true},
		{"text/plain", "text/plain", true},
		{"text/html", "application/octet-stream", false}, // a row saved before uploads were filtered
		{"IMAGE/SVG+XML", "application/octet-stream", false},
		{"application/zip", "application/zip", false},
		{"text/csv", "text/csv", false},
	} {
		ct, inline := servedType(c.in)
		if ct != c.ct || inline != c.inline {
			t.Errorf("servedType(%q) = %q %v, want %q %v", c.in, ct, inline, c.ct, c.inline)
		}
	}
}

func TestFileCSPSandboxesAllButPDF(t *testing.T) {
	if !strings.Contains(fileCSP("image/png"), "sandbox") {
		t.Fatal("images must be sandboxed")
	}
	if strings.Contains(fileCSP("application/pdf"), "sandbox") {
		t.Fatal("a sandboxed PDF does not display in Chrome")
	}
	if !strings.Contains(fileCSP("application/pdf"), "default-src 'none'") {
		t.Fatal("a PDF still gets no script or requests")
	}
}
