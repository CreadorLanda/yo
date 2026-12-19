package media

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Resumable uploads (#535).
//
// A video of a hundred megabytes sent in one request starts over from nothing
// when a phone loses signal at ninety percent. Here the file goes in blocks
// to a staging file, at an exact offset; after a break the client asks how
// far it got and continues from there. When the last block is in, the staged
// file goes through the same Upload as any other, so the type, the size
// limit, the record and the expiry are decided in one place.

var (
	ErrUploadNotFound = errors.New("upload_not_found")
	ErrOffsetMismatch = errors.New("offset_mismatch")
	ErrIncomplete     = errors.New("upload_incomplete")
	ErrTooManyUploads = errors.New("too_many_uploads")
)

const (
	// MaxChunkBytes is the most one block may carry. Small enough to retry
	// cheaply on a weak link, large enough that a long video is not
	// thousands of requests.
	MaxChunkBytes int64 = 8 << 20
	// uploadSessionTTL is how long an unfinished upload may sit.
	uploadSessionTTL = 24 * time.Hour
	// maxOpenUploads per person, so a loop cannot fill the disk with starts.
	maxOpenUploads = 3
)

// UploadSession is what a client needs to continue an upload.
type UploadSession struct {
	ID         uuid.UUID `json:"id"`
	Offset     int64     `json:"offset"`
	SizeBytes  int64     `json:"size_bytes"`
	ChunkBytes int64     `json:"chunk_bytes"`
}

type uploadRow struct {
	ID          uuid.UUID
	OwnerID     uuid.UUID
	Filename    string
	ContentType string
	SizeBytes   int64
	Width       *int
	Height      *int
	DurationMs  *int
	ExpiresAt   time.Time
}

func (r *Repository) insertUpload(ctx context.Context, row uploadRow) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `
		INSERT INTO media_uploads (owner_id, filename, content_type, size_bytes, width, height, duration_ms, expires_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id
	`, row.OwnerID, row.Filename, row.ContentType, row.SizeBytes, row.Width, row.Height, row.DurationMs, row.ExpiresAt).Scan(&id)
	return id, err
}

func (r *Repository) countOpenUploads(ctx context.Context, owner uuid.UUID) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM media_uploads WHERE owner_id = $1 AND expires_at > NOW()`, owner).Scan(&n)
	return n, err
}

// getUpload returns the session only to its owner and only while it lives,
// so another person's id and an expired one are the same "not found".
func (r *Repository) getUpload(ctx context.Context, id, owner uuid.UUID) (uploadRow, error) {
	var row uploadRow
	err := r.db.QueryRow(ctx, `
		SELECT id, owner_id, filename, content_type, size_bytes, width, height, duration_ms, expires_at
		FROM media_uploads WHERE id = $1 AND owner_id = $2 AND expires_at > NOW()
	`, id, owner).Scan(&row.ID, &row.OwnerID, &row.Filename, &row.ContentType, &row.SizeBytes,
		&row.Width, &row.Height, &row.DurationMs, &row.ExpiresAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return uploadRow{}, ErrUploadNotFound
	}
	return row, err
}

func (r *Repository) deleteUpload(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.Exec(ctx, `DELETE FROM media_uploads WHERE id = $1`, id)
	return err
}

// expiredUploads lists sessions past their time, for the sweeper.
func (r *Repository) expiredUploads(ctx context.Context, limit int) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `SELECT id FROM media_uploads WHERE expires_at <= NOW() LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ids []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

func (s *Service) partPath(id uuid.UUID) string {
	return filepath.Join(s.rootDir, ".uploads", id.String()+".part")
}

// uploadLock serialises the blocks of one session: two blocks at the same
// offset must not both be appended.
func (s *Service) uploadLock(id uuid.UUID) *sync.Mutex {
	m, _ := s.locks.LoadOrStore(id, &sync.Mutex{})
	return m.(*sync.Mutex)
}

func partSize(path string) int64 {
	st, err := os.Stat(path)
	if err != nil {
		return 0
	}
	return st.Size()
}

// StartUpload opens a session for a file of a known size. The type and the
// limit for it are checked now, so a file that could never be accepted is
// refused before the first byte.
func (s *Service) StartUpload(ctx context.Context, owner uuid.UUID, filename, contentType string, size int64, width, height, durationMs *int) (UploadSession, error) {
	kind, _, _ := classify(filename, contentType)
	if kind == "" {
		return UploadSession{}, ErrUnsupported
	}
	if size <= 0 {
		return UploadSession{}, ErrInvalidFile
	}
	if size > s.limitFor(kind) {
		return UploadSession{}, ErrTooLarge
	}
	if n, err := s.repo.countOpenUploads(ctx, owner); err != nil {
		return UploadSession{}, err
	} else if n >= maxOpenUploads {
		return UploadSession{}, ErrTooManyUploads
	}
	id, err := s.repo.insertUpload(ctx, uploadRow{
		OwnerID: owner, Filename: filepath.Base(filename), ContentType: contentType, SizeBytes: size,
		Width: width, Height: height, DurationMs: durationMs, ExpiresAt: time.Now().Add(uploadSessionTTL),
	})
	if err != nil {
		return UploadSession{}, err
	}
	if err := os.MkdirAll(filepath.Dir(s.partPath(id)), 0o750); err != nil {
		_ = s.repo.deleteUpload(ctx, id)
		return UploadSession{}, fmt.Errorf("mkdir: %w", err)
	}
	return UploadSession{ID: id, SizeBytes: size, ChunkBytes: MaxChunkBytes}, nil
}

// UploadStatus is how far the file got: what a client asks after a break.
func (s *Service) UploadStatus(ctx context.Context, id, owner uuid.UUID) (UploadSession, error) {
	row, err := s.repo.getUpload(ctx, id, owner)
	if err != nil {
		return UploadSession{}, err
	}
	return UploadSession{ID: id, Offset: partSize(s.partPath(id)), SizeBytes: row.SizeBytes, ChunkBytes: MaxChunkBytes}, nil
}

// AppendUpload adds one block at exactly `offset`. A block at any other
// offset is refused with the real one, so the client can continue from it:
// a block that arrived but whose answer was lost is therefore harmless to
// send again.
func (s *Service) AppendUpload(ctx context.Context, id, owner uuid.UUID, offset int64, r io.Reader) (UploadSession, error) {
	row, err := s.repo.getUpload(ctx, id, owner)
	if err != nil {
		return UploadSession{}, err
	}
	mu := s.uploadLock(id)
	mu.Lock()
	defer mu.Unlock()

	path := s.partPath(id)
	cur := partSize(path)
	if offset != cur {
		return UploadSession{ID: id, Offset: cur, SizeBytes: row.SizeBytes, ChunkBytes: MaxChunkBytes}, ErrOffsetMismatch
	}
	room := row.SizeBytes - cur
	if room <= 0 {
		return UploadSession{}, ErrTooLarge
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o640)
	if err != nil {
		return UploadSession{}, fmt.Errorf("open part: %w", err)
	}
	// One byte past the room, to tell "exactly fits" from "too much".
	n, copyErr := io.Copy(f, io.LimitReader(r, room+1))
	closeErr := f.Close()
	if n > room {
		// Keep the file at what was declared; the surplus is dropped.
		_ = os.Truncate(path, cur)
		return UploadSession{}, ErrTooLarge
	}
	if copyErr != nil || closeErr != nil {
		// A block cut short keeps what arrived: the offset the client asks for
		// next is the truth, and it continues from there.
		return UploadSession{ID: id, Offset: partSize(path), SizeBytes: row.SizeBytes, ChunkBytes: MaxChunkBytes}, errors.Join(copyErr, closeErr)
	}
	return UploadSession{ID: id, Offset: cur + n, SizeBytes: row.SizeBytes, ChunkBytes: MaxChunkBytes}, nil
}

// CompleteUpload turns a fully received file into media.
func (s *Service) CompleteUpload(ctx context.Context, id, owner uuid.UUID) (Object, error) {
	row, err := s.repo.getUpload(ctx, id, owner)
	if err != nil {
		return Object{}, err
	}
	mu := s.uploadLock(id)
	mu.Lock()
	defer mu.Unlock()

	path := s.partPath(id)
	if partSize(path) != row.SizeBytes {
		return Object{}, ErrIncomplete
	}
	f, err := os.Open(path)
	if err != nil {
		return Object{}, fmt.Errorf("open part: %w", err)
	}
	obj, err := s.Upload(ctx, owner, row.Filename, row.ContentType, f, row.SizeBytes, row.Width, row.Height, row.DurationMs)
	_ = f.Close()
	if err != nil {
		return Object{}, err
	}
	s.dropUpload(ctx, id)
	return obj, nil
}

// CancelUpload discards a session and what it received.
func (s *Service) CancelUpload(ctx context.Context, id, owner uuid.UUID) error {
	if _, err := s.repo.getUpload(ctx, id, owner); err != nil {
		return err
	}
	s.dropUpload(ctx, id)
	return nil
}

func (s *Service) dropUpload(ctx context.Context, id uuid.UUID) {
	_ = os.Remove(s.partPath(id))
	_ = s.repo.deleteUpload(ctx, id)
	s.locks.Delete(id)
}

// PurgeExpiredUploads removes sessions nobody finished, with their files.
func (s *Service) PurgeExpiredUploads(ctx context.Context) int {
	ids, err := s.repo.expiredUploads(ctx, 200)
	if err != nil {
		return 0
	}
	for _, id := range ids {
		s.dropUpload(ctx, id)
	}
	return len(ids)
}
