package groups

import (
	"context"
	"slices"
	"testing"

	"github.com/google/uuid"
)

// Each person chooses who may put them in a group. Those who refuse are left
// out and named; the rest of the request still happens.
func TestGroupAddPolicy(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	tag := uuid.NewString()[:8]
	admin := createTestUser(t, pool, "gap_admin_"+tag)
	open := createTestUser(t, pool, "gap_open_"+tag)
	friend := createTestUser(t, pool, "gap_friend_"+tag)
	stranger := createTestUser(t, pool, "gap_stranger_"+tag)
	closed := createTestUser(t, pool, "gap_closed_"+tag)
	setPolicy := func(id uuid.UUID, policy string) {
		t.Helper()
		if _, err := pool.Exec(ctx, `UPDATE users SET group_add_policy = $2 WHERE id = $1`, id, policy); err != nil {
			t.Fatal(err)
		}
	}
	// friend and admin already share an active conversation; stranger does not.
	if _, err := svc.Create(ctx, admin, CreateGroupRequest{Title: "known", MemberIDs: []uuid.UUID{friend}}); err != nil {
		t.Fatal(err)
	}
	setPolicy(friend, "contacts")
	setPolicy(stranger, "contacts")
	setPolicy(closed, "invite")

	g, err := svc.Create(ctx, admin, CreateGroupRequest{Title: "new", MemberIDs: []uuid.UUID{open, friend, stranger, closed}})
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(g.NotAdded, []uuid.UUID{stranger, closed}) || g.MemberCount != 3 {
		t.Fatalf("create: not_added=%v members=%d", g.NotAdded, g.MemberCount)
	}

	g, err = svc.AddMembers(ctx, g.ID, admin, []uuid.UUID{closed, stranger}, true)
	if err != nil {
		t.Fatal(err)
	}
	if len(g.NotAdded) != 2 || g.MemberCount != 3 {
		t.Fatalf("add: not_added=%v members=%d", g.NotAdded, g.MemberCount)
	}
	for _, notice := range systemNotices(t, svc, g.ID)[1:] {
		t.Fatalf("nobody joined, yet there is a notice: %q", notice)
	}

	// Someone already inside is not reported as left out.
	setPolicy(open, "invite")
	g, err = svc.AddMembers(ctx, g.ID, admin, []uuid.UUID{open}, true)
	if err != nil || len(g.NotAdded) != 0 {
		t.Fatalf("re-add of a member: not_added=%v err=%v", g.NotAdded, err)
	}

	// An invite link is the person's own act.
	inv, err := svc.CreateInvite(ctx, g.ID, admin, 0)
	if err != nil {
		t.Fatal(err)
	}
	if res, err := svc.JoinByInvite(ctx, inv.Code, closed); err != nil || !res.Joined {
		t.Fatalf("join by link: %+v %v", res, err)
	}
}
