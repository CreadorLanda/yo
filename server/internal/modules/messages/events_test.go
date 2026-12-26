package messages

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/eventtime"
)

func eventGroup(t *testing.T, pool *pgxpool.Pool, people ...uuid.UUID) uuid.UUID {
	t.Helper()
	ctx := context.Background()
	var chat uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, title, created_by, status, key_epoch) VALUES ('group','g',$1,'active',1) RETURNING id`, people[0]).Scan(&chat); err != nil {
		t.Fatal(err)
	}
	for _, u := range people {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1,$2)`, chat, u); err != nil {
			t.Fatal(err)
		}
	}
	return chat
}

func tomorrow() *eventtime.Schedule {
	start := time.Now().UTC().Add(24 * time.Hour).Truncate(time.Second)
	half := 30
	return &eventtime.Schedule{StartsAt: start, EndsAt: start.Add(time.Hour), TimeZone: "Africa/Luanda", Repeat: eventtime.Weekly, ReminderMinutes: &half}
}

func TestAGroupEventIsAnsweredAndCounted(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	carol := createTestUser(t, pool, "carol_"+uuid.NewString()[:8])
	chat := eventGroup(t, pool, alice, bob, carol)

	req := SendMessageRequest{Content: testGroupEnvelope(alice.String(), 1, 0), MessageType: MsgEvent, Event: tomorrow(), ClientMsgID: "tmp_ev"}
	msg, err := svc.SendMessage(ctx, chat, alice, req)
	if err != nil {
		t.Fatal(err)
	}
	if msg.EventRSVP == nil || msg.EventRSVP.Mine != "going" {
		t.Fatalf("whoever sends it is not told they are going: %+v", msg.EventRSVP)
	}
	// A retry after a lost answer is the same event.
	if again, err := svc.SendMessage(ctx, chat, alice, req); err != nil || again.ID != msg.ID {
		t.Fatalf("retry: %v %v", again.ID, err)
	}

	seen := func(who uuid.UUID) *EventTally {
		t.Helper()
		page, err := svc.ListMessages(ctx, chat, who, 10, 0)
		if err != nil || len(page) != 1 || page[0].EventRSVP == nil {
			t.Fatalf("list: %v %+v", err, page)
		}
		return page[0].EventRSVP
	}
	if got := seen(alice); got.Mine != "going" || got.Counts != (EventCounts{Going: 1}) {
		t.Fatalf("whoever made it is going: %+v", got)
	}
	if got := seen(bob); got.Mine != "" || got.Counts.Going != 1 {
		t.Fatalf("bob before answering: %+v", got)
	}

	if _, err := svc.AnswerEvent(ctx, chat, bob, msg.ID, "maybe"); err != nil {
		t.Fatal(err)
	}
	if got, err := svc.AnswerEvent(ctx, chat, bob, msg.ID, "no"); err != nil || got.Mine != "no" || got.Counts != (EventCounts{Going: 1, No: 1}) {
		t.Fatalf("changing an answer: %+v %v", got, err)
	}
	if got, err := svc.AnswerEvent(ctx, chat, carol, msg.ID, "going"); err != nil || got.Counts.Going != 2 {
		t.Fatalf("carol: %+v %v", got, err)
	}
	if got, err := svc.AnswerEvent(ctx, chat, bob, msg.ID, ""); err != nil || got.Mine != "" || got.Counts.No != 0 {
		t.Fatalf("taking it back: %+v %v", got, err)
	}

	// Whoever leaves the group is no longer counted.
	if _, err := pool.Exec(ctx, `DELETE FROM chat_participants WHERE chat_id = $1 AND user_id = $2`, chat, carol); err != nil {
		t.Fatal(err)
	}
	if got := seen(alice); got.Counts.Going != 1 {
		t.Fatalf("carol left: %+v", got)
	}
	if _, err := svc.AnswerEvent(ctx, chat, carol, msg.ID, "no"); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("answer from outside the group: %v", err)
	}
	if _, err := svc.AnswerEvent(ctx, chat, bob, msg.ID, "perhaps"); !errors.Is(err, ErrInvalidRSVP) {
		t.Fatalf("unknown answer: %v", err)
	}

	if _, err := pool.Exec(ctx, `UPDATE messages SET deleted_at = NOW() WHERE id = $1`, msg.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AnswerEvent(ctx, chat, bob, msg.ID, "going"); !errors.Is(err, ErrMessageNotFound) {
		t.Fatalf("answer to a deleted event: %v", err)
	}
}

func TestAnEventWithTimesIsOnlyAGroupsEvent(t *testing.T) {
	bad := tomorrow()
	bad.TimeZone = "Nowhere/Land"
	for name, c := range map[string]struct {
		event *eventtime.Schedule
		typ   MessageType
		chat  ChatType
		ok    bool
	}{
		"a group's event":        {tomorrow(), MsgEvent, ChatGroup, true},
		"no times, as before":    {nil, MsgEvent, ChatDirect, true},
		"times on a text":        {tomorrow(), MsgText, ChatGroup, false},
		"in a direct chat":       {tomorrow(), MsgEvent, ChatDirect, false},
		"a zone that is not one": {bad, MsgEvent, ChatGroup, false},
	} {
		if err := checkEvent(SendMessageRequest{Event: c.event}, c.typ, c.chat); (err == nil) != c.ok {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestAnAnswerToAMessageWithoutTimes(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)
	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	chat := eventGroup(t, pool, alice)
	msg, err := svc.SendMessage(ctx, chat, alice, SendMessageRequest{Content: testGroupEnvelope(alice.String(), 1, 0), MessageType: MsgEvent})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AnswerEvent(ctx, chat, alice, msg.ID, "going"); !errors.Is(err, ErrMessageNotFound) {
		t.Fatalf("got %v", err)
	}
}
