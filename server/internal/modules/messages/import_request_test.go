package messages

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func ask(t *testing.T, svc *Service, chatID, from uuid.UUID, content string) Message {
	t.Helper()
	m, err := svc.SendMessage(t.Context(), chatID, from, SendMessageRequest{Content: content, MessageType: MsgImportRequest})
	if err != nil {
		t.Fatalf("send the request: %v", err)
	}
	return m
}

func TestImportRequestIsAnsweredByTheOtherSide(t *testing.T) {
	pool := testDB(t)
	ctx := t.Context()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "imp_a_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "imp_b_"+uuid.NewString()[:8])
	eve := createTestUser(t, pool, "imp_e_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}

	// Nobody is asked anything before they accepted the conversation.
	_, err = svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("ask"), MessageType: MsgImportRequest})
	if !errors.Is(err, ErrImportRequestNotAllowed) {
		t.Fatalf("request in a pending chat = %v, want ErrImportRequestNotAllowed", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}

	m := ask(t, svc, chat.ID, alice, testDirectEnvelope("ask"))
	list, err := svc.ImportRequests(ctx, alice)
	if err != nil || len(list) != 1 || list[0] != (ImportRequest{ChatID: chat.ID, MessageID: m.ID}) {
		t.Fatalf("requests before an answer = %+v, %v", list, err)
	}

	if _, err := svc.AnswerImportRequest(ctx, chat.ID, alice, m.ID, true); !errors.Is(err, ErrOwnImportRequest) {
		t.Fatalf("answering my own request = %v, want ErrOwnImportRequest", err)
	}
	if _, err := svc.AnswerImportRequest(ctx, chat.ID, eve, m.ID, true); !errors.Is(err, ErrNotParticipant) && !errors.Is(err, ErrChatNotFound) {
		t.Fatalf("answer from outside the chat = %v", err)
	}
	a, err := svc.AnswerImportRequest(ctx, chat.ID, bob, m.ID, false)
	if err != nil || a.Ours != 0 || a.NotOurs != 1 || a.Mine == nil || *a.Mine {
		t.Fatalf("answer no = %+v, %v", a, err)
	}
	// A mistake can be put right: one answer per person, the last one.
	a, err = svc.AnswerImportRequest(ctx, chat.ID, bob, m.ID, true)
	if err != nil || a.Ours != 1 || a.NotOurs != 0 || a.Mine == nil || !*a.Mine {
		t.Fatalf("answer changed to yes = %+v, %v", a, err)
	}

	for who, mine := range map[uuid.UUID]bool{alice: false, bob: true} {
		page, err := svc.ListMessages(ctx, chat.ID, who, 20, 0)
		if err != nil {
			t.Fatal(err)
		}
		var got *ImportAnswers
		for _, x := range page {
			if x.ID == m.ID {
				got = x.ImportAnswers
			}
		}
		if got == nil || got.Ours != 1 || (got.Mine != nil) != mine {
			t.Fatalf("answers in the thread of %s = %+v", who, got)
		}
	}
	if list, _ := svc.ImportRequests(ctx, bob); len(list) != 0 {
		t.Fatalf("requests of who only answered = %+v", list)
	}

	// Any other message is not something to answer, and neither is a deleted request.
	text, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("hi")})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AnswerImportRequest(ctx, chat.ID, bob, text.ID, true); !errors.Is(err, ErrMessageNotFound) {
		t.Fatalf("answer to a text = %v, want ErrMessageNotFound", err)
	}
	if _, err := svc.DeleteMessage(ctx, chat.ID, alice, m.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AnswerImportRequest(ctx, chat.ID, bob, m.ID, true); !errors.Is(err, ErrMessageNotFound) {
		t.Fatalf("answer to a deleted request = %v, want ErrMessageNotFound", err)
	}
	if list, _ := svc.ImportRequests(ctx, alice); len(list) != 0 {
		t.Fatalf("requests after deleting it = %+v", list)
	}
}

func TestImportRequestFollowsTheRulesForText(t *testing.T) {
	pool := testDB(t)
	ctx := t.Context()
	svc := newTestService(pool).WithImportRequestRateLimiter(NewImportRequestRateLimiter(newMemoryCounter()))
	alice := createTestUser(t, pool, "imp_a_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "imp_b_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}
	req := SendMessageRequest{Content: testDirectEnvelope("ask"), MessageType: MsgImportRequest}

	// A chat that takes no text takes no request either.
	if _, err := svc.UpdateChatPrivacy(ctx, chat.ID, alice, ChatPrivacySettingsRequest{AllowedMessageTypes: ptr([]MessageType{MsgImage})}); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, req); !errors.Is(err, ErrMessageTypeNotAllowed) {
		t.Fatalf("request where only photos are allowed = %v, want ErrMessageTypeNotAllowed", err)
	}
	if _, err := svc.UpdateChatPrivacy(ctx, chat.ID, alice, ChatPrivacySettingsRequest{AllowedMessageTypes: ptr([]MessageType{MsgText})}); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, req); err != nil {
		t.Fatalf("request where text is allowed: %v", err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, req); !errors.Is(err, ErrImportRequestRateLimited) {
		t.Fatalf("second request at once = %v, want ErrImportRequestRateLimited", err)
	}

	// In clear, it would show the server a piece of the conversation.
	_, err = svc.SendMessage(context.Background(), chat.ID, alice, SendMessageRequest{Content: `{"kind":"import_request"}`, MessageType: MsgImportRequest})
	if !errors.Is(err, ErrUnencryptedMessage) {
		t.Fatalf("request in clear = %v, want ErrUnencryptedMessage", err)
	}
}

func TestImportAnswerText(t *testing.T) {
	for _, c := range []struct {
		ours   bool
		locale string
		want   string
	}{
		{true, "pt-AO", "Confirmou a conversa importada do WhatsApp"},
		{false, "pt", "Não reconheceu a conversa importada do WhatsApp"},
		{true, "en", "Confirmed the conversation imported from WhatsApp"},
		{false, "", "Did not recognise the conversation imported from WhatsApp"},
	} {
		if got := importAnswerText(c.ours, c.locale); got != c.want {
			t.Errorf("importAnswerText(%v, %q) = %q", c.ours, c.locale, got)
		}
	}
}
