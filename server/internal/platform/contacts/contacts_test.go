package contacts

import (
	"context"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func testPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping contacts integration test")
	}
	pool, err := pgxpool.New(context.Background(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func seedUser(t *testing.T, pool *pgxpool.Pool, visibility string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name, avatar_uri, photo_visibility)
		VALUES (gen_random_bytes(32), $1, 'T', '/api/media/x/file', $2) RETURNING id
	`, "ct_"+uuid.NewString()[:12], visibility).Scan(&id); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func seedChat(t *testing.T, pool *pgxpool.Pool, typ, status string, members ...uuid.UUID) uuid.UUID {
	t.Helper()
	id := uuid.New()
	if _, err := pool.Exec(context.Background(), `INSERT INTO chats (id, type, created_by, status) VALUES ($1, $2, $3, $4)`, id, typ, members[0], status); err != nil {
		t.Fatal(err)
	}
	for _, m := range members {
		if _, err := pool.Exec(context.Background(), `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, id, m); err != nil {
			t.Fatal(err)
		}
	}
	return id
}

func canSee(t *testing.T, pool *pgxpool.Pool, subject, viewer uuid.UUID) bool {
	t.Helper()
	var ok bool
	q := `SELECT ` + CanSeePhoto("u", "$2") + ` FROM users u WHERE u.id = $1`
	if err := pool.QueryRow(context.Background(), q, subject, viewer).Scan(&ok); err != nil {
		t.Fatal(err)
	}
	return ok
}

func avatarOf(t *testing.T, pool *pgxpool.Pool, subject, viewer uuid.UUID) string {
	t.Helper()
	var got string
	q := `SELECT ` + Avatar("u", "$2") + ` FROM users u WHERE u.id = $1`
	if err := pool.QueryRow(context.Background(), q, subject, viewer).Scan(&got); err != nil {
		t.Fatal(err)
	}
	return got
}

// One definition of a contact for every screen (#626): an active chat, direct
// or group, with no block either way.
func TestContactsPhotoRule(t *testing.T) {
	pool := testPool(t)
	viewer := seedUser(t, pool, "everyone")

	everyone := seedUser(t, pool, "everyone")
	nobody := seedUser(t, pool, "nobody")
	if !canSee(t, pool, everyone, viewer) {
		t.Fatal("'everyone' must be visible to anyone")
	}
	if canSee(t, pool, nobody, viewer) {
		t.Fatal("'nobody' must be hidden, even from a contact")
	}
	if !canSee(t, pool, nobody, nobody) {
		t.Fatal("your own photo is always yours")
	}

	// contacts: stranger, then each kind of shared chat.
	contact := seedUser(t, pool, "contacts")
	if canSee(t, pool, contact, viewer) {
		t.Fatal("no shared chat: a 'contacts' photo is hidden")
	}

	pending := seedUser(t, pool, "contacts")
	seedChat(t, pool, "direct", "pending", pending, viewer)
	if canSee(t, pool, pending, viewer) {
		t.Fatal("a pending chat does not make a contact")
	}

	blockedChat := seedUser(t, pool, "contacts")
	seedChat(t, pool, "direct", "blocked", blockedChat, viewer)
	if canSee(t, pool, blockedChat, viewer) {
		t.Fatal("a blocked chat does not make a contact")
	}

	direct := seedUser(t, pool, "contacts")
	seedChat(t, pool, "direct", "active", direct, viewer)
	if !canSee(t, pool, direct, viewer) {
		t.Fatal("an active direct chat is a contact")
	}

	inGroup := seedUser(t, pool, "contacts")
	other := seedUser(t, pool, "everyone")
	seedChat(t, pool, "group", "active", other, inGroup, viewer)
	if !canSee(t, pool, inGroup, viewer) {
		t.Fatal("an active group is a contact: the profile page already counted groups")
	}

	// A block either way undoes it.
	blocksMe := seedUser(t, pool, "contacts")
	seedChat(t, pool, "direct", "active", blocksMe, viewer)
	if _, err := pool.Exec(context.Background(), `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, blocksMe, viewer); err != nil {
		t.Fatal(err)
	}
	if canSee(t, pool, blocksMe, viewer) {
		t.Fatal("someone who blocked you is not a contact")
	}
	iBlock := seedUser(t, pool, "contacts")
	seedChat(t, pool, "direct", "active", iBlock, viewer)
	if _, err := pool.Exec(context.Background(), `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, viewer, iBlock); err != nil {
		t.Fatal(err)
	}
	if canSee(t, pool, iBlock, viewer) {
		t.Fatal("someone you blocked is not a contact")
	}

	if got := avatarOf(t, pool, direct, viewer); got != "/api/media/x/file" {
		t.Fatalf("avatar for a contact = %q", got)
	}
	if got := avatarOf(t, pool, contact, viewer); got != "" {
		t.Fatalf("avatar for a stranger = %q, want empty", got)
	}
}

func TestPublicAvatarIsOnlyForEveryone(t *testing.T) {
	pool := testPool(t)
	for vis, want := range map[string]string{"everyone": "/api/media/x/file", "contacts": "", "nobody": ""} {
		id := seedUser(t, pool, vis)
		var got string
		if err := pool.QueryRow(context.Background(), `SELECT `+PublicAvatar("u")+` FROM users u WHERE u.id = $1`, id).Scan(&got); err != nil {
			t.Fatal(err)
		}
		if got != want {
			t.Fatalf("%s: public avatar = %q, want %q", vis, got, want)
		}
	}
}

// The helpers are SQL fragments; a stray placeholder would only fail at run time.
func TestFragmentsMentionOnlyTheirPlaceholders(t *testing.T) {
	sql := CanSeePhoto("u", "$2")
	if strings.Contains(sql, "$1") || strings.Contains(sql, "$3") {
		t.Fatalf("CanSeePhoto must use only the placeholders it is given: %s", sql)
	}
}
