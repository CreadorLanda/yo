package lives

import (
	"context"
	"slices"
	"testing"

	"github.com/google/uuid"
)

type alert struct {
	kind  AlertKind
	users []uuid.UUID
}

type fakeAlerter struct{ sent []alert }

func (f *fakeAlerter) Alert(_ context.Context, users []uuid.UUID, kind AlertKind, _ Live, _ uuid.UUID, _ string) {
	f.sent = append(f.sent, alert{kind, users})
}

func TestStartingALiveWakesItsAudience(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	host, a, b := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	chat := mkChat(t, pool, host, a, b)
	al := &fakeAlerter{}
	svc := newSvc(pool, fakeAudience{
		inChat: map[uuid.UUID]bool{host: true, a: true, b: true}, members: []uuid.UUID{host, a, b},
	}, &fakeAnnouncer{}).WithAlerts(al)

	g, err := svc.Start(ctx, StartInput{ChatID: &chat}, host)
	if err != nil {
		t.Fatal(err)
	}
	if len(al.sent) != 1 || al.sent[0].kind != AlertStarted || !slices.Equal(al.sent[0].users, []uuid.UUID{a, b}) {
		t.Fatalf("alerts = %+v, want the two members and not the host", al.sent)
	}

	// Back on air at once, after a crash or a wrong setting: the same event.
	if err := svc.End(ctx, g.Live.ID, host); err != nil {
		t.Fatal(err)
	}
	if g, err = svc.Start(ctx, StartInput{ChatID: &chat}, host); err != nil {
		t.Fatal(err)
	}
	if len(al.sent) != 1 {
		t.Fatalf("a restart woke everyone again: %+v", al.sent)
	}

	// Later it is news again.
	if err := svc.End(ctx, g.Live.ID, host); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE lives SET started_at = NOW() - INTERVAL '1 hour' WHERE host_id = $1`, host); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Start(ctx, StartInput{ChatID: &chat}, host); err != nil {
		t.Fatal(err)
	}
	if len(al.sent) != 2 {
		t.Fatalf("alerts = %+v, want a second one an hour later", al.sent)
	}
}

func TestAJointLiveRingsTheOtherHostOnce(t *testing.T) {
	pool := liveDB(t)
	host, peer := mkUser(t, pool), mkUser(t, pool)
	chat := mkDirectChat(t, pool, host, peer)
	al := &fakeAlerter{}
	svc := newSvc(pool, fakeAudience{
		inChat: map[uuid.UUID]bool{host: true, peer: true}, members: []uuid.UUID{host, peer}, peer: &peer,
	}, &fakeAnnouncer{}).WithAlerts(al)
	if _, err := svc.Start(context.Background(), StartInput{ChatID: &chat}, host); err != nil {
		t.Fatal(err)
	}
	if len(al.sent) != 1 || al.sent[0].kind != AlertCohost || !slices.Equal(al.sent[0].users, []uuid.UUID{peer}) {
		t.Fatalf("alerts = %+v, want only the invitation to host", al.sent)
	}
}

func TestAnInvitationWakesContactsOnceAndStrangersNever(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	host, friend, stranger := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	al := &fakeAlerter{}
	svc := newSvc(pool, fakeAudience{contacts: map[uuid.UUID][]uuid.UUID{host: {friend}}}, &fakeAnnouncer{}).WithAlerts(al)
	g, err := svc.Start(ctx, StartInput{Audience: AudienceSelected}, host)
	if err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := svc.Invite(ctx, g.Live.ID, host, []uuid.UUID{friend, stranger}); err != nil {
			t.Fatal(err)
		}
	}
	if len(al.sent) != 1 || al.sent[0].kind != AlertInvite || !slices.Equal(al.sent[0].users, []uuid.UUID{friend}) {
		t.Fatalf("alerts = %+v, want the contact, once", al.sent)
	}
}

func TestWhoIsToldWhoIsWatching(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	host, a, b := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	chat := mkChat(t, pool, host, a, b)
	aud := fakeAudience{
		inChat: map[uuid.UUID]bool{host: true, a: true, b: true}, members: []uuid.UUID{host, a, b},
		contacts: map[uuid.UUID][]uuid.UUID{host: {a, b}},
	}

	for _, c := range []struct {
		name  string
		in    StartInput
		names bool
	}{
		{"a group knows itself", StartInput{ChatID: &chat}, true},
		{"contacts of one person are strangers to each other", StartInput{}, false},
	} {
		t.Run(c.name, func(t *testing.T) {
			ann := &fakeAnnouncer{}
			svc := newSvc(pool, aud, ann)
			g, err := svc.Start(ctx, c.in, host)
			if err != nil {
				t.Fatal(err)
			}
			defer func() { _ = svc.End(ctx, g.Live.ID, host) }()
			for _, u := range []uuid.UUID{a, b, b} {
				if _, err := svc.Join(ctx, g.Live.ID, u); err != nil {
					t.Fatal(err)
				}
			}
			// The second join of b is the same person still there.
			joined := ann.events["live.joined"]
			if len(joined) != 2 {
				t.Fatalf("joined %d times, want 2", len(joined))
			}
			if !slices.Contains(joined[1], host) || slices.Contains(joined[1], a) != c.names || slices.Contains(joined[1], b) {
				t.Fatalf("b's arrival went to %v", joined[1])
			}

			mine, err := svc.Details(ctx, g.Live.ID, host)
			if err != nil || len(mine.Watchers) != 2 {
				t.Fatalf("the host sees %+v (%v), want both", mine.Watchers, err)
			}
			theirs, err := svc.Details(ctx, g.Live.ID, a)
			if err != nil || (len(theirs.Watchers) == 2) != c.names {
				t.Fatalf("a viewer sees %+v (%v), names = %v", theirs.Watchers, err, c.names)
			}

			if err := svc.Leave(ctx, g.Live.ID, b); err != nil {
				t.Fatal(err)
			}
			if n := len(ann.events["live.left"]); n != 1 {
				t.Fatalf("left told %d times", n)
			}
			// Back again: a face, but not news.
			if _, err := svc.Join(ctx, g.Live.ID, b); err != nil {
				t.Fatal(err)
			}
			if n := len(ann.events["live.joined"]); n != 3 {
				t.Fatalf("a return is told %d times in all, want 3", n)
			}
		})
	}
}

func TestAHiddenPhotoStaysHiddenInALive(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()
	host, shy := mkUser(t, pool), mkUser(t, pool)
	for id, vis := range map[uuid.UUID]string{host: "everyone", shy: "contacts"} {
		if _, err := pool.Exec(ctx, `UPDATE users SET avatar_uri = '/api/media/x/file', photo_visibility = $2 WHERE id = $1`, id, vis); err != nil {
			t.Fatal(err)
		}
	}
	svc := newSvc(pool, fakeAudience{contacts: map[uuid.UUID][]uuid.UUID{host: {shy}}}, &fakeAnnouncer{})
	g, err := svc.Start(ctx, StartInput{}, host)
	if err != nil {
		t.Fatal(err)
	}
	if g.Live.HostAvatar == "" {
		t.Fatal("the host's public photo is missing")
	}
	if _, err := svc.Join(ctx, g.Live.ID, shy); err != nil {
		t.Fatal(err)
	}
	c, err := svc.Comment(ctx, g.Live.ID, shy, "olá")
	if err != nil || c.AvatarURL != "" {
		t.Fatalf("comment photo %q (%v), want none", c.AvatarURL, err)
	}
	d, err := svc.Details(ctx, g.Live.ID, host)
	if err != nil || len(d.Watchers) != 1 || d.Watchers[0].AvatarURL != "" || d.Comments[0].AvatarURL != "" {
		t.Fatalf("details show %+v %+v (%v)", d.Watchers, d.Comments, err)
	}
}
