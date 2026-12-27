package imports

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
)

var (
	ErrNotFound = errors.New("imports: not found")
	ErrInvalid  = errors.New("imports: invalid request")
	// ErrTooMany: this account already keeps as many conversations as it may.
	ErrTooMany = errors.New("imports: too many")
	// ErrFull: the conversations of this account take all the room they have.
	ErrFull = errors.New("imports: no room left")
	// ErrOff: this server keeps no imports (IMPORTS_MAX_BYTES=0).
	ErrOff = errors.New("imports: off")
)

const (
	// MaxImports is how many conversations one account may keep.
	MaxImports = 200
	// MaxMetaBytes bounds the sealed description: names of up to a thousand
	// people in a group fit.
	MaxMetaBytes = 128 << 10
	// MaxPartBytes keeps a part, in base64, under the cap on JSON bodies.
	MaxPartBytes = 700 << 10
	// MaxParts bounds one conversation: far beyond what the other app exports.
	MaxParts = 5000
	// MaxFilesPerRequest is how many uploads one request may claim.
	MaxFilesPerRequest = 100
	// DefaultMaxBytes is the room of one account when nothing else is set.
	DefaultMaxBytes = 1 << 30
)

type Service struct {
	repo store
	max  int64
}

// NewService takes the room each account has, in bytes; 0 leaves it off.
func NewService(repo store, maxBytes int64) *Service {
	return &Service{repo: repo, max: maxBytes}
}

func decode(v string) ([]byte, error) {
	return base64.RawURLEncoding.DecodeString(strings.TrimRight(v, "="))
}

func encode(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

func (s *Service) List(ctx context.Context, userID uuid.UUID) (List, error) {
	rows, err := s.repo.List(ctx, userID)
	if err != nil {
		return List{}, fmt.Errorf("list imports: %w", err)
	}
	out := List{Imports: make([]Import, 0, len(rows)), MaxBytes: s.max}
	for _, r := range rows {
		out.UsedBytes += r.Bytes
		out.Imports = append(out.Imports, Import{
			ID: r.ID, Meta: encode(r.Meta), Parts: r.Parts, Files: r.Files, Bytes: r.Bytes,
			Complete: r.Complete, CreatedAt: r.CreatedAt.UTC(), UpdatedAt: r.UpdatedAt.UTC(),
		})
	}
	return out, nil
}

func (s *Service) Put(ctx context.Context, userID, id uuid.UUID, in PutRequest) error {
	if s.max <= 0 {
		return ErrOff
	}
	meta, err := decode(in.Meta)
	if err != nil || len(meta) == 0 || len(meta) > MaxMetaBytes {
		return ErrInvalid
	}
	return s.repo.Put(ctx, userID, id, meta, in.Complete, MaxImports)
}

func (s *Service) Part(ctx context.Context, userID, id uuid.UUID, seq int) (Part, error) {
	data, err := s.repo.Part(ctx, userID, id, seq)
	if err != nil {
		return Part{}, err
	}
	return Part{Data: encode(data)}, nil
}

func (s *Service) PutPart(ctx context.Context, userID, id uuid.UUID, seq int, in Part) error {
	if s.max <= 0 {
		return ErrOff
	}
	data, err := decode(in.Data)
	if err != nil || len(data) == 0 || len(data) > MaxPartBytes || seq < 0 || seq >= MaxParts {
		return ErrInvalid
	}
	return s.repo.PutPart(ctx, userID, id, seq, data, s.max)
}

func (s *Service) AddFiles(ctx context.Context, userID, id uuid.UUID, media []uuid.UUID) error {
	if s.max <= 0 {
		return ErrOff
	}
	seen := make(map[uuid.UUID]bool, len(media))
	once := media[:0:0]
	for _, m := range media {
		if m != uuid.Nil && !seen[m] {
			seen[m] = true
			once = append(once, m)
		}
	}
	if len(once) == 0 || len(once) > MaxFilesPerRequest {
		return ErrInvalid
	}
	return s.repo.AddFiles(ctx, userID, id, once, s.max)
}

func (s *Service) Delete(ctx context.Context, userID, id uuid.UUID) error {
	return s.repo.Delete(ctx, userID, id)
}
