package messages

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
)

func TestEncryptFailureDoesNotStorePlaintext(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	alice := createTestUser(t, pool, "enc_a_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "enc_b_"+uuid.NewString()[:8])

	var chatID uuid.UUID
	if err := pool.QueryRow(ctx, `
		INSERT INTO chats (type, created_by, status) VALUES ('direct', $1, 'active') RETURNING id
	`, alice).Scan(&chatID); err != nil {
		t.Fatal(err)
	}
	for _, u := range []uuid.UUID{alice, bob} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chatID, u); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM chats WHERE id = $1`, chatID) })

	repo := NewRepository(pool, strings.Repeat("ab", 32))
	// Force Encrypt to fail: the repository believes a key is configured,
	// but the key is the wrong length.
	repo.msgKey = []byte("too-short")
	repo.keyOK = true

	plain := "secret-plaintext-must-not-land"
	_, err := repo.InsertMessage(ctx, chatID, alice, plain, MsgText, nil, nil, Origin{}, nil)
	if !errors.Is(err, ErrEncryptFailed) {
		t.Fatalf("InsertMessage = %v, want ErrEncryptFailed", err)
	}

	var n int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM messages WHERE chat_id = $1 AND content = $2`, chatID, plain).Scan(&n); err != nil {
		t.Fatal(err)
	}
	if n != 0 {
		t.Fatal("plaintext was stored after Encrypt failed")
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM messages WHERE chat_id = $1`, chatID).Scan(&n); err != nil {
		t.Fatal(err)
	}
	if n != 0 {
		t.Fatalf("%d messages written after Encrypt failed", n)
	}

	if _, err := repo.encrypt(plain); !errors.Is(err, ErrEncryptFailed) {
		t.Fatalf("encrypt = %v, want ErrEncryptFailed", err)
	}
}
