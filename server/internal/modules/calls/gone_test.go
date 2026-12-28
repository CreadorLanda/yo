package calls

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"
)

// fakeRoom is the SFU: who is in the room, whatever room it is.
type fakeRoom struct {
	in   map[string]bool
	down bool
}

func (f *fakeRoom) Present(context.Context, string) (map[string]bool, error) {
	if f.down {
		return nil, errors.New("no answer")
	}
	return f.in, nil
}

func (f *fakeRoom) only(ids ...uuid.UUID) {
	f.in = map[string]bool{}
	for _, id := range ids {
		f.in[id.String()] = true
	}
}

// talking is a call that the first one started and the others answered.
func talking(t *testing.T, people int) (*Service, *fakeRinger, *fakeRoom, uuid.UUID, []uuid.UUID) {
	t.Helper()
	svc, ringer, chat, ids := ringingCall(t, people)
	room := &fakeRoom{}
	svc.WithRoom(room)
	callID, _, _ := svc.log.Running(context.Background(), chat)
	for _, id := range ids[1:] {
		if err := svc.log.Join(context.Background(), callID, id); err != nil {
			t.Fatal(err)
		}
	}
	room.only(ids...)
	return svc, ringer, room, chat, ids
}

func running(t *testing.T, svc *Service, chat uuid.UUID) (uuid.UUID, bool) {
	t.Helper()
	id, on, err := svc.log.Running(context.Background(), chat)
	if err != nil {
		t.Fatal(err)
	}
	return id, on
}

// pass looks for who is gone, some time after the first look.
func pass(t *testing.T, svc *Service, from time.Time, after time.Duration) {
	t.Helper()
	if err := svc.DropGone(context.Background(), from.Add(after)); err != nil {
		t.Fatal(err)
	}
}

// before makes a call and its people older than they are.
func before(t *testing.T, svc *Service, chat uuid.UUID, by time.Duration) {
	t.Helper()
	for _, q := range []string{
		`UPDATE call_participants p SET joined_at = p.joined_at - $2::interval FROM calls c WHERE c.id = p.call_id AND c.chat_id = $1`,
		`UPDATE calls SET started_at = started_at - $2::interval WHERE chat_id = $1`,
	} {
		if _, err := svc.log.db.Exec(context.Background(), q, chat, by.String()); err != nil {
			t.Fatal(err)
		}
	}
}

func call(t *testing.T, svc *Service, chat, user uuid.UUID) {
	t.Helper()
	if _, err := svc.TokenFor(context.Background(), chat, user, true, "voice"); err != nil {
		t.Fatal(err)
	}
}

func TestSomebodyWhoIsGoneIsOutOfTheCall(t *testing.T) {
	svc, ringer, room, chat, ids := talking(t, 2)
	now := time.Now()
	room.only(ids[1])
	pass(t, svc, now, 0)
	pass(t, svc, now, 30*time.Second)
	if len(ringer.left) != 0 {
		t.Fatal("taken out while they may still come back")
	}
	pass(t, svc, now, 46*time.Second)
	if !slices.Equal(ringer.left, []uuid.UUID{ids[0]}) || !slices.Equal(ringer.leftTo, []uuid.UUID{ids[1]}) {
		t.Fatalf("left %v told to %v, want the one who is gone told to the other", ringer.left, ringer.leftTo)
	}
	hangup(t, svc, chat, ids[1])
	if _, on := running(t, svc, chat); on {
		t.Fatal("the call goes on with nobody in it")
	}
}

func TestSomebodyWhoComesBackHasTheirTimeAgain(t *testing.T) {
	svc, ringer, room, _, ids := talking(t, 2)
	now := time.Now()
	room.only(ids[1])
	pass(t, svc, now, 0)
	pass(t, svc, now, 40*time.Second)
	room.only(ids...)
	pass(t, svc, now, 45*time.Second)
	room.only(ids[1])
	pass(t, svc, now, 60*time.Second)
	pass(t, svc, now, 100*time.Second)
	if len(ringer.left) != 0 {
		t.Fatal("two short absences were counted as a long one")
	}
}

func TestASilentSFUEndsNoCall(t *testing.T) {
	svc, ringer, room, chat, _ := talking(t, 2)
	now := time.Now()
	room.down = true
	for i := range 20 {
		pass(t, svc, now, time.Duration(i)*15*time.Second)
	}
	if _, on := running(t, svc, chat); !on || len(ringer.left) != 0 {
		t.Fatal("the calls of everybody were ended because the SFU did not answer")
	}
}

// The phone of the caller dies while the other one rings: the ring stops, and it
// is a missed call.
func TestACallerWhoIsGoneLeavesAMissedCall(t *testing.T) {
	svc, ringer, chat, ids := ringingCall(t, 2)
	room := &fakeRoom{}
	svc.WithRoom(room)
	now := time.Now()
	pass(t, svc, now, 0)
	pass(t, svc, now, 46*time.Second)
	if _, on := running(t, svc, chat); on || ringer.stopped != 1 || !slices.Equal(ringer.missed, []uuid.UUID{ids[1]}) {
		t.Fatalf("on %v, stopped %d, missed %v", on, ringer.stopped, ringer.missed)
	}
}

// They were talking, one phone died, and the other calls again at once: it is a
// new call, that can be cancelled and declined as any other.
func TestCallingAgainAfterADropIsANewCall(t *testing.T) {
	for name, end := range map[string]func(*testing.T, *Service, *fakeRinger, uuid.UUID, []uuid.UUID){
		"cancelled": func(t *testing.T, svc *Service, r *fakeRinger, chat uuid.UUID, ids []uuid.UUID) {
			hangup(t, svc, chat, ids[1])
			if r.stopped != 1 || !slices.Equal(r.missed, []uuid.UUID{ids[0]}) {
				t.Fatalf("stopped %d, missed %v: the phone rings on, for nobody", r.stopped, r.missed)
			}
		},
		"declined": func(t *testing.T, svc *Service, r *fakeRinger, chat uuid.UUID, ids []uuid.UUID) {
			decline(t, svc, chat, ids[0])
			if !slices.Equal(r.declined, []uuid.UUID{ids[1]}) {
				t.Fatalf("declined told to %v, want whoever is calling", r.declined)
			}
		},
	} {
		t.Run(name, func(t *testing.T) {
			svc, ringer, room, chat, ids := talking(t, 2)
			before(t, svc, chat, 30*time.Second)
			old, _ := running(t, svc, chat)
			room.only()
			call(t, svc, chat, ids[1])
			if now, on := running(t, svc, chat); !on || now == old {
				t.Fatal("the new call was folded into the old one")
			}
			if !slices.Equal(ringer.ended, []uuid.UUID{ids[0]}) {
				t.Fatalf("end of the old call told to %v, want whoever fell", ringer.ended)
			}
			end(t, svc, ringer, chat, ids)
		})
	}
}

func TestACallThatIsOnIsJoined(t *testing.T) {
	for name, set := range map[string]func(*testing.T) (*Service, uuid.UUID, uuid.UUID){
		"others are in it": func(t *testing.T) (*Service, uuid.UUID, uuid.UUID) {
			svc, _, room, chat, ids := talking(t, 3)
			before(t, svc, chat, 10*time.Minute)
			room.only(ids[0])
			return svc, chat, ids[1]
		},
		"the SFU does not answer": func(t *testing.T) (*Service, uuid.UUID, uuid.UUID) {
			svc, _, room, chat, ids := talking(t, 2)
			before(t, svc, chat, 10*time.Minute)
			room.down = true
			return svc, chat, ids[1]
		},
		"somebody has just answered": func(t *testing.T) (*Service, uuid.UUID, uuid.UUID) {
			svc, _, room, chat, ids := talking(t, 2)
			room.only()
			return svc, chat, ids[0]
		},
		"it still rings, and the caller asks twice": func(t *testing.T) (*Service, uuid.UUID, uuid.UUID) {
			svc, _, chat, ids := ringingCall(t, 2)
			svc.WithRoom(&fakeRoom{})
			before(t, svc, chat, 30*time.Second)
			return svc, chat, ids[0]
		},
		"the two call each other": func(t *testing.T) (*Service, uuid.UUID, uuid.UUID) {
			svc, _, chat, ids := ringingCall(t, 2)
			svc.WithRoom(&fakeRoom{})
			return svc, chat, ids[1]
		},
	} {
		t.Run(name, func(t *testing.T) {
			svc, chat, user := set(t)
			old, _ := running(t, svc, chat)
			call(t, svc, chat, user)
			if now, on := running(t, svc, chat); !on || now != old {
				t.Fatal("a call that is on was ended, and another one begun")
			}
		})
	}
}

func TestHangingUpTellsThoseWhoGoOn(t *testing.T) {
	svc, ringer, _, chat, ids := talking(t, 3)
	hangup(t, svc, chat, ids[0])
	if !slices.Equal(ringer.left, []uuid.UUID{ids[0]}) || len(ringer.leftTo) != 2 || slices.Contains(ringer.leftTo, ids[0]) {
		t.Fatalf("left %v told to %v", ringer.left, ringer.leftTo)
	}
	hangup(t, svc, chat, ids[1])
	told := len(ringer.left)
	hangup(t, svc, chat, ids[2])
	if len(ringer.left) != told {
		t.Fatal("told somebody that the last one left")
	}
}

// Out for most of the time allowed, and given the key to come back in: they are on
// their way, and not gone.
func TestSomebodyComingBackIsNotTakenOut(t *testing.T) {
	svc, ringer, room, chat, ids := talking(t, 2)
	now := time.Now()
	room.only(ids[1])
	pass(t, svc, now, -44*time.Second)
	if _, err := svc.TokenFor(context.Background(), chat, ids[0], false, "voice"); err != nil {
		t.Fatal(err)
	}
	pass(t, svc, now, 10*time.Second)
	if len(ringer.left) != 0 {
		t.Fatal("taken out on the way in")
	}
	// The other one calling again does not close it either, however old the call is.
	before(t, svc, chat, time.Hour)
	was, _ := running(t, svc, chat)
	call(t, svc, chat, ids[1])
	if is, on := running(t, svc, chat); !on || is != was {
		t.Fatal("the call was closed around somebody who was coming back")
	}
	pass(t, svc, now, time.Minute)
	if len(ringer.left) != 1 {
		t.Fatal("they never came, and are still in it")
	}
}
