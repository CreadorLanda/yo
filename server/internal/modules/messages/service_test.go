package messages

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/blocks"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/groups"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

// testDB connects to a Postgres instance that already has the schema
// migrated (`make docker-up-local && make migrate-up`). Skips instead of
// failing when no test database is configured, so `go test ./...` stays
// DB-free in environments without Docker/Postgres.
func testDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

// createTestUser inserts a minimal user row directly. The auth module's
// OTP/registration flow isn't relevant to the chat-status logic under test.
func createTestUser(t *testing.T, pool *pgxpool.Pool, username string) uuid.UUID {
	t.Helper()
	ctx := context.Background()
	var id uuid.UUID
	err := pool.QueryRow(ctx, `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1)
		RETURNING id
	`, username).Scan(&id)
	if err != nil {
		t.Fatalf("create test user %q: %v", username, err)
	}
	t.Cleanup(func() {
		pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id)
	})
	return id
}

func newTestService(pool *pgxpool.Pool) *Service {
	usersRepo := users.NewRepository(pool)
	return NewService(NewRepository(pool, ""), usersRepo, nil, nil).
		WithBlocks(blocks.NewRepo(pool))
}

type recordedEvent struct {
	recipients []uuid.UUID
	typ        string
	payload    any
}

type recordingBroadcaster struct {
	events []recordedEvent
}

func (b *recordingBroadcaster) PublishJSON(userIDs []uuid.UUID, typ, _ string, payload any) {
	b.events = append(b.events, recordedEvent{recipients: append([]uuid.UUID(nil), userIDs...), typ: typ, payload: payload})
}

func (b *recordingBroadcaster) Online(uuid.UUID) bool { return true }

// TestDirectChatFriendRequestFlow exercises the whole pending → accept
// lifecycle: a fresh direct chat is a "friend request" that caps the
// requester at one message until the recipient accepts, after which the
// conversation must be unlimited in both directions.
func TestDirectChatFriendRequestFlow(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if chat.Status != ChatStatusPending {
		t.Fatalf("status = %q, want %q", chat.Status, ChatStatusPending)
	}

	if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("hi")}); err != nil {
		t.Fatalf("first message while pending: %v", err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("hi again")}); !errors.Is(err, ErrPendingChatLimit) {
		t.Fatalf("expected pending_chat_limit on second message, got %v", err)
	}

	// Creator cannot accept their own request.
	if _, err := svc.AcceptChat(ctx, chat.ID, alice); !errors.Is(err, ErrCannotAcceptOwn) {
		t.Fatalf("expected cannot_accept_own, got %v", err)
	}

	accepted, err := svc.AcceptChat(ctx, chat.ID, bob)
	if err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	if accepted.Status != ChatStatusActive {
		t.Fatalf("status after accept = %q, want %q", accepted.Status, ChatStatusActive)
	}

	// Regression guard: before the fix, the 1-message cap applied forever,
	// not just while pending — active chats must allow unlimited messages.
	for i := 0; i < 3; i++ {
		if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("after accept")}); err != nil {
			t.Fatalf("message %d from alice after accept: %v", i, err)
		}
	}
	if _, err := svc.SendMessage(ctx, chat.ID, bob, SendMessageRequest{Content: testDirectEnvelope("reply")}); err != nil {
		t.Fatalf("bob's reply after accept: %v", err)
	}
}

func TestSelfChatIsActiveIdempotentAndUnlimited(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "self_"+uuid.NewString()[:8])

	const callers = 8
	ids := make(chan uuid.UUID, callers)
	errs := make(chan error, callers)
	var wg sync.WaitGroup
	for i := 0; i < callers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			chat, err := svc.CreateSelfChat(ctx, alice)
			if err != nil {
				errs <- err
				return
			}
			ids <- chat.ID
			if !chat.IsSelf || chat.Status != ChatStatusActive {
				errs <- fmt.Errorf("self chat = %+v, want self active", chat)
				return
			}
			if chat.PeerUserID == nil || *chat.PeerUserID != alice {
				errs <- fmt.Errorf("peer id = %v, want %s", chat.PeerUserID, alice)
			}
		}()
	}
	wg.Wait()
	close(ids)
	close(errs)
	for err := range errs {
		t.Fatal(err)
	}

	var first uuid.UUID
	for id := range ids {
		if first == uuid.Nil {
			first = id
		} else if id != first {
			t.Fatalf("concurrent self-chat creation returned %s and %s", first, id)
		}
	}
	legacyPath, err := svc.CreateDirectChat(ctx, alice, alice)
	if err != nil {
		t.Fatalf("CreateDirectChat(self): %v", err)
	}
	if legacyPath.ID != first || !legacyPath.IsSelf {
		t.Fatalf("CreateDirectChat(self) = %+v, want %s", legacyPath, first)
	}

	for i := 0; i < 3; i++ {
		if _, err := svc.SendMessage(ctx, first, alice,
			SendMessageRequest{Content: testDirectEnvelope("saved")}); err != nil {
			t.Fatalf("self message %d: %v", i, err)
		}
	}

	chats, err := svc.ListChats(ctx, alice, ListChatsOptions{})
	if err != nil {
		t.Fatalf("list self chat: %v", err)
	}
	var selfCount int
	for _, chat := range chats {
		if chat.IsSelf {
			selfCount++
		}
	}
	if selfCount != 1 {
		t.Fatalf("self chat count = %d, want 1", selfCount)
	}
	if _, err := svc.ReportChat(ctx, first, alice, ReportInput{Reason: "spam"}); !errors.Is(err, ErrInvalidReport) {
		t.Fatalf("ReportChat(self): %v, want invalid_report", err)
	}
}

func TestSelfChatReusesLegacyDirectChatAndReopensIt(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "legacy_self_"+uuid.NewString()[:8])

	legacyID, err := svc.repo.CreateChat(ctx, ChatDirect, alice, []uuid.UUID{alice}, ChatStatusPending)
	if err != nil {
		t.Fatalf("create legacy self chat: %v", err)
	}
	if _, err := pool.Exec(ctx, `UPDATE chat_participants SET archived_at = now() WHERE chat_id = $1`, legacyID); err != nil {
		t.Fatalf("archive legacy self chat: %v", err)
	}

	chat, err := svc.CreateSelfChat(ctx, alice)
	if err != nil {
		t.Fatalf("reopen legacy self chat: %v", err)
	}
	if chat.ID != legacyID || !chat.IsSelf || chat.Status != ChatStatusActive {
		t.Fatalf("reopened chat = %+v, want legacy active self chat", chat)
	}
	if chat.ArchivedAt != nil {
		t.Fatalf("reopened self chat remains archived at %v", chat.ArchivedAt)
	}
}

// TestBlockedChatRejectsMessages guards against the opposite regression:
// a blocked person must be rejected outright, not just capped at one message.
//
// The block is directional now and lives on the person, so the test blocks a
// person rather than setting a status on the conversation.
func TestBlockedChatRejectsMessages(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if err := blocks.NewRepo(pool).Block(ctx, bob, alice); err != nil {
		t.Fatalf("Block: %v", err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("hello?")}); !errors.Is(err, ErrChatBlocked) {
		t.Fatalf("expected chat_blocked, got %v", err)
	}
}

// TestNonParticipantCannotAccessChat ensures accept/block/list/send
// reject callers who are not members (IDOR guard).
func TestNonParticipantCannotAccessChat(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	eve := createTestUser(t, pool, "eve_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}

	if _, err := svc.AcceptChat(ctx, chat.ID, eve); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("AcceptChat by non-participant: got %v", err)
	}
	if _, err := svc.SendMessage(ctx, chat.ID, eve, SendMessageRequest{Content: "nope"}); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("SendMessage by non-participant: got %v", err)
	}
	if _, err := svc.ListMessages(ctx, chat.ID, eve, 10, 0); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("ListMessages by non-participant: got %v", err)
	}
}

// TestListMessagesCarriesReceiptCountsAndUnreadState locks in the tick state
// the sender sees after reopening a chat and the reader's unread cursor.
//
// The Message struct always had DeliveredTo/ReadBy fields, but no query ever
// populated them: they were serialized as zero on every history load, so a
// reloaded thread showed a single tick even for messages the peer had read.
// Only the live WebSocket receipt event moved the ticks, and that is gone the
// moment the screen unmounts.
func TestListMessagesCarriesReceiptCountsAndUnreadState(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("read this")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	untouched, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("ignore this")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	// The read cursor belongs to the viewer, so the receiver sees both
	// messages as unread before opening the conversation.
	bobHistory, err := svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages for receiver: %v", err)
	}
	if !findMessage(t, bobHistory, sent.ID).IsUnread || !findMessage(t, bobHistory, untouched.ID).IsUnread {
		t.Fatal("new incoming messages must be marked unread for the receiver")
	}

	find := func(msgs []Message, id int64) Message {
		t.Helper()
		for _, m := range msgs {
			if m.ID == id {
				return m
			}
		}
		t.Fatalf("message %d missing from history", id)
		return Message{}
	}

	// Nothing acknowledged yet: both must read as merely sent.
	msgs, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages: %v", err)
	}
	if m := find(msgs, sent.ID); m.DeliveredTo != 0 || m.ReadBy != 0 {
		t.Fatalf("before any receipt: delivered=%d read=%d, want 0/0", m.DeliveredTo, m.ReadBy)
	}

	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptDelivered,
	}); err != nil {
		t.Fatalf("SetReceipts delivered: %v", err)
	}

	msgs, err = svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages after delivered: %v", err)
	}
	if m := find(msgs, sent.ID); m.DeliveredTo != 1 || m.ReadBy != 0 {
		t.Fatalf("after delivered: delivered=%d read=%d, want 1/0", m.DeliveredTo, m.ReadBy)
	}

	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts read: %v", err)
	}
	bobHistory, err = svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages after partial receiver read: %v", err)
	}
	if findMessage(t, bobHistory, sent.ID).IsUnread || !findMessage(t, bobHistory, untouched.ID).IsUnread {
		t.Fatal("the read cursor must leave only later incoming messages unread")
	}

	msgs, err = svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages after read: %v", err)
	}
	// DeliveredTo must still count the row now that it says 'read'. The
	// receipt is upserted in place, so a query that only matched the literal
	// 'delivered' status would drop this back to zero and flicker the ticks.
	if m := find(msgs, sent.ID); m.DeliveredTo != 1 || m.ReadBy != 1 {
		t.Fatalf("after read: delivered=%d read=%d, want 1/1", m.DeliveredTo, m.ReadBy)
	}
	// The untouched message must not inherit its neighbour's receipts.
	if m := find(msgs, untouched.ID); m.DeliveredTo != 0 || m.ReadBy != 0 {
		t.Fatalf("untouched message: delivered=%d read=%d, want 0/0", m.DeliveredTo, m.ReadBy)
	}

	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{untouched.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts read remaining message: %v", err)
	}
	bobHistory, err = svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages after receiver read: %v", err)
	}
	if findMessage(t, bobHistory, sent.ID).IsUnread || findMessage(t, bobHistory, untouched.ID).IsUnread {
		t.Fatal("messages at or before the receiver's read cursor must not be unread")
	}
}

func findMessage(t *testing.T, messages []Message, id int64) Message {
	t.Helper()
	for _, message := range messages {
		if message.ID == id {
			return message
		}
	}
	t.Fatalf("message %d missing from history", id)
	return Message{}
}

func TestMessageStarsArePerParticipant(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	eve := createTestUser(t, pool, "eve_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	message, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("save this")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	if err := svc.SetMessageStar(ctx, chat.ID, bob, message.ID, true); err != nil {
		t.Fatalf("star message: %v", err)
	}
	if err := svc.SetMessageStar(ctx, chat.ID, bob, message.ID, true); err != nil {
		t.Fatalf("star message idempotently: %v", err)
	}

	bobMessages, err := svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages for starred user: %v", err)
	}
	aliceMessages, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages for other participant: %v", err)
	}
	if !findMessage(t, bobMessages, message.ID).IsStarred {
		t.Fatal("star must appear in the caller's history")
	}
	if findMessage(t, aliceMessages, message.ID).IsStarred {
		t.Fatal("star must not appear in another participant's history")
	}

	if err := svc.SetMessageStar(ctx, chat.ID, bob, message.ID, false); err != nil {
		t.Fatalf("unstar message: %v", err)
	}
	bobMessages, err = svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages after unstar: %v", err)
	}
	if findMessage(t, bobMessages, message.ID).IsStarred {
		t.Fatal("removed star must not appear in history")
	}
	if err := svc.SetMessageStar(ctx, chat.ID, bob, message.ID+100, true); !errors.Is(err, ErrMessageNotFound) {
		t.Fatalf("star missing message: got %v, want ErrMessageNotFound", err)
	}
	if err := svc.SetMessageStar(ctx, chat.ID, eve, message.ID, true); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("star message as non-participant: got %v, want ErrNotParticipant", err)
	}
}

// TestVoteOnAnotherUsersPoll is the case that used to be impossible.
//
// Voting was implemented as an edit of the message carrying the poll, and
// editing is restricted to its author — so every vote on someone else's poll
// came back 403. Votes now live in their own table, which also keeps the
// message body opaque to the server.
func TestVoteOnAnotherUsersPoll(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	game, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content:     testDirectEnvelope(`{"kind":"game","game":"truth-or-dare"}`),
		MessageType: MsgGame,
	})
	if err != nil || game.MessageType != MsgGame {
		t.Fatalf("SendMessage(game): message=%+v err=%v", game, err)
	}

	// Alice posts the poll; the body stays opaque to the server.
	poll, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content:     testDirectEnvelope(`{"kind":"poll","question":"?","options":[{"id":"o0"},{"id":"o1"}]}`),
		MessageType: MsgPoll,
	})
	if err != nil {
		t.Fatalf("SendMessage(poll): %v", err)
	}

	// The regression: editing someone else's message must still be refused.
	if _, err := svc.EditMessage(ctx, chat.ID, bob, poll.ID, "hijacked"); !errors.Is(err, ErrNotSender) {
		t.Fatalf("non-owner edit error = %v, want %v", err, ErrNotSender)
	}

	// But voting must succeed.
	hub := &recordingBroadcaster{}
	svc.hub = hub
	tally, err := svc.VotePoll(ctx, chat.ID, bob, poll.ID, []string{"o1"})
	if err != nil {
		t.Fatalf("bob voting on alice's poll: %v", err)
	}
	// Both hear the counts at once, and neither what bob chose (#814).
	if len(hub.events) != 1 || hub.events[0].typ != "poll.voted" || len(hub.events[0].recipients) != 2 {
		t.Fatalf("a vote was told as %+v", hub.events)
	}
	if said, _ := json.Marshal(hub.events[0].payload); string(said) != fmt.Sprintf(`{"counts":{"o1":1},"message_id":%d}`, poll.ID) {
		t.Fatalf("a vote says %s", said)
	}
	if tally.Counts["o1"] != 1 || len(tally.Mine) != 1 || tally.Mine[0] != "o1" {
		t.Fatalf("after bob votes: counts=%v mine=%v", tally.Counts, tally.Mine)
	}

	// Alice votes for the same option; the tally is shared, hers is separate.
	tally, err = svc.VotePoll(ctx, chat.ID, alice, poll.ID, []string{"o1"})
	if err != nil {
		t.Fatalf("alice voting: %v", err)
	}
	if tally.Counts["o1"] != 2 {
		t.Fatalf("both voted o1: counts=%v, want 2", tally.Counts)
	}

	// Changing a single-choice vote must replace, not accumulate.
	tally, err = svc.VotePoll(ctx, chat.ID, bob, poll.ID, []string{"o0"})
	if err != nil {
		t.Fatalf("bob changing vote: %v", err)
	}
	if tally.Counts["o0"] != 1 || tally.Counts["o1"] != 1 {
		t.Fatalf("after bob switches: counts=%v, want o0=1 o1=1", tally.Counts)
	}

	// Withdrawing leaves nothing behind.
	if _, err := svc.VotePoll(ctx, chat.ID, bob, poll.ID, nil); err != nil {
		t.Fatalf("bob withdrawing: %v", err)
	}

	// A history load must carry the tally: nothing in the body holds it.
	msgs, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages: %v", err)
	}
	var seen *Message
	for i := range msgs {
		if msgs[i].ID == poll.ID {
			seen = &msgs[i]
		}
	}
	if seen == nil {
		t.Fatal("poll missing from history")
	}
	if seen.PollVotes == nil {
		t.Fatal("poll came back with no tally — a reload would show zero votes")
	}
	if seen.PollVotes.Counts["o1"] != 1 || seen.PollVotes.Counts["o0"] != 0 {
		t.Fatalf("tally on reload: %v, want o1=1 and no o0", seen.PollVotes.Counts)
	}
	if len(seen.PollVotes.Mine) != 1 || seen.PollVotes.Mine[0] != "o1" {
		t.Fatalf("alice's own selection on reload: %v", seen.PollVotes.Mine)
	}

	// Non-participants cannot vote.
	eve := createTestUser(t, pool, "eve_"+uuid.NewString()[:8])
	if _, err := svc.VotePoll(ctx, chat.ID, eve, poll.ID, []string{"o0"}); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("outsider voting: got %v, want ErrNotParticipant", err)
	}
}

// TestForwardCountCannotBeLaundered is the rule that makes the label mean
// something.
//
// "Forwarded many times" is a warning, and a warning a sender can switch off
// by claiming a lower number is not a warning. The server always stores one
// more than the count it was handed.
func TestForwardCountCannotBeLaundered(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	count := func(id int64) int {
		t.Helper()
		msgs, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
		if err != nil {
			t.Fatalf("ListMessages: %v", err)
		}
		for _, m := range msgs {
			if m.ID == id {
				return m.ForwardCount
			}
		}
		t.Fatalf("message %d not found", id)
		return -1
	}

	// Written here, not forwarded.
	fresh, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("original")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	if got := count(fresh.ID); got != 0 {
		t.Fatalf("a new message reported %d hops, want 0", got)
	}

	// Forwarding something that had already made one hop makes two.
	one := 1
	fwd, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content: testDirectEnvelope("passed along"), ForwardCount: &one,
	})
	if err != nil {
		t.Fatalf("SendMessage(forward): %v", err)
	}
	if got := count(fwd.ID); got != 2 {
		t.Fatalf("forwarding a 1-hop message gave %d, want 2", got)
	}

	// Zero means "the thing I am forwarding had made no hops" — a channel
	// post, say — so the result is one, not zero. Omitting the field is how
	// a message says it was written here.
	zero := 0
	firstHop, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content: testDirectEnvelope("from a channel"), ForwardCount: &zero,
	})
	if err != nil {
		t.Fatalf("SendMessage(zero): %v", err)
	}
	if got := count(firstHop.ID); got != 1 {
		t.Fatalf("forwarding a 0-hop source gave %d, want 1", got)
	}

	// A high count survives and keeps climbing — this is what drives the
	// "forwarded many times" label.
	many := 6
	heavy, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content: testDirectEnvelope("chain letter"), ForwardCount: &many,
	})
	if err != nil {
		t.Fatalf("SendMessage(many): %v", err)
	}
	if got := count(heavy.ID); got != 7 {
		t.Fatalf("forwarding a 6-hop message gave %d, want 7", got)
	}
}

// TestAdvancedPrivacyPersistsAndEnforces covers the policy boundary rather
// than the settings screen. A client may hide a button, but the server must
// still reject a disallowed type and an explicit forward from a protected
// source chat.
func TestAdvancedPrivacyPersistsAndEnforces(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "carol_"+uuid.NewString()[:8])

	source, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat(source): %v", err)
	}
	if _, err := svc.AcceptChat(ctx, source.ID, bob); err != nil {
		t.Fatalf("AcceptChat(source): %v", err)
	}
	destination, err := svc.CreateDirectChat(ctx, alice, carol)
	if err != nil {
		t.Fatalf("CreateDirectChat(destination): %v", err)
	}
	if _, err := svc.AcceptChat(ctx, destination.ID, carol); err != nil {
		t.Fatalf("AcceptChat(destination): %v", err)
	}

	textOnly := []MessageType{MsgText}
	updated, err := svc.UpdateChatPrivacy(ctx, source.ID, alice, ChatPrivacySettingsRequest{
		ForwardingDisabled:  ptr(true),
		AllowedMessageTypes: &textOnly,
	})
	if err != nil {
		t.Fatalf("UpdateChatPrivacy: %v", err)
	}
	if !updated.Privacy.ForwardingDisabled || len(updated.Privacy.AllowedMessageTypes) != 1 ||
		updated.Privacy.AllowedMessageTypes[0] != MsgText {
		t.Fatalf("privacy after update: %+v", updated.Privacy)
	}

	if _, err := svc.UpdateChatPrivacy(ctx, source.ID, bob, ChatPrivacySettingsRequest{ForwardingDisabled: ptr(false)}); !errors.Is(err, ErrPrivacyAdmin) {
		t.Fatalf("non-owner privacy update: %v, want ErrPrivacyAdmin", err)
	}

	if _, err := svc.SendMessage(ctx, source.ID, alice, SendMessageRequest{
		Content: testDirectEnvelope("image"), MessageType: MsgImage,
	}); !errors.Is(err, ErrMessageTypeNotAllowed) {
		t.Fatalf("disallowed image: %v, want ErrMessageTypeNotAllowed", err)
	}

	original, err := svc.SendMessage(ctx, source.ID, alice, SendMessageRequest{Content: testDirectEnvelope("text")})
	if err != nil {
		t.Fatalf("allowed text: %v", err)
	}
	if _, err := svc.SendMessage(ctx, destination.ID, alice, SendMessageRequest{
		Content:         testDirectEnvelope("forward"),
		SourceChatID:    &source.ID,
		SourceMessageID: &original.ID,
	}); !errors.Is(err, ErrForwardingDisabled) {
		t.Fatalf("protected forward: %v, want ErrForwardingDisabled", err)
	}

	if _, err := svc.UpdateChatPrivacy(ctx, source.ID, alice, ChatPrivacySettingsRequest{ForwardingDisabled: ptr(false)}); err != nil {
		t.Fatalf("enable forwarding: %v", err)
	}
	forwarded, err := svc.SendMessage(ctx, destination.ID, alice, SendMessageRequest{
		Content:         testDirectEnvelope("forward"),
		SourceChatID:    &source.ID,
		SourceMessageID: &original.ID,
	})
	if err != nil {
		t.Fatalf("allowed forward: %v", err)
	}
	if forwarded.SourceChatID == nil || *forwarded.SourceChatID != source.ID ||
		forwarded.SourceMessageID == nil || *forwarded.SourceMessageID != original.ID {
		t.Fatalf("forward origin was not retained: %+v", forwarded)
	}

	groupID, _, err := groups.NewRepository(pool).Create(ctx, alice, "privacy group", "", "", []uuid.UUID{bob, carol})
	if err != nil {
		t.Fatalf("create privacy group: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM chats WHERE id = $1`, groupID)
	})

	admins := PermissionAdmins
	groupPolicy, err := svc.UpdateChatPrivacy(ctx, groupID, alice, ChatPrivacySettingsRequest{
		WhoCanMessage: &admins,
		WhoCanCall:    &admins,
	})
	if err != nil {
		t.Fatalf("set group admin-only policy: %v", err)
	}
	if groupPolicy.Privacy.WhoCanMessage != PermissionAdmins || groupPolicy.Privacy.WhoCanCall != PermissionAdmins {
		t.Fatalf("group policy after update: %+v", groupPolicy.Privacy)
	}

	if allowed, err := svc.repo.CanSendMessage(ctx, groupID, bob); err != nil || allowed {
		t.Fatalf("member message permission = %v, err=%v; want false", allowed, err)
	}
	if allowed, err := svc.repo.CanCall(ctx, groupID, bob); err != nil || allowed {
		t.Fatalf("member call permission = %v, err=%v; want false", allowed, err)
	}
	if _, err := svc.SendMessage(ctx, groupID, bob, SendMessageRequest{
		Content: testGroupEnvelope(bob.String(), 0, 0),
	}); !errors.Is(err, ErrMessagingRestricted) {
		t.Fatalf("restricted group message: %v, want ErrMessagingRestricted", err)
	}
	if allowed, err := svc.repo.CanSendMessage(ctx, groupID, alice); err != nil || !allowed {
		t.Fatalf("admin message permission = %v, err=%v; want true", allowed, err)
	}
}

func ptr[T any](v T) *T { return &v }

func TestGroupMessageRejectsEpochRotatedAfterAuthorization(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "alice_epoch_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_epoch_"+uuid.NewString()[:8])
	groupID, _, err := groups.NewRepository(pool).Create(ctx, alice, "epoch", "", "", []uuid.UUID{bob})
	if err != nil {
		t.Fatalf("create group: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM chats WHERE id = $1`, groupID) })
	if _, err := pool.Exec(ctx, `UPDATE chats SET key_epoch = key_epoch + 1 WHERE id = $1`, groupID); err != nil {
		t.Fatalf("rotate epoch: %v", err)
	}
	_, err = svc.SendMessage(ctx, groupID, alice, SendMessageRequest{
		Content: testGroupEnvelope(alice.String(), 1, 0),
	})
	if !errors.Is(err, ErrStaleGroupEpoch) {
		t.Fatalf("stale group message = %v, want ErrStaleGroupEpoch", err)
	}
}

// TestReadReceiptsAreReciprocal is the rule that makes the setting honest:
// turning yours off also stops you seeing anyone else's.
//
// A switch that only hides your own is a way to take without giving, and
// people would rightly stop trusting the tick.
func TestReadReceiptsAreReciprocal(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	usersRepo := users.NewRepository(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("olá")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	readBy := func(viewer uuid.UUID) int {
		t.Helper()
		msgs, err := svc.ListMessages(ctx, chat.ID, viewer, 50, 0)
		if err != nil {
			t.Fatalf("ListMessages: %v", err)
		}
		for _, m := range msgs {
			if m.ID == sent.ID {
				return m.ReadBy
			}
		}
		t.Fatal("message missing")
		return -1
	}

	// With receipts on, a read is recorded and Alice sees it.
	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts: %v", err)
	}
	if got := readBy(alice); got != 1 {
		t.Fatalf("read not recorded: %d", got)
	}

	// Alice turns hers off. She stops seeing Bob's.
	off := false
	if _, err := usersRepo.Patch(ctx, alice, users.PatchRequest{ReadReceipts: &off}); err != nil {
		t.Fatalf("patch alice: %v", err)
	}
	if got := readBy(alice); got != 0 {
		t.Fatalf("alice still sees read receipts with hers off: %d", got)
	}
	// Bob, who kept his on, is unaffected.
	if got := readBy(bob); got != 1 {
		t.Fatalf("bob lost sight of a receipt he did not opt out of: %d", got)
	}

	// And Alice's own reads stop being recorded as reads.
	fromBob, err := svc.SendMessage(ctx, chat.ID, bob, SendMessageRequest{Content: testDirectEnvelope("e tu")})
	if err != nil {
		t.Fatalf("SendMessage(bob): %v", err)
	}
	if err := svc.SetReceipts(ctx, chat.ID, alice, ReceiptRequest{
		MessageIDs: []int64{fromBob.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts(alice): %v", err)
	}
	msgs, _ := svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	for _, m := range msgs {
		if m.ID == fromBob.ID {
			if m.ReadBy != 0 {
				t.Fatalf("alice sent a read receipt with hers off: %d", m.ReadBy)
			}
			// Delivered still counts — knowing it arrived is not the same
			// as knowing it was read, and only the second is opted out of.
			if m.DeliveredTo != 1 {
				t.Fatalf("delivery was suppressed too: %d", m.DeliveredTo)
			}
		}
	}
}

// TestDisappearingStartsOnRead is the decision this feature turns on.
//
// A timer that starts at send can expire a message before it was ever seen,
// which is not privacy — it is loss. Starting at read makes the window mean
// the same thing for both people.
func TestDisappearingStartsOnRead(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	// Only the offered durations are accepted — a wrong value here destroys
	// messages sooner than agreed, so it is refused rather than clamped.
	if err := svc.SetDisappearing(ctx, chat.ID, alice, 12345); !errors.Is(err, ErrInvalidTTL) {
		t.Fatalf("odd duration: got %v, want ErrInvalidTTL", err)
	}
	if err := svc.SetDisappearing(ctx, chat.ID, alice, 3600); err != nil {
		t.Fatalf("SetDisappearing: %v", err)
	}

	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("efémera")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	expiry := func() *time.Time {
		t.Helper()
		msgs, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
		if err != nil {
			t.Fatalf("ListMessages: %v", err)
		}
		for _, m := range msgs {
			if m.ID == sent.ID {
				return m.ExpiresAt
			}
		}
		t.Fatal("message missing")
		return nil
	}

	// Sending does not start the clock.
	if got := expiry(); got != nil {
		t.Fatalf("clock started at send: %v", got)
	}

	// Delivered is not read, and does not start it either.
	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptDelivered,
	}); err != nil {
		t.Fatalf("SetReceipts(delivered): %v", err)
	}
	if got := expiry(); got != nil {
		t.Fatalf("delivery started the clock: %v", got)
	}

	// Reading does.
	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts(read): %v", err)
	}
	first := expiry()
	if first == nil {
		t.Fatal("reading did not start the clock")
	}
	if d := time.Until(*first); d < 55*time.Minute || d > 61*time.Minute {
		t.Fatalf("deadline is %v away, want about an hour", d)
	}

	// A second read must not push the deadline out — otherwise the last
	// person to open a group chat decides how long everyone keeps it.
	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("second read: %v", err)
	}
	if second := expiry(); second == nil || !second.Equal(*first) {
		t.Fatalf("deadline moved: %v then %v", first, second)
	}
}

// TestReadingStartsEveryEarlierClock: marking a chat read by its last
// message starts the clock for every timed message before it, and only for
// messages written while the timer was on.
//
// The app marks a chat read by one id. The clock used to start for that id
// alone, so every other message in a disappearing chat stayed forever.
func TestReadingStartsEveryEarlierClock(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, _ := svc.CreateDirectChat(ctx, alice, bob)
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	send := func(from uuid.UUID, body string) int64 {
		t.Helper()
		m, err := svc.SendMessage(ctx, chat.ID, from, SendMessageRequest{Content: testDirectEnvelope(body)})
		if err != nil {
			t.Fatalf("SendMessage: %v", err)
		}
		return m.ID
	}

	before := send(alice, "antes")
	if err := svc.SetDisappearing(ctx, chat.ID, alice, 3600); err != nil {
		t.Fatalf("SetDisappearing: %v", err)
	}
	a1 := send(alice, "um")
	a2 := send(alice, "dois")
	b1 := send(bob, "resposta")

	deadlines := func() map[int64]*time.Time {
		t.Helper()
		msgs, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
		if err != nil {
			t.Fatalf("ListMessages: %v", err)
		}
		out := map[int64]*time.Time{}
		for _, m := range msgs {
			out[m.ID] = m.ExpiresAt
		}
		return out
	}

	// Bob reads up to Alice's last message, naming only that one.
	if err := svc.MarkRead(ctx, chat.ID, bob, a2); err != nil {
		t.Fatalf("MarkRead: %v", err)
	}
	d := deadlines()
	if d[a1] == nil || d[a2] == nil {
		t.Fatalf("earlier messages got no deadline: a1=%v a2=%v", d[a1], d[a2])
	}
	if d[before] != nil {
		t.Fatal("a message written before the timer was turned on got a deadline")
	}
	if d[b1] != nil {
		t.Fatal("the reader's own message started its clock on its own read")
	}
	for id, at := range d {
		if id != a1 && id != a2 && id != b1 && id != before && at != nil {
			t.Fatalf("the timer notice %d got a deadline", id)
		}
	}

	// Bob's reply starts when Alice reads it.
	if err := svc.MarkRead(ctx, chat.ID, alice, b1); err != nil {
		t.Fatalf("MarkRead: %v", err)
	}
	if deadlines()[b1] == nil {
		t.Fatal("the reply got no deadline once read")
	}
}

// TestHiddenReadStillStartsClock: with read receipts off a read is shown as
// delivered, but it is still a read, and the message still goes.
func TestHiddenReadStillStartsClock(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	if _, err := pool.Exec(ctx, `UPDATE users SET read_receipts = false WHERE id = $1`, bob); err != nil {
		t.Fatalf("receipts off: %v", err)
	}
	chat, _ := svc.CreateDirectChat(ctx, alice, bob)
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	if err := svc.SetDisappearing(ctx, chat.ID, alice, 3600); err != nil {
		t.Fatalf("SetDisappearing: %v", err)
	}
	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("segredo")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	if err := svc.MarkRead(ctx, chat.ID, bob, sent.ID); err != nil {
		t.Fatalf("MarkRead: %v", err)
	}
	var at *time.Time
	if err := pool.QueryRow(ctx, `SELECT expires_at FROM messages WHERE id = $1`, sent.ID).Scan(&at); err != nil {
		t.Fatalf("read deadline: %v", err)
	}
	if at == nil {
		t.Fatal("a read with receipts off never started the clock")
	}
}

// TestExpiredMessagesAreHiddenThenSwept: a past deadline stops being served
// immediately, and the row goes on the next sweep.
func TestExpiredMessagesAreHiddenThenSwept(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, _ := svc.CreateDirectChat(ctx, alice, bob)
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("ida")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	keep, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("fica")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	// Backdate one deadline rather than wait an hour.
	if _, err := pool.Exec(ctx,
		`UPDATE messages SET expires_at = NOW() - interval '1 minute' WHERE id = $1`,
		sent.ID); err != nil {
		t.Fatalf("backdate: %v", err)
	}

	msgs, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages: %v", err)
	}
	for _, m := range msgs {
		if m.ID == sent.ID {
			t.Fatal("an expired message was served before the sweep ran")
		}
	}

	n, err := svc.SweepExpired(ctx)
	if err != nil {
		t.Fatalf("SweepExpired: %v", err)
	}
	if n < 1 {
		t.Fatalf("sweep removed %d rows", n)
	}

	// The message without a deadline is untouched.
	msgs, _ = svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	var found bool
	for _, m := range msgs {
		if m.ID == keep.ID {
			found = true
		}
	}
	if !found {
		t.Fatal("the sweep took a message that had no deadline")
	}
}

// TestDisappearingAnnouncesItself: changing the timer writes a notice into
// the conversation.
//
// The other person did not ask for the change and it governs everything they
// write afterwards — they find out in the thread or they do not find out.
func TestDisappearingAnnouncesItself(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, _ := svc.CreateDirectChat(ctx, alice, bob)
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	notices := func() []Message {
		t.Helper()
		msgs, err := svc.ListMessages(ctx, chat.ID, bob, 50, 0)
		if err != nil {
			t.Fatalf("ListMessages: %v", err)
		}
		var out []Message
		for _, m := range msgs {
			if m.MessageType == MsgSystem {
				out = append(out, m)
			}
		}
		return out
	}

	if err := svc.SetDisappearing(ctx, chat.ID, alice, 3600); err != nil {
		t.Fatalf("SetDisappearing: %v", err)
	}
	got := notices()
	if len(got) != 1 {
		t.Fatalf("expected one notice, got %d", len(got))
	}
	// Machine-readable, so the client renders it in the reader's language
	// and names the actor from their own contacts.
	want := "disappearing:3600:" + alice.String()
	if got[0].Content != want {
		t.Fatalf("notice body = %q, want %q", got[0].Content, want)
	}
	if got[0].SenderID == nil || *got[0].SenderID != alice {
		t.Fatalf("notice attributed to %v, want %s", got[0].SenderID, alice)
	}

	// Setting the same value again is not an event, and must not fill the
	// thread with announcements of nothing happening.
	if err := svc.SetDisappearing(ctx, chat.ID, alice, 3600); err != nil {
		t.Fatalf("re-set: %v", err)
	}
	if n := len(notices()); n != 1 {
		t.Fatalf("a no-op change was announced: %d notices", n)
	}

	// The other side may turn off what the first turned on, and that is
	// announced too.
	if err := svc.SetDisappearing(ctx, chat.ID, bob, 0); err != nil {
		t.Fatalf("bob turning it off: %v", err)
	}
	got = notices()
	if len(got) != 2 {
		t.Fatalf("expected two notices, got %d", len(got))
	}
	// Checked by content rather than position: the list is newest-first, and
	// an index assumption here would only be testing the ordering.
	var foundOff bool
	for _, m := range got {
		if m.Content == "disappearing:0:"+bob.String() {
			foundOff = true
		}
	}
	if !foundOff {
		t.Fatalf("no notice for turning it off: %+v", got)
	}

	// And it only governs this conversation.
	other, _ := svc.CreateDirectChat(ctx, alice, createTestUser(t, pool, "carol_"+uuid.NewString()[:8]))
	sec, err := svc.repo.DisappearSeconds(ctx, other.ID)
	if err != nil {
		t.Fatalf("DisappearSeconds: %v", err)
	}
	if sec != 0 {
		t.Fatalf("another chat inherited the timer: %d", sec)
	}
}

// TestLimitedViewSurvivesReload is the whole point of a view-once message:
// that it is spent for good.
//
// It was not. The limit went into the database on send and no read path ever
// reported it — ListMessages did not select view_limit, so every history load
// rebuilt the message as unopened, and the client had nothing to render a
// spent one from. Opening it burned a view server-side that nobody could see.
func TestLimitedViewSurvivesReload(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	once := 1
	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{
		Content: testDirectEnvelope("for your eyes only"), ViewLimit: &once,
	})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	// What SendMessage returns is what the live event carries. Without the
	// limit there, a view-once message arriving with the chat open showed as
	// an ordinary photo that could be looked at as often as you liked.
	if sent.ViewLimit == nil || *sent.ViewLimit != 1 {
		t.Fatalf("live message view_limit: %v, want 1", sent.ViewLimit)
	}

	find := func(msgs []Message, id int64) Message {
		t.Helper()
		for _, m := range msgs {
			if m.ID == id {
				return m
			}
		}
		t.Fatalf("message %d missing from history", id)
		return Message{}
	}

	// Listing must describe the limit without spending it: a thread that
	// burns a view for every scroll past is a thread nobody can reread.
	msgs, err := svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages: %v", err)
	}
	m := find(msgs, sent.ID)
	if m.ViewLimit == nil || *m.ViewLimit != 1 {
		t.Fatalf("view_limit before opening: %v, want 1", m.ViewLimit)
	}
	if m.ViewsLeft == nil || *m.ViewsLeft != 1 {
		t.Fatalf("views_left before opening: %v, want 1", m.ViewsLeft)
	}

	if _, _, err := svc.OpenLimitedMessage(ctx, chat.ID, sent.ID, bob); err != nil {
		t.Fatalf("OpenLimitedMessage: %v", err)
	}

	// Reload: the state has to come back from the server, not from whatever
	// the client happened to remember.
	msgs, err = svc.ListMessages(ctx, chat.ID, bob, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages after open: %v", err)
	}
	if m := find(msgs, sent.ID); m.ViewsLeft == nil || *m.ViewsLeft != 0 {
		t.Fatalf("views_left after opening: %v, want 0", m.ViewsLeft)
	}

	if _, _, err := svc.OpenLimitedMessage(ctx, chat.ID, sent.ID, bob); !errors.Is(err, ErrViewsExhausted) {
		t.Fatalf("second open: got %v, want ErrViewsExhausted", err)
	}

	// Alice never opened it, so her own copy is untouched. Views are per
	// person: the sender's screen must not go blank because the recipient
	// looked.
	msgs, err = svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages as sender: %v", err)
	}
	if m := find(msgs, sent.ID); m.ViewsLeft == nil || *m.ViewsLeft != 1 {
		t.Fatalf("sender's views_left: %v, want 1", m.ViewsLeft)
	}
}

// TestReactionsSurviveReload is why reactions appeared to "not work".
//
// They were stored correctly and broadcast correctly, but no read path ever
// returned them: the client's map started empty on every chat open and only
// the live websocket event refilled it. React, leave, come back — gone.
func TestReactionsSurviveReload(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("olá")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	if _, err := svc.React(ctx, chat.ID, bob, sent.ID, "❤️", false); err != nil {
		t.Fatalf("AddReaction: %v", err)
	}

	// The reload. This is the path that was silent.
	msgs, err := svc.ListMessages(ctx, chat.ID, alice, 50, 0)
	if err != nil {
		t.Fatalf("ListMessages: %v", err)
	}
	var found *Message
	for i := range msgs {
		if msgs[i].ID == sent.ID {
			found = &msgs[i]
		}
	}
	if found == nil {
		t.Fatal("message missing from history")
	}
	if len(found.Reactions) != 1 {
		t.Fatalf("history returned %d reactions, want 1 — reopening the chat loses them",
			len(found.Reactions))
	}
	if found.Reactions[0].Emoji != "❤️" {
		t.Fatalf("emoji = %q, want ❤️", found.Reactions[0].Emoji)
	}
	if found.Reactions[0].UserID != bob {
		t.Fatalf("reaction attributed to %s, want bob", found.Reactions[0].UserID)
	}
}

func TestMessageReactionsCapAndRemoval(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}
	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("reactions")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}
	for _, emoji := range []string{"🔥", "👍🏽"} {
		if _, err := svc.React(ctx, chat.ID, bob, sent.ID, emoji, false); err != nil {
			t.Fatalf("React(%s): %v", emoji, err)
		}
	}
	if _, err := svc.React(ctx, chat.ID, bob, sent.ID, "🎉", false); !errors.Is(err, ErrTooManyReactions) {
		t.Fatalf("third reaction: got %v, want ErrTooManyReactions", err)
	}
	if _, err := svc.React(ctx, chat.ID, bob, sent.ID, "🔥", true); err != nil {
		t.Fatalf("RemoveReaction: %v", err)
	}
	if _, err := svc.React(ctx, chat.ID, bob, sent.ID, "🎉", false); err != nil {
		t.Fatalf("replacement after removal: %v", err)
	}
	rows, err := svc.repo.ListReactions(ctx, sent.ID)
	if err != nil {
		t.Fatalf("ListReactions: %v", err)
	}
	if len(rows) != 2 {
		t.Fatalf("stored reactions = %d, want 2: %+v", len(rows), rows)
	}
}

// TestGhostModeIsReciprocal holds ghost mode to the same bargain read
// receipts have been on since 0029: with it on you neither send these
// signals nor see anyone else's.
//
// It is the wider switch — read receipts, typing and the recording indicator
// at once — so it has to imply the narrower one even for someone who left
// read_receipts on.
func TestGhostModeIsReciprocal(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	hub := &recordingBroadcaster{}
	svc.hub = hub
	usersRepo := users.NewRepository(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])

	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatalf("CreateDirectChat: %v", err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatalf("AcceptChat: %v", err)
	}

	sent, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope("olá")})
	if err != nil {
		t.Fatalf("SendMessage: %v", err)
	}

	readBy := func(viewer uuid.UUID, id int64) int {
		t.Helper()
		msgs, err := svc.ListMessages(ctx, chat.ID, viewer, 50, 0)
		if err != nil {
			t.Fatalf("ListMessages: %v", err)
		}
		for _, m := range msgs {
			if m.ID == id {
				return m.ReadBy
			}
		}
		t.Fatal("message missing")
		return -1
	}

	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts: %v", err)
	}
	if got := readBy(alice, sent.ID); got != 1 {
		t.Fatalf("read not recorded before ghost mode: %d", got)
	}

	// Alice goes ghost. Note she never touched read_receipts — the wider
	// switch has to cover the narrower one on its own.
	if _, err := users.NewService(usersRepo).ActivateGhostMode(ctx, alice); err != nil {
		t.Fatalf("patch alice: %v", err)
	}

	if got := readBy(alice, sent.ID); got != 0 {
		t.Fatalf("ghost alice still sees read receipts: %d", got)
	}
	if got := readBy(bob, sent.ID); got != 1 {
		t.Fatalf("bob lost a receipt he did not opt out of: %d", got)
	}
	hub.events = nil
	if err := svc.SetReceipts(ctx, chat.ID, bob, ReceiptRequest{
		MessageIDs: []int64{sent.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts(bob after ghost): %v", err)
	}
	for _, event := range hub.events {
		if event.typ != "receipt" {
			continue
		}
		for _, recipient := range event.recipients {
			if recipient == alice {
				t.Fatal("ghost alice received a live receipt event")
			}
		}
	}

	// And her own reads stop being recorded as reads.
	fromBob, err := svc.SendMessage(ctx, chat.ID, bob, SendMessageRequest{Content: testDirectEnvelope("e tu")})
	if err != nil {
		t.Fatalf("SendMessage(bob): %v", err)
	}
	if err := svc.SetReceipts(ctx, chat.ID, alice, ReceiptRequest{
		MessageIDs: []int64{fromBob.ID}, Status: ReceiptRead,
	}); err != nil {
		t.Fatalf("SetReceipts(alice): %v", err)
	}
	if got := readBy(bob, fromBob.ID); got != 0 {
		t.Fatalf("ghost alice sent a read receipt: %d", got)
	}

	// Typing is refused outright rather than broadcast to nobody, and a
	// ghost is not among the recipients of anyone else's.
	if err := svc.Typing(ctx, chat.ID, alice, true, "typing"); err != nil {
		t.Fatalf("Typing(ghost alice): %v", err)
	}
	ids, err := svc.repo.NonGhostParticipantIDs(ctx, chat.ID)
	if err != nil {
		t.Fatalf("NonGhostParticipantIDs: %v", err)
	}
	for _, id := range ids {
		if id == alice {
			t.Fatal("ghost alice would still be delivered a typing indicator")
		}
	}
	if len(ids) != 1 || ids[0] != bob {
		t.Fatalf("typing recipients wrong: %v", ids)
	}

	// Expiry must restore delivery without requiring a client-side toggle.
	if _, err := pool.Exec(ctx, `
		UPDATE users
		SET ghost_mode_expires_at = NOW() - INTERVAL '1 second'
		WHERE id = $1
	`, alice); err != nil {
		t.Fatalf("expire alice ghost session: %v", err)
	}
	ids, err = svc.repo.NonGhostParticipantIDs(ctx, chat.ID)
	if err != nil {
		t.Fatalf("NonGhostParticipantIDs after expiry: %v", err)
	}
	if len(ids) != 2 {
		t.Fatalf("expired ghost recipients = %v, want both participants", ids)
	}
}
