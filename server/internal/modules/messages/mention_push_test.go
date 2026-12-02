package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
)

type sentPush struct {
	to          uuid.UUID
	title, body string
	data        map[string]string
}

type fullPushRecorder struct{ sent []sentPush }

func (p *fullPushRecorder) NotifyUser(_ context.Context, id uuid.UUID, _, title, body string, data map[string]string) error {
	p.sent = append(p.sent, sentPush{to: id, title: title, body: body, data: data})
	return nil
}

// TestMutedChatStillGetsASilentPush: a mention must reach someone who muted
// the chat (#385), but the server cannot read who is mentioned. So the muted
// recipient gets the ciphertext as a data-only push, marked muted and with
// nothing to display, and the device decides.
func TestMutedChatStillGetsASilentPush(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	push := &fullPushRecorder{}
	svc := NewService(NewRepository(pool, ""), users.NewRepository(pool), &recordingBroadcaster{}, push)
	alice, bob, chat := activeDirectChat(t, pool, svc)

	muted := true
	if _, err := svc.UpdateChatSettings(ctx, chat, bob, ChatSettingsRequest{Muted: &muted}); err != nil {
		t.Fatalf("mute: %v", err)
	}
	push.sent = nil
	msg := send(t, svc, chat, alice, "@bob olá")

	if len(push.sent) != 1 || push.sent[0].to != bob {
		t.Fatalf("pushes = %+v, want exactly one to bob", push.sent)
	}
	got := push.sent[0]
	if got.title != "" || got.body != "" {
		t.Fatalf("muted push shows title %q body %q, want a silent data-only push", got.title, got.body)
	}
	if got.data["muted"] != "1" || got.data["content"] == "" || got.data["encrypted"] != "1" {
		t.Fatalf("muted push data = %v, want muted=1 with the ciphertext", got.data)
	}
	if got.data["created_at"] == "" || got.data["message_id"] == "" {
		t.Fatalf("muted push data = %v, want message_id and created_at", got.data)
	}
	_ = msg

	// Unmuted, the push is the normal one.
	unmuted := false
	if _, err := svc.UpdateChatSettings(ctx, chat, bob, ChatSettingsRequest{Muted: &unmuted}); err != nil {
		t.Fatalf("unmute: %v", err)
	}
	push.sent = nil
	send(t, svc, chat, alice, "outra")
	if len(push.sent) != 1 || push.sent[0].data["muted"] != "" || push.sent[0].title == "" {
		t.Fatalf("unmuted push = %+v, want a normal push with a title and no muted flag", push.sent)
	}
}
