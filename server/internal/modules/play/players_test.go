package play

import (
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

// Three in a call and a game for two: whoever opened it says against whom, and
// whoever is quicker only watches.
func TestTheOpponentIsChosen(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b, c := e.user(), e.user(), e.user()
	p := inCall(e, a, b, c)
	for _, bad := range [][]uuid.UUID{{b, c}, {a, a}, {a, b, c}, {a, uuid.Nil}} {
		_, err := e.svc.OpenBuildAt(bg, OriginCall, p.chat, a, duel, "", bad...)
		e.want(err, ErrInvalid)
	}
	v, err := e.svc.OpenBuildAt(bg, OriginCall, p.chat, a, duel, "", a, c)
	e.ok(err)
	id := v.Table.ID
	_, err = e.svc.Join(bg, id, b)
	e.ok(err)
	e.wantSeats(id, a, []uuid.UUID{a}, b)
	e.want(e.svc.Sit(bg, id, b, SeatChange{Play: true}), ErrForbidden)
	_, err = e.svc.Join(bg, id, c)
	e.ok(err)
	e.wantSeats(id, a, []uuid.UUID{a, c}, b)
	// The seat is kept for them, also when their phone goes away for a while.
	e.ok(e.svc.Leave(bg, id, c))
	e.wantSeats(id, a, []uuid.UUID{a}, b)
	_, err = e.svc.Join(bg, id, c)
	e.ok(err)
	e.wantSeats(id, a, []uuid.UUID{a, c}, b)
	// Another one now, and then whoever comes.
	e.ok(e.svc.Choose(bg, id, a, []uuid.UUID{a, b}))
	e.wantSeats(id, a, []uuid.UUID{a, b}, c)
	e.want(e.svc.Choose(bg, id, a, []uuid.UUID{a, e.user()}), ErrNotAtTable)
	e.ok(e.svc.Leave(bg, id, b))
	e.ok(e.svc.Choose(bg, id, a, nil))
	e.wantSeats(id, a, []uuid.UUID{a, c})
}

// And in the games whose rules are here: it does not begin without the one who was
// chosen, and the one who lost stays for another.
func TestTheChosenOnesPlayChess(t *testing.T) {
	e := setup(t)
	a, b, c := e.user(), e.user(), e.user()
	p := inCall(e, a, b, c)
	v, err := e.svc.OpenBuildAt(bg, OriginCall, p.chat, a, engine.GameChess, "", a, c)
	e.ok(err)
	id := v.Table.ID
	_, err = e.svc.Join(bg, id, b)
	e.ok(err)
	e.want(e.svc.Start(bg, id, a), ErrNotEnough)
	_, err = e.svc.Join(bg, id, c)
	e.ok(err)
	e.ok(e.svc.Start(bg, id, a))
	if people := e.view(id, a).People; people[0].UserID != a || people[1].UserID != c {
		t.Fatalf("in the first two seats: %+v", people)
	}
	e.want(e.svc.Choose(bg, id, a, []uuid.UUID{a, b}), ErrPlaying)
}

// In a chat, a match between two is not the table that somebody else ends up at.
func TestAMatchInAChatIsOfTheTwo(t *testing.T) {
	e := setup(t)
	withPages(e)
	a, b, c := e.user(), e.user(), e.user()
	chat := e.chat("group", a, b, c)
	one, opened, err := e.svc.MeetBuild(bg, chat, a, duel, "", a, b)
	e.ok(err)
	if !opened {
		t.Fatal("not opened")
	}
	other, opened, err := e.svc.MeetBuild(bg, chat, c, duel, "")
	e.ok(err)
	if !opened || other.ID == one.ID {
		t.Fatal("somebody else was led to it")
	}
	again, opened, err := e.svc.MeetBuild(bg, chat, b, duel, "", b, a)
	e.ok(err)
	if opened || again.ID != one.ID {
		t.Fatal("the two of them are at two tables")
	}
}
