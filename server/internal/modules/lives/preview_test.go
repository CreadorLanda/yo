package lives

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

// #349: a live link previews without joining, and a person who may not watch
// gets the same answer as for a live that does not exist.
func TestPreviewDoesNotJoinAndHidesWhatYouMayNotWatch(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()

	host, member, outsider := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	chat := mkChat(t, pool, host, member)
	svc := newSvc(pool, fakeAudience{
		inChat:  map[uuid.UUID]bool{host: true, member: true},
		members: []uuid.UUID{host, member},
	}, &fakeAnnouncer{})

	grant, err := svc.Start(ctx, StartInput{ChatID: &chat, Title: "Ao vivo"}, host)
	if err != nil {
		t.Fatalf("Start: %v", err)
	}
	id := grant.Live.ID

	p, err := svc.Preview(ctx, id, member)
	if err != nil {
		t.Fatalf("Preview(member): %v", err)
	}
	if p.Title != "Ao vivo" || p.HostID != host || p.EndedAt != nil {
		t.Fatalf("preview = %+v", p)
	}
	// Looking is not watching: nobody was added to the audience.
	if n, _ := svc.repo.ViewerCount(ctx, id); n != 0 {
		t.Fatalf("viewers after preview = %d, want 0", n)
	}

	if _, err := svc.Preview(ctx, id, outsider); !errors.Is(err, ErrNoLive) {
		t.Fatalf("Preview(outsider) = %v, want ErrNoLive", err)
	}
	if _, err := svc.Preview(ctx, uuid.New(), member); !errors.Is(err, ErrNoLive) {
		t.Fatalf("Preview(missing) = %v, want ErrNoLive", err)
	}
}
