package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// TestHistoryVisibilityIsEnforced covers a promise the schema made and nothing
// kept.
//
// `chats.history_enabled` has carried the comment "when false, new members
// only see post-join messages" since migration 0010. ListMessages never read
// it, so every new member saw the entire history regardless.
func TestHistoryVisibilityIsEnforced(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "carol_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	before, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("said before carol arrived")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	// Carol joins with history withheld — the shape AddMemberWithHistory
	// writes when the person adding chooses not to share.
	if _, err := pool.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, role, history_from)
		VALUES ($1, $2, 'member', NOW())
	`, chat.ID, carol); err != nil {
		t.Fatalf("add carol: %v", err)
	}

	after, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("said after")})
	if err != nil {
		t.Fatalf("SendMessage after: %v", err)
	}

	seen, err := svc.ListMessages(ctx, chat.ID, carol, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages(carol): %v", err)
	}
	ids := map[int64]bool{}
	for _, m := range seen {
		ids[m.ID] = true
	}
	if ids[before.ID] {
		t.Fatal("a member added without history can read what was said before they arrived")
	}
	if !ids[after.ID] {
		t.Fatal("a member cannot read what was said after they joined")
	}

	// Alice, who was there all along, still sees everything. The rule is per
	// member: hiding history from a new arrival must not hide it from the
	// people who were already reading.
	full, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages(alice): %v", err)
	}
	aliceIDs := map[int64]bool{}
	for _, m := range full {
		aliceIDs[m.ID] = true
	}
	if !aliceIDs[before.ID] || !aliceIDs[after.ID] {
		t.Fatal("an existing member lost access to history")
	}
}

// TestSharedHistoryStaysVisible: the default, and what happens when the person
// adding chooses to share.
func TestSharedHistoryStaysVisible(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	dave := createTestUser(t, pool, "dave_"+uuid.NewString()[:8])

	chat, _ := svc.CreateDirectChat(ctx, alice, bob)
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	old, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("older than dave")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	// history_from NULL — shared, which is also what an older client that
	// omits the flag produces.
	if _, err := pool.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, 'member')
	`, chat.ID, dave); err != nil {
		t.Fatalf("add dave: %v", err)
	}

	seen, err := svc.ListMessages(ctx, chat.ID, dave, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages: %v", err)
	}
	for _, m := range seen {
		if m.ID == old.ID {
			return
		}
	}
	t.Fatal("history was shared but the new member cannot see it")
}

// TestChatListHonoursHistoryStart: the thread hid what was said before a
// member arrived, but the chat list did not. Its preview showed the newest
// message regardless — for a group, an envelope the new member has no key for,
// rendered as "encrypted" — and its unread badge counted everything before
// they joined.
func TestChatListHonoursHistoryStart(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "carol_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	oldEnvelope := testDirectEnvelope("before carol")
	for i := 0; i < 3; i++ {
		if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: oldEnvelope}); err != nil {
			t.Fatalf("SendMessage: %v", err)
		}
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, role, history_from)
		VALUES ($1, $2, 'member', NOW())
	`, chat.ID, carol); err != nil {
		t.Fatalf("add carol: %v", err)
	}

	preview := func(who uuid.UUID) (*MessagePreview, int) {
		t.Helper()
		list, err := svc.ListChats(ctx, who, ListChatsOptions{})
		if err != nil {
			t.Fatalf("ListChats: %v", err)
		}
		for _, c := range list {
			if c.ID == chat.ID {
				return c.LastMessage, c.UnreadCount
			}
		}
		t.Fatalf("chat missing from %s's list", who)
		return nil, 0
	}

	// Nothing has been said since carol arrived: no preview and nothing unread.
	last, unread := preview(carol)
	if last != nil || unread != 0 {
		t.Fatalf("carol sees preview=%v unread=%d of what was said before she joined", last, unread)
	}
	if n, err := svc.repo.UnreadCount(ctx, chat.ID, carol); err != nil || n != 0 {
		t.Fatalf("UnreadCount(carol) = %d, %v; want 0", n, err)
	}

	newEnvelope := testDirectEnvelope("after carol")
	if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: newEnvelope}); err != nil {
		t.Fatalf("SendMessage after: %v", err)
	}
	last, unread = preview(carol)
	if last == nil || last.Content != newEnvelope || unread != 1 {
		t.Fatalf("carol after one new message: preview=%v unread=%d, want the new one and 1", last, unread)
	}

	// Bob was there all along and keeps the whole count.
	if _, unread := preview(bob); unread != 4 {
		t.Fatalf("bob unread = %d, want 4", unread)
	}
}
