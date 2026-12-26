package terms

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

type fakeStore struct {
	got []string
	err error
}

func (f *fakeStore) Accept(_ context.Context, _ uuid.UUID, version string) error {
	f.got = append(f.got, version)
	return f.err
}

func TestOnlyAPublishedVersionIsRecorded(t *testing.T) {
	repo := &fakeStore{}
	svc := NewService(repo)
	for _, v := range []string{"", "1999-01-01", "latest", "2026-12-26'; --"} {
		if err := svc.Accept(context.Background(), uuid.New(), v); !errors.Is(err, ErrUnknownVersion) {
			t.Fatalf("Accept(%q) = %v, want ErrUnknownVersion", v, err)
		}
	}
	if len(repo.got) != 0 {
		t.Fatalf("an unpublished version reached the database: %v", repo.got)
	}
	if err := svc.Accept(context.Background(), uuid.New(), versions[len(versions)-1]); err != nil {
		t.Fatalf("the current version was refused: %v", err)
	}
}

// Each version is a date, or the insert would fail on the column's type.
func TestVersionsAreDatesInOrder(t *testing.T) {
	last := ""
	for _, v := range versions {
		if _, err := time.Parse(time.DateOnly, v); err != nil {
			t.Fatalf("version %q is not a date: %v", v, err)
		}
		if v <= last {
			t.Fatalf("version %q comes after %q", v, last)
		}
		last = v
	}
}

func TestHTTPAnswers(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for _, c := range []struct {
		name, body string
		repoErr    error
		want       int
	}{
		{"accepted", `{"version":"2026-12-26"}`, nil, http.StatusNoContent},
		{"unknown version", `{"version":"2020-01-01"}`, nil, http.StatusBadRequest},
		{"no version", `{}`, nil, http.StatusBadRequest},
		{"not json", `x`, nil, http.StatusBadRequest},
		{"database down", `{"version":"2026-12-26"}`, errors.New("down"), http.StatusInternalServerError},
	} {
		t.Run(c.name, func(t *testing.T) {
			r := gin.New()
			r.Use(func(ctx *gin.Context) { ctx.Set("auth.user_id", uuid.New()) })
			Register(&r.RouterGroup, NewController(NewService(&fakeStore{err: c.repoErr})))
			w := httptest.NewRecorder()
			r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/terms/accept", strings.NewReader(c.body)))
			if w.Code != c.want {
				t.Fatalf("got %d (%s), want %d", w.Code, w.Body.String(), c.want)
			}
		})
	}
}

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

// The first time counts, and the record leaves with the account.
func TestFirstAcceptanceIsKeptUntilTheAccountGoes(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	var id uuid.UUID
	name := "trm_" + uuid.NewString()[:8]
	if err := pool.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, name).Scan(&id); err != nil {
		t.Fatalf("create user: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })

	read := func() (n int, first time.Time) {
		if err := pool.QueryRow(ctx, `
			SELECT COUNT(*), COALESCE(MIN(accepted_at), 'epoch') FROM terms_acceptances WHERE user_id = $1
		`, id).Scan(&n, &first); err != nil {
			t.Fatalf("read acceptances: %v", err)
		}
		return n, first
	}

	svc := NewService(NewRepository(pool))
	version := versions[len(versions)-1]
	if err := svc.Accept(ctx, id, version); err != nil {
		t.Fatalf("accept: %v", err)
	}
	n, first := read()
	if n != 1 {
		t.Fatalf("acceptances after one = %d, want 1", n)
	}
	if err := svc.Accept(ctx, id, version); err != nil {
		t.Fatalf("accept again: %v", err)
	}
	if n, again := read(); n != 1 || !again.Equal(first) {
		t.Fatalf("accepting again changed the record: %d rows, %v then %v", n, first, again)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, id); err != nil {
		t.Fatalf("delete user: %v", err)
	}
	if n, _ := read(); n != 0 {
		t.Fatalf("the record outlived the account: %d rows", n)
	}
}
