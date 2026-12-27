package media

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"mime"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/videoprep"
)

var (
	ErrNotFound    = errors.New("media_not_found")
	ErrTooLarge    = errors.New("media_too_large")
	ErrUnsupported = errors.New("media_unsupported_type")
	ErrNotOwner    = errors.New("media_not_owner")
	ErrInvalidFile = errors.New("media_invalid_file")
)

// MaxUploadBytes default 25 MiB — override via config.
const DefaultMaxUploadBytes int64 = 25 << 20

type Service struct {
	repo    *Repository
	rootDir string
	maxSize int64
	// maxVideo is the larger limit for a file that is plainly a video (#535).
	// Everything else, including the encrypted attachments of chats (opaque
	// bytes, so never a video here), stays at maxSize.
	maxVideo int64
	ttl      time.Duration
	// locks holds one mutex per resumable upload (#535).
	locks sync.Map
	// prep gets uploaded videos ready to watch, when ffmpeg is there (#535).
	prep    videoprep.Tool
	prepSem chan struct{}
	prepN   atomic.Int32
	prepWG  sync.WaitGroup
	// composeJobs are the stories being put together from several files.
	composeMu   sync.Mutex
	composeJobs map[uuid.UUID]*ComposeJob
	composeSem  chan struct{}
}

func NewService(repo *Repository, rootDir string, maxSize int64, ttl time.Duration) *Service {
	if maxSize <= 0 {
		maxSize = DefaultMaxUploadBytes
	}
	if ttl <= 0 {
		ttl = DefaultMediaTTL
	}
	return &Service{repo: repo, rootDir: rootDir, maxSize: maxSize, maxVideo: maxSize, ttl: ttl, prepSem: make(chan struct{}, 1), composeSem: make(chan struct{}, 1)}
}

// WithVideoPrep turns on preparing uploaded videos (faststart and a poster).
func (s *Service) WithVideoPrep(t videoprep.Tool) *Service {
	s.prep = t
	return s
}

// WithVideoLimit lets video files be larger than the general limit. A value
// below the general limit is ignored.
func (s *Service) WithVideoLimit(n int64) *Service {
	if n > s.maxSize {
		s.maxVideo = n
	}
	return s
}

// limitFor is the largest file of this kind.
func (s *Service) limitFor(k Kind) int64 {
	if k == KindVideo {
		return s.maxVideo
	}
	return s.maxSize
}

// MaxRequestBytes includes a small multipart envelope allowance. The HTTP
// layer must reject oversized bodies before multipart parsing allocates them.
func (s *Service) MaxRequestBytes() int64 { return s.maxVideo + 1<<20 }

func (s *Service) toObject(row objectRow) Object {
	name := ""
	if row.OriginalName != nil {
		name = *row.OriginalName
	}
	return Object{
		ID:           row.ID,
		OwnerID:      row.OwnerID,
		Kind:         Kind(row.Kind),
		MimeType:     row.MimeType,
		SizeBytes:    row.SizeBytes,
		Width:        row.Width,
		Height:       row.Height,
		DurationMs:   row.DurationMs,
		OriginalName: name,
		URL:          "/api/media/" + row.ID.String() + "/file",
		CreatedAt:    row.CreatedAt,
	}
}

// Upload streams a file to disk and records metadata.
func (s *Service) Upload(
	ctx context.Context,
	ownerID uuid.UUID,
	filename string,
	contentType string,
	r io.Reader,
	sizeHint int64,
	width, height, durationMs *int,
) (Object, error) {
	kind, mimeType, ext := classify(filename, contentType)
	if kind == "" {
		return Object{}, ErrUnsupported
	}
	limit := s.limitFor(kind)
	if sizeHint > 0 && sizeHint > limit {
		return Object{}, ErrTooLarge
	}

	if err := os.MkdirAll(s.userDir(ownerID), 0o750); err != nil {
		return Object{}, fmt.Errorf("mkdir: %w", err)
	}

	id := uuid.New()
	rel := filepath.ToSlash(filepath.Join(ownerID.String(), id.String()+ext))
	abs := filepath.Join(s.rootDir, filepath.FromSlash(rel))

	f, err := os.OpenFile(abs, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o640)
	if err != nil {
		return Object{}, fmt.Errorf("create file: %w", err)
	}
	defer f.Close()

	// Peek at the header to read real dimensions, then hand the same bytes
	// back to the copy so nothing is lost. Client-supplied width/height are
	// only a fallback for formats we cannot sniff (video, audio).
	head := make([]byte, sniffHeaderBytes)
	n, _ := io.ReadFull(r, head)
	head = head[:n]
	if sw, sh := sniffImageSize(head); sw != nil && sh != nil {
		width, height = sw, sh
	}
	r = io.MultiReader(bytes.NewReader(head), r)

	limited := io.LimitReader(r, limit+1)
	written, err := io.Copy(f, limited)
	if err != nil {
		_ = os.Remove(abs)
		return Object{}, fmt.Errorf("write: %w", err)
	}
	if written > limit {
		_ = os.Remove(abs)
		return Object{}, ErrTooLarge
	}
	if written == 0 {
		_ = os.Remove(abs)
		return Object{}, ErrInvalidFile
	}

	row, err := s.repo.Insert(ctx, ownerID, kind, mimeType, written, rel, filename, width, height, durationMs)
	if err != nil {
		_ = os.Remove(abs)
		return Object{}, err
	}
	// Everything uploaded is transient by default. Attaching it to a message
	// narrows this further by setting the recipient count.
	if err := s.repo.SetExpiry(ctx, row.ID, time.Now().Add(s.ttl), 0); err != nil {
		log.Warn().Err(err).Msg("media: set expiry")
	}
	s.queuePrep(row.ID, abs, mimeType)
	return s.toObject(row), nil
}

// AttachToMessage tells the sweeper how many people still need these bytes.
// Once that many have fetched, the blob goes early instead of waiting out
// the full TTL.
func (s *Service) AttachToMessage(ctx context.Context, id uuid.UUID, recipients int) error {
	return s.repo.SetExpiry(ctx, id, time.Now().Add(s.ttl), recipients)
}

// Renew gives files that a new message links the full time again. A forwarded
// photo is the same file as in the chat it came from, so without this it would
// be gone from the new chat when its first month was over.
func (s *Service) Renew(ctx context.Context, ids []uuid.UUID) error {
	if len(ids) == 0 {
		return nil
	}
	return s.repo.Renew(ctx, ids, time.Now().Add(s.ttl))
}

// ExpireAt sets a hard deadline for the bytes, with no early release on
// fetch. Anonymous conversations (#513) use it so a file goes when the
// message it belongs to does.
func (s *Service) ExpireAt(ctx context.Context, id uuid.UUID, at time.Time) error {
	return s.repo.SetExpiry(ctx, id, at, 0)
}

// OpenGranted opens the bytes without an access check. Only for a caller
// that has already decided the reader may see them, and that must not route
// the reader through Get: an anonymous conversation streams a file without
// handing out the object, whose owner_id would name the sender.
func (s *Service) OpenGranted(ctx context.Context, id uuid.UUID) (Object, *os.File, error) {
	if live, err := s.repo.IsLive(ctx, id); err != nil {
		return Object{}, nil, err
	} else if !live {
		return Object{}, nil, ErrNotFound
	}
	row, err := s.repo.Get(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Object{}, nil, ErrNotFound
		}
		return Object{}, nil, err
	}
	abs, ok := mediaPath(s.rootDir, row.StoragePath)
	if !ok {
		return Object{}, nil, ErrNotFound
	}
	f, err := os.Open(abs)
	if err != nil {
		if os.IsNotExist(err) {
			return Object{}, nil, ErrNotFound
		}
		return Object{}, nil, err
	}
	return s.toObject(row), f, nil
}

// NoteFetched records a recipient's download so the blob can be released.
func (s *Service) NoteFetched(ctx context.Context, id, userID uuid.UUID) error {
	return s.repo.MarkFetched(ctx, id, userID)
}

// CanRead reports whether this user belongs to a current audience for the
// media. It is also used by message sends to validate forwarded references.
func (s *Service) CanRead(ctx context.Context, id, userID uuid.UUID) (bool, error) {
	return s.repo.CanRead(ctx, id, userID)
}

// SizeOf is the stored size of one object, in bytes. Messages use it to keep
// the file of a wink (#680) within the size a wink may have: the bytes are
// end-to-end encrypted, so their size is the one thing about them the server
// can check.
func (s *Service) SizeOf(ctx context.Context, id uuid.UUID) (int64, error) {
	row, err := s.repo.Get(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, ErrNotFound
		}
		return 0, err
	}
	return row.SizeBytes, nil
}

// SetKeepForever exempts a blob from the sweep for users with backup on.
func (s *Service) SetKeepForever(ctx context.Context, id uuid.UUID, keep bool) error {
	return s.repo.SetKeepForever(ctx, id, keep)
}

// Duplicate copies an existing object into another user's ownership.
//
// Saving a sticker someone else sent has to end up owned by the saver:
// referencing the sender's row would 404 the moment they delete their
// account (media_objects cascades on user delete), and cross-user reads
// are not something the rest of the API allows.
func (s *Service) Duplicate(ctx context.Context, srcID, newOwner uuid.UUID) (Object, error) {
	src, err := s.repo.Get(ctx, srcID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Object{}, ErrNotFound
		}
		return Object{}, err
	}
	// Already theirs — nothing to copy.
	if src.OwnerID == newOwner {
		return s.toObject(src), nil
	}

	srcAbs, ok := mediaPath(s.rootDir, src.StoragePath)
	if !ok {
		return Object{}, ErrNotFound
	}
	in, err := os.Open(srcAbs)
	if err != nil {
		return Object{}, ErrNotFound
	}
	defer in.Close()

	if err := os.MkdirAll(s.userDir(newOwner), 0o750); err != nil {
		return Object{}, fmt.Errorf("mkdir: %w", err)
	}
	ext := filepath.Ext(src.StoragePath)
	id := uuid.New()
	rel := filepath.ToSlash(filepath.Join(newOwner.String(), id.String()+ext))
	abs := filepath.Join(s.rootDir, filepath.FromSlash(rel))

	out, err := os.OpenFile(abs, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o640)
	if err != nil {
		return Object{}, fmt.Errorf("create copy: %w", err)
	}
	defer out.Close()

	written, err := io.Copy(out, in)
	if err != nil {
		_ = os.Remove(abs)
		return Object{}, fmt.Errorf("copy: %w", err)
	}

	name := ""
	if src.OriginalName != nil {
		name = *src.OriginalName
	}
	row, err := s.repo.Insert(ctx, newOwner, Kind(src.Kind), src.MimeType, written, rel,
		name, src.Width, src.Height, src.DurationMs)
	if err != nil {
		_ = os.Remove(abs)
		return Object{}, err
	}
	return s.toObject(row), nil
}

// SameAs returns the first of among whose bytes are those of id, or uuid.Nil.
// Files of another size are not read, and one that is gone is not the same as any.
func (s *Service) SameAs(ctx context.Context, id uuid.UUID, among []uuid.UUID) (uuid.UUID, error) {
	if len(among) == 0 {
		return uuid.Nil, nil
	}
	src, err := s.repo.Get(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return uuid.Nil, nil
		}
		return uuid.Nil, err
	}
	var bytesOf []byte
	for _, other := range among {
		if other == id {
			return other, nil
		}
		o, err := s.repo.Get(ctx, other)
		if errors.Is(err, pgx.ErrNoRows) {
			continue
		}
		if err != nil {
			return uuid.Nil, err
		}
		if o.SizeBytes != src.SizeBytes {
			continue
		}
		if bytesOf == nil {
			if bytesOf = s.read(src.StoragePath); bytesOf == nil {
				return uuid.Nil, nil
			}
		}
		if bytes.Equal(bytesOf, s.read(o.StoragePath)) {
			return other, nil
		}
	}
	return uuid.Nil, nil
}

// read is a whole file, or nil when it cannot be read. For small ones only.
func (s *Service) read(storagePath string) []byte {
	abs, ok := mediaPath(s.rootDir, storagePath)
	if !ok {
		return nil
	}
	b, err := os.ReadFile(abs)
	if err != nil {
		return nil
	}
	return b
}

func (s *Service) Get(ctx context.Context, id, userID uuid.UUID) (Object, error) {
	allowed, err := s.repo.CanRead(ctx, id, userID)
	if err != nil {
		return Object{}, err
	}
	if !allowed {
		return Object{}, ErrNotFound
	}
	row, err := s.repo.Get(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Object{}, ErrNotFound
		}
		return Object{}, err
	}
	return s.toObject(row).seenBy(userID), nil
}

// ErrPurged means the bytes were swept after delivery; the row survives so
// the client can show "media no longer available" rather than an error.
var ErrPurged = errors.New("media_purged")

// Open returns a read handle + metadata for streaming the file.
func (s *Service) Open(ctx context.Context, id, userID uuid.UUID) (Object, *os.File, error) {
	allowed, err := s.repo.CanRead(ctx, id, userID)
	if err != nil {
		return Object{}, nil, err
	}
	if !allowed {
		return Object{}, nil, ErrNotFound
	}
	row, err := s.repo.Get(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Object{}, nil, ErrNotFound
		}
		return Object{}, nil, err
	}
	abs, ok := mediaPath(s.rootDir, row.StoragePath)
	if !ok {
		return Object{}, nil, ErrNotFound
	}
	f, err := os.Open(abs)
	if err != nil {
		if os.IsNotExist(err) {
			return Object{}, nil, ErrNotFound
		}
		return Object{}, nil, err
	}
	return s.toObject(row).seenBy(userID), f, nil
}

func (s *Service) Delete(ctx context.Context, id, ownerID uuid.UUID) error {
	row, err := s.repo.Delete(ctx, id, ownerID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	abs := filepath.Join(s.rootDir, filepath.FromSlash(row.StoragePath))
	_ = os.Remove(abs)
	return nil
}

// RemoveFilesOf deletes everything a person uploaded, once their account is
// gone. The rows went with the account, and without them nothing could reach
// these files again, nor the sweeper find them.
func (s *Service) RemoveFilesOf(_ context.Context, ownerID uuid.UUID) error {
	if ownerID == uuid.Nil {
		return nil
	}
	if err := os.RemoveAll(s.userDir(ownerID)); err != nil {
		return fmt.Errorf("remove files of a deleted account: %w", err)
	}
	return nil
}

func (s *Service) userDir(ownerID uuid.UUID) string {
	return filepath.Join(s.rootDir, ownerID.String())
}

// mediaPath resolves a database storage path and proves that the result stays
// below the configured root. A string-prefix check is insufficient here:
// /data/media2 also has /data/media as a prefix.
func mediaPath(rootDir, storagePath string) (string, bool) {
	root := filepath.Clean(rootDir)
	abs := filepath.Join(root, filepath.FromSlash(storagePath))
	rel, err := filepath.Rel(root, abs)
	if err != nil || filepath.IsAbs(rel) || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", false
	}
	return abs, true
}

func classify(filename, contentType string) (Kind, string, string) {
	ct := strings.ToLower(strings.TrimSpace(contentType))
	if i := strings.Index(ct, ";"); i >= 0 {
		ct = strings.TrimSpace(ct[:i])
	}
	ext := strings.ToLower(filepath.Ext(filename))
	if ct == "" || ct == "application/octet-stream" {
		if ext != "" {
			if t := mime.TypeByExtension(ext); t != "" {
				ct = t
			}
		}
	}
	if ct == "" {
		ct = "application/octet-stream"
	}
	if activeType(ct) {
		// The file still travels, as an opaque document: it is never
		// stored under a type a browser would run.
		return KindDocument, "application/octet-stream", ensureExt(ext, ".bin")
	}

	switch {
	case strings.HasPrefix(ct, "image/"):
		return KindImage, ct, ensureExt(ext, ".jpg")
	case strings.HasPrefix(ct, "video/"):
		return KindVideo, ct, ensureExt(ext, ".mp4")
	case strings.HasPrefix(ct, "audio/"):
		return KindAudio, ct, ensureExt(ext, ".m4a")
	case ct == "application/pdf" ||
		strings.HasPrefix(ct, "text/") ||
		strings.Contains(ct, "document") ||
		strings.Contains(ct, "msword") ||
		strings.Contains(ct, "officedocument") ||
		ext == ".pdf" || ext == ".doc" || ext == ".docx" || ext == ".txt":
		return KindDocument, ct, ensureExt(ext, ".bin")
	default:
		// Allow common binary attachments as document.
		if ext != "" {
			return KindDocument, ct, ext
		}
		return "", "", ""
	}
}

// activeType reports a format a browser runs rather than shows: HTML and
// SVG carry scripts, XML can pull either in. The type an upload claims is
// the client's word, so one of these must never come back out of the API
// as itself: opened from a link or a blob URL it would run script on that
// origin.
func activeType(ct string) bool {
	ct = strings.ToLower(strings.TrimSpace(ct))
	if i := strings.Index(ct, ";"); i >= 0 {
		ct = strings.TrimSpace(ct[:i])
	}
	switch ct {
	case "text/html", "application/xhtml+xml", "image/svg+xml", "text/xml", "application/xml",
		"text/javascript", "application/javascript", "application/x-javascript",
		"text/ecmascript", "application/ecmascript", "text/xsl", "application/xslt+xml":
		return true
	}
	return strings.HasSuffix(ct, "+xml")
}

// servedType is the Content-Type and disposition a stored file is sent
// with. Rows saved before uploads were filtered can still hold an active
// type, so the check is made again on the way out. Only what a browser
// shows without running anything is inline; the rest downloads.
func servedType(mimeType string) (ct string, inline bool) {
	if activeType(mimeType) {
		return "application/octet-stream", false
	}
	ct = strings.ToLower(mimeType)
	switch {
	case strings.HasPrefix(ct, "image/"), strings.HasPrefix(ct, "video/"), strings.HasPrefix(ct, "audio/"),
		strings.HasPrefix(ct, "text/plain"), ct == "application/pdf":
		return mimeType, true
	}
	return mimeType, false
}

func ensureExt(ext, fallback string) string {
	if ext == "" || len(ext) > 12 {
		return fallback
	}
	// Keep only safe chars.
	for _, c := range ext {
		if (c < 'a' || c > 'z') && (c < '0' || c > '9') && c != '.' {
			return fallback
		}
	}
	return ext
}
