package imports

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func testDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func mkUser(t *testing.T, pool *pgxpool.Pool) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	name := "imp_" + uuid.NewString()[:8]
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id`, name).Scan(&id); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func mkMedia(t *testing.T, pool *pgxpool.Pool, owner uuid.UUID, size int64) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path, expires_at)
		VALUES ($1, 'other', 'application/octet-stream', $2, $3, NOW() + INTERVAL '1 hour') RETURNING id`,
		owner, size, owner.String()+"/"+uuid.NewString()+".bin").Scan(&id); err != nil {
		t.Fatalf("create media: %v", err)
	}
	return id
}

func sealed(b byte, n int) string { return encode(bytes.Repeat([]byte{b}, n)) }

func TestAnImportGoesAndComesBack(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), DefaultMaxBytes)
	me, id := mkUser(t, pool), uuid.New()

	if err := svc.Put(ctx, me, id, PutRequest{Meta: sealed(1, 40)}); err != nil {
		t.Fatalf("Put: %v", err)
	}
	for seq := range 3 {
		if err := svc.PutPart(ctx, me, id, seq, Part{Data: sealed(byte(10+seq), 100)}); err != nil {
			t.Fatalf("PutPart %d: %v", seq, err)
		}
	}
	// A repeated send takes the place of the first.
	if err := svc.PutPart(ctx, me, id, 2, Part{Data: sealed(99, 50)}); err != nil {
		t.Fatalf("PutPart again: %v", err)
	}
	file := mkMedia(t, pool, me, 1000)
	if err := svc.AddFiles(ctx, me, id, []uuid.UUID{file, file}); err != nil {
		t.Fatalf("AddFiles: %v", err)
	}
	if err := svc.Put(ctx, me, id, PutRequest{Meta: sealed(2, 60), Complete: true}); err != nil {
		t.Fatalf("Put again: %v", err)
	}

	got, err := svc.List(ctx, me)
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	if len(got.Imports) != 1 {
		t.Fatalf("imports = %d, want 1", len(got.Imports))
	}
	one := got.Imports[0]
	if one.ID != id || one.Meta != sealed(2, 60) || one.Parts != 3 || one.Files != 1 || !one.Complete {
		t.Fatalf("import = %+v", one)
	}
	if want := int64(60 + 100 + 100 + 50 + 1000); one.Bytes != want || got.UsedBytes != want {
		t.Fatalf("bytes = %d, used = %d, want %d", one.Bytes, got.UsedBytes, want)
	}
	part, err := svc.Part(ctx, me, id, 2)
	if err != nil || part.Data != sealed(99, 50) {
		t.Fatalf("Part = %v, %v", part, err)
	}
	if _, err := svc.Part(ctx, me, id, 3); !errors.Is(err, ErrNotFound) {
		t.Fatalf("missing part: %v, want ErrNotFound", err)
	}
	// The sweeper leaves it alone from now on.
	var keep bool
	if err := pool.QueryRow(ctx, `SELECT keep_forever AND expires_at IS NULL FROM media_objects WHERE id = $1`, file).Scan(&keep); err != nil || !keep {
		t.Fatalf("file kept = %v, %v", keep, err)
	}
}

func TestNobodyElseReachesAnImport(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), DefaultMaxBytes)
	me, other, id := mkUser(t, pool), mkUser(t, pool), uuid.New()
	if err := svc.Put(ctx, me, id, PutRequest{Meta: sealed(1, 10)}); err != nil {
		t.Fatal(err)
	}
	if err := svc.PutPart(ctx, me, id, 0, Part{Data: sealed(1, 10)}); err != nil {
		t.Fatal(err)
	}

	if err := svc.Put(ctx, other, id, PutRequest{Meta: sealed(9, 10)}); !errors.Is(err, ErrNotFound) {
		t.Errorf("Put over someone's: %v, want ErrNotFound", err)
	}
	if _, err := svc.Part(ctx, other, id, 0); !errors.Is(err, ErrNotFound) {
		t.Errorf("Part of someone's: %v, want ErrNotFound", err)
	}
	if err := svc.PutPart(ctx, other, id, 0, Part{Data: sealed(9, 10)}); !errors.Is(err, ErrNotFound) {
		t.Errorf("PutPart on someone's: %v, want ErrNotFound", err)
	}
	if err := svc.Delete(ctx, other, id); !errors.Is(err, ErrNotFound) {
		t.Errorf("Delete someone's: %v, want ErrNotFound", err)
	}
	// Someone else's upload cannot be claimed, alone or among mine: it would
	// say whether the id exists, and keep a file that is not mine.
	if err := svc.AddFiles(ctx, me, id, []uuid.UUID{mkMedia(t, pool, me, 1), mkMedia(t, pool, other, 1)}); !errors.Is(err, ErrNotFound) {
		t.Errorf("AddFiles of someone's: %v, want ErrNotFound", err)
	}
	if got, err := svc.List(ctx, other); err != nil || len(got.Imports) != 0 {
		t.Errorf("List of the other = %+v, %v", got, err)
	}
	if got, err := svc.Part(ctx, me, id, 0); err != nil || got.Data != sealed(1, 10) {
		t.Errorf("mine changed: %v, %v", got, err)
	}
}

func TestRoomIsLimited(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), 1000)
	me, id := mkUser(t, pool), uuid.New()
	if err := svc.Put(ctx, me, id, PutRequest{Meta: sealed(1, 10)}); err != nil {
		t.Fatal(err)
	}
	if err := svc.PutPart(ctx, me, id, 0, Part{Data: sealed(1, 600)}); err != nil {
		t.Fatal(err)
	}
	if err := svc.PutPart(ctx, me, id, 1, Part{Data: sealed(1, 401)}); !errors.Is(err, ErrFull) {
		t.Errorf("over the room: %v, want ErrFull", err)
	}
	// The same part again is not counted on top of itself.
	if err := svc.PutPart(ctx, me, id, 0, Part{Data: sealed(2, 1000)}); err != nil {
		t.Errorf("replace within the room: %v", err)
	}
	if err := svc.AddFiles(ctx, me, id, []uuid.UUID{mkMedia(t, pool, me, 1)}); !errors.Is(err, ErrFull) {
		t.Errorf("file over the room: %v, want ErrFull", err)
	}
	if err := svc.PutPart(ctx, me, id, 0, Part{Data: sealed(2, 500)}); err != nil {
		t.Fatal(err)
	}
	file := mkMedia(t, pool, me, 500)
	if err := svc.AddFiles(ctx, me, id, []uuid.UUID{file}); err != nil {
		t.Errorf("file that just fits: %v", err)
	}
	// Claimed already: no more room is needed for it.
	if err := svc.AddFiles(ctx, me, id, []uuid.UUID{file}); err != nil {
		t.Errorf("same file again: %v", err)
	}
}

func TestDeletingTakesPartsAndHandsFilesToTheSweeper(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), DefaultMaxBytes)
	me, a, b := mkUser(t, pool), uuid.New(), uuid.New()
	for _, id := range []uuid.UUID{a, b} {
		if err := svc.Put(ctx, me, id, PutRequest{Meta: sealed(1, 10)}); err != nil {
			t.Fatal(err)
		}
		if err := svc.PutPart(ctx, me, id, 0, Part{Data: sealed(1, 10)}); err != nil {
			t.Fatal(err)
		}
	}
	mine, shared := mkMedia(t, pool, me, 1), mkMedia(t, pool, me, 1)
	if err := svc.AddFiles(ctx, me, a, []uuid.UUID{mine, shared}); err != nil {
		t.Fatal(err)
	}
	if err := svc.AddFiles(ctx, me, b, []uuid.UUID{shared}); err != nil {
		t.Fatal(err)
	}
	if err := svc.Delete(ctx, me, a); err != nil {
		t.Fatalf("Delete: %v", err)
	}
	due := func(id uuid.UUID) bool {
		var v bool
		if err := pool.QueryRow(ctx, `SELECT NOT keep_forever AND expires_at <= NOW() FROM media_objects WHERE id = $1`, id).Scan(&v); err != nil {
			// NULL expires_at: not due.
			return false
		}
		return v
	}
	if !due(mine) {
		t.Error("the file of a deleted import is not due for removal")
	}
	if due(shared) {
		t.Error("a file another import still has is due for removal")
	}
	var parts int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM chat_import_parts WHERE import_id = $1`, a).Scan(&parts); err != nil || parts != 0 {
		t.Errorf("parts left = %d, %v", parts, err)
	}
	if got, _ := svc.List(ctx, me); len(got.Imports) != 1 || got.Imports[0].ID != b {
		t.Errorf("left = %+v", got.Imports)
	}
}

func TestAnAccountKeepsAtMostSoMany(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	repo := NewRepository(pool)
	me, first := mkUser(t, pool), uuid.New()
	if err := repo.Put(ctx, me, first, []byte{1}, false, 1); err != nil {
		t.Fatal(err)
	}
	if err := repo.Put(ctx, me, uuid.New(), []byte{1}, false, 1); !errors.Is(err, ErrTooMany) {
		t.Errorf("one more: %v, want ErrTooMany", err)
	}
	if err := repo.Put(ctx, me, first, []byte{2}, true, 1); err != nil {
		t.Errorf("changing one at the limit: %v", err)
	}
}

// refuses is a store nothing may reach.
type refuses struct{ store }

func TestWhatIsRefusedBeforeTheDatabase(t *testing.T) {
	ctx := context.Background()
	svc := NewService(refuses{}, DefaultMaxBytes)
	me, id := uuid.New(), uuid.New()
	for name, err := range map[string]error{
		"empty meta":       svc.Put(ctx, me, id, PutRequest{}),
		"meta not base64":  svc.Put(ctx, me, id, PutRequest{Meta: "não"}),
		"meta too big":     svc.Put(ctx, me, id, PutRequest{Meta: sealed(1, MaxMetaBytes+1)}),
		"part too big":     svc.PutPart(ctx, me, id, 0, Part{Data: sealed(1, MaxPartBytes+1)}),
		"part before zero": svc.PutPart(ctx, me, id, -1, Part{Data: sealed(1, 1)}),
		"part past last":   svc.PutPart(ctx, me, id, MaxParts, Part{Data: sealed(1, 1)}),
		"no files":         svc.AddFiles(ctx, me, id, nil),
		"nil file":         svc.AddFiles(ctx, me, id, []uuid.UUID{uuid.Nil}),
	} {
		if !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: %v, want ErrInvalid", name, err)
		}
	}
	off := NewService(refuses{}, 0)
	for name, err := range map[string]error{
		"put":   off.Put(ctx, me, id, PutRequest{Meta: sealed(1, 1)}),
		"part":  off.PutPart(ctx, me, id, 0, Part{Data: sealed(1, 1)}),
		"files": off.AddFiles(ctx, me, id, []uuid.UUID{id}),
	} {
		if !errors.Is(err, ErrOff) {
			t.Errorf("off, %s: %v, want ErrOff", name, err)
		}
	}
}

func TestTheAnswersOnTheWire(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(func(c *gin.Context) { c.Set("auth.user_id", uuid.New()) })
	Register(r.Group("/api"), NewController(NewService(refuses{}, 0)))
	for _, c := range []struct {
		method, path, body, code string
		status                   int
	}{
		{"PUT", "/api/imports/nope", `{"meta":"AQ"}`, "invalid_request", 400},
		{"PUT", "/api/imports/" + uuid.NewString(), `{}`, "invalid_request", 400},
		{"PUT", "/api/imports/" + uuid.NewString(), `{"meta":"AQ"}`, "imports_unavailable", 503},
		{"PUT", "/api/imports/" + uuid.NewString() + "/parts/x", `{"data":"AQ"}`, "invalid_request", 400},
		{"PUT", "/api/imports/" + uuid.NewString() + "/parts/0", `{"data":"AQ"}`, "imports_unavailable", 503},
		{"POST", "/api/imports/" + uuid.NewString() + "/files", `{"media_ids":["x"]}`, "invalid_request", 400},
	} {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(c.method, c.path, strings.NewReader(c.body))
		req.Header.Set("Content-Type", "application/json")
		r.ServeHTTP(w, req)
		var got struct{ Error string }
		_ = json.Unmarshal(w.Body.Bytes(), &got)
		if w.Code != c.status || got.Error != c.code {
			t.Errorf("%s %s = %d %q, want %d %q", c.method, c.path, w.Code, got.Error, c.status, c.code)
		}
	}
	for err, want := range map[error]int{
		ErrTooMany: http.StatusConflict, ErrFull: http.StatusRequestEntityTooLarge,
		ErrNotFound: http.StatusNotFound, errors.New("x"): http.StatusInternalServerError,
	} {
		w := httptest.NewRecorder()
		ctx, _ := gin.CreateTestContext(w)
		writeErr(ctx, err)
		if w.Code != want {
			t.Errorf("%v = %d, want %d", err, w.Code, want)
		}
	}
}
