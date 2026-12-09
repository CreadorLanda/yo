package users

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestResolveAvatar(t *testing.T) {
	id := uuid.New()
	cases := []struct {
		in, want string
		media    bool
		wantErr  bool
	}{
		{"/api/media/" + id.String() + "/file", "/api/media/" + id.String() + "/file", true, false},
		{"http://192.168.1.2:8080/api/media/" + id.String() + "/file?x=1", "/api/media/" + id.String() + "/file", true, false},
		{"https://cdn.example.com/a.png", "https://cdn.example.com/a.png", false, false},
		{"", "", false, false},
		{"file:///data/user/0/x.jpg", "", false, true},
		{"/etc/passwd", "", false, true},
	}
	for _, tc := range cases {
		got, media, err := resolveAvatar(tc.in)
		if (err != nil) != tc.wantErr {
			t.Fatalf("%q: err = %v", tc.in, err)
		}
		if err == nil && (got != tc.want || (media != uuid.Nil) != tc.media) {
			t.Fatalf("%q: got %q media %v", tc.in, got, media)
		}
	}
}

// TestAvatarUpload is sign-up's photo: the path the upload hands back is
// accepted, kept from the sweeper, and someone else's upload is refused.
func TestAvatarUpload(t *testing.T) {
	pool := deleteDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	me, other := mkUser(t, pool), mkUser(t, pool)

	upload := func(owner uuid.UUID) uuid.UUID {
		t.Helper()
		var id uuid.UUID
		if err := pool.QueryRow(ctx, `
			INSERT INTO media_objects (owner_id, kind, mime_type, size_bytes, storage_path, expires_at)
			VALUES ($1, 'image', 'image/jpeg', 10, $2, NOW() + interval '1 hour') RETURNING id
		`, owner, "test/"+uuid.NewString()).Scan(&id); err != nil {
			t.Fatalf("insert media: %v", err)
		}
		return id
	}

	mine := upload(me)
	path := "/api/media/" + mine.String() + "/file"
	u, err := svc.Patch(ctx, me, PatchRequest{AvatarURI: &path})
	if err != nil {
		t.Fatalf("Patch: %v", err)
	}
	if u.AvatarURI != path {
		t.Fatalf("avatar = %q, want %q", u.AvatarURI, path)
	}
	var keep bool
	if err := pool.QueryRow(ctx, `SELECT keep_forever FROM media_objects WHERE id = $1`, mine).Scan(&keep); err != nil || !keep {
		t.Fatalf("avatar media kept = %v, err %v; want kept", keep, err)
	}

	theirs := "/api/media/" + upload(other).String() + "/file"
	if _, err := svc.Patch(ctx, me, PatchRequest{AvatarURI: &theirs}); !errors.Is(err, ErrInvalidAvatar) {
		t.Fatalf("someone else's upload: %v, want ErrInvalidAvatar", err)
	}
}
