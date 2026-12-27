package media

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/videoprep"
)

// FlatRequest is a photo or a video to be made ready for another app: one file,
// with what only Yo can draw over a story already in it.
type FlatRequest struct {
	// Media is absent for a story that is only words: they are all in Overlay.
	Media   *uuid.UUID
	Overlay *uuid.UUID
	Story   bool
	// Among is a video among other files, cut to the shapes a photo may have.
	Among bool
	// Whole keeps a photo's shape, whatever it is.
	Whole bool
	// From and Length are the part of a video to take. Zero Length: all of it.
	From, Length time.Duration
}

// CanFlatten says whether this server can make such files.
func (s *Service) CanFlatten() bool { return s.prep.Available() }

// ownFile finds a file of this person's, with the bytes still there. Anyone
// else's does not exist, whoever may see it.
func (s *Service) ownFile(ctx context.Context, owner, id uuid.UUID) (objectRow, string, error) {
	row, err := s.repo.Get(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && row.OwnerID != owner) {
		return row, "", ErrNotFound
	}
	if err != nil {
		return row, "", err
	}
	if live, err := s.repo.IsLive(ctx, row.ID); err != nil {
		return row, "", err
	} else if !live {
		return row, "", ErrNotFound
	}
	path, ok := mediaPath(s.rootDir, row.StoragePath)
	if !ok {
		return row, "", ErrNotFound
	}
	return row, path, nil
}

// Own describes a person's own photo or video: whether it is a video, and how
// long that is.
func (s *Service) Own(ctx context.Context, owner, id uuid.UUID) (video bool, length time.Duration, err error) {
	row, path, err := s.ownFile(ctx, owner, id)
	if err != nil {
		return false, 0, err
	}
	switch Kind(row.Kind) {
	case KindImage:
		return false, 0, nil
	case KindVideo:
		return true, s.prep.Length(ctx, path), nil
	}
	return false, 0, ErrUnsupported
}

// DropAt has one of a person's own files go at a time: one that was only a
// step on the way to something else.
func (s *Service) DropAt(ctx context.Context, owner, id uuid.UUID, at time.Time) error {
	if _, _, err := s.ownFile(ctx, owner, id); err != nil {
		return err
	}
	return s.ExpireAt(ctx, id, at)
}

// Flatten writes the file at out, one at a time with the other heavy work.
func (s *Service) Flatten(ctx context.Context, owner uuid.UUID, req FlatRequest, out string) error {
	if !s.CanFlatten() {
		return ErrUnsupported
	}
	p := videoprep.Picture{Story: req.Story, Among: req.Among, Whole: req.Whole, From: req.From, Length: req.Length}
	if req.Media != nil {
		row, path, err := s.ownFile(ctx, owner, *req.Media)
		if err != nil {
			return err
		}
		p.Path, p.Mime = path, row.MimeType
	}
	if req.Overlay != nil {
		_, path, err := s.ownFile(ctx, owner, *req.Overlay)
		if err != nil {
			return err
		}
		p.Overlay = path
	}
	select {
	case s.composeSem <- struct{}{}:
	case <-ctx.Done():
		return ctx.Err()
	}
	defer func() { <-s.composeSem }()
	err := s.prep.Flat(ctx, p, out)
	if errors.Is(err, videoprep.ErrFormat) || errors.Is(err, videoprep.ErrInvalidLayout) {
		return ErrUnsupported
	}
	return err
}
