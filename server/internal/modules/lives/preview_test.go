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

// #349: a live may carry a cover picture, which must be the host's own image.
func TestLiveCoverMustBeTheHostsOwnImage(t *testing.T) {
	pool := liveDB(t)
	ctx := context.Background()

	host, other := mkUser(t, pool), mkUser(t, pool)
	chat := mkChat(t, pool, host)
	svc := newSvc(pool, fakeAudience{inChat: map[uuid.UUID]bool{host: true}, members: []uuid.UUID{host}}, &fakeAnnouncer{})

	mkMedia := func(owner uuid.UUID, kind string) uuid.UUID {
		var id uuid.UUID
		if err := pool.QueryRow(ctx, `
			INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path)
			VALUES ($1, $2, 'x/y', 1, $3) RETURNING id`, owner, kind, uuid.NewString()).Scan(&id); err != nil {
			t.Fatalf("media: %v", err)
		}
		return id
	}

	mine := mkMedia(host, "image")
	grant, err := svc.Start(ctx, StartInput{ChatID: &chat, CoverMediaID: &mine}, host)
	if err != nil {
		t.Fatalf("own image cover: %v", err)
	}
	if grant.Live.CoverURL != "/api/media/"+mine.String()+"/file" {
		t.Fatalf("cover_url = %q", grant.Live.CoverURL)
	}
	if p, err := svc.Preview(ctx, grant.Live.ID, host); err != nil || p.CoverURL == "" {
		t.Fatalf("preview cover = %+v, %v", p, err)
	}
	if err := svc.End(ctx, grant.Live.ID, host); err != nil {
		t.Fatalf("End: %v", err)
	}

	for name, id := range map[string]uuid.UUID{
		"someone else's image": mkMedia(other, "image"),
		"a video":              mkMedia(host, "video"),
		"nothing at all":       uuid.New(),
	} {
		id := id
		if _, err := svc.Start(ctx, StartInput{ChatID: &chat, CoverMediaID: &id}, host); !errors.Is(err, ErrInvalid) {
			t.Fatalf("cover of %s = %v, want ErrInvalid", name, err)
		}
	}
}
