package stories

import (
	"context"
	"errors"
	"sync"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func rosterIDs(c *CollabInfo) map[uuid.UUID]Contributor {
	out := map[uuid.UUID]Contributor{}
	if c == nil {
		return out
	}
	for _, p := range c.Contributors {
		out[p.UserID] = p
	}
	return out
}

func blockUser(t *testing.T, pool *pgxpool.Pool, blocker, blocked uuid.UUID) {
	t.Helper()
	if _, err := pool.Exec(context.Background(),
		`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, blocker, blocked); err != nil {
		t.Fatalf("block: %v", err)
	}
}

// TestCollabInviteWaitsForAnswer: being asked is not joining. Until the
// invited person accepts they cannot add to the story, do not watch it as a
// member, and the audience does not see their name on it.
func TestCollabInviteWaitsForAnswer(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	c := castCollab(t, pool)

	// A close-friends collab: maker is not on the owner's list, so only
	// membership lets them watch it.
	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{
		Visibility: VisClose, CollaboratorIDs: []uuid.UUID{c.maker},
	})
	if err != nil {
		t.Fatalf("create collab: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO close_friends (owner_id, friend_id) VALUES ($1, $2)`, c.owner, c.fan); err != nil {
		t.Fatalf("close friend: %v", err)
	}
	ownerPart, err := svc.Create(ctx, c.owner, CreateRequest{Kind: KindText, Caption: "dono", CollabID: &collab.ID})
	if err != nil {
		t.Fatalf("owner posts: %v", err)
	}

	// The owner sees the invite, marked as waiting.
	if p, ok := rosterIDs(&collab)[c.maker]; !ok || !p.Pending {
		t.Fatalf("owner's roster = %+v, want maker pending", collab.Contributors)
	}
	// The audience does not.
	st, ok := feedIDs(t, svc, c.fan)[ownerPart.ID]
	if !ok {
		t.Fatal("fan is missing the owner's part")
	}
	if _, listed := rosterIDs(st.Collab)[c.maker]; listed || len(st.Collab.Contributors) != 1 {
		t.Fatalf("fan's roster = %+v, want the owner alone", st.Collab.Contributors)
	}

	// The invited person sees the invite and who asked, not the story.
	mine, err := svc.MyCollabs(ctx, c.maker)
	if err != nil || len(mine) != 1 || !mine[0].Invited {
		t.Fatalf("maker's collabs = %+v, %v, want one invite", mine, err)
	}
	if _, err := svc.Create(ctx, c.maker, CreateRequest{Kind: KindText, Caption: "cedo", CollabID: &collab.ID}); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("posting before accepting: err = %v, want ErrCollabNotFound", err)
	}
	if _, err := svc.Get(ctx, ownerPart.ID, c.maker); !errors.Is(err, ErrNotFound) {
		t.Fatalf("watching before accepting: err = %v, want ErrNotFound", err)
	}

	// Only an invite can be accepted.
	if _, err := svc.AcceptCollab(ctx, collab.ID, c.stranger); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("stranger accepts: err = %v, want ErrCollabNotFound", err)
	}
	got, err := svc.AcceptCollab(ctx, collab.ID, c.maker)
	if err != nil || got.Invited {
		t.Fatalf("accept: %+v, %v", got, err)
	}
	if _, err := svc.AcceptCollab(ctx, collab.ID, c.maker); err != nil {
		t.Fatalf("accepting twice: %v", err)
	}
	makerPart, err := svc.Create(ctx, c.maker, CreateRequest{Kind: KindText, Caption: "maker", CollabID: &collab.ID})
	if err != nil {
		t.Fatalf("posting after accepting: %v", err)
	}
	if _, err := svc.Get(ctx, ownerPart.ID, c.maker); err != nil {
		t.Fatalf("watching after accepting: %v", err)
	}
	st = feedIDs(t, svc, c.fan)[makerPart.ID]
	if p, listed := rosterIDs(st.Collab)[c.maker]; !listed || p.Pending {
		t.Fatalf("fan's roster after accepting = %+v", st.Collab)
	}

	// Declining is leaving: the invite is gone from the owner's list.
	if _, err := svc.AddCollabMembers(ctx, collab.ID, c.owner, []uuid.UUID{c.fan}); err != nil {
		t.Fatalf("invite fan: %v", err)
	}
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.fan, c.fan); err != nil {
		t.Fatalf("fan declines: %v", err)
	}
	after, err := svc.Collab(ctx, collab.ID, c.owner)
	if err != nil {
		t.Fatalf("owner reads: %v", err)
	}
	if _, listed := rosterIDs(&after)[c.fan]; listed {
		t.Fatalf("declined invite still listed: %+v", after.Contributors)
	}
}

// TestCollabRosterHidesBlocked: whoever a viewer blocked, or who blocked
// them, is off the list they are shown, as their parts already are.
func TestCollabRosterHidesBlocked(t *testing.T) {
	for _, dir := range []string{"fan blocks maker", "maker blocks fan"} {
		t.Run(dir, func(t *testing.T) {
			pool := testDB(t)
			ctx := context.Background()
			svc := NewService(NewRepository(pool), nil)
			c := castCollab(t, pool)
			collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.maker}})
			if err != nil {
				t.Fatalf("create collab: %v", err)
			}
			acceptCollab(t, svc, collab.ID, c.maker)
			ownerPart, err := svc.Create(ctx, c.owner, CreateRequest{Kind: KindText, Caption: "dono", CollabID: &collab.ID})
			if err != nil {
				t.Fatalf("owner posts: %v", err)
			}
			if dir == "fan blocks maker" {
				blockUser(t, pool, c.fan, c.maker)
			} else {
				blockUser(t, pool, c.maker, c.fan)
			}

			st, ok := feedIDs(t, svc, c.fan)[ownerPart.ID]
			if !ok {
				t.Fatal("fan is missing the owner's part")
			}
			if _, listed := rosterIDs(st.Collab)[c.maker]; listed {
				t.Fatalf("roster on fan's feed names the blocked maker: %+v", st.Collab.Contributors)
			}
			got, err := svc.Collab(ctx, collab.ID, c.fan)
			if err != nil {
				t.Fatalf("fan reads roster: %v", err)
			}
			if _, listed := rosterIDs(&got)[c.maker]; listed {
				t.Fatalf("roster read by fan names the blocked maker: %+v", got.Contributors)
			}
			// Nobody else's list changes.
			own, err := svc.Collab(ctx, collab.ID, c.owner)
			if err != nil {
				t.Fatalf("owner reads roster: %v", err)
			}
			if _, listed := rosterIDs(&own)[c.maker]; !listed {
				t.Fatalf("owner's roster lost maker: %+v", own.Contributors)
			}
		})
	}
}

// TestCollabOwnerBlocksMember: a block between the owner and a member, made
// after they joined, ends what membership gave the member.
func TestCollabOwnerBlocksMember(t *testing.T) {
	for _, dir := range []string{"owner blocks maker", "maker blocks owner"} {
		t.Run(dir, func(t *testing.T) {
			pool := testDB(t)
			ctx := context.Background()
			svc := NewService(NewRepository(pool), nil)
			c := castCollab(t, pool)
			collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{
				CollaboratorIDs: []uuid.UUID{c.maker, c.fan},
			})
			if err != nil {
				t.Fatalf("create collab: %v", err)
			}
			acceptCollab(t, svc, collab.ID, c.maker)
			acceptCollab(t, svc, collab.ID, c.fan)
			fanPart, err := svc.Create(ctx, c.fan, CreateRequest{Kind: KindText, Caption: "fan", CollabID: &collab.ID})
			if err != nil {
				t.Fatalf("fan posts: %v", err)
			}
			// Before the block, maker watches fan's part through membership:
			// they do not know each other.
			if _, err := svc.Get(ctx, fanPart.ID, c.maker); err != nil {
				t.Fatalf("maker watches fan's part before the block: %v", err)
			}

			if dir == "owner blocks maker" {
				blockUser(t, pool, c.owner, c.maker)
			} else {
				blockUser(t, pool, c.maker, c.owner)
			}

			if _, err := svc.Get(ctx, fanPart.ID, c.maker); !errors.Is(err, ErrNotFound) {
				t.Fatalf("maker watches fan's part after the block: err = %v, want ErrNotFound", err)
			}
			if _, ok := feedIDs(t, svc, c.maker)[fanPart.ID]; ok {
				t.Fatal("fan's part is still on maker's feed")
			}
			if _, err := svc.Create(ctx, c.maker, CreateRequest{Kind: KindText, Caption: "x", CollabID: &collab.ID}); !errors.Is(err, ErrCollabNotFound) {
				t.Fatalf("maker posts after the block: err = %v, want ErrCollabNotFound", err)
			}
			if mine, err := svc.MyCollabs(ctx, c.maker); err != nil || len(mine) != 0 {
				t.Fatalf("maker's collabs after the block = %+v, %v", mine, err)
			}
			if _, err := svc.Collab(ctx, collab.ID, c.maker); !errors.Is(err, ErrCollabNotFound) {
				t.Fatalf("maker reads roster after the block: err = %v", err)
			}
			// Fan is unaffected.
			if _, err := svc.Create(ctx, c.fan, CreateRequest{Kind: KindText, Caption: "y", CollabID: &collab.ID}); err != nil {
				t.Fatalf("fan posts after the block: %v", err)
			}
		})
	}
}

// TestCollabLimitHolds: inviting someone already invited is free, and the
// limit holds when invites arrive at once.
func TestCollabLimitHolds(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	owner := createUser(t, pool, "co_lh_"+uuid.NewString()[:8])
	contact := func() uuid.UUID {
		u := createUser(t, pool, "co_h"+uuid.NewString()[:8])
		insertStoryTestChat(t, pool, owner, u, "active")
		return u
	}
	first := make([]uuid.UUID, 7)
	for i := range first {
		first[i] = contact()
	}
	collab, err := svc.CreateCollab(ctx, owner, CreateCollabRequest{CollaboratorIDs: first})
	if err != nil {
		t.Fatalf("create: %v", err)
	}

	// Eight on the list. Asking the seven again with one more makes nine:
	// the seven do not count twice.
	extra := contact()
	got, err := svc.AddCollabMembers(ctx, collab.ID, owner, append(append([]uuid.UUID{}, first...), extra))
	if err != nil {
		t.Fatalf("re-invite with one more: %v", err)
	}
	if len(got.Contributors) != 9 {
		t.Fatalf("contributors = %d, want 9", len(got.Contributors))
	}
	if _, err := svc.AddCollabMembers(ctx, collab.ID, owner, []uuid.UUID{extra}); err != nil {
		t.Fatalf("re-invite alone: %v", err)
	}

	// One place left, many invites at once: exactly one gets in.
	const racers = 8
	people := make([]uuid.UUID, racers)
	for i := range people {
		people[i] = contact()
	}
	var (
		wg    sync.WaitGroup
		start = make(chan struct{})
		mu    sync.Mutex
		ok    int
	)
	for _, p := range people {
		wg.Add(1)
		go func(p uuid.UUID) {
			defer wg.Done()
			<-start
			_, err := svc.AddCollabMembers(ctx, collab.ID, owner, []uuid.UUID{p})
			switch {
			case err == nil:
				mu.Lock()
				ok++
				mu.Unlock()
			case !errors.Is(err, ErrInvalidCollab):
				t.Errorf("invite: %v", err)
			}
		}(p)
	}
	close(start)
	wg.Wait()
	if ok != 1 {
		t.Fatalf("%d invites got in for one place", ok)
	}
	var n int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM story_collab_members WHERE collab_id = $1`, collab.ID).Scan(&n); err != nil {
		t.Fatalf("count: %v", err)
	}
	if n != MaxCollabMembers {
		t.Fatalf("members = %d, want %d", n, MaxCollabMembers)
	}
}
