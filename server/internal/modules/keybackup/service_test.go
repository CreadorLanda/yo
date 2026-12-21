package keybackup

import (
	"bytes"
	"context"
	"errors"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

// memStore is the repository's contract in memory, Attempt included: what fn
// changes is kept even when it refuses.
type memStore struct{ rows map[uuid.UUID]Row }

func newMem() *memStore { return &memStore{rows: map[uuid.UUID]Row{}} }

func (m *memStore) Get(_ context.Context, id uuid.UUID) (Row, error) {
	r, ok := m.rows[id]
	if !ok {
		return Row{}, ErrNotFound
	}
	return r, nil
}

func (m *memStore) Put(_ context.Context, id uuid.UUID, r Row) error {
	r.Failures, r.LockedUntil, r.Blob, r.UpdatedAt = 0, nil, nil, time.Now()
	m.rows[id] = r
	return nil
}

func (m *memStore) SetBlob(_ context.Context, id uuid.UUID, b []byte) error {
	r, ok := m.rows[id]
	if !ok {
		return ErrNotFound
	}
	r.Blob = b
	m.rows[id] = r
	return nil
}

func (m *memStore) Attempt(_ context.Context, id uuid.UUID, fn func(*Row) (bool, error)) error {
	r, ok := m.rows[id]
	if !ok {
		return ErrNotFound
	}
	keep, err := fn(&r)
	if keep {
		m.rows[id] = r
	} else {
		delete(m.rows, id)
	}
	return err
}

func (m *memStore) Delete(_ context.Context, id uuid.UUID) error {
	delete(m.rows, id)
	return nil
}

// Built, not written out, so secret scanners do not take it for a real key.
var secret = strings.Repeat("test", 10)

func key(b byte) string { return encode(bytes.Repeat([]byte{b}, 32)) }

type harness struct {
	svc   *Service
	store *memStore
	clock time.Time
	user  uuid.UUID
}

func newHarness(t *testing.T) *harness {
	t.Helper()
	h := &harness{store: newMem(), clock: time.Date(2026, 12, 21, 10, 0, 0, 0, time.UTC), user: uuid.New()}
	h.svc = NewService(h.store, secret)
	h.svc.now = func() time.Time { return h.clock }
	ctx := context.Background()
	res, err := h.svc.Setup(ctx, h.user, SetupRequest{Salt: encode(bytes.Repeat([]byte{7}, 16)), KDF: "scrypt:14:8:1", AuthKey: key(1), WriteToken: key(2)})
	if err != nil || res.ServerKey == "" {
		t.Fatalf("setup: %v %+v", err, res)
	}
	if err := h.svc.PutBlob(ctx, h.user, BlobRequest{WriteToken: key(2), Blob: encode([]byte("sealed"))}); err != nil {
		t.Fatalf("put blob: %v", err)
	}
	return h
}

func (h *harness) try(pin byte) (UnlockResponse, error) {
	return h.svc.Unlock(context.Background(), h.user, UnlockRequest{AuthKey: key(pin)})
}

func TestRightPinOpensAndEachBackupHasItsOwnShare(t *testing.T) {
	h := newHarness(t)
	setup, _ := h.svc.Setup(context.Background(), uuid.New(), SetupRequest{Salt: encode(make([]byte, 16)), KDF: "x", AuthKey: key(1), WriteToken: key(2)})
	res, err := h.try(1)
	if err != nil {
		t.Fatalf("unlock: %v", err)
	}
	if res.Blob != encode([]byte("sealed")) || res.ServerKey == "" {
		t.Fatalf("unlock = %+v", res)
	}
	if res.ServerKey == setup.ServerKey {
		t.Fatal("two backups share a server key")
	}
}

func TestWrongPinsWaitLongerEachTimeAndTheLastDeletes(t *testing.T) {
	h := newHarness(t)
	var attempt *AttemptError

	// The free ones: counted, no wait.
	for i := 1; i < FreeAttempts; i++ {
		_, err := h.try(9)
		if !errors.As(err, &attempt) || attempt.Locked || attempt.LockedUntil != nil {
			t.Fatalf("wrong pin %d: %v", i, err)
		}
		if attempt.AttemptsLeft != MaxAttempts-i {
			t.Fatalf("attempts left after %d = %d", i, attempt.AttemptsLeft)
		}
	}

	prev := time.Duration(0)
	for failures := FreeAttempts; failures < MaxAttempts; failures++ {
		_, err := h.try(9)
		if !errors.As(err, &attempt) || attempt.Locked || attempt.LockedUntil == nil {
			t.Fatalf("wrong pin %d should start a wait: %v", failures, err)
		}
		wait := attempt.LockedUntil.Sub(h.clock)
		if wait < prev {
			t.Fatalf("wait after %d = %v, shorter than %v", failures, wait, prev)
		}
		prev = wait

		// While it runs, even the right PIN is not checked, and nothing is counted.
		if _, err := h.try(1); !errors.As(err, &attempt) || !attempt.Locked {
			t.Fatalf("during the wait: %v", err)
		}
		if got := h.store.rows[h.user].Failures; got != failures {
			t.Fatalf("a locked try was counted: failures %d, want %d", got, failures)
		}
		h.clock = h.clock.Add(wait)
	}

	// The last wrong one deletes the backup.
	if _, err := h.try(9); !errors.Is(err, ErrWiped) {
		t.Fatalf("last wrong pin = %v, want ErrWiped", err)
	}
	if _, ok := h.store.rows[h.user]; ok {
		t.Fatal("backup still there after the last attempt")
	}
	if _, err := h.try(1); !errors.Is(err, ErrNotFound) {
		t.Fatalf("after wipe = %v", err)
	}
}

func TestRightPinAfterAWaitStartsTheCountAgain(t *testing.T) {
	h := newHarness(t)
	for i := 0; i < FreeAttempts; i++ {
		_, _ = h.try(9)
	}
	h.clock = h.clock.Add(waitAfter(FreeAttempts))
	if _, err := h.try(1); err != nil {
		t.Fatalf("right pin after the wait: %v", err)
	}
	st, _ := h.svc.Status(context.Background(), h.user)
	if st.AttemptsLeft != MaxAttempts || st.LockedUntil != nil {
		t.Fatalf("status after success = %+v", st)
	}
}

func TestOnlyTheWriteTokenStoresTheBlob(t *testing.T) {
	h := newHarness(t)
	err := h.svc.PutBlob(context.Background(), h.user, BlobRequest{WriteToken: key(3), Blob: encode([]byte("junk"))})
	if !errors.Is(err, ErrBadToken) {
		t.Fatalf("other token = %v", err)
	}
	if !bytes.Equal(h.store.rows[h.user].Blob, []byte("sealed")) {
		t.Fatal("blob changed with the wrong token")
	}
}

func TestStatusAndOffWithoutSecret(t *testing.T) {
	h := newHarness(t)
	st, err := h.svc.Status(context.Background(), h.user)
	if err != nil || !st.Exists || !st.HasBlob || st.KDF != "scrypt:14:8:1" || st.AttemptsLeft != MaxAttempts {
		t.Fatalf("status = %+v %v", st, err)
	}
	off := NewService(newMem(), "")
	if _, err := off.Status(context.Background(), h.user); !errors.Is(err, ErrNotConfigured) {
		t.Fatalf("without secret = %v", err)
	}
}

func TestSetupRejectsBadInput(t *testing.T) {
	h := newHarness(t)
	for _, req := range []SetupRequest{
		{Salt: encode(make([]byte, 4)), KDF: "x", AuthKey: key(1), WriteToken: key(2)},
		{Salt: encode(make([]byte, 16)), KDF: "x", AuthKey: encode([]byte("short")), WriteToken: key(2)},
		{Salt: encode(make([]byte, 16)), KDF: "Bad KDF!", AuthKey: key(1), WriteToken: key(2)},
	} {
		if _, err := h.svc.Setup(context.Background(), h.user, req); !errors.Is(err, ErrInvalid) {
			t.Fatalf("setup %+v = %v", req, err)
		}
	}
}

// Against Postgres: a refused attempt is still saved, and the last one deletes.
func TestRepositoryKeepsCountOnRefusal(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	ctx := context.Background()
	pool, err := postgres.Open(ctx, url)
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	t.Cleanup(pool.Close)
	var user uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), 'kb_'||substr(md5(random()::text),1,8), 'kb') RETURNING id`).Scan(&user); err != nil {
		t.Fatalf("user: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, user) })

	svc := NewService(NewRepository(pool), secret)
	if _, err := svc.Setup(ctx, user, SetupRequest{Salt: encode(make([]byte, 16)), KDF: "scrypt:14:8:1", AuthKey: key(1), WriteToken: key(2)}); err != nil {
		t.Fatalf("setup: %v", err)
	}
	if err := svc.PutBlob(ctx, user, BlobRequest{WriteToken: key(2), Blob: encode([]byte("sealed"))}); err != nil {
		t.Fatalf("blob: %v", err)
	}
	var attempt *AttemptError
	if _, err := svc.Unlock(ctx, user, UnlockRequest{AuthKey: key(9)}); !errors.As(err, &attempt) {
		t.Fatalf("wrong pin: %v", err)
	}
	st, _ := svc.Status(ctx, user)
	if st.AttemptsLeft != MaxAttempts-1 {
		t.Fatalf("refused attempt not saved: %+v", st)
	}
	res, err := svc.Unlock(ctx, user, UnlockRequest{AuthKey: key(1)})
	if err != nil || res.Blob != encode([]byte("sealed")) {
		t.Fatalf("right pin: %+v %v", res, err)
	}
	_, _ = pool.Exec(ctx, `UPDATE key_backups SET failures = $2 WHERE user_id = $1`, user, MaxAttempts-1)
	if _, err := svc.Unlock(ctx, user, UnlockRequest{AuthKey: key(9)}); !errors.Is(err, ErrWiped) {
		t.Fatalf("last attempt = %v", err)
	}
	if _, err := NewRepository(pool).Get(ctx, user); !errors.Is(err, ErrNotFound) {
		t.Fatalf("row after wipe: %v", err)
	}
}
