package stickers

import (
	"context"
	"errors"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func intp(n int) *int { return &n }

func TestValidateAudio(t *testing.T) {
	ok := mediaMeta{Mime: "audio/mp4", Size: MaxAudioBytes, DurationMs: intp(MaxAudioMs)}
	if r := validateAudio(ok); r != "" {
		t.Fatalf("valid sound rejected: %s", r)
	}
	cases := map[string]mediaMeta{
		"not audio":      {Mime: "image/webp", Size: 10, DurationMs: intp(1000)},
		"too big":        {Mime: "audio/mp4", Size: MaxAudioBytes + 1, DurationMs: intp(1000)},
		"too long":       {Mime: "audio/mp4", Size: 10, DurationMs: intp(MaxAudioMs + 1)},
		"no length":      {Mime: "audio/mp4", Size: 10},
		"zero length":    {Mime: "audio/mp4", Size: 10, DurationMs: intp(0)},
		"video as sound": {Mime: "video/mp4", Size: 10, DurationMs: intp(1000)},
	}
	for name, m := range cases {
		if validateAudio(m) == "" {
			t.Errorf("%s accepted", name)
		}
	}
}

func TestStickerAudioIsOwnerScopedAndBounded(t *testing.T) {
	dsn := os.Getenv("TEST_POSTGRES_URL")
	if dsn == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping sticker audio persistence test")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	owner := customEmojiTestUser(t, ctx, db)
	other := customEmojiTestUser(t, ctx, db)
	svc := NewService(NewRepository(db), nil)

	var stickers []StickerInput
	for i := 0; i < MinStickersInPack; i++ {
		img := customEmojiTestMedia(t, ctx, db, owner, "image/webp", 1000, StickerDimension, StickerDimension)
		stickers = append(stickers, StickerInput{MediaID: img})
	}
	pack, _, err := svc.CreatePack(ctx, owner, CreatePackRequest{Name: "Sounds", Stickers: stickers})
	if err != nil {
		t.Fatalf("create pack: %v", err)
	}
	target := pack.Stickers[0].ID
	if pack.Stickers[0].AudioURL != nil {
		t.Fatal("a new sticker already has a sound")
	}

	good := audioMedia(t, ctx, db, owner, "audio/mp4", 20_000, 3000)
	got, err := svc.SetAudio(ctx, owner, target, good)
	if err != nil {
		t.Fatalf("set sound: %v", err)
	}
	if s := got.Stickers[0]; s.AudioMediaID == nil || *s.AudioMediaID != good || s.AudioURL == nil || s.AudioDurationMs == nil || *s.AudioDurationMs != 3000 {
		t.Fatalf("sticker after set = %+v", s)
	}

	// Somebody else's sticker, somebody else's file, and the wrong kind of file.
	if _, err := svc.SetAudio(ctx, other, target, audioMedia(t, ctx, db, other, "audio/mp4", 1000, 1000)); !errors.Is(err, ErrPackNotFound) {
		t.Fatalf("sound on another user's sticker = %v, want ErrPackNotFound", err)
	}
	if _, err := svc.SetAudio(ctx, owner, target, audioMedia(t, ctx, db, other, "audio/mp4", 1000, 1000)); !errors.Is(err, ErrMediaNotFound) {
		t.Fatalf("another user's sound file = %v, want ErrMediaNotFound", err)
	}
	for name, id := range map[string]uuid.UUID{
		"long":  audioMedia(t, ctx, db, owner, "audio/mp4", 1000, MaxAudioMs+1),
		"heavy": audioMedia(t, ctx, db, owner, "audio/mp4", MaxAudioBytes+1, 1000),
		"image": customEmojiTestMedia(t, ctx, db, owner, "image/webp", 1000, StickerDimension, StickerDimension),
	} {
		if _, err := svc.SetAudio(ctx, owner, target, id); !errors.Is(err, ErrBadAudio) {
			t.Fatalf("%s sound = %v, want ErrBadAudio", name, err)
		}
	}
	// The failed attempts left the good sound in place.
	again, _ := svc.GetPack(ctx, pack.ID, owner)
	if again.Stickers[0].AudioMediaID == nil || *again.Stickers[0].AudioMediaID != good {
		t.Fatal("a refused sound replaced the good one")
	}

	// Removing it, and another user's clear does nothing to it.
	if _, err := svc.ClearAudio(ctx, other, target); !errors.Is(err, ErrPackNotFound) {
		t.Fatalf("clear another user's sticker = %v, want ErrPackNotFound", err)
	}
	cleared, err := svc.ClearAudio(ctx, owner, target)
	if err != nil || cleared.Stickers[0].AudioURL != nil {
		t.Fatalf("clear sound = %+v, %v", cleared, err)
	}

	// A custom emoji carries no sound.
	emoji, err := svc.SaveCustomEmoji(ctx, owner, SaveCustomEmojiRequest{
		MediaID: customEmojiTestMedia(t, ctx, db, owner, "image/webp", 1000, StickerDimension, StickerDimension),
		Name:    "spark",
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.SetAudio(ctx, owner, emoji.Stickers[0].ID, good); !errors.Is(err, ErrBadAudio) {
		t.Fatalf("sound on a custom emoji = %v, want ErrBadAudio", err)
	}

	// A pack made with sounds validates them like any other.
	withSound := make([]StickerInput, 0, MinStickersInPack)
	for i := 0; i < MinStickersInPack; i++ {
		img := customEmojiTestMedia(t, ctx, db, owner, "image/webp", 1000, StickerDimension, StickerDimension)
		withSound = append(withSound, StickerInput{MediaID: img, AudioMediaID: &good})
	}
	if _, _, err := svc.CreatePack(ctx, owner, CreatePackRequest{Name: "Loud", Stickers: withSound}); err != nil {
		t.Fatalf("pack with sounds: %v", err)
	}
	foreign := audioMedia(t, ctx, db, other, "audio/mp4", 1000, 1000)
	withSound[0].AudioMediaID = &foreign
	if _, _, err := svc.CreatePack(ctx, owner, CreatePackRequest{Name: "Stolen", Stickers: withSound}); !errors.Is(err, ErrMediaNotFound) {
		t.Fatalf("pack with another user's sound = %v, want ErrMediaNotFound", err)
	}
}

func audioMedia(t *testing.T, ctx context.Context, db *pgxpool.Pool, owner uuid.UUID, mime string, size int64, durationMs int) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	err := db.QueryRow(ctx, `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, duration_ms, storage_path)
		VALUES ($1, 'audio', $2, $3, $4, $5) RETURNING id
	`, owner, mime, size, durationMs, owner.String()+"/"+uuid.NewString()).Scan(&id)
	if err != nil {
		t.Fatal(err)
	}
	return id
}
