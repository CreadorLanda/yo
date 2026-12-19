package groups

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// #626: a member's photo in the group follows the shared rule, seen by whoever
// is looking.
func TestGroupMembersFollowThePhotoRule(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	repo := NewRepository(pool)

	viewer := createTestUser(t, pool, "gv_"+uuid.NewString()[:8])
	hidden := createTestUser(t, pool, "gh_"+uuid.NewString()[:8])
	const photo = "/api/media/00000000-0000-0000-0000-000000000002/file"
	if _, err := pool.Exec(ctx, `UPDATE users SET avatar_uri = $2, photo_visibility = 'contacts' WHERE id = $1`, hidden, photo); err != nil {
		t.Fatal(err)
	}
	chatID := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, created_by, title) VALUES ($1, 'group', $2, 'g')`, chatID, viewer); err != nil {
		t.Fatal(err)
	}
	for _, u := range []uuid.UUID{viewer, hidden} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chatID, u); err != nil {
			t.Fatal(err)
		}
	}
	avatarOf := func(members []Member, id uuid.UUID) string {
		for _, m := range members {
			if m.UserID == id {
				return m.AvatarURI
			}
		}
		t.Fatalf("member %s missing", id)
		return ""
	}

	// Sharing an active group makes them contacts.
	members, err := repo.ListMembersFor(ctx, chatID, viewer)
	if err != nil {
		t.Fatal(err)
	}
	if got := avatarOf(members, hidden); got != photo {
		t.Fatalf("photo seen by a group-mate = %q, want %q", got, photo)
	}

	// A block ends it.
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, hidden, viewer); err != nil {
		t.Fatal(err)
	}
	members, err = repo.ListMembersFor(ctx, chatID, viewer)
	if err != nil {
		t.Fatal(err)
	}
	if got := avatarOf(members, hidden); got != "" {
		t.Fatalf("photo seen after a block = %q, want none", got)
	}

	// The internal list, with no viewer, never fills in a restricted photo.
	internal, err := repo.ListMembers(ctx, chatID)
	if err != nil {
		t.Fatal(err)
	}
	if got := avatarOf(internal, hidden); got != "" {
		t.Fatalf("internal member list leaked a restricted photo: %q", got)
	}
}
