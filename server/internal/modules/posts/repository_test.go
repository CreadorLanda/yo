package posts

import (
	"context"
	"errors"
	"os"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func testDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func createUser(t *testing.T, db *pgxpool.Pool, prefix string) uuid.UUID {
	t.Helper()
	name := prefix + "_" + uuid.NewString()[:8]
	var id uuid.UUID
	if err := db.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, name).Scan(&id); err != nil {
		t.Fatalf("create user %q: %v", name, err)
	}
	t.Cleanup(func() {
		db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id)
	})
	return id
}

func createMedia(t *testing.T, db *pgxpool.Pool, owner uuid.UUID, kind string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := db.QueryRow(context.Background(), `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path)
		VALUES ($1, $2, 'application/octet-stream', 1, $3) RETURNING id
	`, owner, kind, "test/"+uuid.NewString()).Scan(&id); err != nil {
		t.Fatalf("create media: %v", err)
	}
	return id
}

func directChat(t *testing.T, db *pgxpool.Pool, a, b uuid.UUID, status string) uuid.UUID {
	t.Helper()
	var chatID uuid.UUID
	if err := db.QueryRow(context.Background(), `
		INSERT INTO chats (type, created_by, status) VALUES ('direct', $1, $2) RETURNING id
	`, a, status).Scan(&chatID); err != nil {
		t.Fatalf("create direct chat: %v", err)
	}
	if _, err := db.Exec(context.Background(), `
		INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2), ($1, $3)
	`, chatID, a, b); err != nil {
		t.Fatalf("add participants: %v", err)
	}
	return chatID
}

func TestPostAudience(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	svc := NewService(repo)

	author := createUser(t, db, "post_author")
	contact := createUser(t, db, "post_contact")
	pending := createUser(t, db, "post_pending")
	stranger := createUser(t, db, "post_stranger")
	blocked := createUser(t, db, "post_blocked")
	directChat(t, db, author, contact, "active")
	directChat(t, db, author, pending, "pending")
	directChat(t, db, author, blocked, "active")
	if _, err := db.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, author, blocked); err != nil {
		t.Fatalf("block: %v", err)
	}

	private, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindPost, Visibility: VisContacts,
		MediaIDs: []uuid.UUID{createMedia(t, db, author, "image"), createMedia(t, db, author, "video")},
	})
	if err != nil {
		t.Fatalf("create contacts post: %v", err)
	}
	public, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindReel, Visibility: VisPublic,
		MediaIDs: []uuid.UUID{createMedia(t, db, author, "video")},
	})
	if err != nil {
		t.Fatalf("create public reel: %v", err)
	}

	cases := []struct {
		name        string
		viewer      uuid.UUID
		seesPrivate bool
		seesPublic  bool
	}{
		{"author", author, true, true},
		{"contact", contact, true, true},
		// A request not yet accepted is not a relationship.
		{"pending request", pending, false, true},
		{"stranger", stranger, false, true},
		// A block hides everything, public included.
		{"blocked contact", blocked, false, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			for _, want := range []struct {
				post Post
				sees bool
			}{{private, tc.seesPrivate}, {public, tc.seesPublic}} {
				_, err := svc.Get(ctx, want.post.ID, tc.viewer)
				if got := err == nil; got != want.sees {
					t.Errorf("get %s %s: visible = %v, want %v (err %v)",
						want.post.Visibility, want.post.Kind, got, want.sees, err)
				}
				if err != nil && !errors.Is(err, ErrNotFound) {
					t.Errorf("a hidden post must read as missing, got %v", err)
				}
			}

			grid, err := svc.ListByAuthor(ctx, tc.viewer, ListQuery{Author: author})
			if err != nil {
				t.Fatalf("list: %v", err)
			}
			want := 0
			if tc.seesPrivate {
				want++
			}
			if tc.seesPublic {
				want++
			}
			if len(grid) != want {
				t.Fatalf("grid has %d posts, want %d", len(grid), want)
			}
		})
	}

	// Newest first, slides in the order they were published, and the kind
	// filter narrows the grid.
	grid, err := svc.ListByAuthor(ctx, author, ListQuery{Author: author})
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if grid[0].ID != public.ID || grid[1].ID != private.ID {
		t.Errorf("grid is not newest first")
	}
	if len(grid[1].Media) != 2 || grid[1].Media[0].Kind != "image" || grid[1].Media[1].Kind != "video" {
		t.Errorf("carousel slides came back as %+v", grid[1].Media)
	}
	reels, err := svc.ListByAuthor(ctx, author, ListQuery{Author: author, Kind: KindReel})
	if err != nil {
		t.Fatalf("list reels: %v", err)
	}
	if len(reels) != 1 || reels[0].ID != public.ID {
		t.Errorf("kind filter returned %d posts", len(reels))
	}
	older, err := svc.ListByAuthor(ctx, author, ListQuery{Author: author, Before: public.CreatedAt})
	if err != nil {
		t.Fatalf("list before: %v", err)
	}
	if len(older) != 1 || older[0].ID != private.ID {
		t.Errorf("paging before the newest returned %d posts", len(older))
	}
}

// The feed is of people one knows: a public post of a stranger is for whoever
// opens their profile.
func TestFeedIsOfPeopleOneKnows(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	me := createUser(t, db, "feed_me")
	friend := createUser(t, db, "feed_friend")
	other := createUser(t, db, "feed_friend_too")
	pending := createUser(t, db, "feed_pending")
	stranger := createUser(t, db, "feed_stranger")
	blocked := createUser(t, db, "feed_blocked")
	directChat(t, db, me, friend, "active")
	directChat(t, db, me, other, "active")
	directChat(t, db, me, pending, "pending")
	directChat(t, db, me, blocked, "active")
	if _, err := db.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, blocked, me); err != nil {
		t.Fatalf("block: %v", err)
	}
	put := func(author uuid.UUID, req CreateRequest) uuid.UUID {
		t.Helper()
		req.Kind = KindPost
		req.MediaIDs = []uuid.UUID{createMedia(t, db, author, "image")}
		p, err := svc.Create(ctx, author, req)
		if err != nil {
			t.Fatalf("create: %v", err)
		}
		return p.ID
	}
	want := []uuid.UUID{
		put(me, CreateRequest{Visibility: VisContacts}),
		put(friend, CreateRequest{Visibility: VisContacts}),
		put(other, CreateRequest{Visibility: VisPublic}),
		// No conversation, and chosen by name.
		put(stranger, CreateRequest{Visibility: VisCustom, OnlyShareWith: []uuid.UUID{me}}),
	}
	put(stranger, CreateRequest{Visibility: VisPublic})
	put(stranger, CreateRequest{Visibility: VisClose})
	put(pending, CreateRequest{Visibility: VisPublic})
	put(blocked, CreateRequest{Visibility: VisPublic})
	put(friend, CreateRequest{Visibility: VisContacts, HideFrom: []uuid.UUID{me}})
	put(friend, CreateRequest{Visibility: VisCustom, OnlyShareWith: []uuid.UUID{other}})

	// A page at a time, newest first, with nothing twice.
	var got []uuid.UUID
	q := ListQuery{Limit: 3}
	for range 3 {
		page, err := svc.Feed(ctx, me, q)
		if err != nil {
			t.Fatalf("feed: %v", err)
		}
		for _, p := range page {
			got = append(got, p.ID)
			q.Before = p.CreatedAt
			if len(p.Media) != 1 {
				t.Errorf("a post of the feed came with %d pictures", len(p.Media))
			}
		}
	}
	slices.Reverse(want)
	if !slices.Equal(got, want) {
		t.Errorf("feed is %v, want %v", got, want)
	}
}

// Its time among the stories over, a post leaves the feed and stays on the profile.
func TestAPostLeavesTheStoriesAndStaysOnTheProfile(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	me := createUser(t, db, "until_me")
	friend := createUser(t, db, "until_friend")
	directChat(t, db, me, friend, "active")
	p, err := svc.Create(ctx, friend, CreateRequest{
		Kind: KindPost, StoriesHours: 48, MediaIDs: []uuid.UUID{createMedia(t, db, friend, "image")},
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if got := p.StoriesUntil.Sub(p.CreatedAt); got != 48*time.Hour {
		t.Errorf("it is among the stories for %v, want 48h", got)
	}
	count := func() (feed, grid int) {
		t.Helper()
		f, err := svc.Feed(ctx, me, ListQuery{})
		if err != nil {
			t.Fatalf("feed: %v", err)
		}
		g, err := svc.ListByAuthor(ctx, me, ListQuery{Author: friend})
		if err != nil {
			t.Fatalf("grid: %v", err)
		}
		return len(f), len(g)
	}
	if feed, grid := count(); feed != 1 || grid != 1 {
		t.Fatalf("new: %d in the feed and %d on the profile, want 1 and 1", feed, grid)
	}
	if _, err := db.Exec(ctx, `UPDATE posts SET stories_until = NOW() - INTERVAL '1 second' WHERE id = $1`, p.ID); err != nil {
		t.Fatalf("age it: %v", err)
	}
	if feed, grid := count(); feed != 0 || grid != 1 {
		t.Errorf("after its time: %d in the feed and %d on the profile, want 0 and 1", feed, grid)
	}
}

func TestPublishingRefusesMediaThatIsNotYours(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	author := createUser(t, db, "post_thief")
	victim := createUser(t, db, "post_victim")

	theirs := createMedia(t, db, victim, "image")
	if _, err := svc.Create(ctx, author, CreateRequest{Kind: KindPost, MediaIDs: []uuid.UUID{theirs}}); !errors.Is(err, ErrMediaNotOwned) {
		t.Fatalf("someone else's media: err = %v, want %v", err, ErrMediaNotOwned)
	}

	// Already past its deadline: the sweeper is about to remove the bytes.
	gone := createMedia(t, db, author, "image")
	if _, err := db.Exec(ctx, `UPDATE media_objects SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`, gone); err != nil {
		t.Fatalf("set expiry: %v", err)
	}
	if _, err := svc.Create(ctx, author, CreateRequest{Kind: KindPost, MediaIDs: []uuid.UUID{gone}}); !errors.Is(err, ErrMediaNotOwned) {
		t.Fatalf("expired media: err = %v, want %v", err, ErrMediaNotOwned)
	}
}

// Every upload is stamped with the relay's deadline, after which the sweeper
// deletes the bytes. A post is permanent, so publishing has to take its media
// off that deadline, and deleting the post has to put it back.
//
// This is the test the first version of the module did not have: it refused
// any media with a deadline, which is every real upload, so nothing could be
// published at all.
func TestPublishingPinsMediaAndDeletingReleasesIt(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	author := createUser(t, db, "post_pin")

	state := func(id uuid.UUID) (keep, sweepable bool) {
		t.Helper()
		if err := db.QueryRow(ctx, `
			SELECT keep_forever,
			       NOT keep_forever AND expires_at IS NOT NULL AND expires_at <= NOW()
			FROM media_objects WHERE id = $1
		`, id).Scan(&keep, &sweepable); err != nil {
			t.Fatalf("media state: %v", err)
		}
		return keep, sweepable
	}
	upload := func() uuid.UUID {
		t.Helper()
		id := createMedia(t, db, author, "image")
		// What media.Service.Upload does to every new object.
		if _, err := db.Exec(ctx, `UPDATE media_objects SET expires_at = NOW() + INTERVAL '30 days' WHERE id = $1`, id); err != nil {
			t.Fatalf("stamp deadline: %v", err)
		}
		return id
	}

	shared, only := upload(), upload()
	first, err := svc.Create(ctx, author, CreateRequest{Kind: KindPost, MediaIDs: []uuid.UUID{shared, only}})
	if err != nil {
		t.Fatalf("publish a fresh upload: %v", err)
	}
	second, err := svc.Create(ctx, author, CreateRequest{Kind: KindPost, MediaIDs: []uuid.UUID{shared}})
	if err != nil {
		t.Fatalf("publish again: %v", err)
	}
	for _, id := range []uuid.UUID{shared, only} {
		if keep, sweepable := state(id); !keep || sweepable {
			t.Fatalf("published media is still on a deadline (keep=%v sweepable=%v)", keep, sweepable)
		}
	}

	if err := svc.Delete(ctx, first.ID, author); err != nil {
		t.Fatalf("delete: %v", err)
	}
	if keep, sweepable := state(only); keep || !sweepable {
		t.Errorf("media of a deleted post is not released (keep=%v sweepable=%v)", keep, sweepable)
	}
	// Still shown by the second post, so it must stay.
	if keep, sweepable := state(shared); !keep || sweepable {
		t.Errorf("media another post still shows was released (keep=%v sweepable=%v)", keep, sweepable)
	}
	if err := svc.Delete(ctx, second.ID, author); err != nil {
		t.Fatalf("delete second: %v", err)
	}
	if keep, sweepable := state(shared); keep || !sweepable {
		t.Errorf("media was not released once its last post went (keep=%v sweepable=%v)", keep, sweepable)
	}
}

// A phone that never got the answer sends the same thing again, with the files
// uploaded anew (#815).
func TestTheSamePublicationTwiceIsOnePost(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	ana, bia := createUser(t, db, "ana"), createUser(t, db, "bia")
	publish := func(who uuid.UUID, client string) Post {
		t.Helper()
		p, err := svc.Create(ctx, who, CreateRequest{Kind: KindReel, MediaIDs: []uuid.UUID{createMedia(t, db, who, "video")}, ClientID: client})
		if err != nil {
			t.Fatal(err)
		}
		return p
	}
	if _, err := svc.Sent(ctx, ana, "one"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("nothing sent yet: %v", err)
	}
	first := publish(ana, "one")
	if again := publish(ana, "one"); again.ID != first.ID {
		t.Fatal("published twice")
	}
	if got, err := svc.Sent(ctx, ana, "one"); err != nil || got.ID != first.ID {
		t.Fatalf("what arrived is not found: %v", err)
	}
	if publish(ana, "two").ID == first.ID || publish(bia, "one").ID == first.ID || publish(ana, "").ID == publish(ana, "").ID {
		t.Fatal("another publication is taken for the same one")
	}
	// Both at the same time.
	ids := make(chan uuid.UUID, 6)
	media := make([]uuid.UUID, cap(ids))
	for i := range media {
		media[i] = createMedia(t, db, ana, "video")
	}
	for _, m := range media {
		go func() {
			p, err := svc.Create(ctx, ana, CreateRequest{Kind: KindReel, MediaIDs: []uuid.UUID{m}, ClientID: "race"})
			if err != nil {
				t.Error(err)
			}
			ids <- p.ID
		}()
	}
	one := <-ids
	for range len(media) - 1 {
		if <-ids != one {
			t.Fatal("published twice at the same time")
		}
	}
}
