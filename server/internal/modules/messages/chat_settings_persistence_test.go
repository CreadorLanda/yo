package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/groups"
)

func assertMuteRoundTrip(t *testing.T, svc *Service, chatID, userID uuid.UUID) {
	t.Helper()
	ctx := context.Background()
	muted := true
	if _, err := svc.UpdateChatSettings(ctx, chatID, userID, ChatSettingsRequest{Muted: &muted}); err != nil {
		t.Fatalf("mute chat %s: %v", chatID, err)
	}
	loaded, err := svc.repo.ChatForUser(ctx, chatID, userID)
	if err != nil {
		t.Fatalf("reload muted chat %s: %v", chatID, err)
	}
	if loaded.MutedUntil == nil {
		t.Fatalf("chat %s lost its mute setting after reload", chatID)
	}

	unmuted := false
	if _, err := svc.UpdateChatSettings(ctx, chatID, userID, ChatSettingsRequest{Muted: &unmuted}); err != nil {
		t.Fatalf("unmute chat %s: %v", chatID, err)
	}
	loaded, err = svc.repo.ChatForUser(ctx, chatID, userID)
	if err != nil {
		t.Fatalf("reload unmuted chat %s: %v", chatID, err)
	}
	if loaded.MutedUntil != nil {
		t.Fatalf("chat %s remained muted after reload", chatID)
	}
}

func TestMuteSettingsPersistForDirectAndGroupChats(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "mute_a_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "mute_b_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "mute_c_"+uuid.NewString()[:8])

	direct, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, direct.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	assertMuteRoundTrip(t, svc, direct.ID, bob)

	group, err := groups.NewService(groups.NewRepository(pool)).Create(ctx, alice, groups.CreateGroupRequest{
		Title:     "mute settings",
		MemberIDs: []uuid.UUID{bob, carol},
	})
	if err != nil {
		t.Fatalf("Create group: %v", err)
	}
	assertMuteRoundTrip(t, svc, group.ID, bob)
}
