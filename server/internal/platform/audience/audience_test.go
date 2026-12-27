package audience

import (
	"slices"
	"testing"

	"github.com/google/uuid"
)

func TestLists(t *testing.T) {
	author, a, b := uuid.New(), uuid.New(), uuid.New()
	tooMany := make([]uuid.UUID, MaxList+1)
	for i := range tooMany {
		tooMany[i] = uuid.New()
	}
	for _, tc := range []struct {
		name                string
		custom, ok          bool
		only, hide          []uuid.UUID
		wantOnly, wantHides []uuid.UUID
	}{
		{name: "neither", ok: true},
		{name: "only these needs people", custom: true},
		{name: "people need only these", only: []uuid.UUID{a}},
		{name: "author and repeats dropped", custom: true, ok: true, only: []uuid.UUID{author, a, a}, wantOnly: []uuid.UUID{a}},
		{name: "on both is hidden", custom: true, ok: true, only: []uuid.UUID{a, b}, hide: []uuid.UUID{a, uuid.Nil}, wantOnly: []uuid.UUID{b}, wantHides: []uuid.UUID{a}},
		{name: "hide goes with any", ok: true, hide: []uuid.UUID{b}, wantHides: []uuid.UUID{b}},
		{name: "too many", hide: tooMany},
	} {
		only, hides, ok := Lists(author, tc.custom, tc.only, tc.hide)
		if ok != tc.ok || !slices.Equal(only, tc.wantOnly) || !slices.Equal(hides, tc.wantHides) {
			t.Errorf("%s: %v %v %v", tc.name, only, hides, ok)
		}
	}
}
