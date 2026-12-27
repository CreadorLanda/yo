package stickers

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

var (
	ErrPackNotFound    = errors.New("pack_not_found")
	ErrTooFewStickers  = errors.New("too_few_stickers")
	ErrTooManyStickers = errors.New("too_many_stickers")
	ErrMediaNotFound   = errors.New("sticker_media_not_found")
	ErrBadFormat       = errors.New("invalid_sticker_format")
	ErrBadAudio        = errors.New("invalid_sticker_audio")
	ErrInvalidName     = errors.New("invalid_custom_emoji_name")
)

// MediaCopier is satisfied by *media.Service. Kept as an interface so this
// module does not import another module's service, per the layout rules.
type MediaCopier interface {
	Duplicate(ctx context.Context, srcID, newOwner uuid.UUID) (copiedID uuid.UUID, err error)
	// SameAs is the first of among whose file is the very same as that of id, or uuid.Nil.
	SameAs(ctx context.Context, id uuid.UUID, among []uuid.UUID) (uuid.UUID, error)
}

type Service struct {
	repo  *Repository
	media MediaCopier
}

func NewService(repo *Repository, mediaCopier MediaCopier) *Service {
	return &Service{repo: repo, media: mediaCopier}
}

// FormatIssue explains why one file was rejected, so the client can show
// the user which sticker failed rather than a blanket error.
type FormatIssue struct {
	MediaID uuid.UUID `json:"media_id"`
	Reason  string    `json:"reason"`
}

func (s *Service) CreatePack(ctx context.Context, owner uuid.UUID, req CreatePackRequest) (*Pack, []FormatIssue, error) {
	if len(req.Stickers) < MinStickersInPack {
		return nil, nil, ErrTooFewStickers
	}
	if len(req.Stickers) > MaxStickersInPack {
		return nil, nil, ErrTooManyStickers
	}

	ids := make([]uuid.UUID, 0, len(req.Stickers)+1)
	for _, st := range req.Stickers {
		ids = append(ids, st.MediaID)
		if st.AudioMediaID != nil {
			ids = append(ids, *st.AudioMediaID)
		}
	}
	if req.TrayID != nil {
		ids = append(ids, *req.TrayID)
	}

	// Only the caller's own uploads are eligible.
	metas, err := s.repo.MediaForOwner(ctx, ids, owner)
	if err != nil {
		return nil, nil, err
	}

	var issues []FormatIssue
	for _, st := range req.Stickers {
		m, ok := metas[st.MediaID]
		if !ok {
			return nil, nil, ErrMediaNotFound
		}
		if reason := validateSticker(m, req.Animated); reason != "" {
			issues = append(issues, FormatIssue{MediaID: st.MediaID, Reason: reason})
		}
		if st.AudioMediaID != nil {
			a, ok := metas[*st.AudioMediaID]
			if !ok {
				return nil, nil, ErrMediaNotFound
			}
			if reason := validateAudio(a); reason != "" {
				issues = append(issues, FormatIssue{MediaID: *st.AudioMediaID, Reason: reason})
			}
		}
	}
	if req.TrayID != nil {
		m, ok := metas[*req.TrayID]
		if !ok {
			return nil, nil, ErrMediaNotFound
		}
		if reason := validateTray(m); reason != "" {
			issues = append(issues, FormatIssue{MediaID: *req.TrayID, Reason: reason})
		}
	}
	if len(issues) > 0 {
		return nil, issues, ErrBadFormat
	}

	if strings.TrimSpace(req.Name) == "" {
		req.Name = "Stickers"
	}

	packID, err := s.repo.CreatePack(ctx, owner, req)
	if err != nil {
		return nil, nil, fmt.Errorf("create pack: %w", err)
	}
	pack, err := s.repo.GetPack(ctx, packID, owner)
	if err != nil {
		return nil, nil, err
	}
	return pack, nil, nil
}

// SaveToFavorites adds one sticker to the caller's saved pack. Unlike a
// normal pack this accepts a single sticker — see migration 0018.
func (s *Service) SaveToFavorites(ctx context.Context, owner uuid.UUID, req SaveStickerRequest, packName string) (*Pack, error) {
	mediaID := req.MediaID

	// The same sticker comes from each person as another file, since each has a
	// copy of their own. One that is there already is not copied again.
	if s.media != nil {
		have, err := s.repo.FavoriteMedia(ctx, owner)
		if err != nil {
			return nil, err
		}
		same, err := s.media.SameAs(ctx, mediaID, have)
		if err != nil {
			return nil, err
		}
		if same != uuid.Nil {
			mediaID = same
		}
	}

	// A sticker someone else sent is not ours to reference, so take a copy
	// first. Without this, saving a received sticker failed outright, and
	// any saved one would vanish if the sender deleted their account.
	metas, err := s.repo.MediaForOwner(ctx, []uuid.UUID{mediaID}, owner)
	if err != nil {
		return nil, err
	}
	if _, mine := metas[mediaID]; !mine {
		if s.media == nil {
			return nil, ErrMediaNotFound
		}
		copied, err := s.media.Duplicate(ctx, mediaID, owner)
		if err != nil {
			return nil, ErrMediaNotFound
		}
		mediaID = copied
		metas, err = s.repo.MediaForOwner(ctx, []uuid.UUID{mediaID}, owner)
		if err != nil {
			return nil, err
		}
	}

	// The sound that came with it is copied the same way, so it is ours too.
	var audioID *uuid.UUID
	if req.AudioMediaID != nil {
		id := *req.AudioMediaID
		am, err := s.repo.MediaForOwner(ctx, []uuid.UUID{id}, owner)
		if err != nil {
			return nil, err
		}
		if _, mine := am[id]; !mine {
			if s.media == nil {
				return nil, ErrMediaNotFound
			}
			copied, err := s.media.Duplicate(ctx, id, owner)
			if err != nil {
				return nil, ErrMediaNotFound
			}
			id = copied
			am, err = s.repo.MediaForOwner(ctx, []uuid.UUID{id}, owner)
			if err != nil {
				return nil, err
			}
		}
		meta, ok := am[id]
		if !ok {
			return nil, ErrMediaNotFound
		}
		if validateAudio(meta) != "" {
			return nil, ErrBadAudio
		}
		audioID = &id
	}

	m, ok := metas[mediaID]
	if !ok {
		return nil, ErrMediaNotFound
	}
	// Saved stickers still have to be real stickers, or the picker ends up
	// rendering arbitrary images at sticker size.
	if reason := validateSticker(m, false); reason != "" {
		if reason2 := validateSticker(m, true); reason2 != "" {
			return nil, ErrBadFormat
		}
	}
	packID, err := s.repo.SaveToFavorites(ctx, owner, mediaID, audioID, req.Emojis, packName)
	if err != nil {
		return nil, err
	}
	return s.repo.GetPack(ctx, packID, owner)
}

// SaveCustomEmoji validates that the media belongs to the caller and fits
// the existing bounded sticker format before adding it to their private pack.
func (s *Service) SaveCustomEmoji(ctx context.Context, owner uuid.UUID, req SaveCustomEmojiRequest) (*Pack, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" || len([]rune(name)) > 64 {
		return nil, ErrInvalidName
	}
	metas, err := s.repo.MediaForOwner(ctx, []uuid.UUID{req.MediaID}, owner)
	if err != nil {
		return nil, err
	}
	m, ok := metas[req.MediaID]
	if !ok {
		return nil, ErrMediaNotFound
	}
	if reason := validateSticker(m, false); reason != "" {
		return nil, ErrBadFormat
	}
	packID, err := s.repo.SaveCustomEmoji(ctx, owner, req.MediaID, name)
	if err != nil {
		return nil, fmt.Errorf("save custom emoji: %w", err)
	}
	return s.repo.GetPack(ctx, packID, owner)
}

// RemoveSticker deletes a single sticker from one of the caller's packs.
func (s *Service) RemoveSticker(ctx context.Context, stickerID, owner uuid.UUID) error {
	if err := s.repo.RemoveSticker(ctx, stickerID, owner); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrPackNotFound
		}
		return err
	}
	return nil
}

func (s *Service) ListPacks(ctx context.Context, owner uuid.UUID) ([]Pack, error) {
	return s.repo.ListPacks(ctx, owner)
}

func (s *Service) GetPack(ctx context.Context, packID, owner uuid.UUID) (*Pack, error) {
	p, err := s.repo.GetPack(ctx, packID, owner)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrPackNotFound
		}
		return nil, err
	}
	return p, nil
}

func (s *Service) DeletePack(ctx context.Context, packID, owner uuid.UUID) error {
	if err := s.repo.DeletePack(ctx, packID, owner); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrPackNotFound
		}
		return err
	}
	return nil
}

// validateSticker checks one blob against the published sticker format.
// Returns an empty string when the file is fine.
func validateSticker(m mediaMeta, animated bool) string {
	if !isStickerImage(m.Mime) {
		return "must be WebP or PNG"
	}
	if m.Width == nil || m.Height == nil {
		return "missing dimensions"
	}
	if *m.Width != StickerDimension || *m.Height != StickerDimension {
		return fmt.Sprintf("must be %dx%d, got %dx%d",
			StickerDimension, StickerDimension, *m.Width, *m.Height)
	}
	limit := int64(MaxStaticBytes)
	if animated {
		limit = MaxAnimatedBytes
	}
	if m.Size > limit {
		return fmt.Sprintf("over %d KB", limit/1024)
	}
	return ""
}

func validateTray(m mediaMeta) string {
	if m.Width == nil || m.Height == nil {
		return "missing dimensions"
	}
	if *m.Width != TrayDimension || *m.Height != TrayDimension {
		return fmt.Sprintf("tray icon must be %dx%d, got %dx%d",
			TrayDimension, TrayDimension, *m.Width, *m.Height)
	}
	if m.Size > MaxTrayBytes {
		return fmt.Sprintf("tray icon over %d KB", MaxTrayBytes/1024)
	}
	return ""
}

// WebP is the interop format, but PNG is accepted too: expo-image-manipulator
// can only emit WebP on Android, so an iOS client creating a sticker would
// otherwise be rejected outright. Both render fine; only an export-to-
// WhatsApp feature would need to convert PNG to WebP first.
func isStickerImage(mime string) bool {
	m := strings.ToLower(strings.TrimSpace(mime))
	return m == "image/webp" || m == "image/png"
}

// SetAudio gives one of the caller's stickers a sound. The sticker and the file
// both have to be the caller's, and the file a short, small audio clip.
func (s *Service) SetAudio(ctx context.Context, owner, stickerID, audioID uuid.UUID) (*Pack, error) {
	named, err := s.repo.StickerKind(ctx, stickerID, owner)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrPackNotFound
		}
		return nil, err
	}
	// A custom emoji is text-sized and inline: no sound.
	if named {
		return nil, ErrBadAudio
	}
	metas, err := s.repo.MediaForOwner(ctx, []uuid.UUID{audioID}, owner)
	if err != nil {
		return nil, err
	}
	m, ok := metas[audioID]
	if !ok {
		return nil, ErrMediaNotFound
	}
	if validateAudio(m) != "" {
		return nil, ErrBadAudio
	}
	return s.updateAudio(ctx, owner, stickerID, &audioID)
}

// ClearAudio takes the sound off one of the caller's stickers.
func (s *Service) ClearAudio(ctx context.Context, owner, stickerID uuid.UUID) (*Pack, error) {
	return s.updateAudio(ctx, owner, stickerID, nil)
}

func (s *Service) updateAudio(ctx context.Context, owner, stickerID uuid.UUID, audioID *uuid.UUID) (*Pack, error) {
	packID, err := s.repo.SetAudio(ctx, stickerID, owner, audioID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrPackNotFound
		}
		return nil, err
	}
	return s.repo.GetPack(ctx, packID, owner)
}

// validateAudio checks a sticker's sound: a real audio file, short and small.
// The length is what the app measured when it recorded the clip; the size cap
// is what actually bounds it, since a long clip cannot fit.
func validateAudio(m mediaMeta) string {
	if !strings.HasPrefix(strings.ToLower(strings.TrimSpace(m.Mime)), "audio/") {
		return "sound must be an audio file"
	}
	if m.Size > MaxAudioBytes {
		return fmt.Sprintf("sound over %d KB", MaxAudioBytes/1024)
	}
	if m.DurationMs == nil || *m.DurationMs <= 0 {
		return "sound has no length"
	}
	if *m.DurationMs > MaxAudioMs {
		return fmt.Sprintf("sound over %d s", MaxAudioMs/1000)
	}
	return ""
}
