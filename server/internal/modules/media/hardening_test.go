package media

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestViewOnceBlobStaysClosedUntilOpenedAndAfterTheWindow(t *testing.T) {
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
	sender := seedAccessUser(t, pool)
	alice := seedAccessUser(t, pool)
	repo := NewRepository(pool)

	chatID := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, created_by) VALUES ($1, 'direct', $2)`, chatID, sender); err != nil {
		t.Fatal(err)
	}
	for _, u := range []uuid.UUID{sender, alice} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chatID, u); err != nil {
			t.Fatal(err)
		}
	}
	mediaID := seedAccessMedia(t, ctx, pool, repo, sender)
	var messageID int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO messages (chat_id, sender_id, content, message_type, view_limit)
		VALUES ($1, $2, 'ciphertext', 'image', 1) RETURNING id
	`, chatID, sender).Scan(&messageID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO chat_media_access (message_id, media_id) VALUES ($1, $2)`, messageID, mediaID); err != nil {
		t.Fatal(err)
	}

	for i := 0; i < 5; i++ {
		ok, err := repo.CanRead(ctx, mediaID, alice)
		if err != nil || ok {
			t.Fatalf("download #%d without opening = %v, %v; want denied", i+1, ok, err)
		}
	}

	if _, err := pool.Exec(ctx, `INSERT INTO message_views (message_id, user_id, views) VALUES ($1, $2, 1)`, messageID, alice); err != nil {
		t.Fatal(err)
	}
	if ok, err := repo.CanRead(ctx, mediaID, alice); err != nil || !ok {
		t.Fatalf("download inside the open window = %v, %v; want allowed", ok, err)
	}
	if _, err := pool.Exec(ctx, `UPDATE message_views SET last_at = NOW() - interval '5 minutes' WHERE message_id = $1 AND user_id = $2`, messageID, alice); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 3; i++ {
		ok, err := repo.CanRead(ctx, mediaID, alice)
		if err != nil || ok {
			t.Fatalf("download #%d after the view was spent = %v, %v; want denied", i+1, ok, err)
		}
	}
}

func TestPrivateLiveCoverRequiresMayWatch(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	host := seedAccessUser(t, pool)
	contact := seedAccessUser(t, pool)
	stranger := seedAccessUser(t, pool)
	allowed := seedAccessUser(t, pool)
	repo := NewRepository(pool)

	direct := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO chats (id, type, status, created_by) VALUES ($1, 'direct', 'active', $2)`, direct, host); err != nil {
		t.Fatal(err)
	}
	for _, u := range []uuid.UUID{host, contact} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, direct, u); err != nil {
			t.Fatal(err)
		}
	}

	cover := seedAccessMedia(t, ctx, pool, repo, host)
	var live uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO lives (host_id, title, audience, cover_media_id)
		VALUES ($1, 'secret', 'contacts', $2) RETURNING id
	`, host, cover).Scan(&live); err != nil {
		t.Fatal(err)
	}
	if ok, err := repo.CanRead(ctx, cover, stranger); err != nil || ok {
		t.Fatalf("stranger read a contacts-only live cover by UUID = %v, %v", ok, err)
	}
	if ok, err := repo.CanRead(ctx, cover, contact); err != nil || !ok {
		t.Fatalf("contact could not read the live cover = %v, %v", ok, err)
	}

	if _, err := pool.Exec(ctx, `UPDATE lives SET audience = 'selected' WHERE id = $1`, live); err != nil {
		t.Fatal(err)
	}
	if ok, _ := repo.CanRead(ctx, cover, contact); ok {
		t.Fatal("a contact read a selected-audience cover without being on the list")
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO live_members (live_id, user_id, allowed) VALUES ($1, $2, TRUE)
	`, live, allowed); err != nil {
		t.Fatal(err)
	}
	if ok, err := repo.CanRead(ctx, cover, allowed); err != nil || !ok {
		t.Fatalf("selected viewer could not read the cover = %v, %v", ok, err)
	}
	if ok, _ := repo.CanRead(ctx, cover, stranger); ok {
		t.Fatal("a stranger who knew the UUID read a selected live cover")
	}

	var channelID uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO channels (owner_id, name, handle, visibility)
		VALUES ($1, 'Private', $2, 'private') RETURNING id
	`, host, "privlive_"+uuid.NewString()[:8]).Scan(&channelID); err != nil {
		t.Fatal(err)
	}
	placeCover := seedAccessMedia(t, ctx, pool, repo, host)
	if _, err := pool.Exec(ctx, `
		INSERT INTO lives (host_id, title, audience, channel_id, cover_media_id)
		VALUES ($1, 'room', 'place', $2, $3)
	`, host, channelID, placeCover); err != nil {
		t.Fatal(err)
	}
	if ok, _ := repo.CanRead(ctx, placeCover, stranger); ok {
		t.Fatal("a stranger read the cover of a private channel live")
	}
	if _, err := pool.Exec(ctx, `INSERT INTO channel_members (channel_id, user_id) VALUES ($1, $2)`, channelID, stranger); err != nil {
		t.Fatal(err)
	}
	if ok, err := repo.CanRead(ctx, placeCover, stranger); err != nil || !ok {
		t.Fatalf("channel member could not read the live cover = %v, %v", ok, err)
	}
}
