package posts

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// fakeStore keeps posts in memory. `owned` is what OwnedMedia answers, which
// is the part every publishing rule turns on.
type fakeStore struct {
	social
	last     newPost
	owned    map[uuid.UUID]string
	posts    map[uuid.UUID]row
	slides   map[uuid.UUID][]uuid.UUID
	lastList ListQuery
}

func newFake() *fakeStore {
	return &fakeStore{
		owned:  map[uuid.UUID]string{},
		posts:  map[uuid.UUID]row{},
		slides: map[uuid.UUID][]uuid.UUID{},
	}
}

func (f *fakeStore) media(kind string) uuid.UUID {
	id := uuid.New()
	f.owned[id] = kind
	return id
}

func (f *fakeStore) OwnedMedia(_ context.Context, _ uuid.UUID, ids []uuid.UUID) (map[uuid.UUID]string, error) {
	out := map[uuid.UUID]string{}
	for _, id := range ids {
		if kind, ok := f.owned[id]; ok {
			out[id] = kind
		}
	}
	return out, nil
}

func (f *fakeStore) Insert(_ context.Context, author uuid.UUID, p newPost) (uuid.UUID, error) {
	id := uuid.New()
	f.last = p
	f.posts[id] = row{ID: id, AuthorID: author, Kind: string(p.Kind), Caption: p.Caption, Visibility: string(p.Visibility), Policy: p.Policy}
	f.slides[id] = p.Media
	return id, nil
}

func (f *fakeStore) Named(context.Context, uuid.UUID, string) (uuid.UUID, error) {
	return uuid.Nil, pgx.ErrNoRows
}

func (f *fakeStore) SetPolicy(context.Context, uuid.UUID, uuid.UUID, PolicyRequest) error {
	return pgx.ErrNoRows
}

func (f *fakeStore) ReactionsFor(context.Context, []uuid.UUID, uuid.UUID) (map[uuid.UUID]left, error) {
	return nil, nil
}

func (f *fakeStore) CommentCounts(context.Context, []uuid.UUID, uuid.UUID) (map[uuid.UUID]int, error) {
	return nil, nil
}

func (f *fakeStore) Get(_ context.Context, id, _ uuid.UUID) (row, error) {
	x, ok := f.posts[id]
	if !ok {
		return row{}, pgx.ErrNoRows
	}
	return x, nil
}

func (f *fakeStore) ListByAuthor(_ context.Context, _ uuid.UUID, q ListQuery) ([]row, error) {
	f.lastList = q
	return nil, nil
}

func (f *fakeStore) Feed(_ context.Context, _ uuid.UUID, q ListQuery) ([]row, error) {
	f.lastList = q
	return nil, nil
}

func (f *fakeStore) MediaFor(_ context.Context, postIDs []uuid.UUID) (map[uuid.UUID][]Media, error) {
	out := map[uuid.UUID][]Media{}
	for _, id := range postIDs {
		for _, m := range f.slides[id] {
			out[id] = append(out[id], Media{ID: m, Kind: f.owned[m]})
		}
	}
	return out, nil
}

func (f *fakeStore) Delete(_ context.Context, id, author uuid.UUID) error {
	x, ok := f.posts[id]
	if !ok || x.AuthorID != author {
		return pgx.ErrNoRows
	}
	delete(f.posts, id)
	return nil
}

func TestCreateCarouselKeepsSlideOrder(t *testing.T) {
	f := newFake()
	svc := &Service{repo: f}
	author := uuid.New()
	ids := []uuid.UUID{f.media("image"), f.media("video"), f.media("image")}

	post, err := svc.Create(context.Background(), author, CreateRequest{
		Kind: KindPost, Caption: "  hello  ", MediaIDs: ids,
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if post.Caption != "hello" {
		t.Errorf("caption = %q, want it trimmed", post.Caption)
	}
	if post.Visibility != VisContacts {
		t.Errorf("visibility = %q, want the contacts default", post.Visibility)
	}
	if !post.IsOwn {
		t.Error("the author's own post is not marked as theirs")
	}
	if len(post.Media) != len(ids) {
		t.Fatalf("got %d slides, want %d", len(post.Media), len(ids))
	}
	for i, m := range post.Media {
		if m.ID != ids[i] {
			t.Errorf("slide %d is %s, want %s", i, m.ID, ids[i])
		}
	}
}

func TestCreateRejects(t *testing.T) {
	f := newFake()
	svc := &Service{repo: f}
	image, video, doc := f.media("image"), f.media("video"), f.media("document")
	notMine := uuid.New()

	eleven := make([]uuid.UUID, MaxMedia+1)
	for i := range eleven {
		eleven[i] = f.media("image")
	}

	cases := []struct {
		name string
		req  CreateRequest
		want error
	}{
		{"unknown kind", CreateRequest{Kind: "story", MediaIDs: []uuid.UUID{image}}, ErrInvalidKind},
		{"unknown audience", CreateRequest{Kind: KindPost, Visibility: "friends", MediaIDs: []uuid.UUID{image}}, ErrInvalidVis},
		{"only these people, and none", CreateRequest{Kind: KindPost, Visibility: VisCustom, MediaIDs: []uuid.UUID{image}}, ErrInvalidAudience},
		// Dropping the list would show it to every contact.
		{"a list without only these people", CreateRequest{
			Kind: KindPost, OnlyShareWith: []uuid.UUID{uuid.New()}, MediaIDs: []uuid.UUID{image},
		}, ErrInvalidAudience},
		{"no media", CreateRequest{Kind: KindPost}, ErrNeedMedia},
		{"too many slides", CreateRequest{Kind: KindPost, MediaIDs: eleven}, ErrTooManyMedia},
		{"same slide twice", CreateRequest{Kind: KindPost, MediaIDs: []uuid.UUID{image, image}}, ErrDuplicateMedia},
		{"someone else's media", CreateRequest{Kind: KindPost, MediaIDs: []uuid.UUID{image, notMine}}, ErrMediaNotOwned},
		{"a document", CreateRequest{Kind: KindPost, MediaIDs: []uuid.UUID{doc}}, ErrUnsupportedType},
		{"reel from a photo", CreateRequest{Kind: KindReel, MediaIDs: []uuid.UUID{image}}, ErrReelNeedsVideo},
		{"reel with two videos", CreateRequest{Kind: KindReel, MediaIDs: []uuid.UUID{video, f.media("video")}}, ErrReelNeedsVideo},
		{"caption too long", CreateRequest{
			Kind: KindPost, MediaIDs: []uuid.UUID{image},
			Caption: strings.Repeat("á", MaxCaptionRunes+1),
		}, ErrCaptionTooLong},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := svc.Create(context.Background(), uuid.New(), tc.req)
			if !errors.Is(err, tc.want) {
				t.Fatalf("err = %v, want %v", err, tc.want)
			}
		})
	}
	if len(f.posts) != 0 {
		t.Fatalf("%d rejected posts were stored", len(f.posts))
	}
}

// What a request leaves out takes the default, so an app from before these
// settings publishes as it always did.
func TestCreateDefaults(t *testing.T) {
	f := newFake()
	svc := &Service{repo: f}
	yes, no := true, false
	for _, tc := range []struct {
		name string
		req  PolicyRequest
		want Policy
	}{
		{"nothing said", PolicyRequest{}, Policy{AllowComments: true, AllowReactions: true}},
		{"all said", PolicyRequest{&no, &yes, &yes, &no}, Policy{AllowAnonymousReplies: true, CommentsPrivate: true}},
	} {
		post, err := svc.Create(context.Background(), uuid.New(), CreateRequest{
			Kind: KindPost, MediaIDs: []uuid.UUID{f.media("image")}, PolicyRequest: tc.req,
		})
		if err != nil || f.last.Policy != tc.want || post.Policy != tc.want {
			t.Errorf("%s: %+v %v, want %+v", tc.name, post.Policy, err, tc.want)
		}
	}
}

func TestCaptionLimitCountsCharactersNotBytes(t *testing.T) {
	f := newFake()
	svc := &Service{repo: f}
	// 2200 two-byte characters: over the limit in bytes, exactly at it in
	// characters, which is what the column's char_length checks.
	_, err := svc.Create(context.Background(), uuid.New(), CreateRequest{
		Kind: KindReel, MediaIDs: []uuid.UUID{f.media("video")},
		Caption: strings.Repeat("á", MaxCaptionRunes),
	})
	if err != nil {
		t.Fatalf("a caption at the limit was refused: %v", err)
	}
}

func TestListClampsPageSize(t *testing.T) {
	f := newFake()
	svc := &Service{repo: f}
	for _, tc := range []struct{ in, want int }{
		{0, DefaultPageSize}, {-3, DefaultPageSize}, {12, 12}, {5000, MaxPageSize},
	} {
		if _, err := svc.ListByAuthor(context.Background(), uuid.New(), ListQuery{Limit: tc.in}); err != nil {
			t.Fatalf("list: %v", err)
		}
		if f.lastList.Limit != tc.want {
			t.Errorf("limit %d reached the store as %d, want %d", tc.in, f.lastList.Limit, tc.want)
		}
	}
	if _, err := svc.ListByAuthor(context.Background(), uuid.New(), ListQuery{Kind: "story"}); !errors.Is(err, ErrInvalidKind) {
		t.Errorf("unknown kind filter: err = %v, want %v", err, ErrInvalidKind)
	}
}

func TestDeleteSomeoneElsesPostReadsAsMissing(t *testing.T) {
	f := newFake()
	svc := &Service{repo: f}
	author := uuid.New()
	post, err := svc.Create(context.Background(), author, CreateRequest{
		Kind: KindPost, MediaIDs: []uuid.UUID{f.media("image")},
	})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if err := svc.Delete(context.Background(), post.ID, uuid.New()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("stranger delete: err = %v, want %v", err, ErrNotFound)
	}
	if err := svc.Delete(context.Background(), post.ID, author); err != nil {
		t.Fatalf("author delete: %v", err)
	}
}

func TestHowLongAPostIsAmongTheStories(t *testing.T) {
	for asked, want := range map[int]int{0: 24, 1: 1, 48: 48, 72: 72, 500: 72, -3: 1} {
		f := newFake()
		svc := &Service{repo: f}
		if _, err := svc.Create(context.Background(), uuid.New(), CreateRequest{
			Kind: KindPost, MediaIDs: []uuid.UUID{f.media("image")}, StoriesHours: asked,
		}); err != nil {
			t.Fatalf("create with %d hours: %v", asked, err)
		}
		if f.last.StoriesHours != want {
			t.Errorf("%d hours asked, %d given, want %d", asked, f.last.StoriesHours, want)
		}
	}
}
