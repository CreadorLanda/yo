package lives

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
)

// TestAbandonedLiveEnds covers a host whose app is gone: closed, crashed, or
// out of battery. The live used to stay on air for six hours.
func TestAbandonedLiveEnds(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	host, viewer := mkUser(t, pool), mkUser(t, pool)
	room := &fakeRoom{inRoom: map[string][]uuid.UUID{}}
	ann := &fakeAnnouncer{}
	svc := newSvc(pool, fakeAudience{
		contacts: map[uuid.UUID][]uuid.UUID{host: {viewer}, viewer: {host}},
	}, ann).WithRoom(room)

	g, err := svc.Start(ctx, StartInput{}, host)
	if err != nil {
		t.Fatalf("Start: %v", err)
	}
	if _, err := svc.Join(ctx, g.Live.ID, viewer); err != nil {
		t.Fatalf("Join: %v", err)
	}
	id := g.Live.ID.String()
	start := time.Now()
	check := func(after time.Duration, wantOpen bool, why string) {
		t.Helper()
		if err := svc.EndAbandoned(ctx, start.Add(after)); err != nil {
			t.Fatalf("EndAbandoned: %v", err)
		}
		live, err := svc.repo.Get(ctx, g.Live.ID)
		if err != nil {
			t.Fatalf("Get: %v", err)
		}
		if open := live.EndedAt == nil; open != wantOpen {
			t.Fatalf("%s: open = %v, want %v", why, open, wantOpen)
		}
	}

	room.inRoom[id] = []uuid.UUID{host, viewer}
	check(0, true, "host in the room")
	check(time.Hour, true, "host in the room for an hour")

	room.inRoom[id] = []uuid.UUID{viewer}
	check(time.Hour+time.Second, true, "host just left")
	check(time.Hour+time.Minute, true, "within the grace period")

	// Back in time: the clock starts again from the next absence.
	room.inRoom[id] = []uuid.UUID{host, viewer}
	check(time.Hour+90*time.Second, true, "host came back")
	room.inRoom[id] = []uuid.UUID{viewer}
	check(2*time.Hour, true, "gone again")

	// No answer from the SFU is not an absence.
	delete(room.inRoom, id)
	check(3*time.Hour, true, "SFU not answering")
	room.inRoom[id] = nil
	check(4*time.Hour, true, "an empty room, seen for the first time")

	check(4*time.Hour+hostGrace, false, "gone for the whole grace period")
	told := map[uuid.UUID]bool{}
	for _, u := range ann.endedTo {
		told[u] = true
	}
	if ann.ended != 1 || !told[viewer] || !told[host] {
		t.Fatalf("told %d times, to %v", ann.ended, ann.endedTo)
	}
	// Ended once: the next pass has nothing to say.
	check(5*time.Hour, false, "already over")
	if ann.ended != 1 {
		t.Fatal("the end was announced twice")
	}
}

// TestCohostKeepsTheLiveOnAir: a joint live has two hosts, and one is enough.
func TestCohostKeepsTheLiveOnAir(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	a, b := mkUser(t, pool), mkUser(t, pool)
	chat := mkDirectChat(t, pool, a, b)
	room := &fakeRoom{inRoom: map[string][]uuid.UUID{}}
	svc := newSvc(pool, fakeAudience{inChat: map[uuid.UUID]bool{a: true, b: true}, peer: &b}, &fakeAnnouncer{}).WithRoom(room)

	g, err := svc.Start(ctx, StartInput{ChatID: &chat}, a)
	if err != nil {
		t.Fatalf("Start: %v", err)
	}
	room.inRoom[g.Live.ID.String()] = []uuid.UUID{b}
	now := time.Now()
	for _, at := range []time.Duration{0, time.Hour} {
		if err := svc.EndAbandoned(ctx, now.Add(at)); err != nil {
			t.Fatalf("EndAbandoned: %v", err)
		}
	}
	if live, err := svc.repo.Get(ctx, g.Live.ID); err != nil || live.EndedAt != nil {
		t.Fatalf("ended with the co-host still there: %v %v", live.EndedAt, err)
	}
}
