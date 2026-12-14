package stories

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type collabCast struct {
	owner, maker, fan, stranger uuid.UUID
}

// castCollab is an owner with two contacts: maker, who is invited, and fan,
// who only watches. maker and fan do not know each other, and stranger knows
// nobody.
func castCollab(t *testing.T, pool *pgxpool.Pool) collabCast {
	t.Helper()
	sfx := uuid.NewString()[:8]
	c := collabCast{
		owner:    createUser(t, pool, "co_o_"+sfx),
		maker:    createUser(t, pool, "co_m_"+sfx),
		fan:      createUser(t, pool, "co_f_"+sfx),
		stranger: createUser(t, pool, "co_s_"+sfx),
	}
	insertStoryTestChat(t, pool, c.owner, c.maker, "active")
	insertStoryTestChat(t, pool, c.owner, c.fan, "active")
	return c
}

func feedIDs(t *testing.T, svc *Service, viewer uuid.UUID) map[uuid.UUID]Story {
	t.Helper()
	list, err := svc.Feed(context.Background(), viewer)
	if err != nil {
		t.Fatalf("feed: %v", err)
	}
	out := map[uuid.UUID]Story{}
	for _, st := range list {
		out[st.ID] = st
	}
	return out
}

// acceptCollab is an invited person saying yes, which they must do before
// adding to the story.
func acceptCollab(t *testing.T, svc *Service, collab, who uuid.UUID) {
	t.Helper()
	if _, err := svc.AcceptCollab(context.Background(), collab, who); err != nil {
		t.Fatalf("accept: %v", err)
	}
}

func TestCollabCreateRules(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	c := castCollab(t, pool)

	for name, req := range map[string]CreateCollabRequest{
		"not a contact": {CollaboratorIDs: []uuid.UUID{c.stranger}},
		"custom":        {Visibility: VisCustom},
		"long title":    {Title: strings.Repeat("x", 61)},
	} {
		if _, err := svc.CreateCollab(ctx, c.owner, req); !errors.Is(err, ErrInvalidCollab) {
			t.Errorf("%s: err = %v, want ErrInvalidCollab", name, err)
		}
	}

	got, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{
		Title: "Fim de semana", CollaboratorIDs: []uuid.UUID{c.maker, c.maker, c.owner},
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if len(got.Contributors) != 2 || !got.Contributors[0].IsOwner || got.Contributors[1].UserID != c.maker {
		t.Fatalf("contributors = %+v, want owner then maker once each", got.Contributors)
	}
	if !got.IsOwner || got.Visibility != VisContacts {
		t.Fatalf("collab = %+v", got)
	}

	// A blocked contact cannot be invited.
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, c.owner, c.fan); err != nil {
		t.Fatalf("block: %v", err)
	}
	if _, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.fan}}); !errors.Is(err, ErrInvalidCollab) {
		t.Fatalf("blocked contact: err = %v, want ErrInvalidCollab", err)
	}
}

// TestCollabAudienceIsTheOwners is the rule that makes the feature work: a
// contribution reaches the owner's audience and the members, not its own
// author's contacts.
func TestCollabAudienceIsTheOwners(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	c := castCollab(t, pool)
	makerFriend := createUser(t, pool, "co_mf_"+uuid.NewString()[:8])
	insertStoryTestChat(t, pool, c.maker, makerFriend, "active")

	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatalf("create collab: %v", err)
	}
	acceptCollab(t, svc, collab.ID, c.maker)
	first, err := svc.Create(ctx, c.owner, CreateRequest{Kind: KindText, Caption: "um", CollabID: &collab.ID})
	if err != nil {
		t.Fatalf("owner posts: %v", err)
	}
	second, err := svc.Create(ctx, c.maker, CreateRequest{
		Kind: KindText, Caption: "dois", CollabID: &collab.ID,
		Visibility: VisPublic, // the collab decides, not the contributor
	})
	if err != nil {
		t.Fatalf("maker posts: %v", err)
	}
	if second.Visibility != VisContacts || second.CollabID == nil || *second.CollabID != collab.ID {
		t.Fatalf("contribution = %+v, want the collab's visibility", second)
	}
	if !second.ExpiresAt.Equal(first.ExpiresAt) {
		t.Fatalf("expires %v vs %v: contributions end with the collab", second.ExpiresAt, first.ExpiresAt)
	}

	// fan knows only the owner, yet watches both, with the roster on each.
	feed := feedIDs(t, svc, c.fan)
	for _, id := range []uuid.UUID{first.ID, second.ID} {
		st, ok := feed[id]
		if !ok {
			t.Fatalf("fan is missing story %s of the collab", id)
		}
		if st.Collab == nil || len(st.Collab.Contributors) != 2 || st.Collab.IsOwner {
			t.Fatalf("roster on feed = %+v", st.Collab)
		}
	}
	if _, err := svc.Get(ctx, second.ID, c.fan); err != nil {
		t.Fatalf("fan opens the maker's story by id: %v", err)
	}
	// The maker's own contacts were not offered the owner's story.
	if _, err := svc.Get(ctx, second.ID, makerFriend); !errors.Is(err, ErrNotFound) {
		t.Fatalf("maker's friend reads it: err = %v, want ErrNotFound", err)
	}
	if _, err := svc.Get(ctx, first.ID, c.stranger); !errors.Is(err, ErrNotFound) {
		t.Fatalf("stranger reads it: err = %v, want ErrNotFound", err)
	}
	// The roster is not readable by someone who cannot watch it.
	if _, err := svc.Collab(ctx, collab.ID, c.stranger); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("stranger reads roster: err = %v", err)
	}
	if _, err := svc.Collab(ctx, collab.ID, c.fan); err != nil {
		t.Fatalf("fan reads roster: %v", err)
	}

	// A member watches the whole story, even without being the owner's contact.
	if _, err := svc.Get(ctx, first.ID, c.maker); err != nil {
		t.Fatalf("maker opens the owner's story: %v", err)
	}

	// Someone who blocked a contributor does not watch what they added.
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, c.fan, c.maker); err != nil {
		t.Fatalf("block: %v", err)
	}
	if _, err := svc.Get(ctx, second.ID, c.fan); !errors.Is(err, ErrNotFound) {
		t.Fatalf("blocked contributor's story: err = %v, want ErrNotFound", err)
	}
	if _, err := svc.Get(ctx, first.ID, c.fan); err != nil {
		t.Fatalf("owner's story after the block: %v", err)
	}
}

func TestCollabPostingRules(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	c := castCollab(t, pool)
	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatalf("create collab: %v", err)
	}
	acceptCollab(t, svc, collab.ID, c.maker)
	base := CreateRequest{Kind: KindText, Caption: "x", CollabID: &collab.ID}

	// Not a member: told nothing about whether it exists.
	if _, err := svc.Create(ctx, c.fan, base); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("non-member posts: err = %v, want ErrCollabNotFound", err)
	}
	missing := uuid.New()
	if _, err := svc.Create(ctx, c.maker, CreateRequest{Kind: KindText, Caption: "x", CollabID: &missing}); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("missing collab: err = %v", err)
	}
	for name, mut := range map[string]func(*CreateRequest){
		"anonymous": func(r *CreateRequest) { r.IsAnonymous = true },
		"moment":    func(r *CreateRequest) { r.MomentVisibility = MomentPublic },
		"hide":      func(r *CreateRequest) { r.HideFrom = []uuid.UUID{c.fan} },
		"custom":    func(r *CreateRequest) { r.Visibility = VisCustom; r.OnlyShareWith = []uuid.UUID{c.fan} },
	} {
		r := base
		mut(&r)
		if _, err := svc.Create(ctx, c.maker, r); !errors.Is(err, ErrInvalidCollab) {
			t.Errorf("%s: err = %v, want ErrInvalidCollab", name, err)
		}
	}

	// Once it has ended nobody adds to it.
	if _, err := pool.Exec(ctx, `UPDATE story_collabs SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, collab.ID); err != nil {
		t.Fatalf("expire: %v", err)
	}
	if _, err := svc.Create(ctx, c.maker, base); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("ended collab: err = %v, want ErrCollabNotFound", err)
	}
}

func TestCollabMembership(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	c := castCollab(t, pool)
	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatalf("create collab: %v", err)
	}
	acceptCollab(t, svc, collab.ID, c.maker)
	post := func(who uuid.UUID, text string) Story {
		t.Helper()
		st, err := svc.Create(ctx, who, CreateRequest{Kind: KindText, Caption: text, CollabID: &collab.ID})
		if err != nil {
			t.Fatalf("%s posts: %v", text, err)
		}
		return st
	}
	ownerStory := post(c.owner, "dono")
	makerStory := post(c.maker, "maker")

	// Only the owner invites; a member cannot, a stranger is told nothing.
	if _, err := svc.AddCollabMembers(ctx, collab.ID, c.maker, []uuid.UUID{c.fan}); !errors.Is(err, ErrNotCollabOwner) {
		t.Fatalf("member invites: err = %v, want ErrNotCollabOwner", err)
	}
	if _, err := svc.AddCollabMembers(ctx, collab.ID, c.stranger, []uuid.UUID{c.fan}); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("stranger invites: err = %v, want ErrCollabNotFound", err)
	}
	if _, err := svc.AddCollabMembers(ctx, collab.ID, c.owner, []uuid.UUID{c.stranger}); !errors.Is(err, ErrInvalidCollab) {
		t.Fatalf("invite a non-contact: err = %v, want ErrInvalidCollab", err)
	}
	added, err := svc.AddCollabMembers(ctx, collab.ID, c.owner, []uuid.UUID{c.fan, c.maker})
	if err != nil || len(added.Contributors) != 3 {
		t.Fatalf("invite fan: %+v, %v", added.Contributors, err)
	}

	// Mine lists it for every member.
	for _, who := range []uuid.UUID{c.owner, c.maker, c.fan} {
		mine, err := svc.MyCollabs(ctx, who)
		if err != nil || len(mine) != 1 || mine[0].ID != collab.ID {
			t.Fatalf("MyCollabs(%s) = %+v, %v", who, mine, err)
		}
	}

	// The owner cannot be removed or leave; a member cannot remove another.
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.owner, c.owner); !errors.Is(err, ErrInvalidCollab) {
		t.Fatalf("remove owner: err = %v", err)
	}
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.fan, c.maker); !errors.Is(err, ErrNotCollabOwner) {
		t.Fatalf("member removes member: err = %v", err)
	}

	// Leaving keeps what you added.
	acceptCollab(t, svc, collab.ID, c.fan)
	fanStory := post(c.fan, "fan")
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.fan, c.fan); err != nil {
		t.Fatalf("fan leaves: %v", err)
	}
	if _, err := svc.Get(ctx, fanStory.ID, c.owner); err != nil {
		t.Fatalf("a story outlives its author's leaving: %v", err)
	}
	if _, err := svc.Create(ctx, c.fan, CreateRequest{Kind: KindText, Caption: "x", CollabID: &collab.ID}); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("after leaving: err = %v", err)
	}

	// The owner removing someone takes what they added with them.
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.owner, c.maker); err != nil {
		t.Fatalf("owner removes maker: %v", err)
	}
	if _, err := svc.Get(ctx, makerStory.ID, c.owner); !errors.Is(err, ErrNotFound) {
		t.Fatalf("removed member's story: err = %v, want ErrNotFound", err)
	}
	if _, err := svc.Get(ctx, ownerStory.ID, c.owner); err != nil {
		t.Fatalf("owner's story after removal: %v", err)
	}
	if err := svc.RemoveCollabMember(ctx, collab.ID, c.owner, c.maker); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("remove twice: err = %v", err)
	}

	// Ending it takes everything with it; only the owner may.
	if err := svc.DeleteCollab(ctx, collab.ID, c.fan); !errors.Is(err, ErrCollabNotFound) {
		t.Fatalf("non-member ends: err = %v", err)
	}
	if err := svc.DeleteCollab(ctx, collab.ID, c.owner); err != nil {
		t.Fatalf("owner ends: %v", err)
	}
	if _, err := svc.Get(ctx, ownerStory.ID, c.owner); !errors.Is(err, ErrNotFound) {
		t.Fatalf("story after the collab ended: err = %v", err)
	}
}

func TestCollabLimit(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	owner := createUser(t, pool, "co_lim_"+uuid.NewString()[:8])
	var ids []uuid.UUID
	for i := 0; i < MaxCollabMembers; i++ {
		u := createUser(t, pool, "co_l"+uuid.NewString()[:8])
		insertStoryTestChat(t, pool, owner, u, "active")
		ids = append(ids, u)
	}
	if _, err := svc.CreateCollab(ctx, owner, CreateCollabRequest{CollaboratorIDs: ids}); !errors.Is(err, ErrInvalidCollab) {
		t.Fatalf("owner plus %d: err = %v, want ErrInvalidCollab", len(ids), err)
	}
	collab, err := svc.CreateCollab(ctx, owner, CreateCollabRequest{CollaboratorIDs: ids[:MaxCollabMembers-1]})
	if err != nil {
		t.Fatalf("a full collab: %v", err)
	}
	if _, err := svc.AddCollabMembers(ctx, collab.ID, owner, ids[MaxCollabMembers-1:]); !errors.Is(err, ErrInvalidCollab) {
		t.Fatalf("one over: err = %v, want ErrInvalidCollab", err)
	}
}

// TestCollabContributionWithMusic is the meeting of two features: a track
// under a contribution is the contributor's own upload, and it reaches the
// owner's audience with the story, not the contributor's contacts.
func TestCollabContributionWithMusic(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	c := castCollab(t, pool)
	makerFriend := createUser(t, pool, "co_mm_"+uuid.NewString()[:8])
	insertStoryTestChat(t, pool, c.maker, makerFriend, "active")

	audio := func(owner uuid.UUID) string {
		t.Helper()
		var id uuid.UUID
		if err := pool.QueryRow(ctx, `
			INSERT INTO media_objects (owner_id, kind, mime_type, storage_path)
			VALUES ($1, 'audio', 'audio/mpeg', $2) RETURNING id
		`, owner, owner.String()+"/"+uuid.NewString()).Scan(&id); err != nil {
			t.Fatalf("seed audio: %v", err)
		}
		return "/api/media/" + id.String() + "/file"
	}

	collab, err := svc.CreateCollab(ctx, c.owner, CreateCollabRequest{CollaboratorIDs: []uuid.UUID{c.maker}})
	if err != nil {
		t.Fatalf("create collab: %v", err)
	}

	acceptCollab(t, svc, collab.ID, c.maker)

	// Someone else's track is refused inside a collab too.
	if _, err := svc.Create(ctx, c.maker, CreateRequest{
		Kind: KindText, Caption: "alheia", CollabID: &collab.ID, MusicURL: audio(c.owner),
	}); !errors.Is(err, ErrInvalidMusic) {
		t.Fatalf("owner's track under the maker's part: err = %v, want ErrInvalidMusic", err)
	}

	track := audio(c.maker)
	part, err := svc.Create(ctx, c.maker, CreateRequest{
		Kind: KindText, Caption: "com musica", CollabID: &collab.ID,
		MusicURL: track, MusicTitle: "Faixa", MusicStartMs: 1500,
	})
	if err != nil {
		t.Fatalf("maker posts with music: %v", err)
	}
	if part.Music == nil || part.Music.URL != track || part.Music.StartMs != 1500 || part.CollabID == nil {
		t.Fatalf("contribution = %+v, want the track and the collab", part)
	}

	st, ok := feedIDs(t, svc, c.fan)[part.ID]
	if !ok || st.Music == nil || st.Music.Title != "Faixa" || st.Collab == nil {
		t.Fatalf("fan's feed: present=%v story=%+v, want the music and the roster", ok, st)
	}
	if _, ok := feedIDs(t, svc, makerFriend)[part.ID]; ok {
		t.Fatal("the maker's own contact was shown a part of the owner's story")
	}
}
