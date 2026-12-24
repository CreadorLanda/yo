package server

import (
	"context"
	"os"
	"slices"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/activity"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/blocks"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/lives"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/messages"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/notifications"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func TestLiveAlertText(t *testing.T) {
	for _, c := range []struct {
		locale, group, by, liveTitle string
		kind                         lives.AlertKind
		title, body                  string
	}{
		{"pt-PT", "", "Ana", "Noite de jogos", lives.AlertStarted, "Ana", "Está em direto: Noite de jogos"},
		{"pt", "Família", "Ana", "", lives.AlertStarted, "Ana · Família", "Está em direto"},
		{"en", "", "Ana", "", lives.AlertCohost, "Ana", "Wants to go live with you"},
		{"", "Family", "", "Quiz", lives.AlertInvite, "Someone", "Invited you to a live: Quiz"},
	} {
		title, body := liveAlertText(c.locale, c.kind, lives.Live{Title: c.liveTitle}, c.group, c.by)
		if title != c.title || body != c.body {
			t.Errorf("%s/%s: %q, %q", c.locale, c.kind, title, body)
		}
	}
}

// A live and a missed call leave an entry in the activity tab of whoever was
// told, and nothing in that of someone who muted the conversation.
func TestLivesAndMissedCallsAreEntries(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	ctx := context.Background()
	pool, err := postgres.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)

	host, friend, quiet := testUser(t, pool, "lv_host"), testUser(t, pool, "lv_friend"), testUser(t, pool, "lv_quiet")
	group := testGroup(t, pool, host, friend)
	if _, err := pool.Exec(ctx, `
		INSERT INTO chat_participants (chat_id, user_id, muted_until) VALUES ($1, $2, NOW() + INTERVAL '1 hour')
	`, group, quiet); err != nil {
		t.Fatal(err)
	}
	chats := messages.NewRepository(pool, "")
	push := notifications.NewService(notifications.NewRepository(pool), nil)
	feed := activity.NewService(activity.NewRepository(pool)).WithNotifier(push)
	alerter := liveAlerter{push: push, activity: feed, chats: chats, blocks: callBlocks{blocks: blocks.NewRepo(pool), chats: chats}}

	live := lives.Live{ID: uuid.New(), HostID: host, HostName: "Host", ChatID: &group, Title: "Noite de jogos"}
	for _, kind := range []lives.AlertKind{lives.AlertStarted, lives.AlertInvite, lives.AlertCohost} {
		alerter.send(ctx, []uuid.UUID{friend, quiet}, kind, live, host, "Host")
	}
	callRinger{repo: chats, push: push, activity: feed}.Missed(ctx, group, []uuid.UUID{friend}, host, "Host", "video")

	page, err := feed.List(ctx, friend, 0, 10)
	if err != nil {
		t.Fatal(err)
	}
	var kinds []string
	for _, it := range page.Items {
		kinds = append(kinds, it.Kind)
		if it.Actor == nil || it.Actor.ID != host || it.ChatID == nil || *it.ChatID != group || it.ChatTitle == "" {
			t.Errorf("%s = %+v", it.Kind, it)
		}
		if it.Kind != "call_missed" && (it.LiveID == nil || *it.LiveID != live.ID || it.Preview != live.Title) {
			t.Errorf("%s does not lead to the live: %+v", it.Kind, it)
		}
	}
	if want := []string{"call_missed", "live_cohost_invite", "live_invite", "live_started"}; !slices.Equal(kinds, want) {
		t.Fatalf("entries = %v, want %v", kinds, want)
	}
	if page.Items[0].Detail != "video" {
		t.Errorf("missed call detail = %q", page.Items[0].Detail)
	}
	if p, _ := feed.List(ctx, quiet, 0, 10); len(p.Items) != 0 {
		t.Errorf("a muted conversation left %+v", p.Items)
	}
}
