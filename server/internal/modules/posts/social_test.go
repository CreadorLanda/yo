package posts

import (
	"context"
	"errors"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	platformreactions "github.com/CreadorLanda/zwosocial/server/internal/platform/reactions"
)

// told collects what the service records.
type told struct {
	mu    sync.Mutex
	items []activityfeed.Item
}

func (r *told) Record(_ context.Context, items ...activityfeed.Item) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.items = append(r.items, items...)
}

// take waits for n items, which are recorded off the request, and empties it.
func (r *told) take(t *testing.T, n int) []activityfeed.Item {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); ; time.Sleep(5 * time.Millisecond) {
		r.mu.Lock()
		if len(r.items) >= n || time.Now().After(deadline) {
			out := r.items
			r.items = nil
			r.mu.Unlock()
			if len(out) != n {
				t.Fatalf("told %d, want %d: %+v", len(out), n, out)
			}
			return out
		}
		r.mu.Unlock()
	}
}

func publish(t *testing.T, db *pgxpool.Pool, svc *Service, author uuid.UUID, req CreateRequest) Post {
	t.Helper()
	req.Kind, req.MediaIDs = KindPost, []uuid.UUID{createMedia(t, db, author, "image")}
	post, err := svc.Create(context.Background(), author, req)
	if err != nil {
		t.Fatalf("publish: %v", err)
	}
	return post
}

func on(b bool) *bool { return &b }

func TestPostLists(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	author, contact, friend, stranger := createUser(t, db, "pl_a"), createUser(t, db, "pl_c"), createUser(t, db, "pl_f"), createUser(t, db, "pl_s")
	directChat(t, db, author, contact, "active")
	directChat(t, db, author, friend, "active")
	if _, err := db.Exec(ctx, `INSERT INTO close_friends (owner_id, friend_id) VALUES ($1, $2)`, author, friend); err != nil {
		t.Fatal(err)
	}

	for _, tc := range []struct {
		name string
		req  CreateRequest
		sees []uuid.UUID
	}{
		{"contacts except one", CreateRequest{Visibility: VisContacts, HideFrom: []uuid.UUID{contact}}, []uuid.UUID{friend}},
		{"everyone except one", CreateRequest{Visibility: VisPublic, HideFrom: []uuid.UUID{stranger}}, []uuid.UUID{contact, friend}},
		{"only these", CreateRequest{Visibility: VisCustom, OnlyShareWith: []uuid.UUID{contact}}, []uuid.UUID{contact}},
		{"close friends", CreateRequest{Visibility: VisClose}, []uuid.UUID{friend}},
	} {
		post := publish(t, db, svc, author, tc.req)
		if post.OnlyCount != len(tc.req.OnlyShareWith) || post.HideCount != len(tc.req.HideFrom) {
			t.Errorf("%s: the author reads %d and %d", tc.name, post.OnlyCount, post.HideCount)
		}
		for _, who := range []uuid.UUID{contact, friend, stranger} {
			got, err := svc.Get(ctx, post.ID, who)
			if want := slices.Contains(tc.sees, who); (err == nil) != want {
				t.Errorf("%s: seen = %v, want %v", tc.name, err == nil, want)
			}
			// Nobody else learns that somebody was left out.
			if got.OnlyCount != 0 || got.HideCount != 0 {
				t.Errorf("%s: a reader learns of the lists: %+v", tc.name, got)
			}
			grid, err := svc.ListByAuthor(ctx, who, ListQuery{Author: author})
			if err != nil || slices.ContainsFunc(grid, func(p Post) bool { return p.ID == post.ID }) != slices.Contains(tc.sees, who) {
				t.Errorf("%s: the grid disagrees (%v)", tc.name, err)
			}
		}
	}

	// Close friends are who they are now, not who they were then.
	if _, err := db.Exec(ctx, `DELETE FROM close_friends WHERE owner_id = $1`, author); err != nil {
		t.Fatal(err)
	}
	if grid, err := svc.ListByAuthor(ctx, friend, ListQuery{Author: author}); err != nil || slices.ContainsFunc(grid, func(p Post) bool { return p.Visibility == VisClose }) {
		t.Errorf("no longer a close friend, and still sees it (%v)", err)
	}
	if _, err := svc.Create(ctx, author, CreateRequest{Kind: KindPost, Visibility: VisCustom, OnlyShareWith: []uuid.UUID{uuid.New()},
		MediaIDs: []uuid.UUID{createMedia(t, db, author, "image")}}); !errors.Is(err, ErrInvalidAudience) {
		t.Errorf("a list with nobody real on it: %v", err)
	}
}

func TestPostReactions(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	feed := &told{}
	svc := NewService(NewRepository(db)).WithActivity(feed)
	author, ana, rui, stranger := createUser(t, db, "pr_a"), createUser(t, db, "pr_n"), createUser(t, db, "pr_r"), createUser(t, db, "pr_s")
	directChat(t, db, author, ana, "active")
	directChat(t, db, author, rui, "active")
	post := publish(t, db, svc, author, CreateRequest{})

	react := func(who uuid.UUID, emojis ...string) Post {
		t.Helper()
		got, err := svc.React(ctx, post.ID, who, emojis)
		if err != nil {
			t.Fatalf("react: %v", err)
		}
		return got
	}
	react(ana, "🔥", "❤️")
	feed.take(t, 1)
	got := react(rui, "❤️")
	if !slices.Equal(got.Reactions, []Reaction{{"❤️", 2}, {"🔥", 1}}) || !slices.Equal(got.MyReactions, []string{"❤️"}) {
		t.Fatalf("rui reads %+v %v", got.Reactions, got.MyReactions)
	}
	it := feed.take(t, 1)[0]
	if it.UserID != author || *it.ActorID != rui || it.Kind != activityfeed.PostReaction || *it.PostID != post.ID || it.Detail != "❤️" ||
		it.Member == nil || it.Member.Key != rui || !it.Member.Once {
		t.Fatalf("told %+v", it)
	}
	// Their own is counted, and is no news to them.
	react(author, "👏")
	list, err := svc.Reactors(ctx, post.ID, author)
	if err != nil || len(list) != 3 || list[0].UserID != author || list[2].UserID != ana || !slices.Equal(list[2].Emojis, []string{"🔥", "❤️"}) {
		t.Fatalf("reactors = %+v %v", list, err)
	}
	if _, err := svc.Reactors(ctx, post.ID, ana); !errors.Is(err, ErrNotAuthor) {
		t.Errorf("someone else reads who reacted: %v", err)
	}
	if got = react(ana); len(got.MyReactions) != 0 {
		t.Errorf("taken back, and still there: %v", got.MyReactions)
	}
	if it = feed.take(t, 1)[0]; !it.Member.Gone {
		t.Errorf("the author was not told it went: %+v", it)
	}

	for _, tc := range []struct {
		who    uuid.UUID
		emojis []string
		want   error
	}{
		{ana, []string{"🔥", "❤️", "👏"}, platformreactions.ErrTooMany},
		{ana, []string{"olá"}, platformreactions.ErrInvalidEmoji},
		{stranger, []string{"🔥"}, ErrNotFound},
	} {
		if _, err := svc.React(ctx, post.ID, tc.who, tc.emojis); !errors.Is(err, tc.want) {
			t.Errorf("react %v: %v, want %v", tc.emojis, err, tc.want)
		}
	}

	// Off, they go out of sight; on again, they are back.
	closed, err := svc.SetPolicy(ctx, post.ID, author, PolicyRequest{AllowReactions: on(false)})
	if err != nil || len(closed.Reactions) != 0 || !closed.AllowComments {
		t.Fatalf("closed = %+v %v", closed, err)
	}
	if _, err := svc.React(ctx, post.ID, rui, []string{"🔥"}); !errors.Is(err, ErrReactionsDisabled) {
		t.Errorf("reacting where it is off: %v", err)
	}
	if open, err := svc.SetPolicy(ctx, post.ID, author, PolicyRequest{AllowReactions: on(true)}); err != nil || len(open.Reactions) != 2 {
		t.Errorf("reopened = %+v %v", open.Reactions, err)
	}
	if _, err := svc.SetPolicy(ctx, post.ID, ana, PolicyRequest{AllowReactions: on(false)}); !errors.Is(err, ErrNotFound) {
		t.Errorf("someone else changed it: %v", err)
	}
	if _, err := svc.SetPolicy(ctx, post.ID, author, PolicyRequest{}); !errors.Is(err, ErrNoChange) {
		t.Errorf("a change of nothing: %v", err)
	}
}

// Taps in a row end with the last set or another of them, never with a mix.
func TestReactionsAtTheSameTime(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	author := createUser(t, db, "prr")
	post := publish(t, db, svc, author, CreateRequest{})
	sets := [][]string{{"🔥", "❤️"}, {"👏"}, {"😂", "😮"}, {}, {"👍", "🙏"}}
	var wg sync.WaitGroup
	for i := range 40 {
		wg.Go(func() {
			if _, err := svc.React(ctx, post.ID, author, sets[i%len(sets)]); err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	got, err := svc.Get(ctx, post.ID, author)
	if err != nil || !slices.ContainsFunc(sets, func(s []string) bool { return slices.Equal(s, got.MyReactions) }) {
		t.Fatalf("left with %v %v", got.MyReactions, err)
	}
}

func TestPostComments(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	feed := &told{}
	svc := NewService(NewRepository(db)).WithActivity(feed)
	author, ana, rui, stranger := createUser(t, db, "pc_a"), createUser(t, db, "pc_n"), createUser(t, db, "pc_r"), createUser(t, db, "pc_s")
	directChat(t, db, author, ana, "active")
	directChat(t, db, author, rui, "active")
	post := publish(t, db, svc, author, CreateRequest{PolicyRequest: PolicyRequest{AllowAnonymousReplies: on(true)}})
	say := func(who uuid.UUID, req CommentRequest) Comment {
		t.Helper()
		c, err := svc.AddComment(ctx, post.ID, who, req)
		if err != nil {
			t.Fatalf("comment: %v", err)
		}
		return c
	}
	read := func(who uuid.UUID) []Comment {
		t.Helper()
		list, err := svc.Comments(ctx, post.ID, who)
		if err != nil {
			t.Fatalf("comments: %v", err)
		}
		seen, err := svc.Get(ctx, post.ID, who)
		if err != nil || seen.CommentCount != len(list) {
			t.Fatalf("counts %d of %d comments (%v)", seen.CommentCount, len(list), err)
		}
		return list
	}

	first := say(ana, CommentRequest{Body: "  Que lindo  "})
	if first.Body != "Que lindo" || !first.IsMine || first.AuthorID != ana.String() {
		t.Fatalf("first = %+v", first)
	}
	if it := feed.take(t, 1)[0]; it.UserID != author || it.Kind != activityfeed.PostComment || *it.PostCommentID != first.ID || it.Preview != "Que lindo" || it.Member.Key != ana {
		t.Fatalf("author told %+v", it)
	}
	// A reply to a reply goes next to it, and tells whoever it answers.
	reply := say(author, CommentRequest{Body: "Obrigado", ParentID: &first.ID})
	if it := feed.take(t, 1)[0]; it.UserID != ana || it.Kind != activityfeed.PostCommentReply {
		t.Fatalf("ana told %+v", it)
	}
	hidden := say(rui, CommentRequest{Body: "Também acho", ParentID: &reply.ID, IsAnonymous: true})
	if *hidden.ParentID != first.ID || !hidden.IsMine {
		t.Fatalf("anonymous reply = %+v", hidden)
	}
	it := feed.take(t, 1)[0]
	if it.UserID != author || it.Kind != activityfeed.PostCommentReply || it.ActorID != nil {
		t.Fatalf("author told %+v", it)
	}
	list := read(ana)
	if len(list) != 3 || list[1].ID != reply.ID || list[2].IsMine || list[2].AuthorID+list[2].AuthorName+list[2].AuthorUser+list[2].AuthorAvatar != "" {
		t.Fatalf("ana reads %+v", list)
	}

	if err := svc.ReactComment(ctx, first.ID, rui, []string{"❤️"}); err != nil {
		t.Fatal(err)
	}
	if list = read(rui); !slices.Equal(list[0].Reactions, []Reaction{{"❤️", 1}}) || !slices.Equal(list[0].MyReactions, []string{"❤️"}) || list[1].Reactions == nil {
		t.Fatalf("rui reads %+v", list[0])
	}

	elsewhere := publish(t, db, svc, author, CreateRequest{})
	for _, tc := range []struct {
		name string
		post uuid.UUID
		who  uuid.UUID
		req  CommentRequest
		want error
	}{
		{"nothing said", post.ID, ana, CommentRequest{Body: " \n "}, ErrEmptyComment},
		{"too long", post.ID, ana, CommentRequest{Body: strings.Repeat("á", MaxCommentRunes+1)}, ErrCommentTooLong},
		{"without a name where that is off", elsewhere.ID, ana, CommentRequest{Body: "x", IsAnonymous: true}, ErrAnonNotAllowed},
		{"answering a comment elsewhere", elsewhere.ID, ana, CommentRequest{Body: "x", ParentID: &first.ID}, ErrCommentNotFound},
		{"on a post they do not see", post.ID, stranger, CommentRequest{Body: "x"}, ErrNotFound},
	} {
		if _, err := svc.AddComment(ctx, tc.post, tc.who, tc.req); !errors.Is(err, tc.want) {
			t.Errorf("%s: %v, want %v", tc.name, err, tc.want)
		}
	}
	if err := svc.ReactComment(ctx, first.ID, stranger, []string{"❤️"}); !errors.Is(err, ErrCommentNotFound) {
		t.Errorf("a stranger reacted: %v", err)
	}

	// Private: each their own threads, and the author everything.
	if _, err := svc.SetPolicy(ctx, post.ID, author, PolicyRequest{CommentsPrivate: on(true)}); err != nil {
		t.Fatal(err)
	}
	own := say(rui, CommentRequest{Body: "Só para si, @" + first.AuthorUser})
	if it := feed.take(t, 1)[0]; it.UserID != author {
		t.Fatalf("a private comment told %+v", it)
	}
	if list = read(ana); len(list) != 3 {
		t.Errorf("ana reads %d, want her own thread", len(list))
	}
	if list = read(rui); len(list) != 2 || list[0].ID != hidden.ID || list[1].ID != own.ID {
		t.Errorf("rui reads %+v, want his own", list)
	}
	if len(read(author)) != 4 {
		t.Error("the author does not read them all")
	}
	if _, err := svc.AddComment(ctx, post.ID, ana, CommentRequest{Body: "x", ParentID: &own.ID}); !errors.Is(err, ErrCommentNotFound) {
		t.Errorf("answered a comment they cannot read: %v", err)
	}

	// Off: none for anyone else, and the author can still clean up.
	if _, err := svc.SetPolicy(ctx, post.ID, author, PolicyRequest{AllowComments: on(false), CommentsPrivate: on(false)}); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AddComment(ctx, post.ID, ana, CommentRequest{Body: "x"}); !errors.Is(err, ErrCommentsDisabled) {
		t.Errorf("commenting where it is off: %v", err)
	}
	if len(read(ana)) != 0 || len(read(author)) != 4 {
		t.Error("comments that are off are read, or the author lost them")
	}

	if err := svc.DeleteComment(ctx, first.ID, rui); !errors.Is(err, ErrCommentNotFound) {
		t.Errorf("someone else deleted it: %v", err)
	}
	if err := svc.DeleteComment(ctx, first.ID, author); err != nil {
		t.Fatal(err)
	}
	if list = read(author); len(list) != 1 || list[0].ID != own.ID {
		t.Errorf("left %+v, want the replies gone with it", list)
	}
	// Ana has none left; Rui's anonymous part goes, not the one with his name.
	gone := feed.take(t, 3)
	for _, it := range gone {
		if it.UserID != author || !it.Member.Gone || it.Member.Key == rui {
			t.Errorf("told %+v", it)
		}
	}
}

// Someone named in a comment hears of it only if they see the post.
func TestPostCommentMentions(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	feed := &told{}
	svc := NewService(NewRepository(db)).WithActivity(feed)
	author, ana, rui, stranger := createUser(t, db, "pm_a"), createUser(t, db, "pm_n"), createUser(t, db, "pm_r"), createUser(t, db, "pm_s")
	directChat(t, db, author, ana, "active")
	directChat(t, db, author, rui, "active")
	post := publish(t, db, svc, author, CreateRequest{})
	name := func(id uuid.UUID) (n string) {
		if err := db.QueryRow(ctx, `SELECT '@' || username FROM users WHERE id = $1`, id).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if _, err := svc.AddComment(ctx, post.ID, ana, CommentRequest{Body: strings.Join([]string{name(rui), name(stranger), name(ana)}, " ")}); err != nil {
		t.Fatal(err)
	}
	got := feed.take(t, 2)
	if got[0].UserID != rui || got[0].Kind != activityfeed.PostCommentMention || got[1].UserID != author {
		t.Fatalf("told %+v", got)
	}
}

// Deleting takes what people were told along with it.
func TestDeletingClearsTheActivity(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db))
	author, ana := createUser(t, db, "pd_a"), createUser(t, db, "pd_n")
	directChat(t, db, author, ana, "active")
	post := publish(t, db, svc, author, CreateRequest{})
	c, err := svc.AddComment(ctx, post.ID, ana, CommentRequest{Body: "x"})
	if err != nil {
		t.Fatal(err)
	}
	r, err := svc.AddComment(ctx, post.ID, author, CommentRequest{Body: "y", ParentID: &c.ID})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `
		INSERT INTO activity_items (user_id, kind, post_id, post_comment_id, grouped) VALUES
			($1, 'post_comment', $3, $4, TRUE), ($1, 'post_reaction', $3, NULL, TRUE), ($2, 'post_comment_reply', $3, $5, FALSE)
	`, author, ana, post.ID, c.ID, r.ID); err != nil {
		t.Fatal(err)
	}
	left := func() (n int) {
		if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM activity_items WHERE post_id = $1`, post.ID).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if err := svc.DeleteComment(ctx, c.ID, ana); err != nil || left() != 2 {
		t.Fatalf("after the comment: %v, %d entries left", err, left())
	}
	if err := svc.Delete(ctx, post.ID, author); err != nil || left() != 0 {
		t.Fatalf("after the post: %v, %d entries left", err, left())
	}
}
