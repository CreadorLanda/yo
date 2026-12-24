package messages

import (
	"context"
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/blocks"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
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

// Being accepted and a no-contact period stay in the activity tab. Someone
// online gets the entry without the push.
func TestAcceptedAndNoContactAreEntries(t *testing.T) {
	pool := testDB(t)
	f := &feed{}
	svc := NewService(NewRepository(pool, ""), users.NewRepository(pool), &recordingBroadcaster{}, &pushRecorder{}).
		WithBlocks(blocks.NewRepo(pool)).WithActivity(f)
	alice, bob, chat := activeDirectChat(t, pool, svc)

	got := f.of(activityfeed.ChatAccepted)
	if len(got) != 1 || got[0].UserID != alice || *got[0].ActorID != bob || *got[0].ChatID != chat {
		t.Fatalf("accepted entries = %+v", got)
	}
	if !got[0].Silent {
		t.Fatal("someone online would be pushed about what is on their screen")
	}

	if _, err := svc.ReportChat(context.Background(), chat, alice, ReportInput{Reason: "abuse", Note: "secret detail"}); err != nil {
		t.Fatal(err)
	}
	got = f.of(activityfeed.ChatNoContact)
	if len(got) != 1 || got[0].UserID != bob || *got[0].ChatID != chat {
		t.Fatalf("no-contact entries = %+v", got)
	}
	if got[0].ActorID != nil || got[0].Preview != "" || got[0].Detail != "" {
		t.Fatalf("the entry says more than that a period applies: %+v", got[0])
	}
}
