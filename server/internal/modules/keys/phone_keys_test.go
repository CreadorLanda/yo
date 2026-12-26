package keys

import (
	"bytes"
	"context"
	"os"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

// What the server closes for a person opens on each of their phones, and one
// key shared by two of them counts once.
func TestPhoneKeysAreOneForEachIdentity(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	ctx := context.Background()
	db, err := postgres.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	var user uuid.UUID
	if err := db.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, 'Phones') RETURNING id
	`, "ph_"+uuid.NewString()[:8]).Scan(&user); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(ctx, `DELETE FROM users WHERE id = $1`, user) })
	repo := NewRepository(db)
	if keys, err := repo.PhoneKeys(ctx, user); err != nil || len(keys) != 0 {
		t.Fatalf("no phones: %v %v", keys, err)
	}
	old, shared := bytes.Repeat([]byte{1}, 32), bytes.Repeat([]byte{2}, 32)
	for i, key := range [][]byte{shared, old, shared} {
		var device uuid.UUID
		if err := db.QueryRow(ctx, `
			INSERT INTO devices (user_id, name, platform, signal_identity, last_seen_at) VALUES ($1, 'x', 'android', '', now() - $2::int * interval '1 day') RETURNING id
		`, user, i).Scan(&device); err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(ctx, `INSERT INTO identity_keys (user_id, device_id, public_key) VALUES ($1, $2, $3)`, user, device, key); err != nil {
			t.Fatal(err)
		}
	}
	keys, err := repo.PhoneKeys(ctx, user)
	if err != nil || len(keys) != 2 || !bytes.Equal(keys[0], shared) || !bytes.Equal(keys[1], old) {
		t.Fatalf("%v %v", keys, err)
	}
}
