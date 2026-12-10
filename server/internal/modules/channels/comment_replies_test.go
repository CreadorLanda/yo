package channels

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestCommentParentValidation(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))

	owner := createUser(t, pool, "owner_"+uuid.NewString()[:8])
	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Replies", Handle: "replies_" + uuid.NewString()[:8],
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "post"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}
	otherPost, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "other"})
	if err != nil {
		t.Fatalf("CreatePost2: %v", err)
	}

	top, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "top"})
	if err != nil {
		t.Fatalf("Comment top: %v", err)
	}
	anonymous, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "anonymous", Anonymous: true})
	if err != nil {
		t.Fatalf("Comment anonymous: %v", err)
	}
	comments, err := svc.ListComments(ctx, post.ID, owner)
	if err != nil {
		t.Fatalf("ListComments: %v", err)
	}
	for _, comment := range comments {
		if comment.ID == anonymous.ID && (comment.AuthorID != nil || comment.AuthorName != "") {
			t.Fatalf("anonymous comment exposed author identity: %+v", comment)
		}
	}
	reply, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "reply", ParentID: &top.ID})
	if err != nil {
		t.Fatalf("Comment reply: %v", err)
	}

	// unknown parent
	unknown := uuid.New()
	if _, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "x", ParentID: &unknown}); !errors.Is(err, ErrInvalidParent) {
		t.Fatalf("unknown parent: got %v", err)
	}
	// parent from another post
	if _, err := svc.Comment(ctx, otherPost.ID, owner, CommentRequest{Text: "x", ParentID: &top.ID}); !errors.Is(err, ErrInvalidParent) {
		t.Fatalf("cross-post parent: got %v", err)
	}
	// reply to a reply (second level) rejected
	if _, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "deep", ParentID: &reply.ID}); !errors.Is(err, ErrInvalidParent) {
		t.Fatalf("nested reply: got %v", err)
	}
	// valid top-level stays ok
	if _, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "another"}); err != nil {
		t.Fatalf("plain comment: %v", err)
	}

	t.Run("deleting a parent cascades to replies", func(t *testing.T) {
		if _, err := pool.Exec(ctx, `DELETE FROM channel_comments WHERE id = $1`, top.ID); err != nil {
			t.Fatalf("delete parent: %v", err)
		}

		var remaining int
		if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM channel_comments WHERE id = $1`, reply.ID).Scan(&remaining); err != nil {
			t.Fatalf("count reply: %v", err)
		}
		if remaining != 0 {
			t.Fatalf("reply count after parent deletion = %d, want 0", remaining)
		}
	})
}

// #466: a named comment response carries its author; anonymous doesn't.
func TestCommentAuthorNameOnCreate(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))

	owner := createUser(t, pool, "pedro_"+uuid.NewString()[:8])
	ch, err := svc.Create(ctx, owner, CreateChannelRequest{
		Name: "Comments", Handle: "comments_" + uuid.NewString()[:8],
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "post"})
	if err != nil {
		t.Fatalf("CreatePost: %v", err)
	}

	// Pedro selected + anonymous=false
	named, err := svc.Comment(ctx, post.ID, owner, CommentRequest{Text: "oi", Anonymous: false})
	if err != nil {
		t.Fatalf("Comment named: %v", err)
	}
	if named.Anonymous {
		t.Fatalf("named comment marked anonymous")
	}
	if named.AuthorID == nil || *named.AuthorID != owner {
		t.Fatalf("named comment author id = %v, want %v", named.AuthorID, owner)
	}
	var want string
	_ = pool.QueryRow(ctx, `SELECT display_name FROM users WHERE id = $1`, owner).Scan(&want)
	if named.AuthorName != want {
		t.Fatalf("named.AuthorName = %q, want %q", named.AuthorName, want)
	}

	// anonymous=true -> no name, no author id (unless channel requires author? AllowAnonComments)
	anonCh, err := svc.Create(ctx, owner, CreateChannelRequest{Name: "Anon", Handle: "anon_" + uuid.NewString()[:8]})
	if err != nil {
		t.Fatalf("Create anon ch: %v", err)
	}
	post2, err := svc.CreatePost(ctx, anonCh.ID, owner, CreatePostRequest{Text: "post"})
	if err != nil {
		t.Fatalf("CreatePost2: %v", err)
	}
	anon, err := svc.Comment(ctx, post2.ID, owner, CommentRequest{Text: "x", Anonymous: true})
	if err != nil {
		t.Fatalf("Comment anon: %v", err)
	}
	if anon.AuthorName != "" {
		t.Fatalf("anonymous comment has author name %q", anon.AuthorName)
	}
	if anon.Anonymous != true {
		t.Fatalf("anonymous comment flag = %v", anon.Anonymous)
	}
}
