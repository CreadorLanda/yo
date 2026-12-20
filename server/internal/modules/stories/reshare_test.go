package stories

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestMentionKindOf(t *testing.T) {
	cases := []struct {
		name    string
		kind    Kind
		caption string
		user    string
		want    string
	}{
		{"typed handle", KindImage, "dinner with @Ana.", "ana", MentionCaption},
		{"a longer handle is someone else", KindImage, "with @anabela", "ana", ""},
		{"an email is not a mention", KindImage, "mail ana@ana.com", "ana", ""},
		{"sticker", KindImage, `{"v":2,"text":"","stickers":[{"type":"mention","username":"@Ana"}]}`, "ana", MentionSticker},
		{"sticker wins over the text", KindVideo, `{"v":2,"text":"hi @ana","stickers":[{"type":"mention","username":"ana"}]}`, "ana", MentionSticker},
		{"older single mention field", KindImage, `{"text":"","mention":"ana"}`, "ana", MentionSticker},
		{"in a question", KindImage, `{"v":2,"text":"","stickers":[{"type":"question","q":"@ana what now?"}]}`, "ana", MentionCaption},
		{"someone else's sticker", KindImage, `{"v":2,"text":"","stickers":[{"type":"mention","username":"rui"}]}`, "ana", ""},
		{"no username", KindImage, "@ana", "", ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := mentionKindOf(tc.kind, tc.caption, tc.user); got != tc.want {
				t.Fatalf("mentionKindOf = %q, want %q", got, tc.want)
			}
		})
	}
}

// TestMentionReshare is #655's promise: only someone a story names may add
// it to their own, only while its author allows it, and the reshare never
// reaches anyone the original's author hid it from or blocked, even after
// the original is gone.
func TestMentionReshare(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := &pushRecorder{sent: map[uuid.UUID]map[string]string{}, done: make(chan struct{}, 32)}
	svc := NewService(NewRepository(pool), nil).WithNotifier(rec)

	author := createUser(t, pool, "rs_a_"+uuid.NewString()[:8])
	mentionedName := "rs_m_" + uuid.NewString()[:8]
	mentioned := createUser(t, pool, mentionedName)
	stranger := createUser(t, pool, "rs_s_"+uuid.NewString()[:8])
	hidden := createUser(t, pool, "rs_h_"+uuid.NewString()[:8])
	blocked := createUser(t, pool, "rs_b_"+uuid.NewString()[:8])
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, author, blocked); err != nil {
		t.Fatalf("block: %v", err)
	}

	sticker := `{"v":2,"text":"","stickers":[{"type":"mention","username":"@` + mentionedName + `"}]}`
	original, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindImage, MediaURL: "/api/media/" + uuid.NewString() + "/file",
		Caption: sticker, Visibility: VisPublic, HideFrom: []uuid.UUID{hidden},
	})
	if err != nil {
		t.Fatalf("Create original: %v", err)
	}
	if !original.AllowMentionReshare {
		t.Fatal("resharing is on by default")
	}

	seen, err := svc.Get(ctx, original.ID, mentioned)
	if err != nil {
		t.Fatalf("Get as mentioned: %v", err)
	}
	if !seen.MentionsMe || seen.MentionKind != MentionSticker || !seen.CanReshare {
		t.Fatalf("mentioned reader sees mentions_me=%v kind=%q can_reshare=%v", seen.MentionsMe, seen.MentionKind, seen.CanReshare)
	}
	other, err := svc.Get(ctx, original.ID, stranger)
	if err != nil {
		t.Fatalf("Get as stranger: %v", err)
	}
	if other.MentionsMe || other.CanReshare {
		t.Fatal("someone the story does not name is told it names them")
	}

	reshareOf := func(user, id uuid.UUID, req CreateRequest) (Story, error) {
		req.ResharedFromStoryID = &id
		if req.Kind == "" {
			req.Kind, req.MediaURL, req.Caption = KindImage, original.MediaURL, sticker
		}
		return svc.Create(ctx, user, req)
	}
	if _, err := reshareOf(stranger, original.ID, CreateRequest{Visibility: VisPublic}); !errors.Is(err, ErrReshareNotAllowed) {
		t.Fatalf("reshare by someone not named: %v, want ErrReshareNotAllowed", err)
	}
	if _, err := reshareOf(author, original.ID, CreateRequest{Visibility: VisPublic}); !errors.Is(err, ErrReshareNotAllowed) {
		t.Fatalf("reshare of one's own story: %v, want ErrReshareNotAllowed", err)
	}
	if _, err := reshareOf(mentioned, original.ID, CreateRequest{Visibility: VisPublic, IsAnonymous: true}); !errors.Is(err, ErrReshareNotAllowed) {
		t.Fatalf("anonymous reshare: %v, want ErrReshareNotAllowed", err)
	}
	if _, err := reshareOf(mentioned, original.ID, CreateRequest{Visibility: VisPublic, MomentVisibility: MomentPublic}); !errors.Is(err, ErrReshareNotAllowed) {
		t.Fatalf("reshare kept as a moment: %v, want ErrReshareNotAllowed", err)
	}

	// Shared with the very people the original's author kept out, and one
	// stranger: only the stranger gets it, and the author always does.
	reshare, err := reshareOf(mentioned, original.ID, CreateRequest{
		Visibility: VisCustom, OnlyShareWith: []uuid.UUID{stranger, hidden, blocked},
	})
	if err != nil {
		t.Fatalf("reshare: %v", err)
	}
	if reshare.ResharedFrom == nil || reshare.ResharedFrom.AuthorID != author ||
		reshare.ResharedFrom.StoryID == nil || *reshare.ResharedFrom.StoryID != original.ID {
		t.Fatalf("reshared_from = %+v", reshare.ResharedFrom)
	}
	if reshare.Viewers != 0 || len(reshare.Reactions) != 0 {
		t.Fatal("a reshare starts with the original's views or reactions")
	}
	canGet := func(viewer, id uuid.UUID) bool {
		t.Helper()
		_, err := svc.Get(ctx, id, viewer)
		if err != nil && !errors.Is(err, ErrNotFound) {
			t.Fatalf("Get: %v", err)
		}
		return err == nil
	}
	for name, c := range map[string]struct {
		viewer uuid.UUID
		want   bool
	}{
		"stranger on the list":     {stranger, true},
		"hidden from the original": {hidden, false},
		"blocked by its author":    {blocked, false},
		"the original's author":    {author, true},
	} {
		if got := canGet(c.viewer, reshare.ID); got != c.want {
			t.Errorf("%s sees the reshare = %v, want %v", name, got, c.want)
		}
	}
	if _, err := reshareOf(stranger, reshare.ID, CreateRequest{Visibility: VisPublic}); !errors.Is(err, ErrReshareNotAllowed) {
		t.Fatalf("reshare of a reshare: %v, want ErrReshareNotAllowed", err)
	}
	if _, err := svc.SetMoment(ctx, reshare.ID, mentioned, MomentPublic); !errors.Is(err, ErrNotFound) {
		t.Fatalf("a reshare kept as a moment: %v, want ErrNotFound", err)
	}

	deadline := time.Now().Add(5 * time.Second)
	for {
		rec.mu.Lock()
		got := rec.sent[author]
		rec.mu.Unlock()
		if got["type"] == "story.reshared" && got["story_id"] == reshare.ID.String() {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("push to the original's author = %v", got)
		}
		time.Sleep(50 * time.Millisecond)
	}

	// Switched off: still named, no longer reshareable.
	closed, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindImage, MediaURL: original.MediaURL, Caption: sticker, Visibility: VisPublic,
		AllowMentionReshare: new(bool),
	})
	if err != nil {
		t.Fatalf("Create closed: %v", err)
	}
	seen, err = svc.Get(ctx, closed.ID, mentioned)
	if err != nil {
		t.Fatalf("Get closed: %v", err)
	}
	if !seen.MentionsMe || seen.CanReshare {
		t.Fatalf("switched off: mentions_me=%v can_reshare=%v", seen.MentionsMe, seen.CanReshare)
	}
	if _, err := reshareOf(mentioned, closed.ID, CreateRequest{Visibility: VisPublic}); !errors.Is(err, ErrReshareNotAllowed) {
		t.Fatalf("reshare switched off: %v, want ErrReshareNotAllowed", err)
	}

	// The account default applies when a publish does not say.
	if _, err := pool.Exec(ctx, `UPDATE users SET story_mention_reshare = FALSE WHERE id = $1`, author); err != nil {
		t.Fatalf("default off: %v", err)
	}
	byDefault, err := svc.Create(ctx, author, CreateRequest{Kind: KindImage, MediaURL: original.MediaURL, Caption: sticker, Visibility: VisPublic})
	if err != nil {
		t.Fatalf("Create by default: %v", err)
	}
	if byDefault.AllowMentionReshare {
		t.Fatal("the author's default was not applied")
	}

	// The original goes: the reshare keeps whose it was, loses the link, and
	// the author's block still holds.
	if err := svc.Delete(ctx, original.ID, author); err != nil {
		t.Fatalf("Delete original: %v", err)
	}
	after, err := svc.Get(ctx, reshare.ID, stranger)
	if err != nil {
		t.Fatalf("Get reshare after delete: %v", err)
	}
	if after.ResharedFrom == nil || after.ResharedFrom.StoryID != nil || after.ResharedFrom.AuthorID != author {
		t.Fatalf("reshared_from after the original is gone = %+v", after.ResharedFrom)
	}
	if canGet(blocked, reshare.ID) || canGet(hidden, reshare.ID) {
		t.Fatal("the original's protections ended with it")
	}
}
