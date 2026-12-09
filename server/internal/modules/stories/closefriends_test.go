package stories

import (
	"context"
	"errors"
	"slices"
	"testing"

	"github.com/google/uuid"
)

// TestCloseFriends is the promise of the list: a close-friends story reaches
// the people on it as the list stands now, carries the list's look, and
// reaches no one else.
func TestCloseFriends(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)

	author := createUser(t, pool, "cf_a_"+uuid.NewString()[:8])
	friend := createUser(t, pool, "cf_f_"+uuid.NewString()[:8])
	other := createUser(t, pool, "cf_o_"+uuid.NewString()[:8])

	feedStory := func(viewer, id uuid.UUID) (Story, bool) {
		t.Helper()
		feed, err := svc.Feed(ctx, viewer)
		if err != nil {
			t.Fatalf("Feed: %v", err)
		}
		for _, st := range feed {
			if st.ID == id {
				return st, true
			}
		}
		return Story{}, false
	}

	list, err := svc.CloseFriends(ctx, author)
	if err != nil {
		t.Fatalf("CloseFriends: %v", err)
	}
	if !slices.Contains(CloseFriendColors, list.Color) || len(list.Friends) != 0 {
		t.Fatalf("a new list = %+v, want an empty list in one of the starting colours", list)
	}

	st, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "close", Visibility: VisClose})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if _, ok := feedStory(friend, st.ID); ok {
		t.Fatal("the story reached someone before they were on the list")
	}

	list, err = svc.SetCloseFriends(ctx, author, []uuid.UUID{friend, author, uuid.New()})
	if err != nil {
		t.Fatalf("SetCloseFriends: %v", err)
	}
	if len(list.Friends) != 1 || list.Friends[0].ID != friend {
		t.Fatalf("list = %+v, want only the friend (self and unknown ids dropped)", list.Friends)
	}
	got, ok := feedStory(friend, st.ID)
	if !ok {
		t.Fatal("a friend on the list did not get the story")
	}
	if got.CloseColor != list.Color {
		t.Fatalf("ring colour = %q, want the list's %q", got.CloseColor, list.Color)
	}
	if _, ok := feedStory(other, st.ID); ok {
		t.Fatal("someone off the list got the story")
	}
	if _, err := svc.Get(ctx, st.ID, other); !errors.Is(err, ErrNotFound) {
		t.Fatalf("Get by someone off the list: %v, want ErrNotFound", err)
	}

	name, emoji, color := "Os meus", "😭", "#123abc"
	if _, err := svc.SetCloseFriendsLook(ctx, author, CloseFriendsLookRequest{Name: &name, Emoji: &emoji, Color: &color}); err != nil {
		t.Fatalf("SetCloseFriendsLook: %v", err)
	}
	got, _ = feedStory(friend, st.ID)
	if got.CloseColor != "#123ABC" || got.CloseName != name || got.CloseEmoji != emoji {
		t.Fatalf("look on the story = %q %q %q", got.CloseColor, got.CloseName, got.CloseEmoji)
	}
	bad := "red"
	if _, err := svc.SetCloseFriendsLook(ctx, author, CloseFriendsLookRequest{Color: &bad}); !errors.Is(err, ErrInvalidCloseFriends) {
		t.Fatalf("a bad colour: %v, want ErrInvalidCloseFriends", err)
	}

	// Off the list: the story already posted goes too.
	if _, err := svc.SetCloseFriends(ctx, author, nil); err != nil {
		t.Fatalf("SetCloseFriends(nil): %v", err)
	}
	if _, ok := feedStory(friend, st.ID); ok {
		t.Fatal("a friend taken off the list kept the story")
	}
}
