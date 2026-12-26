package play

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// feed is an activity tab that only remembers.
type feed struct{ items []activityfeed.Item }

func (f *feed) Record(_ context.Context, items ...activityfeed.Item) {
	f.items = append(f.items, items...)
}

func (f *feed) of(kind activityfeed.Kind) []activityfeed.Item {
	var out []activityfeed.Item
	for _, it := range f.items {
		if it.Kind == kind {
			out = append(out, it)
		}
	}
	return out
}

// Every notice about a table is an entry with the table and the game, and a
// stranger looking for an opponent is never named in it.
func TestNoticesAreEntries(t *testing.T) {
	f := &feed{}
	w := &fakeWorld{publish: map[string]bool{}}
	svc := NewService(nil, w, w).WithPush(w).WithActivity(f)
	ctx := context.Background()
	me, bia, table := uuid.New(), uuid.New(), uuid.New()

	for kind := range pushWords["en"] {
		if activityKinds[kind] == "" {
			t.Errorf("%s leaves nothing in the activity tab", kind)
		}
	}

	svc.notify(ctx, me, pushInvite, &bia, "Bia", Table{ID: table, Game: engine.GameChess})
	svc.notify(ctx, me, pushWantedAnyone, nil, "", Table{Game: engine.GameMaka})
	if len(f.items) != 2 {
		t.Fatalf("entries = %+v", f.items)
	}
	inv, any := f.items[0], f.items[1]
	if inv.Kind != activityfeed.GameInvite || *inv.ActorID != bia || *inv.TableID != table || inv.Detail != engine.GameChess {
		t.Errorf("invitation = %+v", inv)
	}
	// Online, so Android only; the type is the one released apps route by.
	if !inv.Push.NativeOnly || inv.Push.Category != "games" || inv.Push.Data["type"] != "play.invite" {
		t.Errorf("invitation push = %+v", inv.Push)
	}
	if any.Kind != activityfeed.GameWantedAnyone || any.ActorID != nil || any.TableID != nil {
		t.Errorf("someone wants to play = %+v", any)
	}
	if len(w.pushes) != 0 {
		t.Errorf("pushed twice: %+v", w.pushes)
	}
}
