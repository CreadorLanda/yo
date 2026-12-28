package channels

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

// An app leaves the right room for a photo before it loads: the post says its
// size. One whose address is not of a file of here has none, and is still read.
func TestPostsSayTheSizeOfTheirMedia(t *testing.T) {
	ctx, db := context.Background(), testDB(t)
	repo := NewRepository(db)
	owner := createUser(t, db, "media_"+uuid.NewString()[:8])
	var channel, media uuid.UUID
	if err := db.QueryRow(ctx, `
		INSERT INTO channels (handle, name, owner_id) VALUES ($1, 'Media', $2) RETURNING id
	`, "m"+uuid.NewString()[:8], owner).Scan(&channel); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `
		INSERT INTO media_objects (owner_id, storage_path, kind, mime_type, width, height, duration_ms)
		VALUES ($1, $2, 'video', 'video/mp4', 720, 1280, 9500) RETURNING id
	`, owner, "k/"+uuid.NewString()).Scan(&media); err != nil {
		t.Fatal(err)
	}
	for _, c := range []struct {
		url           string
		width, length int
	}{
		{"/api/media/" + media.String(), 720, 9500},
		{"https://zwo.example/api/media/" + media.String() + "?v=1", 720, 9500},
		{"/api/media/" + uuid.NewString(), 0, 0},
		{"/api/media/not-a-file", 0, 0},
		{"https://elsewhere.example/a.jpg", 0, 0},
	} {
		id, err := repo.InsertPost(ctx, channel, owner, "x", "video", c.url, nil)
		if err != nil {
			t.Fatal(err)
		}
		one, err := repo.GetPost(ctx, id)
		if err != nil || one.MediaWidth != c.width || one.MediaDurationMS != c.length || one.MediaURL != c.url {
			t.Errorf("%s: %+v %v", c.url, one, err)
		}
	}
	all, err := repo.ListPosts(ctx, channel, owner, 50)
	if err != nil || len(all) != 5 {
		t.Fatalf("%d posts, %v", len(all), err)
	}
	if last := all[4]; last.MediaHeight != 1280 {
		t.Errorf("listed without its size: %+v", last)
	}
}

// Every upload is swept after a month unless something keeps it, and the photos
// and videos of a channel were kept by nothing (#812). They last as long as the
// post, and no longer.
func TestAPostKeepsItsFileForAsLongAsItIsThere(t *testing.T) {
	ctx, db := context.Background(), testDB(t)
	repo := NewRepository(db)
	owner, other := createUser(t, db, "keep_"+uuid.NewString()[:8]), createUser(t, db, "keep_"+uuid.NewString()[:8])
	var channel uuid.UUID
	if err := db.QueryRow(ctx, `
		INSERT INTO channels (handle, name, owner_id) VALUES ($1, 'Keep', $2) RETURNING id
	`, "k"+uuid.NewString()[:8], owner).Scan(&channel); err != nil {
		t.Fatal(err)
	}
	upload := func(by uuid.UUID) (id uuid.UUID) {
		t.Helper()
		if err := db.QueryRow(ctx, `
			INSERT INTO media_objects (owner_id, storage_path, kind, mime_type, expires_at)
			VALUES ($1, $2, 'image', 'image/jpeg', NOW() + INTERVAL '30 days') RETURNING id
		`, by, "k/"+uuid.NewString()).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	kept := func(id uuid.UUID) (yes, due bool) {
		t.Helper()
		if err := db.QueryRow(ctx, `
			SELECT keep_forever, COALESCE(expires_at <= NOW(), FALSE) FROM media_objects WHERE id = $1
		`, id).Scan(&yes, &due); err != nil {
			t.Fatal(err)
		}
		return yes, due
	}
	post := func(media uuid.UUID) uuid.UUID {
		t.Helper()
		id, err := repo.InsertPost(ctx, channel, owner, "", PostImage, "https://zwo.example/api/media/"+media.String()+"/file", nil)
		if err != nil {
			t.Fatal(err)
		}
		return id
	}
	remove := func(id uuid.UUID) {
		t.Helper()
		if err := repo.DeletePost(ctx, id); err != nil {
			t.Fatal(err)
		}
	}

	mine := upload(owner)
	first, second := post(mine), post(mine)
	if yes, _ := kept(mine); !yes {
		t.Fatal("the photo of a channel is swept after a month")
	}
	remove(first)
	if yes, _ := kept(mine); !yes {
		t.Fatal("deleting one post took the photo away from another")
	}
	remove(second)
	if yes, due := kept(mine); yes || !due {
		t.Fatalf("the photo of a deleted post stays: kept %v, due %v", yes, due)
	}

	profile := upload(owner)
	var its uuid.UUID
	if err := db.QueryRow(ctx, `INSERT INTO posts (author_id, kind) VALUES ($1, 'post') RETURNING id`, owner).Scan(&its); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `INSERT INTO post_media (post_id, position, media_id) VALUES ($1, 0, $2)`, its, profile); err != nil {
		t.Fatal(err)
	}
	remove(post(profile))
	if yes, _ := kept(profile); !yes {
		t.Fatal("deleting a post of the channel took the photo away from the profile")
	}

	face := upload(owner)
	if _, err := db.Exec(ctx, `UPDATE channels SET avatar_url = $2 WHERE id = $1`, channel, "/api/media/"+face.String()+"/file"); err != nil {
		t.Fatal(err)
	}
	remove(post(face))
	if yes, _ := kept(face); !yes {
		t.Fatal("deleting a post took the photo of the channel away")
	}

	theirs := upload(other)
	remove(post(theirs))
	if yes, due := kept(theirs); yes || due {
		t.Fatalf("a post changed how long somebody else's file lasts: kept %v, due %v", yes, due)
	}
}

// A phone that never got the answer sends the same post again (#815).
func TestTheSamePostTwiceIsOne(t *testing.T) {
	ctx, db := context.Background(), testDB(t)
	repo := NewRepository(db)
	owner := createUser(t, db, "once_"+uuid.NewString()[:8])
	var channel uuid.UUID
	if err := db.QueryRow(ctx, `INSERT INTO channels (handle, name, owner_id) VALUES ($1, 'Once', $2) RETURNING id`, "o"+uuid.NewString()[:8], owner).Scan(&channel); err != nil {
		t.Fatal(err)
	}
	svc := NewService(repo)
	send := func(client string) uuid.UUID {
		t.Helper()
		p, err := svc.CreatePost(ctx, channel, owner, CreatePostRequest{Text: "hello", ClientID: client})
		if err != nil {
			t.Fatal(err)
		}
		return p.ID
	}
	if _, err := svc.SentPost(ctx, channel, owner, "one"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("nothing sent yet: %v", err)
	}
	first := send("one")
	if send("one") != first {
		t.Fatal("posted twice")
	}
	if p, err := svc.SentPost(ctx, channel, owner, "one"); err != nil || p.ID != first {
		t.Fatalf("what arrived is not found: %v", err)
	}
	if send("two") == first || send("") == send("") {
		t.Fatal("another post is taken for the same one")
	}
}
