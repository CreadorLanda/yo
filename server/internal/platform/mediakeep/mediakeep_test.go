package mediakeep

import (
	"testing"

	"github.com/google/uuid"
)

func TestIDsPicksOnlyOurMediaURLs(t *testing.T) {
	a, b := uuid.New(), uuid.New()
	got := IDs(
		"/api/media/"+a.String()+"/file",
		"https://api.example.com/api/media/"+b.String()+"?v=2",
		"https://cdn.example.com/photo.jpg",
		"",
		"/api/media/not-a-uuid/file",
	)
	if len(got) != 2 || got[0] != a || got[1] != b {
		t.Fatalf("got %v, want [%s %s]", got, a, b)
	}
}
