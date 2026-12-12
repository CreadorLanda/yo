package groups

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestInviteCodesAreRandomAndURLSafe(t *testing.T) {
	seen := map[string]bool{}
	for i := 0; i < 200; i++ {
		code, err := newInviteCode()
		if err != nil {
			t.Fatal(err)
		}
		if len(code) != 16 {
			t.Fatalf("code %q has %d characters, want 16", code, len(code))
		}
		for _, r := range code {
			if !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '-' || r == '_') {
				t.Fatalf("code %q is not URL-safe", code)
			}
		}
		if seen[code] {
			t.Fatalf("code %q repeated", code)
		}
		seen[code] = true
	}
}

// The whole life of a link (#565): only admins make one, joining is as a
// member who reads from now on, and expired, revoked or orphaned links and
// banned people get nowhere.
func TestInviteLinkLifecycle(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))

	alice := createTestUser(t, pool, "inv_a_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "inv_b_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "inv_c_"+uuid.NewString()[:8])
	dave := createTestUser(t, pool, "inv_d_"+uuid.NewString()[:8])
	erin := createTestUser(t, pool, "inv_e_"+uuid.NewString()[:8])
	g, err := svc.Create(ctx, alice, CreateGroupRequest{Title: "invites", MemberIDs: []uuid.UUID{bob}})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}

	if _, err := svc.CreateInvite(ctx, g.ID, bob, 3600); !errors.Is(err, ErrNotAdmin) {
		t.Fatalf("member made a link: %v", err)
	}
	if _, err := svc.CreateInvite(ctx, g.ID, alice, 42); !errors.Is(err, ErrInvalidInviteTTL) {
		t.Fatalf("odd expiry accepted: %v", err)
	}
	inv, err := svc.CreateInvite(ctx, g.ID, alice, 3600)
	if err != nil || inv.ExpiresAt == nil {
		t.Fatalf("CreateInvite: %v %+v", err, inv)
	}

	p, err := svc.PreviewInvite(ctx, inv.Code, carol)
	if err != nil || p.GroupID != g.ID || p.Title != "invites" || p.MemberCount != 2 || p.IsMember {
		t.Fatalf("preview: %v %+v", err, p)
	}
	res, err := svc.JoinByInvite(ctx, inv.Code, carol)
	if err != nil || !res.Joined || res.GroupID != g.ID {
		t.Fatalf("join: %v %+v", err, res)
	}
	var role string
	var fromNow bool
	if err := pool.QueryRow(ctx, `SELECT role, history_from IS NOT NULL FROM chat_participants WHERE chat_id = $1 AND user_id = $2`,
		g.ID, carol).Scan(&role, &fromNow); err != nil || role != "member" || !fromNow {
		t.Fatalf("carol joined as %q, history_from set=%v, err=%v", role, fromNow, err)
	}
	if res, err := svc.JoinByInvite(ctx, inv.Code, carol); err != nil || res.Joined {
		t.Fatalf("second join: %v %+v", err, res)
	}
	if list, err := svc.Invites(ctx, g.ID, alice); err != nil || len(list) != 1 || list[0].Uses != 1 {
		t.Fatalf("invites: %v %+v", err, list)
	}

	// Banned stays out.
	if err := svc.Ban(ctx, g.ID, alice, dave, ""); err != nil {
		t.Fatalf("Ban: %v", err)
	}
	if _, err := svc.JoinByInvite(ctx, inv.Code, dave); !errors.Is(err, ErrMemberBanned) {
		t.Fatalf("banned joined: %v", err)
	}

	// Revoked.
	if err := svc.RevokeInvite(ctx, g.ID, alice, inv.Code); err != nil {
		t.Fatalf("Revoke: %v", err)
	}
	if _, err := svc.JoinByInvite(ctx, inv.Code, erin); !errors.Is(err, ErrInviteNotFound) {
		t.Fatalf("revoked link worked: %v", err)
	}

	// Expired.
	old, _ := svc.CreateInvite(ctx, g.ID, alice, 0)
	if _, err := pool.Exec(ctx, `UPDATE group_invites SET expires_at = NOW() - INTERVAL '1 second' WHERE code = $1`, old.Code); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.PreviewInvite(ctx, old.Code, erin); !errors.Is(err, ErrInviteNotFound) {
		t.Fatalf("expired preview: %v", err)
	}

	// The maker is no longer an admin: the link dies with the role.
	bobs, _ := svc.CreateInvite(ctx, g.ID, alice, 0)
	if _, err := svc.SetRole(ctx, g.ID, alice, bob, RoleAdmin); err != nil {
		t.Fatalf("promote bob: %v", err)
	}
	if _, err := svc.SetRole(ctx, g.ID, bob, alice, RoleMember); err != nil {
		t.Fatalf("demote alice: %v", err)
	}
	if _, err := svc.JoinByInvite(ctx, bobs.Code, erin); !errors.Is(err, ErrInviteNotFound) {
		t.Fatalf("link of a demoted admin worked: %v", err)
	}
}
