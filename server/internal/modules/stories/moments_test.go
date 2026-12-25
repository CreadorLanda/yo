package stories

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/media"
)

// A moment is read by its own audience at any age, long after the story ends.
func TestMomentAudienceOutlivesTheStory(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	svc := NewService(repo, nil)
	author := createUser(t, db, "moment_author_"+uuid.NewString()[:8])
	contact := createUser(t, db, "moment_contact_"+uuid.NewString()[:8])
	stranger := createUser(t, db, "moment_stranger_"+uuid.NewString()[:8])
	insertStoryTestChat(t, db, author, contact, "active")

	create := func(vis Visibility, moment MomentVisibility) Story {
		t.Helper()
		st, err := svc.Create(ctx, author, CreateRequest{
			Kind: KindText, Caption: "moment", Visibility: vis, MomentVisibility: moment,
		})
		if err != nil {
			t.Fatalf("create story: %v", err)
		}
		return st
	}
	public := create(VisPublic, MomentPublic)
	contacts := create(VisPublic, MomentContacts)
	private := create(VisPublic, MomentPrivate)
	plain := create(VisPublic, "")
	if public.MomentVisibility != MomentPublic {
		t.Fatalf("moment_visibility = %q, want public", public.MomentVisibility)
	}

	// Every one of them expired a minute ago.
	if _, err := db.Exec(ctx, `
		UPDATE stories SET expires_at = NOW() - INTERVAL '1 minute' WHERE author_id = $1
	`, author); err != nil {
		t.Fatalf("expire stories: %v", err)
	}

	ids := func(viewer uuid.UUID) map[uuid.UUID]bool {
		t.Helper()
		list, err := svc.Moments(ctx, viewer, author, time.Time{}, 0)
		if err != nil {
			t.Fatalf("moments: %v", err)
		}
		out := map[uuid.UUID]bool{}
		for _, st := range list {
			out[st.ID] = true
		}
		return out
	}
	expect := func(who string, viewer uuid.UUID, want map[uuid.UUID]bool) {
		t.Helper()
		got := ids(viewer)
		for _, st := range []Story{public, contacts, private, plain} {
			if got[st.ID] != want[st.ID] {
				t.Errorf("%s sees %s moment: %v, want %v", who, st.MomentVisibility, got[st.ID], want[st.ID])
			}
			_, err := svc.Get(ctx, st.ID, viewer)
			if (err == nil) != want[st.ID] {
				t.Errorf("%s Get %s moment after expiry: err=%v, want visible=%v", who, st.MomentVisibility, err, want[st.ID])
			}
		}
	}
	expect("author", author, map[uuid.UUID]bool{public.ID: true, contacts.ID: true, private.ID: true})
	expect("contact", contact, map[uuid.UUID]bool{public.ID: true, contacts.ID: true})
	expect("stranger", stranger, map[uuid.UUID]bool{public.ID: true})

	// Blocking hides even a public moment, both ways.
	if _, err := db.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, author, stranger); err != nil {
		t.Fatalf("block: %v", err)
	}
	expect("blocked stranger", stranger, map[uuid.UUID]bool{})

	// Taking it off the profile ends it for everyone; the story has expired.
	if _, err := svc.SetMoment(ctx, public.ID, author, ""); err != nil {
		t.Fatalf("remove moment: %v", err)
	}
	if ids(contact)[public.ID] {
		t.Error("a removed moment is still listed")
	}
	if _, err := svc.Get(ctx, public.ID, author); !errors.Is(err, ErrNotFound) {
		t.Errorf("removed, expired moment: err=%v, want ErrNotFound", err)
	}
}

// A moment never reaches anyone its story does not, live or expired, whatever
// the moment's own audience says. Its picture follows the same rule.
func TestMomentStaysInsideItsStory(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	svc := NewService(repo, nil)
	mediaRepo := media.NewRepository(db)
	person := func(name string) uuid.UUID {
		return createUser(t, db, "inside_"+name+"_"+uuid.NewString()[:8])
	}
	author, contact, friend, picked, hidden, stranger :=
		person("author"), person("contact"), person("friend"), person("picked"), person("hidden"), person("stranger")
	for _, id := range []uuid.UUID{contact, friend, hidden} {
		insertStoryTestChat(t, db, author, id, "active")
	}
	if _, err := db.Exec(ctx, `INSERT INTO close_friends (owner_id, friend_id) VALUES ($1, $2)`, author, friend); err != nil {
		t.Fatalf("close friend: %v", err)
	}
	names := map[uuid.UUID]string{
		author: "author", contact: "contact", friend: "close friend",
		picked: "picked person", hidden: "hidden person", stranger: "stranger",
	}

	type kept struct {
		id, media uuid.UUID
		vis       Visibility
		moment    MomentVisibility
	}
	keep := func(vis Visibility, moment MomentVisibility) kept {
		t.Helper()
		mediaID := insertMomentTestMedia(t, db, author)
		req := CreateRequest{
			Kind: KindImage, MediaURL: "/api/media/" + mediaID.String() + "/file",
			Visibility: vis, MomentVisibility: moment,
		}
		if vis == VisCustom {
			req.OnlyShareWith = []uuid.UUID{picked}
		} else {
			req.HideFrom = []uuid.UUID{hidden}
		}
		st, err := svc.Create(ctx, author, req)
		if err != nil {
			t.Fatalf("create %s story with a %s moment: %v", vis, moment, err)
		}
		return kept{st.ID, mediaID, vis, moment}
	}
	// Who may see each once the story has expired. The author always may.
	want := map[kept][]uuid.UUID{
		keep(VisPublic, MomentPublic):     {contact, friend, picked, stranger},
		keep(VisPublic, MomentContacts):   {contact, friend},
		keep(VisPublic, MomentPrivate):    {},
		keep(VisContacts, MomentPublic):   {contact, friend},
		keep(VisContacts, MomentContacts): {contact, friend},
		keep(VisClose, MomentPublic):      {friend},
		keep(VisClose, MomentContacts):    {friend},
		keep(VisClose, MomentPrivate):     {},
		keep(VisCustom, MomentPublic):     {picked},
		keep(VisCustom, MomentContacts):   {},
	}
	inStory := map[Visibility][]uuid.UUID{
		VisPublic: {contact, friend, picked, stranger}, VisContacts: {contact, friend},
		VisClose: {friend}, VisCustom: {picked},
	}

	check := func(when string, m kept, viewer uuid.UUID, open, listed bool) {
		t.Helper()
		label := names[viewer] + ", " + when + ", " + string(m.vis) + " story kept for " + string(m.moment)
		if _, err := svc.Get(ctx, m.id, viewer); (err == nil) != open {
			t.Errorf("%s: open err=%v, want open=%v", label, err, open)
		}
		if ok, err := mediaRepo.CanRead(ctx, m.media, viewer); err != nil || ok != open {
			t.Errorf("%s: picture=%v err=%v, want %v", label, ok, err, open)
		}
		visible, err := repo.VisibleStories(ctx, []uuid.UUID{m.id}, viewer)
		if err != nil || visible[m.id] != open {
			t.Errorf("%s: visible=%v err=%v, want %v", label, visible[m.id], err, open)
		}
		page, err := svc.Moments(ctx, viewer, author, time.Time{}, 0)
		if err != nil {
			t.Fatalf("moments: %v", err)
		}
		got := slices.ContainsFunc(page, func(st Story) bool { return st.ID == m.id })
		if got != listed {
			t.Errorf("%s: on the profile=%v, want %v", label, got, listed)
		}
	}
	for m, may := range want {
		for viewer := range names {
			listed := viewer == author || slices.Contains(may, viewer)
			live := viewer == author || slices.Contains(inStory[m.vis], viewer)
			check("live", m, viewer, live, listed)
		}
	}
	if _, err := db.Exec(ctx, `UPDATE stories SET expires_at = NOW() - INTERVAL '1 day' WHERE author_id = $1`, author); err != nil {
		t.Fatalf("expire stories: %v", err)
	}
	for m, may := range want {
		for viewer := range names {
			listed := viewer == author || slices.Contains(may, viewer)
			check("expired", m, viewer, listed, listed)
		}
	}

	// The close-friends list counts as it stands now, for moments too.
	if _, err := db.Exec(ctx, `DELETE FROM close_friends WHERE owner_id = $1`, author); err != nil {
		t.Fatalf("empty the list: %v", err)
	}
	for m := range want {
		if m.vis == VisClose {
			check("off the list", m, friend, false, false)
		}
	}
}

func TestMomentRules(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db), nil)
	author := createUser(t, db, "moment_rules_"+uuid.NewString()[:8])
	other := createUser(t, db, "moment_other_"+uuid.NewString()[:8])

	if _, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindText, Caption: "x", IsAnonymous: true, MomentVisibility: MomentPublic,
	}); !errors.Is(err, ErrAnonMoment) {
		t.Errorf("anonymous moment: err=%v, want ErrAnonMoment", err)
	}
	if _, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindText, Caption: "x", MomentVisibility: "friends",
	}); !errors.Is(err, ErrInvalidMoment) {
		t.Errorf("unknown audience: err=%v, want ErrInvalidMoment", err)
	}

	st, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "x"})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if _, err := svc.SetMoment(ctx, st.ID, other, MomentPublic); !errors.Is(err, ErrNotFound) {
		t.Errorf("someone else's story: err=%v, want ErrNotFound", err)
	}
	got, err := svc.SetMoment(ctx, st.ID, author, MomentContacts)
	if err != nil || got.MomentVisibility != MomentContacts {
		t.Fatalf("keep later: %+v, %v", got, err)
	}

	anon, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "x", IsAnonymous: true})
	if err != nil {
		t.Fatalf("create anonymous: %v", err)
	}
	if _, err := svc.SetMoment(ctx, anon.ID, author, MomentPublic); !errors.Is(err, ErrNotFound) {
		t.Errorf("anonymous story kept later: err=%v, want ErrNotFound", err)
	}
}

// A moment's picture stays on the server, and anyone who may see the moment
// may load it; removing the moment puts it back on a deadline.
func TestMomentPinsItsMedia(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db), nil)
	author := createUser(t, db, "moment_media_"+uuid.NewString()[:8])

	mediaID := insertMomentTestMedia(t, db, author)
	url := "/api/media/" + mediaID.String() + "/file"
	st, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindImage, MediaURL: url, Visibility: VisPublic, MomentVisibility: MomentPublic,
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	keep, expires := mediaRetention(t, db, mediaID)
	if !keep || expires != nil {
		t.Fatalf("moment media keep=%v expires=%v, want pinned", keep, expires)
	}

	// Long after the story itself, a stranger may still load the picture of
	// a public moment: the media module must agree with the moment's audience.
	stranger := createUser(t, db, "moment_media_viewer_"+uuid.NewString()[:8])
	if _, err := db.Exec(ctx, `UPDATE stories SET expires_at = NOW() - INTERVAL '1 day' WHERE id = $1`, st.ID); err != nil {
		t.Fatalf("expire story: %v", err)
	}
	mediaRepo := media.NewRepository(db)
	if ok, err := mediaRepo.CanRead(ctx, mediaID, stranger); err != nil || !ok {
		t.Fatalf("stranger reading a public moment's media: ok=%v err=%v", ok, err)
	}
	if _, err := svc.SetMoment(ctx, st.ID, author, MomentPrivate); err != nil {
		t.Fatalf("make private: %v", err)
	}
	if ok, _ := mediaRepo.CanRead(ctx, mediaID, stranger); ok {
		t.Fatal("stranger read a private moment's media")
	}

	if _, err := svc.SetMoment(ctx, st.ID, author, ""); err != nil {
		t.Fatalf("remove moment: %v", err)
	}
	keep, expires = mediaRetention(t, db, mediaID)
	if keep || expires == nil {
		t.Fatalf("released media keep=%v expires=%v, want a deadline", keep, expires)
	}

	if _, err := svc.SetMoment(ctx, st.ID, author, MomentPrivate); err != nil {
		t.Fatalf("keep again: %v", err)
	}
	if err := svc.Delete(ctx, st.ID, author); err != nil {
		t.Fatalf("delete: %v", err)
	}
	keep, expires = mediaRetention(t, db, mediaID)
	if keep || expires == nil || expires.After(time.Now().Add(time.Minute)) {
		t.Fatalf("deleted moment media keep=%v expires=%v, want due now", keep, expires)
	}
}

func insertMomentTestMedia(t *testing.T, db *pgxpool.Pool, owner uuid.UUID) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := db.QueryRow(context.Background(), `
		INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path, expires_at)
		VALUES ($1, 'image', 'image/jpeg', 1, 'test/moment.jpg', NOW() + INTERVAL '30 days')
		RETURNING id
	`, owner).Scan(&id); err != nil {
		t.Fatalf("insert media: %v", err)
	}
	return id
}

func mediaRetention(t *testing.T, db *pgxpool.Pool, id uuid.UUID) (bool, *time.Time) {
	t.Helper()
	var keep bool
	var expires *time.Time
	if err := db.QueryRow(context.Background(), `
		SELECT keep_forever, expires_at FROM media_objects WHERE id = $1
	`, id).Scan(&keep, &expires); err != nil {
		t.Fatalf("read media: %v", err)
	}
	return keep, expires
}
