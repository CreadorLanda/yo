package pushfrom

import (
	"slices"
	"testing"

	"github.com/google/uuid"
)

func TestMarkAndTake(t *testing.T) {
	id := uuid.New()
	data := map[string]string{"type": "x"}
	marked := Mark(Mark(data, ID(Person, &id), ID(Group, nil)), Of(Game, "chess"))
	if len(data) != 1 {
		t.Fatalf("the map that was given changed: %v", data)
	}
	from, rest := Take(marked)
	if !slices.Equal(from, []string{"person:" + id.String(), "game:chess"}) {
		t.Errorf("from = %v", from)
	}
	if len(rest) != 1 || rest["type"] != "x" {
		t.Errorf("rest = %v, want only what was there", rest)
	}
	if from, rest := Take(data); from != nil || len(rest) != 1 {
		t.Errorf("not marked: %v %v", from, rest)
	}
	if out := Mark(nil, ""); len(out) != 0 {
		t.Errorf("nothing to say was written down: %v", out)
	}
}
