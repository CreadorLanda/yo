package channels

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

// A post counts each person once, however often it scrolls past, and the
// followers hear the new count (#553).
func TestMarkViewedCountsOncePerPersonAndAnnounces(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	broadcast := &recordingBroadcaster{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(broadcast)
	owner := createUser(t, pool, "views_owner_"+uuid.NewString()[:8])
	viewer := createUser(t, pool, "views_viewer_"+uuid.NewString()[:8])
	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Views", Handle: "views_" + uuid.NewString()[:8], WhoCanPost: PostAdmins,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	join(t, svc, ch.ID, viewer)
	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "hello"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}

	for i := 0; i < 2; i++ {
		broadcast.typ = ""
		if err := svc.MarkViewed(ctx, ch.ID, viewer, []uuid.UUID{post.ID, uuid.New()}); err != nil {
			t.Fatalf("MarkViewed #%d: %v", i, err)
		}
		if i == 0 {
			counts, ok := broadcast.payload.([]PostViews)
			if broadcast.typ != "channel.post.views" || !ok || len(counts) != 1 || counts[0].PostID != post.ID || counts[0].Views != 1 {
				t.Fatalf("first view: type=%q payload=%#v", broadcast.typ, broadcast.payload)
			}
		} else if broadcast.typ != "" {
			t.Fatalf("a repeat view was announced: %q", broadcast.typ)
		}
	}
	if err := svc.MarkViewed(ctx, ch.ID, owner, []uuid.UUID{post.ID}); err != nil {
		t.Fatalf("MarkViewed owner: %v", err)
	}
	got, err := NewRepository(pool).GetPost(ctx, post.ID)
	if err != nil {
		t.Fatalf("GetPost: %v", err)
	}
	if got.Views != 2 {
		t.Fatalf("views = %d, want 2", got.Views)
	}
}

// A comment reaches followers with the post's new total, replies included.
func TestCommentAnnouncesWithCount(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	broadcast := &recordingBroadcaster{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(broadcast)
	owner := createUser(t, pool, "cmt_owner_"+uuid.NewString()[:8])
	viewer := createUser(t, pool, "cmt_viewer_"+uuid.NewString()[:8])
	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Comments", Handle: "cmt_" + uuid.NewString()[:8], WhoCanPost: PostAdmins,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	join(t, svc, ch.ID, viewer)
	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "hello"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}
	top, err := svc.Comment(ctx, post.ID, viewer, CommentRequest{Text: "first"})
	if err != nil {
		t.Fatalf("Comment: %v", err)
	}
	if _, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "reply", ParentID: &top.ID}); err != nil {
		t.Fatalf("reply: %v", err)
	}
	ev, ok := broadcast.payload.(CommentEvent)
	if broadcast.typ != "channel.comment.new" || !ok || ev.CommentCount != 2 || ev.Comment.ParentID == nil || *ev.Comment.ParentID != top.ID {
		t.Fatalf("event: type=%q payload=%#v", broadcast.typ, broadcast.payload)
	}
	posts, err := svc.ListPosts(ctx, ch.ID, viewer)
	if err != nil || len(posts) != 1 || posts[0].CommentCount != 2 {
		t.Fatalf("ListPosts comment_count: %v %#v", err, posts)
	}
}

// Only the author edits a named comment; the edit is stamped, listed and
// announced (#555). Anonymous comments keep no author, so nobody edits them.
func TestEditCommentOnlyByAuthor(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	broadcast := &recordingBroadcaster{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(broadcast)
	owner := createUser(t, pool, "edit_owner_"+uuid.NewString()[:8])
	viewer := createUser(t, pool, "edit_viewer_"+uuid.NewString()[:8])
	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Edits", Handle: "edits_" + uuid.NewString()[:8], WhoCanPost: PostAdmins,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	join(t, svc, ch.ID, viewer)
	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "hello"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}
	named, err := svc.Comment(ctx, post.ID, viewer, CommentRequest{Text: "tpyo"})
	if err != nil {
		t.Fatalf("Comment: %v", err)
	}
	if _, err := svc.EditComment(ctx, named.ID, owner, EditCommentRequest{Text: "hijack"}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("someone else's edit: %v, want ErrForbidden", err)
	}
	edit, err := svc.EditComment(ctx, named.ID, viewer, EditCommentRequest{Text: "  typo  "})
	if err != nil {
		t.Fatalf("EditComment: %v", err)
	}
	if ev, ok := broadcast.payload.(CommentEdit); broadcast.typ != "channel.comment.edited" || !ok || ev.Text != "typo" || ev.ID != named.ID {
		t.Fatalf("event: type=%q payload=%#v", broadcast.typ, broadcast.payload)
	}
	list, err := svc.ListComments(ctx, post.ID, owner)
	if err != nil || len(list) != 1 || list[0].Text != "typo" || list[0].EditedAt == nil || !list[0].EditedAt.Equal(edit.EditedAt) {
		t.Fatalf("listed after edit: %v %#v", err, list)
	}

	anon, err := svc.Comment(ctx, post.ID, viewer, CommentRequest{Text: "secret", Anonymous: true})
	if err != nil {
		t.Fatalf("anonymous Comment: %v", err)
	}
	if _, err := svc.EditComment(ctx, anon.ID, viewer, EditCommentRequest{Text: "changed"}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("anonymous edit: %v, want ErrForbidden", err)
	}
}
