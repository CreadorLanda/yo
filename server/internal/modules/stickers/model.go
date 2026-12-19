// Package stickers stores user-imported sticker packs.
//
// Importing is always user-initiated: the client hands us files the person
// picked themselves (loose .webp files, or a .wastickers bundle they
// exported). There is no API to read anyone's sticker library, and we
// never go looking for one.
package stickers

import (
	"time"

	"github.com/google/uuid"
)

// Published sticker-format limits. Enforced on import so packs stay valid
// for interop in both directions.
const (
	StickerDimension  = 512
	TrayDimension     = 96
	MaxStaticBytes    = 100 * 1024
	MaxAnimatedBytes  = 500 * 1024
	MaxTrayBytes      = 50 * 1024
	MinStickersInPack = 3
	MaxStickersInPack = 30

	// A sticker's optional sound (#462): short, small, and a real audio file.
	MaxAudioMs    = 6000
	MaxAudioBytes = 300 * 1024
)

type Pack struct {
	ID       uuid.UUID `json:"id"`
	OwnerID  uuid.UUID `json:"owner_id"`
	Name     string    `json:"name"`
	Author   string    `json:"author,omitempty"`
	TrayURL  *string   `json:"tray_url,omitempty"`
	SourceID *string   `json:"source_id,omitempty"`
	Animated bool      `json:"animated"`
	// The saved-stickers pack. Exempt from the minimum size and never
	// carries a source_id, so it is skipped by bundle dedupe.
	IsFavorites    bool      `json:"is_favorites"`
	IsCustomEmojis bool      `json:"is_custom_emojis"`
	CreatedAt      time.Time `json:"created_at"`
	Stickers       []Sticker `json:"stickers,omitempty"`
	Count          int       `json:"count"`
}

type Sticker struct {
	ID       uuid.UUID `json:"id"`
	MediaID  uuid.UUID `json:"media_id"`
	URL      string    `json:"url"`
	Emojis   string    `json:"emojis,omitempty"`
	Name     string    `json:"name,omitempty"`
	Position int       `json:"position"`
	// The sticker's sound, when it has one. Old clients ignore these fields and
	// show the sticker as before.
	AudioMediaID    *uuid.UUID `json:"audio_media_id,omitempty"`
	AudioURL        *string    `json:"audio_url,omitempty"`
	AudioDurationMs *int       `json:"audio_duration_ms,omitempty"`
}

// CreatePackRequest is what the client sends after uploading each sticker
// through the media endpoint. We take media ids, not bytes — the upload
// path already handles size limits, ownership and storage.
type CreatePackRequest struct {
	Name     string         `json:"name" binding:"required"`
	Author   string         `json:"author"`
	TrayID   *uuid.UUID     `json:"tray_media_id"`
	SourceID *string        `json:"source_id"`
	Animated bool           `json:"animated"`
	Stickers []StickerInput `json:"stickers" binding:"required"`
}

// SaveStickerRequest adds one sticker to the caller's favourites pack,
// creating that pack on first use.
type SaveStickerRequest struct {
	MediaID uuid.UUID `json:"media_id" binding:"required"`
	Emojis  string    `json:"emojis"`
	// The sound that came with a sticker someone sent; copied along with it.
	AudioMediaID *uuid.UUID `json:"audio_media_id"`
}

// SetAudioRequest attaches a sound the caller uploaded to one of their stickers.
type SetAudioRequest struct {
	MediaID uuid.UUID `json:"media_id" binding:"required"`
}

// SaveCustomEmojiRequest stores a single supported image in the caller's
// private custom emoji collection.
type SaveCustomEmojiRequest struct {
	MediaID uuid.UUID `json:"media_id" binding:"required"`
	Name    string    `json:"name" binding:"required"`
}

type StickerInput struct {
	MediaID      uuid.UUID  `json:"media_id" binding:"required"`
	Emojis       string     `json:"emojis"`
	AudioMediaID *uuid.UUID `json:"audio_media_id"`
}
