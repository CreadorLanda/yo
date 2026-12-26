package admin

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

type recorded struct{ items []activityfeed.Item }

func (r *recorded) Record(_ context.Context, items ...activityfeed.Item) {
	r.items = append(r.items, items...)
}

func TestDecideBotRequest(t *testing.T) {
	ctx := context.Background()
	id, owner := uuid.New(), uuid.New()
	yes := DecideRequest{Approve: true, Checklist: BotChecklist}
	with := func(r DecideRequest, v Verification) DecideRequest { r.Verification = v; return r }
	cases := []struct {
		name    string
		role    Role
		current Verification
		status  string
		own     bool
		req     DecideRequest
		want    error
		badge   Verification
	}{
		{"a moderator only reads", RoleModerator, VerificationNone, "pending", false, yes, ErrForbidden, ""},
		{"approved", RoleAdmin, VerificationNone, "pending", false, yes, nil, VerificationVerified},
		{"approved as a brand", RoleAdmin, VerificationNone, "pending", false, with(yes, VerificationBrand), nil, VerificationBrand},
		{"keeps the badge it has", RoleAdmin, VerificationOfficial, "pending", false, yes, nil, VerificationOfficial},
		{"an admin cannot make it official", RoleAdmin, VerificationNone, "pending", false, with(yes, VerificationOfficial), ErrForbidden, ""},
		{"an owner can", RoleOwner, VerificationNone, "pending", false, with(yes, VerificationOfficial), nil, VerificationOfficial},
		{"approved without a badge makes no sense", RoleOwner, VerificationNone, "pending", false, with(yes, VerificationNone), ErrInvalidVerification, ""},
		{"a missing check", RoleAdmin, VerificationNone, "pending", false, DecideRequest{Approve: true, Checklist: BotChecklist[1:]}, ErrChecklistIncomplete, ""},
		{"refused without saying why", RoleAdmin, VerificationNone, "pending", false, DecideRequest{Reason: "  "}, ErrReasonRequired, ""},
		{"refused", RoleAdmin, VerificationNone, "pending", false, DecideRequest{Reason: "No policy"}, nil, VerificationNone},
		{"already decided", RoleAdmin, VerificationNone, "approved", false, yes, ErrNotOpen, ""},
		{"an admin's own bot", RoleAdmin, VerificationNone, "pending", true, yes, ErrForbidden, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			f, tell := newFake(), &recorded{}
			actor := Me{ID: uuid.New(), Username: "ana", Role: c.role}
			target := RequestTarget{BotID: uuid.New(), OwnerID: owner, Username: "x_bot", Current: c.current, Status: c.status}
			if c.own {
				target.OwnerID = actor.ID
			}
			f.requests = map[uuid.UUID]RequestTarget{id: target}
			err := NewService(f).WithActivity(tell).DecideBotRequest(ctx, actor, id, c.req)
			if !errors.Is(err, c.want) {
				t.Fatalf("err = %v, want %v", err, c.want)
			}
			if c.want != nil {
				if len(f.decisions)+len(f.applied)+len(tell.items) != 0 {
					t.Fatal("a refused decision left something behind")
				}
				return
			}
			if f.decisions[0].Verification != c.badge || f.applied[0].ActorUsername != "ana" {
				t.Fatalf("applied %+v by %+v", f.decisions[0], f.applied[0])
			}
			kind := activityfeed.BotRejected
			if c.req.Approve {
				kind = activityfeed.BotVerified
			}
			if it := tell.items[0]; it.Kind != kind || it.UserID != owner || it.ActorID != nil || it.Detail != target.BotID.String() {
				t.Fatalf("told the owner %+v", it)
			}
		})
	}
}

func TestBotDecisionAgainstPostgres(t *testing.T) {
	db, ctx := adminTestDB(t)
	repo := NewRepository(db)
	svc := NewService(repo)
	admin := "admin"
	boss := Me{ID: adminTestUser(t, ctx, db, &admin), Username: "boss", Role: RoleAdmin}
	owner := adminTestUser(t, ctx, db, nil)
	bot := adminTestBot(t, ctx, db, owner)
	ask := func() (id uuid.UUID) {
		t.Helper()
		if err := db.QueryRow(ctx, `
			INSERT INTO bot_verification_requests (bot_id, category, developer_name, contact_email, privacy_url, requested_scopes)
			VALUES ($1, 'fun', 'Kanda', 'a@b.co', 'https://kanda.ao/p', '{messages.send}') RETURNING id`, bot).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	read := func() (v, category, dev string) {
		t.Helper()
		if err := db.QueryRow(ctx, `SELECT verification, category, developer_name FROM bots WHERE user_id = $1`, bot).Scan(&v, &category, &dev); err != nil {
			t.Fatal(err)
		}
		return
	}

	first := ask()
	page, err := svc.BotRequests(ctx, "", 100, 0)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, q := range page.Items {
		found = found || q.ID == first && q.BotID == bot && q.ContactEmail == "a@b.co"
	}
	if !found {
		t.Fatalf("the request is not in the queue: %+v", page)
	}
	if err := svc.DecideBotRequest(ctx, boss, first, DecideRequest{Reason: "No policy"}); err != nil {
		t.Fatal(err)
	}
	if v, c, d := read(); v != "none" || c != "" || d != "" {
		t.Fatalf("a refusal changed the bot: %s %s %s", v, c, d)
	}

	second := ask()
	if err := svc.DecideBotRequest(ctx, boss, second, DecideRequest{Approve: true, Checklist: BotChecklist}); err != nil {
		t.Fatal(err)
	}
	if v, c, d := read(); v != "verified" || c != "fun" || d != "Kanda" {
		t.Fatalf("approved bot = %s %s %s", v, c, d)
	}
	// The second of two reviewers, past the first check at the same moment.
	if err := repo.ApplyBotDecision(ctx, bot, Decision{RequestID: second}, AuditRecord{ActorID: boss.ID}); !errors.Is(err, ErrNotOpen) {
		t.Fatalf("decided twice: %v", err)
	}

	// Asking again to change the page keeps a paid badge's end date.
	if _, err := db.Exec(ctx, `UPDATE bots SET verification_expires_at = NOW() + INTERVAL '30 days' WHERE user_id = $1`, bot); err != nil {
		t.Fatal(err)
	}
	if err := svc.DecideBotRequest(ctx, boss, ask(), DecideRequest{Approve: true, Checklist: BotChecklist}); err != nil {
		t.Fatal(err)
	}
	var kept bool
	var audits int
	if err := db.QueryRow(ctx, `SELECT verification_expires_at IS NOT NULL,
		(SELECT COUNT(*) FROM admin_audit WHERE target_id = $1 AND actor_username = 'boss') FROM bots WHERE user_id = $1`, bot).Scan(&kept, &audits); err != nil {
		t.Fatal(err)
	}
	if !kept || audits != 3 {
		t.Fatalf("end date kept = %v, audit rows = %d, want 3", kept, audits)
	}
}
