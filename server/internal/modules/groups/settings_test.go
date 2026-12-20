package groups

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func systemNotices(t *testing.T, svc *Service, groupID uuid.UUID) []string {
	t.Helper()
	rows, err := svc.repo.db.Query(context.Background(),
		`SELECT content FROM messages WHERE chat_id = $1 AND message_type = 'system' ORDER BY id`, groupID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var c string
		if err := rows.Scan(&c); err != nil {
			t.Fatal(err)
		}
		out = append(out, c)
	}
	return out
}

func strp(s string) *string { return &s }

// #587: the group's name, photo and description are the admins' by default,
// every member's once an admin opens them, and each change leaves a notice.
func TestGroupInfoFollowsEditInfoPermissionAndLeavesNotices(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	admin := createTestUser(t, pool, "info_admin_"+uuid.NewString()[:8])
	member := createTestUser(t, pool, "info_member_"+uuid.NewString()[:8])
	g, err := svc.Create(ctx, admin, CreateGroupRequest{Title: "before", MemberIDs: []uuid.UUID{member}})
	if err != nil {
		t.Fatal(err)
	}
	if g.Permissions.EditInfo != PermissionAdmin {
		t.Fatalf("edit_info default = %q, want admin", g.Permissions.EditInfo)
	}

	// A member cannot rename while it is admins only.
	if _, err := svc.Patch(ctx, g.ID, member, PatchGroupRequest{Title: strp("hijack")}); !errors.Is(err, ErrNotAdmin) {
		t.Fatalf("member rename = %v, want ErrNotAdmin", err)
	}

	// The admin renames, describes and sets a photo: one notice for each.
	if _, err := svc.Patch(ctx, g.ID, admin, PatchGroupRequest{
		Title: strp("after"), Description: strp("about us"), AvatarURL: strp("https://example.com/a.jpg"),
	}); err != nil {
		t.Fatal(err)
	}
	// Saving the same values again says nothing new.
	if _, err := svc.Patch(ctx, g.ID, admin, PatchGroupRequest{Title: strp("after"), Description: strp("about us")}); err != nil {
		t.Fatal(err)
	}
	want := map[string]bool{
		"group:renamed:" + admin.String():             true,
		"group:description_changed:" + admin.String(): true,
		"group:photo_changed:" + admin.String():       true,
	}
	got := 0
	for _, c := range systemNotices(t, svc, g.ID) {
		if want[c] {
			got++
			delete(want, c)
		}
	}
	if len(want) != 0 || got != 3 {
		t.Fatalf("notices missing: %v", want)
	}

	// Opening it up lets a member rename, but never touch the rules.
	opened := g.Permissions
	opened.EditInfo = PermissionMember
	updated, err := svc.Patch(ctx, g.ID, admin, PatchGroupRequest{Permissions: &opened})
	if err != nil {
		t.Fatal(err)
	}
	if updated.Permissions.EditInfo != PermissionMember {
		t.Fatalf("edit_info = %q, want member", updated.Permissions.EditInfo)
	}
	if _, err := svc.Patch(ctx, g.ID, member, PatchGroupRequest{Title: strp("by member")}); err != nil {
		t.Fatalf("member rename after opening = %v", err)
	}
	limit := 50
	if _, err := svc.Patch(ctx, g.ID, member, PatchGroupRequest{HistoryLimit: &limit}); !errors.Is(err, ErrNotAdmin) {
		t.Fatalf("member history change = %v, want ErrNotAdmin", err)
	}
	if _, err := svc.Patch(ctx, g.ID, member, PatchGroupRequest{Permissions: &opened}); !errors.Is(err, ErrNotAdmin) {
		t.Fatalf("member permissions change = %v, want ErrNotAdmin", err)
	}

	// A client that does not know edit_info sends it empty: it stays as it was.
	legacy := GroupPermissions{Text: PermissionMember, Stickers: PermissionMember, Audio: PermissionMember, Media: PermissionMember, Posting: PermissionMember}
	kept, err := svc.Patch(ctx, g.ID, admin, PatchGroupRequest{Permissions: &legacy})
	if err != nil {
		t.Fatal(err)
	}
	if kept.Permissions.EditInfo != PermissionMember {
		t.Fatalf("edit_info after a legacy save = %q, want member", kept.Permissions.EditInfo)
	}

	// The photo can be removed.
	cleared, err := svc.Patch(ctx, g.ID, admin, PatchGroupRequest{AvatarURL: strp("")})
	if err != nil {
		t.Fatal(err)
	}
	if cleared.AvatarURL != "" {
		t.Fatalf("avatar after removing = %q", cleared.AvatarURL)
	}

	// Someone outside the group is not a member at all.
	stranger := createTestUser(t, pool, "info_stranger_"+uuid.NewString()[:8])
	if _, err := svc.Patch(ctx, g.ID, stranger, PatchGroupRequest{Title: strp("x")}); !errors.Is(err, ErrNotMember) {
		t.Fatalf("stranger rename = %v, want ErrNotMember", err)
	}
}

func TestRulesChanged(t *testing.T) {
	row := groupRow{HistoryEnabled: true, HistoryMode: "full", HistoryLimit: 50, TextPermission: "member",
		StickersPermission: "member", AudioPermission: "member", MediaPermission: "member",
		PostingPermission: "member", InfoPermission: "admin"}
	same := true
	if rulesChanged(row, &same, nil, nil, nil) {
		t.Fatal("history_enabled unchanged reported as a change")
	}
	if !rulesChanged(row, nil, nil, nil, &GroupPermissions{Text: PermissionAdmin}) {
		t.Fatal("text permission change not detected")
	}
	if rulesChanged(row, nil, nil, nil, &GroupPermissions{Text: PermissionMember}) {
		t.Fatal("same text permission reported as a change")
	}
}
