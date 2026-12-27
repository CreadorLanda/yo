package media

import (
	"context"
	"os"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestCanReadUsesCurrentAudience(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping media access integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	owner := seedAccessUser(t, pool)
	member := seedAccessUser(t, pool)
	stranger := seedAccessUser(t, pool)
	repo := NewRepository(pool)

	chatID := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, created_by) VALUES ($1, 'group', $2)`, chatID, owner); err != nil {
		t.Fatal(err)
	}
	for _, userID := range []uuid.UUID{owner, member} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chatID, userID); err != nil {
			t.Fatal(err)
		}
	}
	mediaID := seedAccessMedia(t, ctx, pool, repo, owner)
	var messageID int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO messages (chat_id, sender_id, content, message_type)
		VALUES ($1, $2, 'ciphertext', 'image') RETURNING id
	`, chatID, owner).Scan(&messageID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO chat_media_access (message_id, media_id) VALUES ($1, $2)`, messageID, mediaID); err != nil {
		t.Fatal(err)
	}
	assertCanRead := func(userID uuid.UUID, want bool, label string) {
		t.Helper()
		got, err := repo.CanRead(ctx, mediaID, userID)
		if err != nil {
			t.Fatalf("CanRead %s: %v", label, err)
		}
		if got != want {
			t.Fatalf("CanRead %s = %v, want %v", label, got, want)
		}
	}

	assertCanRead(owner, true, "owner")
	assertCanRead(member, true, "current chat member")
	assertCanRead(stranger, false, "unrelated signed-in user")
	if _, err := pool.Exec(ctx, `UPDATE chat_participants SET history_from = NOW() + interval '1 hour' WHERE chat_id = $1 AND user_id = $2`, chatID, member); err != nil {
		t.Fatal(err)
	}
	assertCanRead(member, false, "member whose history starts after the attachment")
	if _, err := pool.Exec(ctx, `UPDATE chat_participants SET history_from = NULL WHERE chat_id = $1 AND user_id = $2`, chatID, member); err != nil {
		t.Fatal(err)
	}
	assertCanRead(member, true, "member after history is shared")
	if _, err := pool.Exec(ctx, `UPDATE messages SET expires_at = NOW() - interval '1 second' WHERE id = $1`, messageID); err != nil {
		t.Fatal(err)
	}
	assertCanRead(member, false, "expired disappearing message")
	if _, err := pool.Exec(ctx, `UPDATE messages SET expires_at = NULL, deleted_at = NOW() WHERE id = $1`, messageID); err != nil {
		t.Fatal(err)
	}
	assertCanRead(member, false, "deleted message")
	if _, err := pool.Exec(ctx, `DELETE FROM chat_participants WHERE chat_id = $1 AND user_id = $2`, chatID, member); err != nil {
		t.Fatal(err)
	}
	groupAvatar := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `UPDATE chats SET avatar_url = $2 WHERE id = $1`, chatID, "/api/media/"+groupAvatar.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, groupAvatar, stranger); err != nil || allowed {
		t.Fatalf("group avatar access for non-member = %v, err %v; want denied", allowed, err)
	}
	// An invite link holder sees the photo on the invite card (#581), only
	// while a link is live.
	if _, err := pool.Exec(ctx, `
		INSERT INTO group_invites (code, chat_id, created_by, expires_at)
		VALUES ('old-' || $1::text, $1::uuid, $2, NOW() - interval '1 minute')
	`, chatID, owner); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, groupAvatar, stranger); err != nil || allowed {
		t.Fatalf("group avatar access with only an expired invite = %v, err %v; want denied", allowed, err)
	}
	liveCode := "live-" + chatID.String()
	if _, err := pool.Exec(ctx, `INSERT INTO group_invites (code, chat_id, created_by) VALUES ($1, $2, $3)`, liveCode, chatID, owner); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE chat_participants SET role = 'admin' WHERE chat_id = $1 AND user_id = $2`, chatID, owner); err != nil {
		t.Fatal(err)
	}
	// An active invite is not a key: a signed-in stranger who never saw the
	// code still cannot read the photo.
	if allowed, err := repo.CanRead(ctx, groupAvatar, stranger); err != nil || allowed {
		t.Fatalf("group avatar access with a live invite but no code = %v, err %v; want denied", allowed, err)
	}
	if allowed, err := repo.CanRead(ContextWithInvite(ctx, liveCode), groupAvatar, stranger); err != nil || !allowed {
		t.Fatalf("group avatar access with a valid invite code = %v, err %v; want allowed", allowed, err)
	}
	if allowed, err := repo.CanRead(ContextWithInvite(ctx, "wrong-code"), groupAvatar, stranger); err != nil || allowed {
		t.Fatalf("group avatar access with a wrong invite code = %v, err %v; want denied", allowed, err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO group_invite_avatar_grants (user_id, chat_id, invite_code) VALUES ($1, $2, $3)
	`, stranger, chatID, liveCode); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, groupAvatar, stranger); err != nil || !allowed {
		t.Fatalf("group avatar access after previewing the invite = %v, err %v; want allowed", allowed, err)
	}
	if _, err := pool.Exec(ctx, `UPDATE group_invites SET revoked_at = NOW() WHERE chat_id = $1`, chatID); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, groupAvatar, stranger); err != nil || allowed {
		t.Fatalf("group avatar access after revoking the invite = %v, err %v; want denied", allowed, err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chatID, member); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, groupAvatar, member); err != nil || !allowed {
		t.Fatalf("group avatar access for current member = %v, err %v; want allowed", allowed, err)
	}

	storyMedia := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `
		INSERT INTO stories (author_id, kind, media_url, visibility, expires_at)
		VALUES ($1, 'image', $2, 'public', NOW() + interval '1 hour')
	`, owner, "/api/media/"+storyMedia.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, storyMedia, stranger); err != nil || !allowed {
		t.Fatalf("public active story access = %v, err %v; want allowed", allowed, err)
	}

	contactsMedia := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `
		INSERT INTO stories (author_id, kind, media_url, visibility, expires_at)
		VALUES ($1, 'image', $2, 'contacts', NOW() + interval '1 hour')
	`, owner, "/api/media/"+contactsMedia.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, contactsMedia, stranger); err != nil || allowed {
		t.Fatalf("contacts story without direct chat = %v, err %v; want denied", allowed, err)
	}

	contactsChatID := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, status, created_by) VALUES ($1, 'direct', 'active', $2)`, contactsChatID, owner); err != nil {
		t.Fatal(err)
	}
	for _, userID := range []uuid.UUID{owner, stranger} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, contactsChatID, userID); err != nil {
			t.Fatal(err)
		}
	}
	if allowed, err := repo.CanRead(ctx, contactsMedia, stranger); err != nil || !allowed {
		t.Fatalf("contacts story with active direct chat = %v, err %v; want allowed", allowed, err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, owner, stranger); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, contactsMedia, stranger); err != nil || allowed {
		t.Fatalf("contacts story with blocked viewer = %v, err %v; want denied", allowed, err)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2`, owner, stranger); err != nil {
		t.Fatal(err)
	}

	closeMedia := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `
		INSERT INTO stories (author_id, kind, media_url, visibility, expires_at)
		VALUES ($1, 'image', $2, 'close', NOW() + interval '1 hour')
	`, owner, "/api/media/"+closeMedia.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, closeMedia, stranger); err != nil || allowed {
		t.Fatalf("close story, viewer not on the list = %v, err %v; want denied", allowed, err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO close_friends (owner_id, friend_id) VALUES ($1, $2)`, owner, stranger); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, closeMedia, stranger); err != nil || !allowed {
		t.Fatalf("close story, viewer on the list = %v, err %v; want allowed", allowed, err)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM close_friends WHERE owner_id = $1`, owner); err != nil {
		t.Fatal(err)
	}

	channelMedia := seedAccessMedia(t, ctx, pool, repo, owner)
	var channelID uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO channels (owner_id, name, handle, visibility) VALUES ($1, 'Private', $2, 'private') RETURNING id
	`, owner, "private_"+uuid.NewString()[:8]).Scan(&channelID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO channel_posts (channel_id, author_id, media_url) VALUES ($1, $2, $3)
	`, channelID, owner, "/api/media/"+channelMedia.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, channelMedia, stranger); err != nil || allowed {
		t.Fatalf("private channel access before membership = %v, err %v; want denied", allowed, err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO channel_members (channel_id, user_id) VALUES ($1, $2)`, channelID, stranger); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, channelMedia, stranger); err != nil || !allowed {
		t.Fatalf("private channel access after membership = %v, err %v; want allowed", allowed, err)
	}

	// The picture on a post's link card is for the same people as the post.
	cardMedia := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `
		INSERT INTO channel_posts (channel_id, author_id, text, link_preview) VALUES ($1, $2, 'https://exemplo.ao', jsonb_build_object('image', $3::text))
	`, channelID, owner, "/api/media/"+cardMedia.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, cardMedia, stranger); err != nil || !allowed {
		t.Fatalf("link card picture in the channel = %v, err %v; want allowed", allowed, err)
	}
	if allowed, err := repo.CanRead(ctx, cardMedia, seedAccessUser(t, pool)); err != nil || allowed {
		t.Fatalf("link card picture outside the channel = %v, err %v; want denied", allowed, err)
	}

	profileMedia := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `UPDATE users SET avatar_uri = $2, photo_visibility = 'nobody' WHERE id = $1`, owner, "/api/media/"+profileMedia.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	if allowed, err := repo.CanRead(ctx, profileMedia, member); err != nil || allowed {
		t.Fatalf("private profile photo access = %v, err %v; want denied", allowed, err)
	}
	if _, err := pool.Exec(ctx, `UPDATE users SET photo_visibility = 'contacts' WHERE id = $1`, owner); err != nil {
		t.Fatal(err)
	}
	// member shares the group with the owner (#626: a group makes a contact), and
	// the stranger has a direct chat with them by now, so an outsider with no
	// chat at all is the one to be refused.
	outsider := seedAccessUser(t, pool)
	if allowed, err := repo.CanRead(ctx, profileMedia, outsider); err != nil || allowed {
		t.Fatalf("contacts-only profile photo without shared chat = %v, err %v; want denied", allowed, err)
	}
	directID := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, created_by) VALUES ($1, 'direct', $2)`, directID, owner); err != nil {
		t.Fatal(err)
	}
	for _, userID := range []uuid.UUID{owner, member} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, directID, userID); err != nil {
			t.Fatal(err)
		}
	}
	if allowed, err := repo.CanRead(ctx, profileMedia, member); err != nil || !allowed {
		t.Fatalf("contacts-only profile photo with shared chat = %v, err %v; want allowed", allowed, err)
	}
}

// The bytes of a post follow the post's audience. The posts module decides who
// sees the post; this is the same rule for who may fetch its pictures, and a
// mismatch is either a grid of broken images or a leak.
func TestCanReadFollowsPostAudience(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping media access integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	repo := NewRepository(pool)
	author := seedAccessUser(t, pool)
	contact := seedAccessUser(t, pool)
	pending := seedAccessUser(t, pool)
	stranger := seedAccessUser(t, pool)
	blocked := seedAccessUser(t, pool)

	for _, link := range []struct {
		other  uuid.UUID
		status string
	}{{contact, "active"}, {pending, "pending"}, {blocked, "active"}} {
		chatID := uuid.New()
		if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, created_by, status) VALUES ($1, 'direct', $2, $3)`, chatID, author, link.status); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2), ($1, $3)`, chatID, author, link.other); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, blocked, author); err != nil {
		t.Fatal(err)
	}

	publish := func(visibility string) uuid.UUID {
		t.Helper()
		mediaID := seedAccessMedia(t, ctx, pool, repo, author)
		var postID uuid.UUID
		if err := pool.QueryRow(ctx, `
			INSERT INTO posts (author_id, kind, visibility) VALUES ($1, 'post', $2) RETURNING id
		`, author, visibility).Scan(&postID); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `INSERT INTO post_media (post_id, position, media_id) VALUES ($1, 0, $2)`, postID, mediaID); err != nil {
			t.Fatal(err)
		}
		return mediaID
	}
	private, public := publish("contacts"), publish("public")
	loose := seedAccessMedia(t, ctx, pool, repo, author)

	// The lists of a post, and the author's close friends.
	close, only, hidden := publish("close"), publish("custom"), publish("public")
	list := func(mediaID, user uuid.UUID, rule string) {
		t.Helper()
		if _, err := pool.Exec(ctx, `
			INSERT INTO post_audience (post_id, user_id, rule) SELECT post_id, $2, $3 FROM post_media WHERE media_id = $1
		`, mediaID, user, rule); err != nil {
			t.Fatal(err)
		}
	}
	list(only, stranger, "allow")
	list(only, blocked, "allow")
	list(hidden, contact, "hide")
	if _, err := pool.Exec(ctx, `INSERT INTO close_friends (owner_id, friend_id) VALUES ($1, $2)`, author, contact); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		id   uuid.UUID
		name string
		sees []uuid.UUID
	}{
		{close, "close friends", []uuid.UUID{author, contact}},
		{only, "only these people", []uuid.UUID{author, stranger}},
		{hidden, "hidden from one", []uuid.UUID{author, pending, stranger}},
	} {
		for _, user := range []uuid.UUID{author, contact, pending, stranger, blocked} {
			got, err := repo.CanRead(ctx, tc.id, user)
			if err != nil {
				t.Fatal(err)
			}
			if want := slices.Contains(tc.sees, user); got != want {
				t.Errorf("%s: a picture reads as %v, want %v", tc.name, got, want)
			}
		}
	}

	for _, tc := range []struct {
		label                   string
		user                    uuid.UUID
		seesPrivate, seesPublic bool
	}{
		{"author", author, true, true},
		{"contact", contact, true, true},
		{"pending request", pending, false, true},
		{"stranger", stranger, false, true},
		{"someone who blocked the author", blocked, false, false},
	} {
		for _, want := range []struct {
			id    uuid.UUID
			sees  bool
			label string
		}{{private, tc.seesPrivate, "contacts post"}, {public, tc.seesPublic, "public post"}} {
			got, err := repo.CanRead(ctx, want.id, tc.user)
			if err != nil {
				t.Fatalf("CanRead %s, %s: %v", tc.label, want.label, err)
			}
			if got != want.sees {
				t.Errorf("CanRead %s, %s = %v, want %v", tc.label, want.label, got, want.sees)
			}
		}
	}

	// Uploaded but never published: still only the uploader's.
	if got, _ := repo.CanRead(ctx, loose, contact); got {
		t.Error("an unpublished upload was readable by a contact")
	}
}

func seedAccessUser(t *testing.T, pool *pgxpool.Pool) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, 'Test') RETURNING id
	`, "media_"+uuid.NewString()[:12]).Scan(&id); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func seedAccessMedia(t *testing.T, ctx context.Context, pool *pgxpool.Pool, repo *Repository, owner uuid.UUID) uuid.UUID {
	t.Helper()
	row, err := repo.Insert(ctx, owner, KindImage, "application/octet-stream", 1, owner.String()+"/"+uuid.NewString(), "", nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := repo.SetExpiry(ctx, row.ID, time.Now().Add(time.Hour), 0); err != nil {
		t.Fatal(err)
	}
	return row.ID
}

// TestCanReadHonoursStoryAudienceLists keeps the media rule in step with the
// stories module: a picture must not load for someone the story is hidden
// from, nor for someone off an "only share with" list.
func TestCanReadHonoursStoryAudienceLists(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping media access integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	repo := NewRepository(pool)
	owner := seedAccessUser(t, pool)
	friend := seedAccessUser(t, pool)
	hidden := seedAccessUser(t, pool)

	story := func(vis string) (uuid.UUID, uuid.UUID) {
		t.Helper()
		media := seedAccessMedia(t, ctx, pool, repo, owner)
		var id uuid.UUID
		if err := pool.QueryRow(ctx, `
			INSERT INTO stories (author_id, kind, media_url, visibility, expires_at)
			VALUES ($1, 'image', $2, $3, NOW() + interval '1 hour') RETURNING id
		`, owner, "/api/media/"+media.String()+"/file", vis).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id, media
	}
	rule := func(storyID, user uuid.UUID, r string) {
		t.Helper()
		if _, err := pool.Exec(ctx, `INSERT INTO story_audience (story_id, user_id, rule) VALUES ($1, $2, $3)`, storyID, user, r); err != nil {
			t.Fatal(err)
		}
	}
	can := func(media, user uuid.UUID) bool {
		t.Helper()
		ok, err := repo.CanRead(ctx, media, user)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}

	pubID, pubMedia := story("public")
	rule(pubID, hidden, "hide")
	if !can(pubMedia, friend) || can(pubMedia, hidden) {
		t.Fatal("public story hidden from one person: wrong media access")
	}

	customID, customMedia := story("custom")
	rule(customID, friend, "allow")
	if !can(customMedia, friend) || can(customMedia, hidden) {
		t.Fatal("only-share-with story: wrong media access")
	}
	if !can(customMedia, owner) {
		t.Fatal("the author lost access to their own picture")
	}
}

// TestCanReadFollowsCollabAudience keeps the media rule in step with the
// stories module for a collaborative story: a contributor's picture loads for
// the owner's audience and the members, not for the contributor's own
// contacts, and not for someone who blocked the contributor.
func TestCanReadFollowsCollabAudience(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping media access integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	repo := NewRepository(pool)
	owner := seedAccessUser(t, pool)
	maker := seedAccessUser(t, pool)
	ownerFan := seedAccessUser(t, pool)
	makerFriend := seedAccessUser(t, pool)

	contact := func(a, b uuid.UUID) {
		t.Helper()
		var chat uuid.UUID
		if err := pool.QueryRow(ctx, `INSERT INTO chats (type, created_by, status) VALUES ('direct', $1, 'active') RETURNING id`, a).Scan(&chat); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2), ($1, $3)`, chat, a, b); err != nil {
			t.Fatal(err)
		}
	}
	contact(owner, ownerFan)
	contact(owner, maker)
	contact(maker, makerFriend)

	var collab uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO story_collabs (owner_id, visibility, expires_at)
		VALUES ($1, 'contacts', NOW() + interval '1 hour') RETURNING id
	`, owner).Scan(&collab); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO story_collab_members (collab_id, user_id) VALUES ($1, $2), ($1, $3)`, collab, owner, maker); err != nil {
		t.Fatal(err)
	}
	media := seedAccessMedia(t, ctx, pool, repo, maker)
	if _, err := pool.Exec(ctx, `
		INSERT INTO stories (author_id, kind, media_url, visibility, expires_at, collab_id, audience_owner_id)
		VALUES ($1, 'image', $2, 'contacts', NOW() + interval '1 hour', $3, $4)
	`, maker, "/api/media/"+media.String()+"/file", collab, owner); err != nil {
		t.Fatal(err)
	}
	can := func(user uuid.UUID) bool {
		t.Helper()
		ok, err := repo.CanRead(ctx, media, user)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	if !can(ownerFan) || !can(owner) {
		t.Fatal("the owner's audience cannot load a contribution")
	}
	if can(makerFriend) {
		t.Fatal("the contributor's own contacts loaded a picture in the owner's story")
	}
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, ownerFan, maker); err != nil {
		t.Fatal(err)
	}
	if can(ownerFan) {
		t.Fatal("someone who blocked the contributor loaded their picture")
	}
}

// #626: the profile photo file follows the one contact rule the screens use:
// an active chat (direct or group), no block either way.
func TestProfilePhotoFileFollowsTheContactRule(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping media access integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	repo := NewRepository(pool)
	owner := seedAccessUser(t, pool)
	viewer := seedAccessUser(t, pool)
	photo := seedAccessMedia(t, ctx, pool, repo, owner)
	if _, err := pool.Exec(ctx, `UPDATE users SET avatar_uri = $2, photo_visibility = 'contacts' WHERE id = $1`, owner, "/api/media/"+photo.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	can := func() bool {
		ok, err := repo.CanRead(ctx, photo, viewer)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	chat := func(typ, status string) uuid.UUID {
		id := uuid.New()
		if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, created_by, status) VALUES ($1, $2, $3, $4)`, id, typ, owner, status); err != nil {
			t.Fatal(err)
		}
		for _, u := range []uuid.UUID{owner, viewer} {
			if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, id, u); err != nil {
				t.Fatal(err)
			}
		}
		return id
	}

	pending := chat("direct", "pending")
	if can() {
		t.Fatal("a pending chat must not open the photo")
	}
	if _, err := pool.Exec(ctx, `DELETE FROM chats WHERE id = $1`, pending); err != nil {
		t.Fatal(err)
	}
	chat("group", "active")
	if !can() {
		t.Fatal("a shared active group must open the photo, as the profile screen already showed it")
	}
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, viewer, owner); err != nil {
		t.Fatal(err)
	}
	if can() {
		t.Fatal("a block either way must close the photo")
	}
}

// TestCanReadFollowsReshare keeps the media rule in step with the stories
// module for a reshare of a mention (#655): the shared picture loads for the
// resharer's audience, never for anyone the original's author blocked or hid
// the original from, and always for that author.
func TestCanReadFollowsReshare(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping media access integration test")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	repo := NewRepository(pool)
	original := seedAccessUser(t, pool)
	resharer := seedAccessUser(t, pool)
	friend := seedAccessUser(t, pool)
	hidden := seedAccessUser(t, pool)
	blocked := seedAccessUser(t, pool)

	media := seedAccessMedia(t, ctx, pool, repo, original)
	file := "/api/media/" + media.String() + "/file"
	var origID, reshareID uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO stories (author_id, kind, media_url, visibility, expires_at)
		VALUES ($1, 'image', $2, 'custom', NOW() + interval '1 hour') RETURNING id
	`, original, file).Scan(&origID); err != nil {
		t.Fatal(err)
	}
	// The resharer shares with everyone; the original's author kept two out.
	if err := pool.QueryRow(ctx, `
		INSERT INTO stories (author_id, kind, media_url, visibility, expires_at,
		                     reshared_from_story_id, reshared_author_id)
		VALUES ($1, 'image', $2, 'public', NOW() + interval '1 hour', $3, $4) RETURNING id
	`, resharer, file, origID, original).Scan(&reshareID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO story_reshare_hidden (story_id, user_id) VALUES ($1, $2)`, reshareID, hidden); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, original, blocked); err != nil {
		t.Fatal(err)
	}
	can := func(user uuid.UUID) bool {
		t.Helper()
		ok, err := repo.CanRead(ctx, media, user)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	if !can(friend) || !can(resharer) || !can(original) {
		t.Fatal("the reshare's audience cannot load its picture")
	}
	if can(hidden) || can(blocked) {
		t.Fatal("the reshare handed the picture to someone the original's author kept out")
	}
}
