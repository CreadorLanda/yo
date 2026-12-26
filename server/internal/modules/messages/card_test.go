package messages

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestAMessageGetsItsCardOnce(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "card_a_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "card_b_"+uuid.NewString()[:8])
	eve := createTestUser(t, pool, "card_e_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}
	send := func(kind MessageType) Message {
		t.Helper()
		m, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("words"), MessageType: kind})
		if err != nil {
			t.Fatal(err)
		}
		return m
	}

	msg := send(MsgText)
	withCard := testDirectEnvelope("words and card")
	if _, err := svc.AddCard(ctx, chat.ID, bob, msg.ID, withCard); !errors.Is(err, ErrNotSender) {
		t.Fatalf("the other person added a card: %v", err)
	}
	if _, err := svc.AddCard(ctx, chat.ID, eve, msg.ID, withCard); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("a stranger added a card: %v", err)
	}
	if _, err := svc.AddCard(ctx, chat.ID, alice, msg.ID, "plain words"); err == nil {
		t.Fatal("a card that is not sealed was taken")
	}

	news := &recordingBroadcaster{}
	svc.hub = news
	got, err := svc.AddCard(ctx, chat.ID, alice, msg.ID, withCard)
	if err != nil {
		t.Fatal(err)
	}
	if got.CardAt == nil || got.EditedAt != nil || got.Content != withCard {
		t.Fatalf("card_at %v, edited_at %v, content changed %v; want a card and no edit", got.CardAt, got.EditedAt, got.Content == withCard)
	}
	if len(news.events) != 1 || news.events[0].typ != "message.edited" {
		t.Fatalf("events = %v, want one message.edited", news.events)
	}
	if _, err := svc.AddCard(ctx, chat.ID, alice, msg.ID, withCard); !errors.Is(err, ErrCardNotTaken) {
		t.Fatalf("a second card: %v", err)
	}
	// Whoever opens the chat later is told too.
	list, err := svc.ListMessages(ctx, chat.ID, bob, 10, 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) == 0 || list[0].ID != msg.ID || list[0].CardAt == nil || list[0].Content != withCard {
		t.Fatalf("history does not say the card came: %+v", list)
	}

	edited := send(MsgText)
	if _, err := svc.EditMessage(ctx, chat.ID, alice, edited.ID, testDirectEnvelope("other words")); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AddCard(ctx, chat.ID, alice, edited.ID, withCard); !errors.Is(err, ErrCardNotTaken) {
		t.Fatalf("a card over an edit: %v", err)
	}

	poll := send(MsgPoll)
	if _, err := svc.AddCard(ctx, chat.ID, alice, poll.ID, withCard); !errors.Is(err, ErrCardNotTaken) {
		t.Fatalf("a card on a poll: %v", err)
	}

	old := send(MsgText)
	if _, err := pool.Exec(ctx, `UPDATE messages SET created_at = NOW() - INTERVAL '25 hours' WHERE id = $1`, old.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AddCard(ctx, chat.ID, alice, old.ID, withCard); !errors.Is(err, ErrCardNotTaken) {
		t.Fatalf("a card a day later: %v", err)
	}

	gone := send(MsgText)
	if _, err := svc.DeleteMessage(ctx, chat.ID, alice, gone.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AddCard(ctx, chat.ID, alice, gone.ID, withCard); !errors.Is(err, ErrMessageNotFound) {
		t.Fatalf("a card on a deleted message: %v", err)
	}
}
