package stories

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestRequestedAudience(t *testing.T) {
	author, a, b := uuid.New(), uuid.New(), uuid.New()
	cases := []struct {
		name    string
		vis     Visibility
		allow   []uuid.UUID
		hide    []uuid.UUID
		wantErr bool
		want    Audience
	}{
		{"custom needs people", VisCustom, nil, nil, true, Audience{}},
		{"allow list needs custom", VisPublic, []uuid.UUID{a}, nil, true, Audience{}},
		{"hide works with any visibility", VisContacts, nil, []uuid.UUID{a}, false, Audience{Hide: []uuid.UUID{a}}},
		{"author and repeats dropped", VisCustom, []uuid.UUID{author, a, a}, nil, false, Audience{Allow: []uuid.UUID{a}}},
		{"on both lists means hidden", VisCustom, []uuid.UUID{a, b}, []uuid.UUID{a}, false,
			Audience{Allow: []uuid.UUID{b}, Hide: []uuid.UUID{a}}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := requestedAudience(author, tc.vis, CreateRequest{OnlyShareWith: tc.allow, HideFrom: tc.hide})
			if (err != nil) != tc.wantErr {
				t.Fatalf("err = %v, wantErr %v", err, tc.wantErr)
			}
			if err != nil {
				return
			}
			if len(got.Allow) != len(tc.want.Allow) || len(got.Hide) != len(tc.want.Hide) {
				t.Fatalf("got %+v, want %+v", got, tc.want)
			}
			for i := range got.Allow {
				if got.Allow[i] != tc.want.Allow[i] {
					t.Fatalf("allow = %v, want %v", got.Allow, tc.want.Allow)
				}
			}
		})
	}
}

// TestAudienceLists is the guarantee the server makes: someone hidden never
// receives the story, and an "only share with" story reaches only its list —
// in the feed, by id, by voting, and as a moment.
func TestAudienceLists(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)

	author := createUser(t, pool, "aud_a_"+uuid.NewString()[:8])
	friend := createUser(t, pool, "aud_f_"+uuid.NewString()[:8])
	other := createUser(t, pool, "aud_o_"+uuid.NewString()[:8])
	hidden := createUser(t, pool, "aud_h_"+uuid.NewString()[:8])

	inFeed := func(viewer, id uuid.UUID) bool {
		t.Helper()
		feed, err := svc.Feed(ctx, viewer)
		if err != nil {
			t.Fatalf("Feed: %v", err)
		}
		for _, st := range feed {
			if st.ID == id {
				return true
			}
		}
		return false
	}
	canGet := func(viewer, id uuid.UUID) bool {
		t.Helper()
		_, err := svc.Get(ctx, id, viewer)
		if err != nil && !errors.Is(err, ErrNotFound) {
			t.Fatalf("Get: %v", err)
		}
		return err == nil
	}

	// Public, hidden from one person.
	pub, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindPoll, Caption: `{"q":"?","options":["A","B"]}`, Visibility: VisPublic,
		HideFrom: []uuid.UUID{hidden}, MomentVisibility: MomentPublic,
	})
	if err != nil {
		t.Fatalf("Create public: %v", err)
	}
	if !inFeed(other, pub.ID) || !canGet(other, pub.ID) {
		t.Fatal("a public story should reach someone not hidden")
	}
	if inFeed(hidden, pub.ID) || canGet(hidden, pub.ID) {
		t.Fatal("a hidden person received the story")
	}
	zero := 0
	if _, err := svc.Vote(ctx, pub.ID, hidden, VoteRequest{Option: &zero}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("hidden person voting: got %v, want ErrNotFound", err)
	}
	if !canGet(author, pub.ID) {
		t.Fatal("the author lost their own story")
	}

	// The same story as a moment, after it expires: still hidden.
	if _, err := pool.Exec(ctx, `UPDATE stories SET expires_at = $2 WHERE id = $1`, pub.ID, time.Now().Add(-time.Hour)); err != nil {
		t.Fatalf("expire: %v", err)
	}
	moments := func(viewer uuid.UUID) int {
		list, err := svc.Moments(ctx, viewer, author, time.Time{}, 0)
		if err != nil {
			t.Fatalf("Moments: %v", err)
		}
		return len(list)
	}
	if moments(other) != 1 {
		t.Fatal("public moment missing for someone not hidden")
	}
	if moments(hidden) != 0 {
		t.Fatal("a hidden person sees the story as a moment")
	}

	// Only share with one person.
	custom, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindText, Caption: "só para ti", Visibility: VisCustom, OnlyShareWith: []uuid.UUID{friend},
	})
	if err != nil {
		t.Fatalf("Create custom: %v", err)
	}
	if custom.Visibility != VisCustom {
		t.Fatalf("visibility = %q, want custom", custom.Visibility)
	}
	if !inFeed(friend, custom.ID) || !canGet(friend, custom.ID) {
		t.Fatal("the chosen person did not receive the story")
	}
	if inFeed(other, custom.ID) || canGet(other, custom.ID) {
		t.Fatal("someone off the list received an only-share-with story")
	}

	// Unknown people on a list are refused, not a server error.
	if _, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindText, Caption: "x", Visibility: VisCustom, OnlyShareWith: []uuid.UUID{uuid.New()},
	}); !errors.Is(err, ErrInvalidAudience) {
		t.Fatalf("unknown user on the list: got %v, want ErrInvalidAudience", err)
	}
}
