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

// In a group the answer belongs to the admins, whoever they are at the time.
func TestImportRequestInAGroupIsForItsAdmins(t *testing.T) {
	pool := testDB(t)
	ctx := t.Context()
	svc := newTestService(pool)
	admin := createTestUser(t, pool, "imp_a_"+uuid.NewString()[:8])
	member := createTestUser(t, pool, "imp_m_"+uuid.NewString()[:8])
	other := createTestUser(t, pool, "imp_o_"+uuid.NewString()[:8])
	moderator := createTestUser(t, pool, "imp_s_"+uuid.NewString()[:8])
	var group uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, title, created_by) VALUES ('group', 'g', $1) RETURNING id`, admin).Scan(&group); err != nil {
		t.Fatal(err)
	}
	for u, role := range map[uuid.UUID]string{admin: "admin", member: "member", other: "member", moderator: "moderator"} {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id, role) VALUES ($1, $2, $3)`, group, u, role); err != nil {
			t.Fatal(err)
		}
	}
	m := ask(t, svc, group, member, testGroupEnvelope(member.String(), 1, 0))

	for name, u := range map[string]uuid.UUID{"member": other, "moderator": moderator} {
		if _, err := svc.AnswerImportRequest(ctx, group, u, m.ID, true); !errors.Is(err, ErrImportAnswerAdminsOnly) {
			t.Fatalf("answer of a %s = %v, want ErrImportAnswerAdminsOnly", name, err)
		}
	}
	if list, err := svc.ImportRequests(ctx, member); err != nil || len(list) != 1 || list[0].Ours != 0 || list[0].NotOurs != 0 {
		t.Fatalf("after answers that do not count = %+v, %v", list, err)
	}
	if a, err := svc.AnswerImportRequest(ctx, group, admin, m.ID, true); err != nil || a.Ours != 1 {
		t.Fatalf("answer of the admin = %+v, %v", a, err)
	}

	// Made an admin since: may answer too, and what the first one said stands.
	if _, err := pool.Exec(ctx, `UPDATE chat_participants SET role = 'admin' WHERE chat_id = $1 AND user_id = $2`, group, other); err != nil {
		t.Fatal(err)
	}
	if a, err := svc.AnswerImportRequest(ctx, group, other, m.ID, false); err != nil || a.Ours != 1 || a.NotOurs != 1 {
		t.Fatalf("answer of a new admin = %+v, %v", a, err)
	}
	if _, err := svc.AnswerImportRequest(ctx, group, member, m.ID, true); !errors.Is(err, ErrOwnImportRequest) {
		t.Fatalf("answering my own request = %v, want ErrOwnImportRequest", err)
	}
}

func TestImportAnswerText(t *testing.T) {
	for _, c := range []struct {
		ours, group bool
		locale      string
		want        string
	}{
		{true, false, "pt-AO", "Confirmou a conversa importada do WhatsApp"},
		{false, false, "pt", "Não reconheceu a conversa importada do WhatsApp"},
		{true, false, "en", "Confirmed the conversation imported from WhatsApp"},
		{false, false, "", "Did not recognise the conversation imported from WhatsApp"},
		{true, true, "pt", "Autorizou a importação da conversa do WhatsApp"},
		{false, true, "pt-PT", "Não autorizou a importação da conversa do WhatsApp"},
		{true, true, "en", "Authorised the import of the WhatsApp conversation"},
		{false, true, "", "Did not authorise the import of the WhatsApp conversation"},
	} {
		if got := importAnswerText(c.ours, c.group, c.locale); got != c.want {
			t.Errorf("importAnswerText(%v, %v, %q) = %q", c.ours, c.group, c.locale, got)
		}
	}
}
