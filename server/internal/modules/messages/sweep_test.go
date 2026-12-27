package messages

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
)

// keptEvent is a live event with what it carried.
type keptEvent struct {
	to      []uuid.UUID
	typ     string
	payload any
}

type keepingBroadcaster struct{ events []keptEvent }

func (b *keepingBroadcaster) PublishJSON(ids []uuid.UUID, typ, _ string, p any) {
	b.events = append(b.events, keptEvent{to: append([]uuid.UUID(nil), ids...), typ: typ, payload: p})
}
func (b *keepingBroadcaster) Online(uuid.UUID) bool { return true }

func (b *keepingBroadcaster) of(typ string) []keptEvent {
	var out []keptEvent
	for _, e := range b.events {
		if e.typ == typ {
			out = append(out, e)
		}
	}
	return out
}

func keepingService(pool *pgxpool.Pool) (*Service, *keepingBroadcaster) {
	hub := &keepingBroadcaster{}
	return NewService(NewRepository(pool, ""), users.NewRepository(pool), hub, &fullPushRecorder{}), hub
}

func chatInList(t *testing.T, svc *Service, user, chat uuid.UUID) Chat {
	t.Helper()
	list, err := svc.ListChats(context.Background(), user, ListChatsOptions{})
	if err != nil {
		t.Fatalf("ListChats: %v", err)
	}
	for _, c := range list {
		if c.ID == chat {
			return c
		}
	}
	t.Fatal("chat missing from the list")
	return Chat{}
}

// The app acknowledges and fetches what the list says is new by its id.
func TestChatListNamesTheLastMessage(t *testing.T) {
	pool := testDB(t)
	svc := newTestService(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)
	send(t, svc, chat, alice, "um")
	last := send(t, svc, chat, alice, "dois")

	c := chatInList(t, svc, bob, chat)
	if c.LastMessage == nil || c.LastMessage.ID != last.ID {
		t.Fatalf("last message = %+v, want id %d", c.LastMessage, last.ID)
	}
	if c.UnreadCount != 2 {
		t.Fatalf("unread = %d, want 2", c.UnreadCount)
	}
}

// A message past its deadline is gone from the thread before it is swept, so
// the list must not keep showing it or counting it.
func TestChatListForgetsExpiredMessages(t *testing.T) {
	pool := testDB(t)
	svc := newTestService(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)
	kept := send(t, svc, chat, alice, "fica")
	gone := send(t, svc, chat, alice, "some")
	if _, err := pool.Exec(context.Background(),
		`UPDATE messages SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, gone.ID); err != nil {
		t.Fatal(err)
	}

	c := chatInList(t, svc, bob, chat)
	if c.LastMessage == nil || c.LastMessage.ID != kept.ID {
		t.Fatalf("last message = %+v, want id %d", c.LastMessage, kept.ID)
	}
	if c.UnreadCount != 1 {
		t.Fatalf("unread = %d, want 1", c.UnreadCount)
	}
	if n, err := svc.repo.UnreadCount(context.Background(), chat, bob); err != nil || n != 1 {
		t.Fatalf("UnreadCount = %d, %v; want 1", n, err)
	}
}

// The first message of a request is allowed once. Its own retry, after the
// answer was lost, is that same message and not a second one.
func TestRetryOfTheFirstRequestMessageIsNotRefused(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	req := SendMessageRequest{Content: testDirectEnvelope("olá"), ClientMsgID: "tmp_1"}
	first, err := svc.SendMessage(ctx, chat.ID, alice, req)
	if err != nil {
		t.Fatalf("first: %v", err)
	}
	again, err := svc.SendMessage(ctx, chat.ID, alice, req)
	if err != nil || again.ID != first.ID {
		t.Fatalf("retry = %d, %v; want %d", again.ID, err, first.ID)
	}
	req.ClientMsgID = "tmp_2"
	if _, err := svc.SendMessage(ctx, chat.ID, alice, req); !errors.Is(err, ErrPendingChatLimit) {
		t.Fatalf("a second message = %v, want ErrPendingChatLimit", err)
	}
}

// The app marks a chat read by its last message. The sender's ticks for the
// ones before it turn blue too, live and in the history.
func TestReadingTheLastMessageReadsTheOnesBefore(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc, hub := keepingService(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)
	one := send(t, svc, chat, alice, "um")
	two := send(t, svc, chat, alice, "dois")
	mine := send(t, svc, chat, bob, "meu")
	three := send(t, svc, chat, alice, "três")
	later := send(t, svc, chat, alice, "depois")

	hub.events = nil
	if err := svc.MarkRead(ctx, chat, bob, three.ID); err != nil {
		t.Fatal(err)
	}
	history, err := svc.ListMessages(ctx, chat, alice, 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, m := range []Message{one, two, three} {
		if got := findMessage(t, history, m.ID); got.ReadBy != 1 {
			t.Errorf("message %d read_by = %d, want 1", m.ID, got.ReadBy)
		}
	}
	for _, m := range []Message{mine, later} {
		if got := findMessage(t, history, m.ID); got.ReadBy != 0 {
			t.Errorf("message %d read_by = %d, want 0", m.ID, got.ReadBy)
		}
	}

	receipts := hub.of("receipt")
	if len(receipts) != 2 {
		t.Fatalf("receipt events = %d, want the one named and one for the rest", len(receipts))
	}
	rest := receipts[1].payload.(Receipt)
	if rest.MessageID != two.ID || len(rest.Earlier) != 1 || rest.Earlier[0].MessageID != one.ID {
		t.Fatalf("rest = %+v, want %d with %d earlier", rest, two.ID, one.ID)
	}

	// Reading it again changes nothing, so it is not announced again.
	hub.events = nil
	if err := svc.MarkRead(ctx, chat, bob, three.ID); err != nil {
		t.Fatal(err)
	}
	if got := len(hub.of("receipt")); got != 1 {
		t.Fatalf("receipt events on a repeat = %d, want 1", got)
	}
}

// With read receipts off nothing before the last message is shown as read.
func TestHiddenReadDoesNotShowTheOnesBefore(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)
	if _, err := pool.Exec(ctx, `UPDATE users SET read_receipts = false WHERE id = $1`, bob); err != nil {
		t.Fatal(err)
	}
	one := send(t, svc, chat, alice, "um")
	two := send(t, svc, chat, alice, "dois")
	if err := svc.MarkRead(ctx, chat, bob, two.ID); err != nil {
		t.Fatal(err)
	}
	history, err := svc.ListMessages(ctx, chat, alice, 50, 0)
	if err != nil {
		t.Fatal(err)
	}
	if got := findMessage(t, history, one.ID); got.ReadBy != 0 || got.DeliveredTo != 1 {
		t.Fatalf("read=%d delivered=%d, want 0/1", got.ReadBy, got.DeliveredTo)
	}
}

// An edited message is announced with its deadline, or the phone takes the
// event as a message that never disappears.
func TestEditEventKeepsTheDeadline(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc, hub := keepingService(pool)
	alice, _, chat := activeDirectChat(t, pool, svc)
	m := send(t, svc, chat, alice, "antes")
	if _, err := pool.Exec(ctx,
		`UPDATE messages SET expires_at = NOW() + INTERVAL '1 hour' WHERE id = $1`, m.ID); err != nil {
		t.Fatal(err)
	}
	hub.events = nil
	if _, err := svc.EditMessage(ctx, chat, alice, m.ID, testDirectEnvelope("depois")); err != nil {
		t.Fatal(err)
	}
	edits := hub.of("message.edited")
	if len(edits) != 1 {
		t.Fatalf("edit events = %d, want 1", len(edits))
	}
	got := edits[0].payload.(Message)
	if got.ExpiresAt == nil || time.Until(*got.ExpiresAt) <= 0 {
		t.Fatalf("expires_at = %v, want the deadline", got.ExpiresAt)
	}
}

// Deleting twice is a retry whose first answer was lost, not an error.
func TestDeletingAgainIsNotAnError(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice, bob, chat := activeDirectChat(t, pool, svc)
	m := send(t, svc, chat, alice, "ups")
	for i := range 2 {
		got, err := svc.DeleteMessage(ctx, chat, alice, m.ID)
		if err != nil || got.DeletedAt == nil || got.Content != "" {
			t.Fatalf("delete %d = %+v, %v", i+1, got, err)
		}
	}
	if _, err := svc.DeleteMessage(ctx, chat, bob, m.ID); !errors.Is(err, ErrNotSender) {
		t.Fatalf("someone else's delete = %v, want ErrNotSender", err)
	}
}
