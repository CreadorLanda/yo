package channels

import (
	"context"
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
