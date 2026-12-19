package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// #626: the chat list and a message's sender photo follow the same rule as the
// profile and the file: an active chat makes a contact, a block undoes it.
func TestChatListAndMessagesFollowThePhotoRule(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)

	const photo = "/api/media/00000000-0000-0000-0000-000000000001/file"
	if _, err := pool.Exec(ctx, `UPDATE users SET avatar_uri = $2, photo_visibility = 'contacts' WHERE id = $1`, bob, photo); err != nil {
		t.Fatal(err)
	}
	msg := send(t, svc, chat, bob, "oi")

	peerPhoto := func() string {
		chats, err := svc.ListChats(ctx, alice, ListChatsOptions{})
		if err != nil {
			t.Fatal(err)
		}
		for _, c := range chats {
			if c.ID == chat && c.AvatarURL != nil {
				return *c.AvatarURL
			}
		}
		return ""
	}
	senderPhoto := func() string {
		msgs, err := svc.ListMessages(ctx, chat, alice, 20, 0)
		if err != nil {
			t.Fatal(err)
		}
		return findMessage(t, msgs, msg.ID).SenderAvatar
	}

	if got := peerPhoto(); got != photo {
		t.Fatalf("chat list photo for a contact = %q, want %q", got, photo)
	}
	if got := senderPhoto(); got != photo {
		t.Fatalf("message sender photo for a contact = %q, want %q", got, photo)
	}

	// A block either way ends it, on every screen at once.
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, bob, alice); err != nil {
		t.Fatal(err)
	}
	if got := peerPhoto(); got != "" {
		t.Fatalf("chat list photo after being blocked = %q, want none", got)
	}
	if got := senderPhoto(); got != "" {
		t.Fatalf("message sender photo after being blocked = %q, want none", got)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2`, bob, alice); err != nil {
		t.Fatal(err)
	}

	// And 'nobody' hides it even from a contact.
	if _, err := pool.Exec(ctx, `UPDATE users SET photo_visibility = 'nobody' WHERE id = $1`, bob); err != nil {
		t.Fatal(err)
	}
	if got := peerPhoto(); got != "" {
		t.Fatalf("chat list photo with 'nobody' = %q, want none", got)
	}

	// The live event goes to everyone in the chat, so it carries only a photo
	// anyone may see.
	if _, err := pool.Exec(ctx, `UPDATE users SET photo_visibility = 'contacts' WHERE id = $1`, bob); err != nil {
		t.Fatal(err)
	}
	live, err := svc.repo.GetMessage(ctx, chat, msg.ID)
	if err != nil {
		t.Fatal(err)
	}
	if live.SenderAvatar != "" {
		t.Fatalf("live event photo for a contacts-only sender = %q, want none", live.SenderAvatar)
	}
	_ = uuid.Nil
}
