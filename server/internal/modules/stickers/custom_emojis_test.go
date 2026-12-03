package stickers

import (
	"context"
	"errors"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestCustomEmojiValidation(t *testing.T) {
	width, height := StickerDimension, StickerDimension
	valid := mediaMeta{Mime: "image/webp", Size: MaxStaticBytes, Width: &width, Height: &height}
	if reason := validateSticker(valid, false); reason != "" {
		t.Fatalf("valid image rejected: %s", reason)
	}

	tooLarge := valid
	tooLarge.Size++
	if reason := validateSticker(tooLarge, false); reason == "" {
		t.Fatal("oversized custom emoji accepted")
	}

	wrongDimensions := valid
	otherWidth := StickerDimension - 1
	wrongDimensions.Width = &otherWidth
	if reason := validateSticker(wrongDimensions, false); reason == "" {
		t.Fatal("wrong-sized custom emoji accepted")
	}

	unsupported := valid
	unsupported.Mime = "image/svg+xml"
	if reason := validateSticker(unsupported, false); reason == "" {
		t.Fatal("unsupported image type accepted")
	}
}

func TestCustomEmojiCollectionIsPersistentAndOwnerScoped(t *testing.T) {
	dsn := os.Getenv("TEST_POSTGRES_URL")
	if dsn == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping custom emoji persistence test")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	owner := customEmojiTestUser(t, ctx, db)
	other := customEmojiTestUser(t, ctx, db)
	mediaID := customEmojiTestMedia(t, ctx, db, owner, "image/webp", MaxStaticBytes, StickerDimension, StickerDimension)
	oversizeID := customEmojiTestMedia(t, ctx, db, owner, "image/webp", MaxStaticBytes+1, StickerDimension, StickerDimension)
	repo := NewRepository(db)
	svc := NewService(repo, nil)

	pack, err := svc.SaveCustomEmoji(ctx, owner, SaveCustomEmojiRequest{MediaID: mediaID, Name: "spark"})
	if err != nil {
		t.Fatalf("save custom emoji: %v", err)
	}
	if !pack.IsCustomEmojis || len(pack.Stickers) != 1 || pack.Stickers[0].Name != "spark" {
		t.Fatalf("saved custom emoji pack = %+v", pack)
	}
	if _, err := svc.SaveCustomEmoji(ctx, other, SaveCustomEmojiRequest{MediaID: mediaID, Name: "stolen"}); !errors.Is(err, ErrMediaNotFound) {
		t.Fatalf("save another user's media = %v, want ErrMediaNotFound", err)
	}
	if _, err := svc.SaveCustomEmoji(ctx, owner, SaveCustomEmojiRequest{MediaID: oversizeID, Name: "too-big"}); !errors.Is(err, ErrBadFormat) {
		t.Fatalf("save oversized media = %v, want ErrBadFormat", err)
	}
	if _, err := svc.GetPack(ctx, pack.ID, other); !errors.Is(err, ErrPackNotFound) {
		t.Fatalf("read owner's custom pack as another user = %v, want ErrPackNotFound", err)
	}
	if err := svc.RemoveSticker(ctx, pack.Stickers[0].ID, other); !errors.Is(err, ErrPackNotFound) {
		t.Fatalf("remove owner's custom emoji as another user = %v, want ErrPackNotFound", err)
	}
	if err := svc.RemoveSticker(ctx, pack.Stickers[0].ID, owner); err != nil {
		t.Fatalf("remove own custom emoji: %v", err)
	}
	if _, err := svc.GetPack(ctx, pack.ID, owner); !errors.Is(err, ErrPackNotFound) {
		t.Fatalf("custom pack after removing its last emoji = %v, want ErrPackNotFound", err)
	}
}

func customEmojiTestUser(t *testing.T, ctx context.Context, db *pgxpool.Pool) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := db.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, 'Custom Emoji Test') RETURNING id
	`, "emoji_"+uuid.NewString()[:12]).Scan(&id); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func customEmojiTestMedia(t *testing.T, ctx context.Context, db *pgxpool.Pool, owner uuid.UUID, mime string, size int64, width, height int) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	err := db.QueryRow(ctx, `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, width, height, storage_path)
		VALUES ($1, 'image', $2, $3, $4, $5, $6) RETURNING id
	`, owner, mime, size, width, height, owner.String()+"/"+uuid.NewString()).Scan(&id)
	if err != nil {
		t.Fatal(err)
	}
	return id
}

