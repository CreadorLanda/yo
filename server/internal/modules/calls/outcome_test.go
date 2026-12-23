package calls

import (
	"context"
	"slices"
	"testing"

	"github.com/google/uuid"
)

func ringingCall(t *testing.T, people int) (*Service, *fakeRinger, uuid.UUID, []uuid.UUID) {
	t.Helper()
	pool := historyDB(t)
	members := map[uuid.UUID]bool{}
	ids := make([]uuid.UUID, people)
	for i := range ids {
		ids[i] = mkUser(t, pool)
		members[ids[i]] = true
	}
	chat := mkChat(t, pool, ids...)
	repo := NewHistoryRepo(pool)
	ringer := &fakeRinger{}
	svc := NewService(Config{URL: "ws://sfu", APIKey: "k", APISecret: "a-secret-long-enough-for-signing"},
		fakeChats{members: members}, fakeUsers{name: "Ana"}, ringer, repo, nil)
	if _, _, err := repo.Start(context.Background(), chat, ids[0], "voice", ids); err != nil {
		t.Fatalf("Start: %v", err)
	}
	return svc, ringer, chat, ids
}

func decline(t *testing.T, svc *Service, chat, user uuid.UUID) {
	t.Helper()
	if found, err := svc.Decline(context.Background(), chat, user); err != nil || !found {
		t.Fatalf("Decline = %v, %v; want true", found, err)
	}
}

func hangup(t *testing.T, svc *Service, chat, user uuid.UUID) {
	t.Helper()
	if err := svc.Hangup(context.Background(), chat, user); err != nil {
		t.Fatalf("Hangup: %v", err)
	}
}

func TestDecliningTellsTheCaller(t *testing.T) {
	svc, ringer, chat, ids := ringingCall(t, 2)
	decline(t, svc, chat, ids[1])
	if !slices.Equal(ringer.declined, []uuid.UUID{ids[0]}) {
		t.Fatalf("declined told to %v, want the caller", ringer.declined)
	}
	// The caller's phone hangs up on hearing it. Whoever said no did not miss it.
	hangup(t, svc, chat, ids[0])
	if len(ringer.missed) != 0 {
		t.Fatalf("missed call for %v, who declined it", ringer.missed)
	}
	// Their conversation still showed the call as running, with a join button.
	if !slices.Equal(ringer.ended, []uuid.UUID{ids[1]}) {
		t.Fatalf("end told to %v, want the person who declined", ringer.ended)
	}
}

func TestDecliningInAGroupWaitsForTheOthers(t *testing.T) {
	svc, ringer, chat, ids := ringingCall(t, 3)
	decline(t, svc, chat, ids[1])
	if len(ringer.declined) != 0 {
		t.Fatal("caller told although someone is still being rung")
	}
	decline(t, svc, chat, ids[2])
	if !slices.Equal(ringer.declined, []uuid.UUID{ids[0]}) {
		t.Fatalf("declined told to %v, want the caller", ringer.declined)
	}
}

func TestDecliningAnAnsweredCallDisturbsNobody(t *testing.T) {
	svc, ringer, chat, ids := ringingCall(t, 3)
	callID, _, _ := svc.log.Running(context.Background(), chat)
	if err := svc.log.Join(context.Background(), callID, ids[1]); err != nil {
		t.Fatal(err)
	}
	decline(t, svc, chat, ids[2])
	if len(ringer.declined) != 0 {
		t.Fatal("two people are talking: a third saying no is not the end of their call")
	}
}

func TestUnansweredCallLeavesAMissedCall(t *testing.T) {
	svc, ringer, chat, ids := ringingCall(t, 2)
	hangup(t, svc, chat, ids[0])
	hangup(t, svc, chat, ids[0]) // the app reports it twice now and then
	if len(ringer.ended) != 0 || ringer.stopped != 1 {
		t.Fatalf("ended %v, stopped %d; want the ring stopped once and nothing else", ringer.ended, ringer.stopped)
	}
	if !slices.Equal(ringer.missed, []uuid.UUID{ids[1]}) {
		t.Fatalf("missed = %v, want the person who was rung, once", ringer.missed)
	}
}

func TestAnsweredCallIsNotMissedByTheRest(t *testing.T) {
	svc, ringer, chat, ids := ringingCall(t, 3)
	callID, _, _ := svc.log.Running(context.Background(), chat)
	if err := svc.log.Join(context.Background(), callID, ids[1]); err != nil {
		t.Fatal(err)
	}
	hangup(t, svc, chat, ids[0])
	hangup(t, svc, chat, ids[1])
	if len(ringer.missed) != 0 {
		t.Fatalf("missed = %v, want nobody", ringer.missed)
	}
}
