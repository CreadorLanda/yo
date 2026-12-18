package retention

import (
	"context"
	"os"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func db(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func count(t *testing.T, pool *pgxpool.Pool, q string, args ...any) int {
	t.Helper()
	var n int
	if err := pool.QueryRow(context.Background(), q, args...).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func TestPurgeDeletesWhatIsStaleAndKeepsWhatStillMatters(t *testing.T) {
	pool := db(t)
	ctx := context.Background()
	var uid, devID uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id`, "ret_"+uuid.NewString()[:8]).Scan(&uid); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, uid) })
	if err := pool.QueryRow(ctx, `INSERT INTO devices (user_id, name, platform, signal_identity)
		VALUES ($1,'d','android','\x00') RETURNING id`, uid).Scan(&devID); err != nil {
		t.Fatal(err)
	}

	// sessions: (old expired) (old revoked) are stale; (valid) (expired yesterday) (revoked yesterday) are not.
	sess := func(expires, revoked string) {
		if _, err := pool.Exec(ctx, `INSERT INTO sessions (user_id, device_id, token_hash, refresh_hash, expires_at, family_id, revoked_at)
			VALUES ($1,$2,gen_random_bytes(32),gen_random_bytes(32), NOW() + $3::interval, gen_random_uuid(),
			        CASE WHEN $4 = '' THEN NULL ELSE NOW() + $4::interval END)`, uid, devID, expires, revoked); err != nil {
			t.Fatal(err)
		}
	}
	sess("-60 days", "")        // stale
	sess("10 days", "-60 days") // stale
	sess("10 days", "")         // live
	sess("-1 day", "")          // expired but inside the grace
	sess("10 days", "-1 day")   // revoked but inside the grace

	ev := func(expires string) {
		if _, err := pool.Exec(ctx, `INSERT INTO email_verifications (user_id, email, code_hash, expires_at)
			VALUES ($1,'a@b.c','\x00', NOW() + $2::interval)`, uid, expires); err != nil {
			t.Fatal(err)
		}
	}
	ev("-3 days") // stale
	ev("-1 hour") // inside the grace
	ev("10 minutes")
	if _, err := pool.Exec(ctx, `INSERT INTO pin_reset_challenges (user_id, email, code_hash, expires_at)
		VALUES ($1,'a@b.c','\x00', NOW() - interval '5 days')`, uid); err != nil {
		t.Fatal(err)
	}

	for _, age := range []string{"-120 days", "-10 days"} {
		if _, err := pool.Exec(ctx, `INSERT INTO activity_items (user_id, kind, created_at)
			VALUES ($1,'story_comment_reply', NOW() + $2::interval)`, uid, age); err != nil {
			t.Fatal(err)
		}
	}
	for i, age := range []string{"-300 days", "-5 days"} {
		if _, err := pool.Exec(ctx, `INSERT INTO push_devices (user_id, device_id, platform, token, updated_at)
			VALUES ($1, gen_random_uuid(), 'android', $2, NOW() + $3::interval)`, uid, uuid.NewString()+string(rune('a'+i)), age); err != nil {
			t.Fatal(err)
		}
	}

	res, err := NewRepository(pool).Purge(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if res["sessions"] < 2 || res["email_verifications"] < 1 || res["pin_reset_challenges"] < 1 ||
		res["activity_items"] < 1 || res["push_devices"] < 1 {
		t.Fatalf("result = %v", res)
	}

	for _, c := range []struct {
		what, q string
		want    int
	}{
		{"sessions kept", `SELECT count(*) FROM sessions WHERE user_id = $1`, 3},
		{"email verifications kept", `SELECT count(*) FROM email_verifications WHERE user_id = $1`, 2},
		{"pin reset challenges kept", `SELECT count(*) FROM pin_reset_challenges WHERE user_id = $1`, 0},
		{"activity kept", `SELECT count(*) FROM activity_items WHERE user_id = $1`, 1},
		{"push devices kept", `SELECT count(*) FROM push_devices WHERE user_id = $1`, 1},
	} {
		if got := count(t, pool, c.q, uid); got != c.want {
			t.Errorf("%s = %d, want %d", c.what, got, c.want)
		}
	}
}

func TestPurgeLeavesPeoplesContentAlone(t *testing.T) {
	pool := db(t)
	ctx := context.Background()
	var uid, chatID uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id`, "ret_"+uuid.NewString()[:8]).Scan(&uid); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, uid) })
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, created_by, status) VALUES ('direct',$1,'active') RETURNING id`, uid).Scan(&chatID); err != nil {
		t.Fatal(err)
	}
	pool.Exec(ctx, `INSERT INTO messages (chat_id, sender_id, content, created_at) VALUES ($1,$2,'very old', NOW() - interval '5 years')`, chatID, uid)
	pool.Exec(ctx, `INSERT INTO posts (author_id, kind, caption, created_at) VALUES ($1,'post','very old', NOW() - interval '5 years')`, uid)
	pool.Exec(ctx, `INSERT INTO stories (author_id, kind, caption, expires_at, created_at) VALUES ($1,'text','old', NOW() - interval '2 years', NOW() - interval '2 years')`, uid)
	if _, err := NewRepository(pool).Purge(ctx); err != nil {
		t.Fatal(err)
	}
	for _, q := range []string{
		`SELECT count(*) FROM messages WHERE sender_id = $1`,
		`SELECT count(*) FROM posts WHERE author_id = $1`,
		`SELECT count(*) FROM stories WHERE author_id = $1`,
	} {
		if got := count(t, pool, q, uid); got != 1 {
			t.Errorf("%s = %d, content was deleted by the janitor", q, got)
		}
	}
}
