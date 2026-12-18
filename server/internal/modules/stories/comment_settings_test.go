package stories

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

// The author can block comments after publishing and reopen them, and nobody
// else can (#601).
func TestOnlyTheAuthorChangesCommentSettings(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)

	author := createUser(t, pool, "cs_author_"+uuid.NewString()[:8])
	other := createUser(t, pool, "cs_other_"+uuid.NewString()[:8])
	yes, no := true, false

	st, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "x", Visibility: VisPublic})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if _, err := svc.AddComment(ctx, st.ID, other, nil, "antes", false); err != nil {
		t.Fatalf("comment before: %v", err)
	}

	if _, err := svc.SetCommentSettings(ctx, st.ID, other, CommentSettingsRequest{AllowComments: &no}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else changing it: got %v, want ErrNotFound", err)
	}
	if _, err := svc.SetCommentSettings(ctx, st.ID, author, CommentSettingsRequest{}); !errors.Is(err, ErrNoCommentChange) {
		t.Fatalf("empty request: got %v, want ErrNoCommentChange", err)
	}

	got, err := svc.SetCommentSettings(ctx, st.ID, author, CommentSettingsRequest{AllowComments: &no})
	if err != nil || got.AllowComments {
		t.Fatalf("block: %+v, %v", got, err)
	}
	if _, err := svc.AddComment(ctx, st.ID, other, nil, "depois", false); !errors.Is(err, ErrCommentsDisabled) {
		t.Fatalf("comment after blocking: got %v, want ErrCommentsDisabled", err)
	}
	// What was said before stays where it is.
	list, err := svc.Comments(ctx, st.ID, other)
	if err != nil || len(list) != 1 {
		t.Fatalf("comments after blocking: %v, %v", list, err)
	}

	got, err = svc.SetCommentSettings(ctx, st.ID, author, CommentSettingsRequest{AllowComments: &yes})
	if err != nil || !got.AllowComments {
		t.Fatalf("reopen: %+v, %v", got, err)
	}
	if _, err := svc.AddComment(ctx, st.ID, other, nil, "de novo", false); err != nil {
		t.Fatalf("comment after reopening: %v", err)
	}
}

// On a private story the author reads everything and each commenter only
// their own thread, with the author's replies under it (#601).
func TestPrivateCommentsAreSeenByTheAuthorAndTheirOwnCommenter(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)

	author := createUser(t, pool, "pc_author_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "pc_ana_"+uuid.NewString()[:8])
	bo := createUser(t, pool, "pc_bo_"+uuid.NewString()[:8])
	yes := true

	st, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindText, Caption: "x", Visibility: VisPublic, CommentsPrivate: &yes,
	})
	if err != nil || !st.CommentsPrivate {
		t.Fatalf("Create private: %+v, %v", st, err)
	}

	fromAna, err := svc.AddComment(ctx, st.ID, ana, nil, "da ana", false)
	if err != nil {
		t.Fatalf("ana: %v", err)
	}
	fromBo, err := svc.AddComment(ctx, st.ID, bo, nil, "do bo", false)
	if err != nil {
		t.Fatalf("bo: %v", err)
	}
	reply, err := svc.AddComment(ctx, st.ID, author, &fromAna.ID, "resposta à ana", false)
	if err != nil {
		t.Fatalf("author reply: %v", err)
	}

	count := func(viewer uuid.UUID) int {
		l, err := svc.Comments(ctx, st.ID, viewer)
		if err != nil {
			t.Fatalf("Comments: %v", err)
		}
		return len(l)
	}
	if n := count(author); n != 3 {
		t.Fatalf("author sees %d, want 3", n)
	}
	if n := count(ana); n != 2 { // her comment and the author's reply
		t.Fatalf("ana sees %d, want 2", n)
	}
	if n := count(bo); n != 1 {
		t.Fatalf("bo sees %d, want 1", n)
	}

	// Bo cannot join Ana's thread, nor react to what he cannot read, and is
	// told it does not exist.
	if _, err := svc.AddComment(ctx, st.ID, bo, &fromAna.ID, "intruso", false); !errors.Is(err, ErrCommentNotFound) {
		t.Fatalf("joining a thread he cannot read: got %v, want ErrCommentNotFound", err)
	}
	if err := svc.ReactComment(ctx, fromAna.ID, bo, []string{"👍"}, false); !errors.Is(err, ErrCommentNotFound) {
		t.Fatalf("reacting to an unseen comment: got %v, want ErrCommentNotFound", err)
	}
	// The author's reply is visible to Ana through her own comment.
	if err := svc.ReactComment(ctx, reply.ID, ana, []string{"👍"}, false); err != nil {
		t.Fatalf("ana reacting to the reply under hers: %v", err)
	}
	_ = fromBo

	// Making it public again shows everyone everything.
	no := false
	if _, err := svc.SetCommentSettings(ctx, st.ID, author, CommentSettingsRequest{CommentsPrivate: &no}); err != nil {
		t.Fatalf("make public: %v", err)
	}
	if n := count(bo); n != 3 {
		t.Fatalf("bo sees %d after making it public, want 3", n)
	}
}
