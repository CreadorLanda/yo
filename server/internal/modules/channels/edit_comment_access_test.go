package channels

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestRemovedMemberCannotEditOldComment(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	broadcast := &recordingBroadcaster{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(broadcast)
	owner := createUser(t, pool, "rm_owner_"+uuid.NewString()[:8])
	member := createUser(t, pool, "rm_member_"+uuid.NewString()[:8])

	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Held", Handle: "held_" + uuid.NewString()[:8], Visibility: VisPrivate,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO channel_members (channel_id, user_id) VALUES ($1, $2)`, ch.ID, member); err != nil {
		t.Fatalf("add member: %v", err)
	}
	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "hello"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}
	named, err := svc.Comment(ctx, post.ID, member, CommentRequest{Text: "mine"})
	if err != nil {
		t.Fatalf("Comment: %v", err)
	}

	if err := svc.RemoveMember(ctx, ch.ID, owner, member); err != nil {
		t.Fatalf("RemoveMember: %v", err)
	}
	broadcast.typ = ""
	broadcast.payload = nil
	if _, err := svc.EditComment(ctx, named.ID, member, EditCommentRequest{Text: "still here"}); !errors.Is(err, ErrNotFound) && !errors.Is(err, ErrForbidden) {
		t.Fatalf("removed member edit = %v, want denied", err)
	}
	if broadcast.typ == "channel.comment.edited" {
		t.Fatal("a removed member's edit was announced")
	}
	list, err := svc.ListComments(ctx, post.ID, owner)
	if err != nil || len(list) != 1 || list[0].Text != "mine" {
		t.Fatalf("comment changed after refused edit: %v %#v", err, list)
	}
}

func TestUnfollowedPublicChannelCannotEditComment(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	broadcast := &recordingBroadcaster{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(broadcast)
	owner := createUser(t, pool, "unf_owner_"+uuid.NewString()[:8])
	member := createUser(t, pool, "unf_member_"+uuid.NewString()[:8])

	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Open", Handle: "open_" + uuid.NewString()[:8],
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	join(t, svc, ch.ID, member)
	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "hello"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}
	named, err := svc.Comment(ctx, post.ID, member, CommentRequest{Text: "mine"})
	if err != nil {
		t.Fatalf("Comment: %v", err)
	}
	if _, err := svc.Unfollow(ctx, ch.ID, member); err != nil {
		t.Fatalf("Unfollow: %v", err)
	}
	broadcast.typ = ""
	if _, err := svc.EditComment(ctx, named.ID, member, EditCommentRequest{Text: "edited"}); err == nil {
		t.Fatal("someone who left the channel edited a comment")
	}
	if broadcast.typ == "channel.comment.edited" {
		t.Fatal("an edit after leaving was announced")
	}
}
