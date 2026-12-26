package activity

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
)

func reaction(to, from, story uuid.UUID, emojis string) activityfeed.Item {
	return activityfeed.Item{
		UserID: to, ActorID: &from, Kind: activityfeed.StoryReaction, StoryID: &story, Detail: emojis,
		Member: &activityfeed.Member{Key: from, Once: true, Gone: emojis == ""},
	}
}

// Many reactions to a story are one entry: who came last, how many people and
// which emoji. Changing one, or taking it back, corrects it without news.
func TestManyReactionsAreOneEntry(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	out := &sent{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(out)
	me := createUser(t, pool, "sh_me_"+uuid.NewString()[:8])
	story := uuid.New()
	var who []uuid.UUID
	for i := range 5 {
		who = append(who, createUser(t, pool, fmt.Sprintf("sh_%d_%s", i, uuid.NewString()[:8])))
	}
	one := func() Item {
		t.Helper()
		page, err := svc.ListPage(ctx, me, PageRequest{IsCursor: true})
		if err != nil || len(page.Items) != 1 {
			t.Fatalf("list = %v %+v", err, page.Items)
		}
		return page.Items[0]
	}

	for i, id := range who {
		emoji := "🔥"
		if i == 1 {
			emoji = "😂 ❤️"
		}
		svc.Record(ctx, reaction(me, id, story, emoji))
	}
	it := one()
	if it.People != 5 || it.Actor == nil || it.Actor.ID != who[4] || len(it.Actors) != actorsShown || it.Actors[1].ID != who[3] ||
		len(it.Emojis) != 3 || it.Emojis[0] != (EmojiCount{"🔥", 4}) {
		t.Fatalf("entry = %+v", it)
	}

	if err := svc.MarkRead(ctx, me, ReadRequest{Kind: string(activityfeed.StoryReaction), StoryID: &story}); err != nil {
		t.Fatal(err)
	}
	out.live = nil
	svc.Record(ctx, reaction(me, who[4], story, "👏"), reaction(me, who[0], story, ""), reaction(me, who[0], story, "🔥"))
	if it = one(); !it.Read || it.People != 5 || it.Actor.ID != who[4] || it.Detail != "👏" {
		t.Fatalf("after corrections = %+v", it)
	}
	for _, typ := range out.live {
		if typ != "activity.changed" {
			t.Fatalf("a correction went out as %v", out.live)
		}
	}

	for _, id := range who {
		svc.Record(ctx, reaction(me, id, story, ""))
	}
	if page, _ := svc.ListPage(ctx, me, PageRequest{IsCursor: true}); len(page.Items) != 0 || page.Unread != 0 {
		t.Fatalf("everyone took it back, and left %+v", page)
	}
}

// News brings the entry back to the top, unread, and paging does not lose or
// repeat anything on the way.
func TestSharedEntryMovesUp(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	me := createUser(t, pool, "mv_me_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "mv_a_"+uuid.NewString()[:8])
	story := uuid.New()
	comment := func(id int64, text string) activityfeed.Item {
		return activityfeed.Item{UserID: me, ActorID: &ana, Kind: activityfeed.StoryComment, StoryID: &story,
			StoryCommentID: &id, Preview: text, Member: &activityfeed.Member{Key: ana}}
	}
	svc.Record(ctx, comment(1, "first"))
	for range 3 {
		svc.Record(ctx, activityfeed.Item{UserID: me, ActorID: &ana, Kind: activityfeed.StoryMention, StoryID: &story})
	}
	if err := svc.MarkRead(ctx, me, ReadRequest{All: true}); err != nil {
		t.Fatal(err)
	}
	svc.Record(ctx, comment(2, "second"),
		activityfeed.Item{UserID: me, Kind: activityfeed.StoryRecap, Detail: "{}", Read: true, Silent: true})

	seen := map[int64]bool{}
	var kinds []string
	req := PageRequest{IsCursor: true, Limit: 2}
	for {
		page, err := svc.ListPage(ctx, me, req)
		if err != nil {
			t.Fatal(err)
		}
		if page.Unread != 1 {
			t.Fatalf("unread = %d, want only the new comment", page.Unread)
		}
		if len(page.Items) == 0 {
			break
		}
		for _, it := range page.Items {
			if seen[it.ID] {
				t.Fatalf("entry %d came twice", it.ID)
			}
			seen[it.ID] = true
			kinds = append(kinds, it.Kind)
		}
		req.Before = page.Next
	}
	if len(kinds) != 5 || kinds[0] != "story_recap" || kinds[1] != "story_comment" {
		t.Fatalf("order = %v", kinds)
	}

	// A released app pages by the last id, and has no words for a recap.
	page, _ := svc.List(ctx, me, 0, 2)
	if len(page.Items) != 2 || page.Items[0].Kind != "story_comment" || page.Items[0].Preview != "second" || page.Items[0].People != 1 {
		t.Fatalf("old app sees %+v", page.Items)
	}
	rest, _ := svc.List(ctx, me, page.Items[1].ID, 10)
	if len(rest.Items) != 2 {
		t.Fatalf("old app's second page = %+v", rest.Items)
	}
}

// A filter narrows every page of the list, and never the number that is unread.
func TestListOfSomeKinds(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	me := createUser(t, pool, "fl_me_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "fl_a_"+uuid.NewString()[:8])
	story, chat := uuid.New(), uuid.New()
	mention := activityfeed.Item{UserID: me, ActorID: &ana, Kind: activityfeed.StoryMention, StoryID: &story}
	call := activityfeed.Item{UserID: me, ActorID: &ana, Kind: activityfeed.CallMissed, ChatID: &chat, Detail: "voice"}
	svc.Record(ctx, mention, call, mention, call, activityfeed.Item{UserID: me, Kind: activityfeed.NewLogin, Preview: "Pixel"})

	list := func(req PageRequest) []Item {
		t.Helper()
		var out []Item
		for req.IsCursor, req.Limit = true, 1; ; {
			page, err := svc.ListPage(ctx, me, req)
			if err != nil {
				t.Fatal(err)
			}
			if page.Unread != len(all(t, svc, me, true)) {
				t.Fatalf("unread = %d", page.Unread)
			}
			if len(page.Items) == 0 {
				return out
			}
			out, req.Before = append(out, page.Items...), page.Next
		}
	}
	calls := list(PageRequest{Kinds: []string{"call_missed"}})
	if len(calls) != 2 || calls[0].Kind != "call_missed" || calls[1].Kind != "call_missed" {
		t.Fatalf("calls: %+v", calls)
	}
	if err := svc.MarkRead(ctx, me, ReadRequest{IDs: []int64{calls[0].ID}}); err != nil {
		t.Fatal(err)
	}
	if got := list(PageRequest{Kinds: []string{"call_missed", "new_login"}, Unread: true}); len(got) != 2 || got[0].Kind != "new_login" || got[1].ID != calls[1].ID {
		t.Fatalf("unread calls and sign-ins: %+v", got)
	}
	if got := list(PageRequest{Unread: true}); len(got) != 4 {
		t.Fatalf("unread: %+v", got)
	}
	if got := list(PageRequest{Kinds: []string{"no_such_kind"}}); len(got) != 0 {
		t.Fatalf("no such kind: %+v", got)
	}
}

func all(t *testing.T, svc *Service, who uuid.UUID, unread bool) []Item {
	t.Helper()
	page, err := svc.ListPage(context.Background(), who, PageRequest{IsCursor: true, Limit: 50, Unread: unread})
	if err != nil {
		t.Fatal(err)
	}
	return page.Items
}

func TestKindsOfARequest(t *testing.T) {
	if got := kindsOf(""); got != nil {
		t.Errorf("none: %v", got)
	}
	if got := kindsOf("a,b"); len(got) != 2 || got[1] != "b" {
		t.Errorf("two: %v", got)
	}
	if got := kindsOf(strings.Repeat("a,", 5000)); len(got) != maxKinds || got[maxKinds-1] != "a" {
		t.Errorf("too many: %d", len(got))
	}
}

// The first reaction buzzes at once; the rest are told together later, and not
// at all when they were seen meanwhile.
func TestSharedEntryBuzzesOnce(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	out := &buzzes{}
	svc := NewService(NewRepository(pool)).WithNotifier(out).WithLocales(fixedLocale("pt"))
	clock := time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC)
	svc.now = func() time.Time { return clock }
	var waits []func()
	svc.groups.after = func(d time.Duration, f func()) {
		waits = append(waits, func() { clock = clock.Add(d); f() })
	}
	me := createUser(t, pool, "bz_me_"+uuid.NewString()[:8])
	story := uuid.New()
	var last string
	join := func(n int) {
		for range n {
			last = "bz_" + uuid.NewString()[:8]
			svc.Record(ctx, reaction(me, createUser(t, pool, last), story, "🔥"))
			clock = clock.Add(time.Second)
		}
	}
	join(1)
	if len(out.got) != 1 || out.got[0].title != last || out.got[0].body != "Reagiu 🔥 à tua story" {
		t.Fatalf("first = %+v", out.got)
	}
	join(30)
	if len(out.got) != 1 || len(waits) != 1 {
		t.Fatalf("%d pushes and %d waiting after 30 more", len(out.got), len(waits))
	}
	waits[0]()
	if len(out.got) != 2 || out.got[1].title != last+" e mais 30 pessoas" || out.got[1].body != "Reagiram 🔥 à tua story" ||
		out.got[1].data["collapse"] != "story_reaction:"+story.String() {
		t.Fatalf("together = %+v", out.got[1:])
	}
	join(1)
	if len(out.got) != 2 || len(waits) != 2 {
		t.Fatalf("buzzed again too soon: %+v", out.got)
	}
	if err := svc.MarkRead(ctx, me, ReadRequest{All: true}); err != nil {
		t.Fatal(err)
	}
	waits[1]()
	if len(out.got) != 2 {
		t.Fatalf("told what was already seen: %+v", out.got[2:])
	}
}

// Someone who was not chosen takes no turn: the ones who were are told when they
// would have been anyway.
func TestNotChosenTakesNoTurn(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	me, ana, bia := createUser(t, pool, "nt_me_"+uuid.NewString()[:8]), createUser(t, pool, "nt_ana_"+uuid.NewString()[:8]), createUser(t, pool, "nt_bia_"+uuid.NewString()[:8])
	out := &buzzes{only: []string{pushfrom.ID(pushfrom.Person, &ana)}}
	svc := NewService(NewRepository(pool)).WithNotifier(out)
	clock := time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC)
	svc.now = func() time.Time { return clock }
	var waits []func()
	svc.groups.after = func(d time.Duration, f func()) {
		waits = append(waits, func() { clock = clock.Add(d); f() })
	}
	story := uuid.New()
	comment := func(from uuid.UUID, text string) {
		clock = clock.Add(time.Second)
		svc.Record(ctx, activityfeed.Item{UserID: me, ActorID: &from, Kind: activityfeed.StoryComment, StoryID: &story, Preview: text,
			Member: &activityfeed.Member{Key: uuid.New()}})
	}
	comment(bia, "1")
	if len(out.got) != 0 || len(waits) != 0 {
		t.Fatalf("not chosen: %+v, %d waiting", out.got, len(waits))
	}
	comment(ana, "2")
	if len(out.got) != 1 {
		t.Fatal("the chosen one waited for somebody who is not heard")
	}
	comment(bia, "3")
	comment(ana, "4")
	if len(out.got) != 1 || len(waits) != 1 {
		t.Fatalf("while quiet: %d pushes, %d waiting", len(out.got), len(waits))
	}
	waits[0]()
	if from, _ := pushfrom.Take(out.got[len(out.got)-1].data); len(out.got) != 2 || !slices.Contains(from, out.only[0]) {
		t.Fatalf("told later as from %v, %d pushes", from, len(out.got))
	}
	page, err := svc.List(ctx, me, 0, 10)
	if err != nil || len(page.Items) != 1 {
		t.Fatalf("both are still in the tab: %v %+v", err, page.Items)
	}
}

func TestSharedPushText(t *testing.T) {
	ana, rui := Actor{Name: "Ana"}, Actor{Username: "rui"}
	it := Item{Kind: string(activityfeed.StoryComment), People: 2, Actor: &ana, Actors: []Actor{ana, rui}, Preview: "Que lindo"}
	for _, c := range []struct {
		change      func()
		lang        string
		title, body string
	}{
		{func() {}, "pt", "Ana e @rui", "Comentaram a tua story: Que lindo"},
		{func() {}, "en", "Ana and @rui", "Commented on your story: Que lindo"},
		{func() { it.People = 31 }, "en", "Ana and 30 others", "Commented on your story: Que lindo"},
		// One of two is anonymous: counted, never named.
		{func() { it.People, it.Actors = 2, []Actor{ana} }, "pt", "Ana e mais 1 pessoa", "Comentaram a tua story: Que lindo"},
		{func() { it.People, it.Actor, it.Actors = 1, nil, nil }, "pt", "Alguém", "Comentou a tua story: Que lindo"},
	} {
		c.change()
		if title, body := pushText(it, c.lang); title != c.title || body != c.body {
			t.Errorf("%s: %q / %q, want %q / %q", c.lang, title, body, c.title, c.body)
		}
	}
}

// A profile's post is shared the same way as a story: one entry for each kind,
// read apart from the ones of other posts, and pushed with words of its own.
func TestPostEntriesAreShared(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	out := &buzzes{}
	svc := NewService(NewRepository(pool)).WithNotifier(out).WithLocales(fixedLocale("pt"))
	me := createUser(t, pool, "po_me_"+uuid.NewString()[:8])
	ana := createUser(t, pool, "po_a_"+uuid.NewString()[:8])
	rui := createUser(t, pool, "po_r_"+uuid.NewString()[:8])
	post, other := uuid.New(), uuid.New()
	react := func(who, to uuid.UUID, emoji string) activityfeed.Item {
		return activityfeed.Item{UserID: me, ActorID: &who, Kind: activityfeed.PostReaction, PostID: &to, Detail: emoji,
			Member: &activityfeed.Member{Key: who, Once: true, Gone: emoji == ""}}
	}
	comment := int64(7)
	svc.Record(ctx, react(ana, post, "🔥"), react(rui, post, "❤️"), react(ana, other, "👏"), activityfeed.Item{
		UserID: me, ActorID: &rui, Kind: activityfeed.PostComment, PostID: &post, PostCommentID: &comment, Preview: "Que lindo",
		Member: &activityfeed.Member{Key: rui},
	})
	page, err := svc.ListPage(ctx, me, PageRequest{IsCursor: true})
	if err != nil || len(page.Items) != 3 || page.Unread != 3 {
		t.Fatalf("list = %v %+v", err, page.Items)
	}
	said, shared := page.Items[0], page.Items[2]
	if shared.People != 2 || *shared.PostID != post || len(shared.Emojis) != 2 || shared.Actor.ID != rui {
		t.Fatalf("shared = %+v", shared)
	}
	if said.PostCommentID == nil || *said.PostCommentID != comment || said.StoryCommentID != nil {
		t.Fatalf("comment = %+v", said)
	}
	if len(out.got) != 3 || out.got[0].body != "Reagiu 🔥 à sua publicação" || out.got[2].body != "Comentou a sua publicação: Que lindo" ||
		out.got[2].data["post_comment_id"] != "7" || out.got[2].data["collapse"] != "post_comment:"+post.String() {
		t.Fatalf("pushes = %+v", out.got)
	}
	if err := svc.MarkRead(ctx, me, ReadRequest{Kind: string(activityfeed.PostReaction), PostID: &post}); err != nil {
		t.Fatal(err)
	}
	if n, err := svc.Unread(ctx, me); err != nil || n != 2 {
		t.Fatalf("unread = %d %v, want the other post's and the comment", n, err)
	}
	svc.Record(ctx, react(ana, other, ""))
	if page, _ = svc.ListPage(ctx, me, PageRequest{IsCursor: true}); len(page.Items) != 2 {
		t.Fatalf("taken back, and left %+v", page.Items)
	}
}
