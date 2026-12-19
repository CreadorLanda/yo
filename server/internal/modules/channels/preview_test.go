package channels

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// #349: a link to a channel previews it without its posts, to anyone who
// could open the channel, and not at all to someone outside a private one.
func TestChannelPreviewHasNoPostsAndRespectsPrivacy(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	owner := createUser(t, pool, "prev_owner_"+uuid.NewString()[:8])
	stranger := createUser(t, pool, "prev_stranger_"+uuid.NewString()[:8])
	svc := NewService(NewRepository(pool))

	long := strings.Repeat("palavra ", 80)
	pub, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Public news", Handle: "prev_pub_" + uuid.NewString()[:8], Description: long, Visibility: VisPublic,
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.CreatePost(ctx, pub.ID, owner, CreatePostRequest{Text: "hello", PostType: PostText}); err != nil {
		t.Fatal(err)
	}

	got, err := svc.Preview(ctx, pub.ID, stranger)
	if err != nil {
		t.Fatalf("public preview: %v", err)
	}
	if got.Name != "Public news" || got.Following {
		t.Fatalf("preview = %+v", got)
	}
	if len(got.Posts) != 0 {
		t.Fatalf("preview carries %d posts, want none", len(got.Posts))
	}
	if n := len([]rune(got.Description)); n > PreviewDescriptionMax+1 {
		t.Fatalf("description %d runes, want at most %d", n, PreviewDescriptionMax+1)
	}
	// The full channel still has them.
	if full, err := svc.Get(ctx, pub.ID, stranger); err != nil || len(full.Posts) == 0 {
		t.Fatalf("Get lost the posts: %v", err)
	}

	priv, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Private", Handle: "prev_priv_" + uuid.NewString()[:8], Visibility: VisPrivate,
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Preview(ctx, priv.ID, stranger); !errors.Is(err, ErrNotFound) {
		t.Fatalf("private preview for a stranger = %v, want ErrNotFound", err)
	}
	if _, err := svc.Preview(ctx, priv.ID, owner); err != nil {
		t.Fatalf("private preview for the owner: %v", err)
	}
	if _, err := svc.Preview(ctx, uuid.New(), stranger); !errors.Is(err, ErrNotFound) {
		t.Fatalf("missing channel = %v, want ErrNotFound", err)
	}
}
