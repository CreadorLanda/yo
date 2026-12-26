package channels

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestLinkCardTakesOnlyWhatAReaderMaySee(t *testing.T) {
	good := LinkCard{URL: "https://exemplo.ao/noticia", Title: "Notícia"}
	mine := "/api/media/" + uuid.NewString()
	for name, tc := range map[string]struct {
		change func(*LinkCard)
		want   bool
	}{
		"plain":             {func(*LinkCard) {}, true},
		"our picture":       {func(c *LinkCard) { c.Image = mine }, true},
		"our picture, file": {func(c *LinkCard) { c.Image = mine + "/file" }, true},
		"another site":      {func(c *LinkCard) { c.Image = "https://exemplo.ao/a.jpg" }, false},
		"dressed as ours":   {func(c *LinkCard) { c.Image = "https://exemplo.ao" + mine }, false},
		"past the id":       {func(c *LinkCard) { c.Image = mine + "/../../x" }, false},
		"no title":          {func(c *LinkCard) { c.Title = "" }, false},
		"script":            {func(c *LinkCard) { c.URL = "javascript:alert(1)" }, false},
		"no host":           {func(c *LinkCard) { c.URL = "https:///x" }, false},
		"with a password":   {func(c *LinkCard) { c.URL = "https://a:b@exemplo.ao" }, false},
		"long title":        {func(c *LinkCard) { c.Title = strings.Repeat("ã", maxCardTitle) }, true},
		"title too long":    {func(c *LinkCard) { c.Title = strings.Repeat("ã", maxCardTitle+1) }, false},
	} {
		c := good
		tc.change(&c)
		if got := c.valid(); got != tc.want {
			t.Errorf("%s: valid = %v, want %v", name, got, tc.want)
		}
	}
}

func upload(t *testing.T, pool *pgxpool.Pool, owner uuid.UUID) (uuid.UUID, string) {
	t.Helper()
	var id uuid.UUID
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO media_objects (owner_id, kind, mime_type, storage_path, expires_at)
		VALUES ($1, 'image', 'image/jpeg', 'x', NOW() + INTERVAL '30 days') RETURNING id
	`, owner).Scan(&id); err != nil {
		t.Fatal(err)
	}
	return id, "/api/media/" + id.String() + "/file"
}

func TestAPostGetsItsCard(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	owner := createUser(t, pool, "card_owner_"+uuid.NewString()[:8])
	reader := createUser(t, pool, "card_reader_"+uuid.NewString()[:8])
	svc := NewService(NewRepository(pool))
	ch, err := svc.Create(ctx, owner, CreateChannelRequest{Name: "Notícias", Handle: "cards_" + uuid.NewString()[:8], WhoCanPost: PostAdmins})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Follow(ctx, ch.ID, reader); err != nil {
		t.Fatal(err)
	}
	news := &recordingBroadcaster{}
	svc.broadcaster = news

	post, err := svc.CreatePost(ctx, ch.ID, owner, CreatePostRequest{Text: "https://exemplo.ao/noticia", CardPending: true})
	if err != nil {
		t.Fatal(err)
	}
	if !post.CardPending {
		t.Fatal("followers are not told that a card is coming")
	}
	if p, err := svc.repo.GetPost(ctx, post.ID); err != nil || p.CardPending || p.LinkPreview != nil {
		t.Fatalf("stored post = %+v, err %v; the wait is only for the news", p, err)
	}

	if told, ok := news.payload.(Post); news.typ != "channel.post.new" || !ok || !told.CardPending {
		t.Fatalf("event = %s %+v; want the news of a post with its card on the way", news.typ, news.payload)
	}

	picture, path := upload(t, pool, owner)
	card := LinkCard{URL: "https://exemplo.ao/noticia", Title: " Notícia ", Site: "Exemplo", Image: path}
	if err := svc.SetPostCard(ctx, post.ID, reader, card); !errors.Is(err, ErrForbidden) {
		t.Fatalf("a follower put a card on it: %v", err)
	}
	_, theirs := upload(t, pool, reader)
	if err := svc.SetPostCard(ctx, post.ID, owner, LinkCard{URL: card.URL, Title: "x", Image: theirs}); !errors.Is(err, ErrInvalidCard) {
		t.Fatalf("somebody else's file on a card: %v", err)
	}
	if err := svc.SetPostCard(ctx, uuid.New(), owner, card); !errors.Is(err, ErrNotFound) {
		t.Fatalf("a card on nothing: %v", err)
	}
	if err := svc.SetPostCard(ctx, post.ID, owner, card); err != nil {
		t.Fatal(err)
	}
	if sent, ok := news.payload.(PostCard); news.typ != "channel.post.card" || !ok || sent.PostID != post.ID || len(news.users) != 2 {
		t.Fatalf("last event = %s %+v to %d people", news.typ, news.payload, len(news.users))
	}

	posts, err := svc.repo.ListPosts(ctx, ch.ID, reader, 10)
	if err != nil || len(posts) != 1 {
		t.Fatalf("posts %d, err %v", len(posts), err)
	}
	var stored LinkCard
	if err := json.Unmarshal(posts[0].LinkPreview, &stored); err != nil {
		t.Fatal(err)
	}
	if stored.Title != "Notícia" || stored.Image != path {
		t.Fatalf("stored card = %+v", stored)
	}
	var kept bool
	if err := pool.QueryRow(ctx, `SELECT keep_forever FROM media_objects WHERE id = $1`, picture).Scan(&kept); err != nil || !kept {
		t.Fatalf("the picture would be gone in a month: kept %v, err %v", kept, err)
	}

	// The link was edited to a page that has no card.
	if err := svc.SetPostCard(ctx, post.ID, owner, LinkCard{}); err != nil {
		t.Fatal(err)
	}
	if sent, ok := news.payload.(PostCard); !ok || sent.Card != nil {
		t.Fatalf("followers would wait for a card that will not come: %+v", news.payload)
	}
	if p, err := svc.repo.GetPost(ctx, post.ID); err != nil || p.LinkPreview != nil {
		t.Fatalf("the old card stayed: %s, err %v", p.LinkPreview, err)
	}
}
