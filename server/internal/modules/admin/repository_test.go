package admin

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func adminTestDB(t *testing.T) (*pgxpool.Pool, context.Context) {
	t.Helper()
	dsn := os.Getenv("TEST_POSTGRES_URL")
	if dsn == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping admin persistence test")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	return db, ctx
}

func adminTestUser(t *testing.T, ctx context.Context, db *pgxpool.Pool, role *string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	name := "adm_" + uuid.NewString()[:12]
	err := db.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name, staff_role)
		VALUES (decode(md5(random()::text), 'hex'), $1, $1, $2) RETURNING id`, name, role).Scan(&id)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// The SQL the panel runs, against a real database: stats, search, a badge
// on a channel (which keeps the old verified flag in step), and the team.
func TestRepositoryAgainstPostgres(t *testing.T) {
	db, ctx := adminTestDB(t)
	repo := NewRepository(db)
	owner := "owner"
	boss := adminTestUser(t, ctx, db, &owner)
	person := adminTestUser(t, ctx, db, nil)

	me, err := repo.Member(ctx, boss)
	if err != nil || me.Role != RoleOwner {
		t.Fatalf("member = %+v, %v", me, err)
	}
	if _, err := repo.Member(ctx, person); !errors.Is(err, ErrNotStaff) {
		t.Fatalf("outsider: err = %v, want ErrNotStaff", err)
	}

	stats, err := repo.Stats(ctx, time.Now().UTC())
	if err != nil {
		t.Fatal(err)
	}
	if len(stats.Signups) != 14 || stats.UsersTotal < 2 || stats.Signups[13].Count < 2 {
		t.Fatalf("stats = %+v", stats)
	}

	var channel uuid.UUID
	handle := "adm" + uuid.NewString()[:8]
	if err := db.QueryRow(ctx, `INSERT INTO channels (owner_id, name, handle) VALUES ($1, 'Kanda Café', $2) RETURNING id`,
		person, handle).Scan(&channel); err != nil {
		t.Fatal(err)
	}
	svc := NewService(repo)
	if err := svc.SetVerification(ctx, me, TargetChannel, channel, SetVerificationRequest{Verification: VerificationBrand, Note: "docs ok"}); err != nil {
		t.Fatal(err)
	}
	var v string
	var verified bool
	if err := db.QueryRow(ctx, `SELECT verification, verified FROM channels WHERE id = $1`, channel).Scan(&v, &verified); err != nil {
		t.Fatal(err)
	}
	if v != "brand" || !verified {
		t.Fatalf("channel = %q, verified %v", v, verified)
	}
	page, err := svc.Channels(ctx, ListQuery{Q: handle, Verification: VerificationBrand})
	if err != nil || page.Total != 1 || page.Items[0].OwnerUsername == "" {
		t.Fatalf("channels = %+v, %v", page, err)
	}

	if err := svc.SetVerification(ctx, me, TargetUser, person, SetVerificationRequest{Verification: VerificationVerified}); err != nil {
		t.Fatal(err)
	}
	users, err := svc.Users(ctx, ListQuery{Q: "%", Verification: VerificationVerified})
	if err != nil {
		t.Fatal(err)
	}
	for _, u := range users.Items {
		if u.Verification != VerificationVerified {
			t.Fatalf("filter let through %+v", u)
		}
	}

	if err := svc.SetStaffRole(ctx, me, person, RoleModerator); err != nil {
		t.Fatal(err)
	}
	team, err := svc.Users(ctx, ListQuery{Staff: true, Q: "adm_"})
	if err != nil || team.Total < 2 {
		t.Fatalf("team = %+v, %v", team, err)
	}

	audit, err := svc.Audit(ctx, 10, 0)
	if err != nil || audit.Total < 3 {
		t.Fatalf("audit = %+v, %v", audit, err)
	}
	last := audit.Items[0]
	if last.Action != ActionSetStaffRole || last.Detail["to"] != "moderator" || last.ActorUsername != me.Username {
		t.Fatalf("latest audit = %+v", last)
	}
	_, _ = db.Exec(ctx, `DELETE FROM admin_audit WHERE actor_id = $1`, boss)
}

func adminTestBot(t *testing.T, ctx context.Context, db *pgxpool.Pool, owner uuid.UUID) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	name := uuid.NewString()[:8] + "_bot"
	if err := db.QueryRow(ctx, `INSERT INTO users (username, display_name, kind) VALUES ($1, $1, 'bot') RETURNING id`, name).Scan(&id); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `
		WITH d AS (INSERT INTO devices (user_id, name, platform, signal_identity) VALUES ($1, 'bot', 'bot', ''::bytea) RETURNING id)
		INSERT INTO bots (user_id, owner_id, device_id) SELECT $1, $2, id FROM d`, id, owner); err != nil {
		t.Fatal(err)
	}
	return id
}
