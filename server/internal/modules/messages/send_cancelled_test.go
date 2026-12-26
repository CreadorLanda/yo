package messages

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
)

// droppingBroadcaster cancels the sender's request while the message is being
// announced, as a phone losing its network does.
type droppingBroadcaster struct {
	recordingBroadcaster
	drop context.CancelFunc
}

func (b *droppingBroadcaster) PublishJSON(ids []uuid.UUID, typ, chat string, p any) {
	b.recordingBroadcaster.PublishJSON(ids, typ, chat, p)
	if b.drop != nil && typ == "message.new" {
		b.drop()
	}
}

// A stored message is announced and pushed even if the sender is gone by then.
func TestSendMessageAnnouncesAfterTheSenderDisconnects(t *testing.T) {
	pool := testDB(t)
	hub := &droppingBroadcaster{}
	push := &fullPushRecorder{}
	svc := NewService(NewRepository(pool, ""), users.NewRepository(pool), hub, push)
	alice, bob, chat := activeDirectChat(t, pool, svc)

	push.sent = nil
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	hub.drop = cancel
	if _, err := svc.SendMessage(ctx, chat, alice, SendMessageRequest{Content: testDirectEnvelope("oi")}); err != nil {
		t.Fatalf("send: %v", err)
	}
	if ctx.Err() == nil {
		t.Fatal("the request was not cancelled, so this proves nothing")
	}
	if len(push.sent) != 1 || push.sent[0].to != bob {
		t.Fatalf("pushes = %+v, want exactly one to bob", push.sent)
	}
}
