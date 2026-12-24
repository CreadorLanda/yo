package messages

import (
	"context"
	"errors"
	"fmt"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// twoPeople opens an accepted chat with n messages from the first person.
func twoPeople(t *testing.T, pool *pgxpool.Pool, svc *Service, n int) (alice, bob, chatID uuid.UUID, ids []int64) {
	t.Helper()
	ctx := context.Background()
	alice = createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob = createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < n; i++ {
		m, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope(fmt.Sprintf("m%d", i))})
		if err != nil {
			t.Fatal(err)
		}
		ids = append(ids, m.ID)
	}
	return alice, bob, chat.ID, ids
}

func pageIDs(t *testing.T, svc *Service, chatID, userID uuid.UUID) []int64 {
	t.Helper()
	page, err := svc.ListMessages(context.Background(), chatID, userID, 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	out := make([]int64, 0, len(page))
	for _, m := range page {
		out = append(out, m.ID)
	}
	return out
}

// Clearing a chat hides what was in it from that person only, in the thread as
// well as in the list.
func TestClearedChatStaysClearedInTheThread(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice, bob, chatID, ids := twoPeople(t, pool, svc, 3)

	if err := svc.ClearChatHistory(ctx, chatID, bob); err != nil {
		t.Fatal(err)
	}
	if got := pageIDs(t, svc, chatID, bob); len(got) != 0 {
		t.Fatalf("a cleared chat came back: %v", got)
	}
	if older, err := svc.ListMessages(ctx, chatID, bob, 50, ids[2]+1); err != nil || len(older) != 0 {
		t.Fatalf("scrolling back brought it back: %v %v", older, err)
	}
	if after, err := svc.ListMessagesAfter(ctx, chatID, bob, 50, ids[0]); err != nil || len(after) != 0 {
		t.Fatalf("catching up brought it back: %v %v", after, err)
	}
	if got := pageIDs(t, svc, chatID, alice); len(got) != 3 {
		t.Fatalf("the other person lost messages: %v", got)
	}
	m, err := svc.SendMessage(ctx, chatID, alice, SendMessageRequest{Content: testDirectEnvelope("new")})
	if err != nil {
		t.Fatal(err)
	}
	if got := pageIDs(t, svc, chatID, bob); len(got) != 1 || got[0] != m.ID {
		t.Fatalf("a new message must show: %v", got)
	}
}

// "Delete for me" takes the message from one person and nobody else, whoever
// wrote it, and it does not come back.
func TestHideMessagesIsForOnePerson(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	hub := &recordingBroadcaster{}
	svc.hub = hub
	alice, bob, chatID, ids := twoPeople(t, pool, svc, 3)
	hub.events = nil

	// Bob hides the newest, which Alice wrote; Alice hides her own first one.
	if err := svc.HideMessages(ctx, chatID, bob, []int64{ids[2]}); err != nil {
		t.Fatal(err)
	}
	if err := svc.HideMessages(ctx, chatID, bob, []int64{ids[2]}); err != nil {
		t.Fatalf("twice must be the same as once: %v", err)
	}
	if err := svc.HideMessages(ctx, chatID, alice, []int64{ids[0]}); err != nil {
		t.Fatal(err)
	}

	if got := pageIDs(t, svc, chatID, bob); fmt.Sprint(got) != fmt.Sprint([]int64{ids[1], ids[0]}) {
		t.Fatalf("bob sees %v", got)
	}
	if got := pageIDs(t, svc, chatID, alice); fmt.Sprint(got) != fmt.Sprint([]int64{ids[2], ids[1]}) {
		t.Fatalf("alice sees %v", got)
	}
	if after, err := svc.ListMessagesAfter(ctx, chatID, bob, 50, ids[1]); err != nil || len(after) != 0 {
		t.Fatalf("catching up brought it back: %v %v", after, err)
	}
	if older, err := svc.ListMessages(ctx, chatID, alice, 50, ids[1]); err != nil || len(older) != 0 {
		t.Fatalf("scrolling back brought it back: %v %v", older, err)
	}

	// Nobody was told a message was deleted, and only the person who hid it
	// was told anything.
	for _, e := range hub.events {
		if e.typ != "message.hidden" || len(e.recipients) != 1 {
			t.Fatalf("unexpected event %q to %v", e.typ, e.recipients)
		}
	}
	if len(hub.events) != 3 || hub.events[0].recipients[0] != bob || hub.events[2].recipients[0] != alice {
		t.Fatalf("events: %+v", hub.events)
	}

	// The chat list: two unread for Bob, not three.
	chat, err := svc.repo.ChatForUser(ctx, chatID, bob)
	if err != nil {
		t.Fatal(err)
	}
	if chat.UnreadCount != 2 {
		t.Fatalf("unread = %d, want 2", chat.UnreadCount)
	}
	if n, err := svc.repo.UnreadCount(ctx, chatID, bob); err != nil || n != 2 {
		t.Fatalf("UnreadCount = %d %v, want 2", n, err)
	}
}

func TestHideMessagesRefusesOtherChats(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice, _, chatID, ids := twoPeople(t, pool, svc, 1)
	eve, _, otherChat, others := twoPeople(t, pool, svc, 1)

	if err := svc.HideMessages(ctx, chatID, eve, ids); err == nil {
		t.Fatal("a stranger must not reach the chat")
	}
	// A message of another chat, named through one's own.
	if err := svc.HideMessages(ctx, chatID, alice, others); !errors.Is(err, ErrMessageNotFound) {
		t.Fatalf("got %v, want ErrMessageNotFound", err)
	}
	if got := pageIDs(t, svc, otherChat, eve); len(got) != 1 {
		t.Fatalf("the other chat changed: %v", got)
	}
}
