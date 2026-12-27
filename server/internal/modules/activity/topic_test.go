package activity

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

func mail(to uuid.UUID, subject string) activityfeed.Item {
	return activityfeed.Item{
		UserID: to, Kind: activityfeed.AppEvent, Preview: subject,
		Detail: `{"app":"gmail","name":"Gmail","event":"new_message"}`,
		Topic: &activityfeed.Topic{Key: "gmail:new_message", Text: func(n int, preview, locale string) (string, string) {
			return "Gmail", fmt.Sprintf("%s %d %s", locale, n, preview)
		}},
	}
}

// What an app tells is one entry until it is read, and buzzes less and less.
func TestTopicEntry(t *testing.T) {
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
	me := createUser(t, pool, "tp_"+uuid.NewString()[:8])
	list := func() []Item {
		page, err := svc.ListPage(ctx, me, PageRequest{IsCursor: true})
		if err != nil {
			t.Fatal(err)
		}
		return page.Items
	}

	svc.Record(ctx, mail(me, "one"), mail(me, "two"), mail(me, "three"))
	if got := list(); len(got) != 1 || got[0].People != 3 || got[0].Preview != "three" || got[0].Actor != nil {
		t.Fatalf("entries = %+v", got)
	}
	if len(out.got) != 1 || out.got[0].body != "pt 1 one" || out.got[0].category != "apps" || out.got[0].data["detail"] == "" {
		t.Fatalf("first push = %+v", out.got)
	}
	if len(waits) != 1 {
		t.Fatalf("%d waiting", len(waits))
	}

	// Read, and another one comes before the push that was waiting: that push
	// tells of the new one, not of what was seen.
	if err := svc.MarkRead(ctx, me, ReadRequest{All: true}); err != nil {
		t.Fatal(err)
	}
	svc.Record(ctx, mail(me, "four"))
	if got := list(); len(got) != 2 || got[0].People != 1 || got[0].Preview != "four" || got[1].People != 3 {
		t.Fatalf("after reading = %+v", got)
	}
	waits[0]()
	if len(out.got) != 2 || out.got[1].body != "pt 1 four" || out.got[1].data["collapse"] != out.got[0].data["collapse"] {
		t.Fatalf("pushes = %+v", out.got)
	}

	// Everything seen: the next is news again, whatever was pushed before.
	if err := svc.MarkRead(ctx, me, ReadRequest{All: true}); err != nil {
		t.Fatal(err)
	}
	svc.Record(ctx, mail(me, "five"))
	if len(out.got) != 3 || out.got[2].body != "pt 1 five" {
		t.Fatalf("pushes = %+v", out.got)
	}

	// With no topic an entry stands on its own, and always buzzes.
	alone := mail(me, "meeting")
	alone.Topic.Key = ""
	svc.Record(ctx, alone, alone)
	if got := list(); len(got) != 5 || len(out.got) != 5 {
		t.Fatalf("%d entries, %d pushes", len(got), len(out.got))
	}
}
