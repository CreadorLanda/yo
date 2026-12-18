package lives

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
	"github.com/livekit/protocol/auth"
)

// Modes and seats (#575): the defaults, the ceilings, the three seat
// policies, a full house, seats that do not shuffle, and hearts per guest.
func TestModesAndSeats(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	room := &fakeRoom{}
	ann := &fakeAnnouncer{}
	svc := newSvc(pool, fakeAudience{}, ann).WithRoom(room)

	solo := mkUser(t, pool)
	g, err := svc.Start(ctx, StartInput{Audience: AudiencePublic}, solo)
	if err != nil {
		t.Fatalf("Start: %v", err)
	}
	if l := g.Live; l.Mode != ModeSolo || l.Seats != 3 || l.SeatPolicy != SeatsRequest {
		t.Fatalf("defaults: %+v", l)
	}
	_ = svc.End(ctx, g.Live.ID, solo)

	host := mkUser(t, pool)
	for _, bad := range []StartInput{
		{Audience: AudiencePublic, Mode: "battle"},
		{Audience: AudiencePublic, Mode: ModeScreen, Seats: 4},
		{Audience: AudiencePublic, Mode: ModeVoice, Seats: 12},
		{Audience: AudiencePublic, Mode: ModeGuests, Seats: 9},
		{Audience: AudiencePublic, Mode: ModeSolo, Seats: 4},
		{Audience: AudiencePublic, Mode: ModeGuests, SeatPolicy: "anyone"},
	} {
		if _, err := svc.Start(ctx, bad, host); !errors.Is(err, ErrInvalid) {
			t.Fatalf("Start(%+v): %v", bad, err)
		}
	}

	g, err = svc.Start(ctx, StartInput{Audience: AudiencePublic, Mode: ModeGuests, Seats: 2, SeatPolicy: SeatsFree}, host)
	if err != nil {
		t.Fatalf("Start guests: %v", err)
	}
	id := g.Live.ID
	a, b, c := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	for _, u := range []uuid.UUID{a, b, c} {
		if _, err := svc.Join(ctx, id, u); err != nil {
			t.Fatalf("Join: %v", err)
		}
	}

	seatOf := func(u uuid.UUID) int {
		m, _, err := svc.repo.Member(ctx, id, u)
		if err != nil || m.Seat == nil {
			return 0
		}
		return *m.Seat
	}

	// Free: + takes the seat at once.
	if err := svc.RequestStage(ctx, id, a); err != nil {
		t.Fatalf("free seat a: %v", err)
	}
	if err := svc.RequestStage(ctx, id, b); err != nil {
		t.Fatalf("free seat b: %v", err)
	}
	if seatOf(a) != 1 || seatOf(b) != 2 || !room.publish[a] || !room.publish[b] {
		t.Fatalf("seats a=%d b=%d publish=%v", seatOf(a), seatOf(b), room.publish)
	}
	if err := svc.RequestStage(ctx, id, c); !errors.Is(err, ErrSeatsFull) {
		t.Fatalf("third person on two seats: %v", err)
	}
	if room.publish[c] {
		t.Fatal("a refused seat still published")
	}

	// Seat 1 frees up; b stays on 2 and c gets 1.
	if err := svc.LeaveStage(ctx, id, a); err != nil {
		t.Fatal(err)
	}
	if err := svc.RequestStage(ctx, id, c); err != nil {
		t.Fatalf("c after a left: %v", err)
	}
	if seatOf(b) != 2 || seatOf(c) != 1 || seatOf(a) != 0 {
		t.Fatalf("seats shuffled: a=%d b=%d c=%d", seatOf(a), seatOf(b), seatOf(c))
	}

	// Request: + only asks; a full house refuses the moderator's yes and
	// keeps the request.
	if err := svc.SetSeatPolicy(ctx, id, a, SeatsInvite); !errors.Is(err, ErrForbidden) {
		t.Fatalf("a viewer changed the policy: %v", err)
	}
	if err := svc.SetSeatPolicy(ctx, id, host, SeatsRequest); err != nil {
		t.Fatal(err)
	}
	if err := svc.RequestStage(ctx, id, a); err != nil {
		t.Fatal(err)
	}
	if seatOf(a) != 0 {
		t.Fatal("a request took a seat")
	}
	if err := svc.InviteToStage(ctx, id, host, a); !errors.Is(err, ErrSeatsFull) {
		t.Fatalf("accepting into a full house: %v", err)
	}
	if m, _, _ := svc.repo.Member(ctx, id, a); m.Stage == nil || *m.Stage != StageRequested {
		t.Fatalf("the request was lost: %+v", m.Stage)
	}
	if err := svc.RemoveFromStage(ctx, id, host, b); err != nil {
		t.Fatal(err)
	}
	if err := svc.InviteToStage(ctx, id, host, a); err != nil || seatOf(a) != 2 {
		t.Fatalf("accepting into the freed seat: %v seat=%d", err, seatOf(a))
	}

	// Invite: + is gone for the audience.
	if err := svc.SetSeatPolicy(ctx, id, host, SeatsInvite); err != nil {
		t.Fatal(err)
	}
	if err := svc.RequestStage(ctx, id, b); !errors.Is(err, ErrForbidden) {
		t.Fatalf("asking on an invite-only live: %v", err)
	}

	// Hearts to a guest count for them and for the live.
	if err := svc.Hearts(ctx, id, b, 5, &a); err != nil {
		t.Fatalf("hearts to a guest: %v", err)
	}
	if err := svc.Hearts(ctx, id, a, 1, &a); !errors.Is(err, ErrForbidden) {
		t.Fatalf("hearts to yourself: %v", err)
	}
	if err := svc.Hearts(ctx, id, a, 1, &b); !errors.Is(err, ErrInvalid) {
		t.Fatalf("hearts to someone without a seat: %v", err)
	}
	m, _, _ := svc.repo.Member(ctx, id, a)
	live, _ := svc.repo.Get(ctx, id)
	if m.Hearts != 5 || live.Hearts != 5 {
		t.Fatalf("hearts guest=%d live=%d", m.Hearts, live.Hearts)
	}
	if len(ann.events["live.seat_hearts"]) == 0 {
		t.Fatal("the room was not told the guest's hearts")
	}
}

// publishSources reads which sources a token may publish; empty is all.
func publishSources(t *testing.T, token string) []string {
	t.Helper()
	verifier, err := auth.ParseAPIToken(token)
	if err != nil {
		t.Fatal(err)
	}
	_, claims, err := verifier.Verify(testSecret)
	if err != nil {
		t.Fatal(err)
	}
	return claims.Video.CanPublishSources
}

// A voice room (#576): 8 seats unless chosen, up to 11, and whoever speaks
// in it may publish the microphone and nothing else — in the token and in
// the permission the SFU is given mid-live.
func TestVoiceRoomIsAudioOnly(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	room := &fakeRoom{}
	svc := newSvc(pool, fakeAudience{}, &fakeAnnouncer{}).WithRoom(room)

	host, guest, viewer := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	g, err := svc.Start(ctx, StartInput{Audience: AudiencePublic, Mode: ModeVoice, SeatPolicy: SeatsFree}, host)
	if err != nil {
		t.Fatalf("Start voice: %v", err)
	}
	if g.Live.Mode != ModeVoice || g.Live.Seats != 8 {
		t.Fatalf("voice defaults: %+v", g.Live)
	}
	if src := publishSources(t, g.Token); len(src) != 1 || src[0] != "microphone" {
		t.Fatalf("host may publish %v", src)
	}
	id := g.Live.ID
	for _, u := range []uuid.UUID{guest, viewer} {
		if _, err := svc.Join(ctx, id, u); err != nil {
			t.Fatal(err)
		}
	}
	if err := svc.RequestStage(ctx, id, guest); err != nil {
		t.Fatal(err)
	}
	if !room.publish[guest] || !room.audioOnly[guest] {
		t.Fatalf("guest publish=%v audioOnly=%v", room.publish[guest], room.audioOnly[guest])
	}
	rejoin, err := svc.Join(ctx, id, guest)
	if err != nil {
		t.Fatal(err)
	}
	assertPublish(t, rejoin.Token, true, "voice guest")
	if src := publishSources(t, rejoin.Token); len(src) != 1 || src[0] != "microphone" {
		t.Fatalf("guest may publish %v", src)
	}
	w, _ := svc.Join(ctx, id, viewer)
	assertPublish(t, w.Token, false, "voice listener")
	_ = svc.End(ctx, id, host)

	// A video live keeps every source.
	g, err = svc.Start(ctx, StartInput{Audience: AudiencePublic, Mode: ModeGuests}, host)
	if err != nil {
		t.Fatal(err)
	}
	if src := publishSources(t, g.Token); len(src) != 0 {
		t.Fatalf("a video host is limited to %v", src)
	}
	_ = svc.End(ctx, g.Live.ID, host)
	big, err := svc.Start(ctx, StartInput{Audience: AudiencePublic, Mode: ModeVoice, Seats: 11}, host)
	if err != nil || big.Live.Seats != 11 {
		t.Fatalf("11-seat voice room: %+v %v", big.Live, err)
	}
	_ = svc.End(ctx, big.Live.ID, host)

	// A screen live (#577) publishes video: camera and the shared screen.
	sc, err := svc.Start(ctx, StartInput{Audience: AudiencePublic, Mode: ModeScreen}, host)
	if err != nil || sc.Live.Seats != 3 {
		t.Fatalf("screen live: %+v %v", sc.Live, err)
	}
	if src := publishSources(t, sc.Token); len(src) != 0 {
		t.Fatalf("a screen host is limited to %v", src)
	}
}
