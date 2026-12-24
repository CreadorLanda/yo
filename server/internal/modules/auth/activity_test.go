package auth

import (
	"context"
	"testing"

	"github.com/google/uuid"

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

// What happens to the account stays in the activity tab: which change it was,
// or which device signed in.
func TestSecurityNoticesAreEntries(t *testing.T) {
	f, n := &feed{}, &fakeNotifier{}
	svc := (&Service{}).WithCredentialNotifier(n).WithActivity(f)
	ctx, me := context.Background(), uuid.New()

	svc.tellSecurity(ctx, activityfeed.Item{UserID: me, Kind: activityfeed.CredentialChanged, Detail: "pin_set",
		Push: &activityfeed.Push{Data: map[string]string{"type": "credential_changed"}}})
	svc.notifyNewLogin(ctx, me, "iPhone 15")
	if len(n.calls) != 0 {
		t.Fatalf("pushed outside the entry: %+v", n.calls)
	}
	if got := f.of(activityfeed.CredentialChanged); len(got) != 1 || got[0].Detail != "pin_set" || got[0].Push.Category != "security" {
		t.Fatalf("credential entry = %+v", got)
	}
	got := f.of(activityfeed.NewLogin)
	if len(got) != 1 || got[0].Preview != "iPhone 15" || got[0].Push.Data["device"] != "iPhone 15" || got[0].Push.Data["type"] != "new_login" {
		t.Fatalf("new login entry = %+v", got)
	}

	// Without the tab the push goes out as it always did.
	bare := (&Service{}).WithCredentialNotifier(n)
	bare.notifyNewLogin(ctx, me, "")
	if len(n.calls) != 1 || n.calls[0].category != "security" {
		t.Fatalf("plain push = %+v", n.calls)
	}
}
