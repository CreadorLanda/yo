package stickers

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// copier stands in for the media module: what each file holds, and a copy for each new owner.
type copier struct {
	t    *testing.T
	db   *pgxpool.Pool
	file map[uuid.UUID]string
}

func (c copier) put(ctx context.Context, owner uuid.UUID, holds string) uuid.UUID {
	c.t.Helper()
	var id uuid.UUID
	if err := c.db.QueryRow(ctx, `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path, width, height)
		VALUES ($1, 'image', 'image/webp', 1000, $2, 512, 512) RETURNING id
	`, owner, uuid.NewString()).Scan(&id); err != nil {
		c.t.Fatal(err)
	}
	c.file[id] = holds
	return id
}

func (c copier) Duplicate(ctx context.Context, src, owner uuid.UUID) (uuid.UUID, error) {
	return c.put(ctx, owner, c.file[src]), nil
}

func (c copier) SameAs(_ context.Context, id uuid.UUID, among []uuid.UUID) (uuid.UUID, error) {
	for _, other := range among {
		if c.file[other] == c.file[id] {
			return other, nil
		}
	}
	return uuid.Nil, nil
}

func TestTheSameStickerFromTwoPeopleIsOneFavorite(t *testing.T) {
	dsn := os.Getenv("TEST_POSTGRES_URL")
	if dsn == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping favorite stickers test")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	me, one, other := customEmojiTestUser(t, ctx, db), customEmojiTestUser(t, ctx, db), customEmojiTestUser(t, ctx, db)
	files := copier{t, db, map[uuid.UUID]string{}}
	svc := NewService(NewRepository(db), files)
	save := func(id uuid.UUID) int {
		t.Helper()
		pack, err := svc.SaveToFavorites(ctx, me, SaveStickerRequest{MediaID: id}, "Saved")
		if err != nil {
			t.Fatal(err)
		}
		return len(pack.Stickers)
	}
	if n := save(files.put(ctx, one, "baby")); n != 1 {
		t.Fatalf("first save: %d favorites, want 1", n)
	}
	if n := save(files.put(ctx, other, "baby")); n != 1 {
		t.Fatalf("the same one from somebody else: %d favorites, want 1", n)
	}
	if n := save(files.put(ctx, me, "baby")); n != 1 {
		t.Fatalf("the same one uploaded: %d favorites, want 1", n)
	}
	if n := save(files.put(ctx, other, "soldier")); n != 2 {
		t.Fatalf("another one: %d favorites, want 2", n)
	}
}
