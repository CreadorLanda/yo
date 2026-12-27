package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

type feed struct{ items []activityfeed.Item }

func (f *feed) Record(_ context.Context, items ...activityfeed.Item) {
	f.items = append(f.items, items...)
}

func (f *feed) take(t *testing.T, n int) []activityfeed.Item {
	t.Helper()
	got := f.items
	f.items = nil
	if len(got) != n {
		t.Fatalf("%d entries, want %d: %+v", len(got), n, got)
	}
	return got
}

type memoryOnce struct {
	mu   sync.Mutex
	seen map[string]bool
}

func (o *memoryOnce) Claim(_ context.Context, key string, _ time.Duration) (bool, error) {
	o.mu.Lock()
	defer o.mu.Unlock()
	if o.seen[key] {
		return false, nil
	}
	o.seen[key] = true
	return true, nil
}

func (o *memoryOnce) Release(_ context.Context, key string) error {
	o.mu.Lock()
	defer o.mu.Unlock()
	delete(o.seen, key)
	return nil
}

type rig struct {
	t    *testing.T
	pool *pgxpool.Pool
	fake *connectors.Fake
	feed *feed
	svc  *Service
	next int
}

func newRig(t *testing.T) *rig {
	pool := testDB(t)
	r := &rig{t: t, pool: pool, fake: connectors.NewFake(), feed: &feed{}}
	r.svc = NewService(NewRepository(pool), r.fake, "zwosocial://connections/callback").
		WithEvents(r.feed, &memoryOnce{seen: map[string]bool{}})
	return r
}

// connect links an app, and returns the account's id at the provider.
func (r *rig) connect(me uuid.UUID, slug string) (ToolkitView, string) {
	r.t.Helper()
	ctx := context.Background()
	if _, err := r.svc.Link(ctx, me, slug, ""); err != nil {
		r.t.Fatalf("link: %v", err)
	}
	row, err := NewRepository(r.pool).Get(ctx, me, slug)
	if err != nil {
		r.t.Fatal(err)
	}
	r.fake.Finish(row.ProviderAccountID)
	v, err := r.svc.Confirm(ctx, me, slug)
	if err != nil {
		r.t.Fatalf("confirm: %v", err)
	}
	return v, row.ProviderAccountID
}

func (r *rig) deliver(d connectors.Delivery) error {
	r.t.Helper()
	if d.ID == "" {
		r.next++
		d.ID = fmt.Sprintf("msg_%d", r.next)
	}
	body, _ := json.Marshal(d)
	return r.svc.Receive(context.Background(), http.Header{"Signature": {"signed"}}, body)
}

// subscription is the id of the only live one for an event.
func (r *rig) subscription(account, event string) string {
	r.t.Helper()
	for id, s := range r.fake.Subscriptions {
		if s.AccountID == account && s.Event == event {
			return id
		}
	}
	r.t.Fatalf("%s is not subscribed: %v", event, r.fake.Subscriptions)
	return ""
}

func eventOf(t *testing.T, v ToolkitView, key string) EventView {
	t.Helper()
	for _, e := range v.Events {
		if e.Key == key {
			return e
		}
	}
	t.Fatalf("no event %s in %+v", key, v.Events)
	return EventView{}
}

func yes() *bool { b := true; return &b }
func no() *bool  { b := false; return &b }

// Connecting an app turns its events on; each one is an entry, once, for the
// person it is about and nobody else.
func TestEventsFromAConnectedApp(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	me := createUser(t, r.pool, "ev_me_"+uuid.NewString()[:8])
	other := createUser(t, r.pool, "ev_ot_"+uuid.NewString()[:8])
	v, account := r.connect(me, "gmail")
	r.connect(other, "gmail")
	if !eventOf(t, v, "new_message").On {
		t.Fatalf("not told of anything: %+v", v)
	}
	sub := r.subscription(account, "GMAIL_NEW_GMAIL_MESSAGE")
	mail := connectors.Delivery{
		ID: "same", Kind: connectors.DeliveryEvent, User: me.String(), AccountID: account, SubscriptionID: sub, Event: "GMAIL_NEW_GMAIL_MESSAGE",
		Data: map[string]any{"sender": `"Ana Lima" <ana@example.com>`, "subject": "Reunião\n amanhã", "message_text": "the secret body", "thread_id": "t1"},
	}
	// The provider may send one again.
	for range 2 {
		if err := r.deliver(mail); err != nil {
			t.Fatal(err)
		}
	}
	it := r.feed.take(t, 1)[0]
	if it.UserID != me || it.Kind != activityfeed.AppEvent || it.Preview != "Ana Lima: Reunião amanhã" || it.Topic.Key != "gmail:new_message:" {
		t.Fatalf("entry = %+v", it)
	}
	if want := `{"app":"gmail","name":"Gmail","event":"new_message","url":"https://mail.google.com/mail/u/0/#inbox/t1"}`; it.Detail != want {
		t.Fatalf("detail = %s", it.Detail)
	}
	for _, c := range []struct {
		n            int
		locale, body string
	}{
		{1, "pt-PT", "E-mail novo: Ana Lima: Reunião amanhã"},
		{5, "pt", "5 e-mails novos: Ana Lima: Reunião amanhã"},
		{2, "", "2 new e-mails: Ana Lima: Reunião amanhã"},
	} {
		if title, body := it.Topic.Text(c.n, it.Preview, c.locale); title != "Gmail" || body != c.body {
			t.Errorf("push = %q / %q, want %q", title, body, c.body)
		}
	}

	// A subscription is only good for the account, the person and the event it
	// was made for.
	for name, change := range map[string]func(*connectors.Delivery){
		"account": func(d *connectors.Delivery) { d.AccountID = "ca_other" },
		"person":  func(d *connectors.Delivery) { d.User = other.String() },
		"event":   func(d *connectors.Delivery) { d.Event = "GMAIL_EMAIL_SENT_TRIGGER" },
	} {
		d := mail
		d.ID = "wrong " + name
		change(&d)
		if err := r.deliver(d); err != nil {
			t.Fatal(err)
		}
	}
	r.feed.take(t, 0)
	if err := r.svc.Receive(ctx, http.Header{}, []byte(`{}`)); !errors.Is(err, connectors.ErrSignature) {
		t.Fatalf("unsigned: %v", err)
	}

	// Off is off, also for what is still on its way.
	v, err := r.svc.SetEvent(ctx, me, "gmail", "new_message", EventRequest{On: no()})
	if err != nil || eventOf(t, v, "new_message").On {
		t.Fatalf("off = %+v %v", v, err)
	}
	if _, ok := r.fake.Subscriptions[sub]; ok {
		t.Fatal("still subscribed")
	}
	mail.ID = "late"
	if err := r.deliver(mail); err != nil {
		t.Fatal(err)
	}
	r.feed.take(t, 0)

	// Disconnecting ends whatever is left.
	if _, err := r.svc.SetEvent(ctx, me, "gmail", "new_message", EventRequest{On: yes()}); err != nil {
		t.Fatal(err)
	}
	if err := r.svc.Disconnect(ctx, me, "gmail"); err != nil {
		t.Fatal(err)
	}
	for _, s := range r.fake.Subscriptions {
		if s.AccountID == account {
			t.Fatalf("still subscribed: %+v", s)
		}
	}
}

// Events about a repository: chosen from the person's own, each on its own.
func TestEventsAboutATarget(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	r.fake.Results["GITHUB_GET_THE_AUTHENTICATED_USER"] = json.RawMessage(`{"login":"octo-me"}`)
	r.fake.Results["GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER"] = json.RawMessage(
		`{"details":[{"id":1,"full_name":"octo-me/yo","owner":{"login":"octo-me"}},{"id":2,"full_name":"acme/site"},{"full_name":"not a repo"}]}`)
	me := createUser(t, r.pool, "tg_"+uuid.NewString()[:8])
	v, account := r.connect(me, "github")
	if e := eventOf(t, v, "pull_request"); e.On || e.Target != "repo" {
		t.Fatalf("event = %+v", e)
	}
	list, err := r.svc.Targets(ctx, me, "github")
	if err != nil || len(list) != 2 || list[0].ID != "octo-me/yo" {
		t.Fatalf("targets = %+v %v", list, err)
	}
	if _, err := r.svc.SetEvent(ctx, me, "github", "pull_request", EventRequest{On: yes()}); !errors.Is(err, ErrTargetNeeded) {
		t.Fatalf("no target: %v", err)
	}
	if _, err := r.svc.SetEvent(ctx, me, "github", "pull_request", EventRequest{On: yes(), Target: &Target{ID: "../x"}}); !errors.Is(err, ErrTargetNeeded) {
		t.Fatalf("bad target: %v", err)
	}
	if _, err := r.svc.SetEvent(ctx, me, "github", "nothing", EventRequest{On: yes()}); !errors.Is(err, ErrUnknownEvent) {
		t.Fatalf("unknown event: %v", err)
	}
	for _, id := range []string{"octo-me/yo", "acme/site"} {
		if v, err = r.svc.SetEvent(ctx, me, "github", "pull_request", EventRequest{On: yes(), Target: &Target{ID: id, Name: id}}); err != nil {
			t.Fatal(err)
		}
	}
	if e := eventOf(t, v, "pull_request"); !e.On || len(e.Targets) != 2 {
		t.Fatalf("event = %+v", e)
	}
	var sub string
	for id, s := range r.fake.Subscriptions {
		if s.AccountID == account && s.Config["owner"] == "acme" && s.Config["repo"] == "site" {
			sub = id
		}
	}
	pr := func(action, by, url string) connectors.Delivery {
		return connectors.Delivery{Kind: connectors.DeliveryEvent, AccountID: account, SubscriptionID: sub, Event: "GITHUB_PULL_REQUEST_EVENT",
			Data: map[string]any{"action": action, "createdBy": by, "number": 7, "title": "Fix the login", "url": url}}
	}
	// What I did, and what is not news.
	for _, d := range []connectors.Delivery{pr("opened", "octo-me", ""), pr("synchronize", "ana", "")} {
		if err := r.deliver(d); err != nil {
			t.Fatal(err)
		}
	}
	r.feed.take(t, 0)
	for _, url := range []string{"https://github.com/acme/site/pull/7", "https://evil.example/github.com", "http://github.com/x", "https://github.com@evil.example/"} {
		if err := r.deliver(pr("opened", "ana", url)); err != nil {
			t.Fatal(err)
		}
	}
	got := r.feed.take(t, 4)
	if it := got[0]; it.Preview != "ana: #7 Fix the login" || it.Topic.Key != "github:pull_request:acme/site" ||
		it.Detail != `{"app":"github","name":"GitHub","event":"pull_request","where":"acme/site","url":"https://github.com/acme/site/pull/7"}` {
		t.Fatalf("entry = %+v", it)
	}
	if title, body := got[0].Topic.Text(1, got[0].Preview, "pt"); title != "GitHub · acme/site" || body != "Pull request novo: ana: #7 Fix the login" {
		t.Fatalf("push = %q / %q", title, body)
	}
	for _, it := range got[1:] {
		if strings.Contains(it.Detail, "url") {
			t.Errorf("an entry would open %s", it.Detail)
		}
	}

	// One repository off leaves the other on.
	v, err = r.svc.SetEvent(ctx, me, "github", "pull_request", EventRequest{On: no(), Target: &Target{ID: "acme/site"}})
	if e := eventOf(t, v, "pull_request"); err != nil || len(e.Targets) != 1 || e.Targets[0].ID != "octo-me/yo" {
		t.Fatalf("event = %+v %v", e, err)
	}

	// The service refuses, and nothing is turned on.
	r.fake.Refused = map[string]bool{"GITHUB_STAR_ADDED_EVENT": true}
	if _, err := r.svc.SetEvent(ctx, me, "github", "star", EventRequest{On: yes(), Target: &Target{ID: "acme/site"}}); !errors.Is(err, connectors.ErrAction) {
		t.Fatalf("refused: %v", err)
	}
	for i := range maxTargets {
		id := fmt.Sprintf("acme/r%d", i)
		if _, err = r.svc.SetEvent(ctx, me, "github", "issue", EventRequest{On: yes(), Target: &Target{ID: id}}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err = r.svc.SetEvent(ctx, me, "github", "issue", EventRequest{On: yes(), Target: &Target{ID: "acme/more"}}); !errors.Is(err, ErrTooManyTargets) {
		t.Fatalf("one too many: %v", err)
	}
}

// Access that ends is told once, and linking again brings back what was on.
func TestAnAccountThatExpires(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	me := createUser(t, r.pool, "ex_"+uuid.NewString()[:8])
	_, account := r.connect(me, "googlecalendar")
	if _, err := r.svc.SetEvent(ctx, me, "googlecalendar", "event_created", EventRequest{On: no()}); err != nil {
		t.Fatal(err)
	}
	sub := r.subscription(account, "GOOGLECALENDAR_EVENT_STARTING_SOON_TRIGGER")
	r.fake.End(account)
	// The provider says both: the account, and what depended on it.
	for _, d := range []connectors.Delivery{
		{Kind: connectors.DeliveryStopped, AccountID: account, SubscriptionID: sub},
		{Kind: connectors.DeliveryExpired, AccountID: account},
	} {
		if err := r.deliver(d); err != nil {
			t.Fatal(err)
		}
	}
	it := r.feed.take(t, 1)[0]
	if it.UserID != me || it.Kind != activityfeed.AppExpired || it.Detail != `{"app":"googlecalendar","name":"Google Calendar"}` {
		t.Fatalf("entry = %+v", it)
	}
	v, err := r.svc.one(ctx, me, "googlecalendar")
	if err != nil || v.Connection == nil || v.Connection.Status != statusExpired {
		t.Fatalf("screen = %+v %v", v, err)
	}
	if _, err := r.svc.SetEvent(ctx, me, "googlecalendar", "event_created", EventRequest{On: yes()}); !errors.Is(err, ErrNotConnected) {
		t.Fatalf("turned on over nothing: %v", err)
	}
	v, again := r.connect(me, "googlecalendar")
	if again == account || v.Connection.Status != statusActive || !eventOf(t, v, "starting_soon").On || eventOf(t, v, "event_created").On {
		t.Fatalf("after linking again = %+v", v)
	}
	r.subscription(again, "GOOGLECALENDAR_EVENT_STARTING_SOON_TRIGGER")
	if _, err := r.fake.Account(ctx, me.String(), account); !errors.Is(err, connectors.ErrNotFound) {
		t.Fatal("the account that ended is still at the provider")
	}

	// One event stops by itself while the account is fine.
	if err := r.deliver(connectors.Delivery{Kind: connectors.DeliveryStopped, AccountID: again, SubscriptionID: r.subscription(again, "GOOGLECALENDAR_EVENT_STARTING_SOON_TRIGGER")}); err != nil {
		t.Fatal(err)
	}
	if it := r.feed.take(t, 1)[0]; !strings.Contains(it.Detail, `"event":"starting_soon"`) {
		t.Fatalf("entry = %+v", it)
	}
	if v, _ := r.svc.one(ctx, me, "googlecalendar"); v.Connection.Status != statusActive || eventOf(t, v, "starting_soon").On {
		t.Fatalf("screen = %+v", v)
	}
}

// Without a way for events to arrive, only an app a bot works with is worth
// connecting.
func TestAvailability(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	me := createUser(t, r.pool, "av_"+uuid.NewString()[:8])
	see := func() map[string]ToolkitView {
		list, err := r.svc.List(ctx, me)
		if err != nil || len(list) != len(order) {
			t.Fatalf("list = %+v %v", list, err)
		}
		out := map[string]ToolkitView{}
		for _, v := range list {
			out[v.Slug] = v
		}
		return out
	}
	r.fake.Hidden = map[string]bool{"GITHUB_COMMIT_EVENT": true}
	if l := see(); !l["gmail"].Available || len(l["github"].Events) != len(catalog["github"].Events)-1 {
		t.Fatalf("list = %+v", l)
	}
	r.fake.Deaf = true
	l := see()
	if l["gmail"].Available || !l["github"].Available || l["github"].Events == nil || len(l["github"].Events) != 0 {
		t.Fatalf("list = %+v", l)
	}
	if _, err := r.svc.Link(ctx, me, "gmail", ""); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("link: %v", err)
	}
}

// Every entry of the catalog can be shown, subscribed to and told.
func TestCatalog(t *testing.T) {
	if len(order) != len(catalog) {
		t.Fatalf("%d listed, %d in the catalog", len(order), len(catalog))
	}
	groups := set("calendar", "mail", "code", "tasks", "files", "chat", "social")
	for _, slug := range order {
		tk := catalog[slug]
		if tk.Slug != slug || tk.Name == "" || !groups[tk.Group] || len(tk.Hosts) == 0 || (len(tk.Events) == 0 && !tk.social()) {
			t.Errorf("%s = %+v", slug, tk)
		}
		keys := map[string]bool{}
		for _, e := range tk.Events {
			if keys[e.Key] || !strings.HasPrefix(e.Trigger, strings.ToUpper(slug)+"_") || e.Read == nil {
				t.Errorf("%s: event %+v", slug, e)
			}
			keys[e.Key] = true
			if e.Targeted && (tk.Targets == nil || e.Default) {
				t.Errorf("%s: %s has nothing to choose from", slug, e.Key)
			}
			for _, w := range [][2]string{e.EN, e.PT} {
				if w[0] == "" || strings.Count(w[1], "%d") != 1 {
					t.Errorf("%s: words of %s = %q", slug, e.Key, w)
				}
			}
			// Nothing in it is nothing to tell, and never a crash.
			if _, ok := e.Read(data{}, person{label: "me"}); ok {
				t.Errorf("%s: %s tells an empty event", slug, e.Key)
			}
		}
	}
}

// What each service sends, as its documentation has it, and what is told of it.
func TestWhatEachAppTells(t *testing.T) {
	type o = map[string]any
	const mine, theirs = "id-me", "id-ana"
	me := person{label: "me@example.com", id: mine}
	board := func(by string, more o) o {
		d := o{"board": o{"id": "b", "name": "Site"}, "card": o{"name": "Fix the login", "short_link": "Ab12"}, "member_creator": o{"id": by, "full_name": "Ana Lima", "username": "ana"}}
		for k, v := range more {
			d[k] = v
		}
		return d
	}
	outlook := func(address string, draft bool) o {
		return o{"event_type": "new", "id": "1", "outlook_message": o{"subject": "Budget", "isDraft": draft, "bodyPreview": "secret", "webLink": "https://outlook.office365.com/owa/?ItemID=1",
			"from": o{"emailAddress": o{"name": "Ana Lima", "address": address}}}}
	}
	booked := func(more o) o {
		d := o{"name": "Ana Lima", "email": "ana@example.com", "rescheduled": false, "scheduled_event": o{"name": "30 minutes"}}
		for k, v := range more {
			d[k] = v
		}
		return d
	}
	const nothing = "-"
	for _, c := range []struct {
		app, event string
		in         o
		text, url  string
	}{
		{"googlecalendar", "starting_soon", o{"summary": "Dentist", "start_time": "2026-12-24T14:30:00+01:00", "html_link": "https://www.google.com/calendar/event?eid=1"}, "14:30 · Dentist", "https://www.google.com/calendar/event?eid=1"},
		{"googlecalendar", "starting_soon", o{"summary": "Call", "start_time": "2026-12-24T14:30:00Z", "html_link": "https://www.google.com/x", "hangout_link": "https://meet.google.com/abc"}, "Call", "https://meet.google.com/abc"},
		{"googlecalendar", "event_created", o{"summary": "Call", "organizer_email": "Me@example.com"}, nothing, ""},
		{"googlecalendar", "event_created", o{"summary": "Call", "organizer_email": "ana@example.com"}, "Call", "https://calendar.google.com/calendar/r"},
		{"gmail", "new_message", o{"sender": "<ana@example.com>", "subject": "Hi", "thread_id": "t/1"}, "ana@example.com: Hi", "https://mail.google.com/mail/u/0/#inbox/t%2F1"},
		{"gmail", "new_message", o{"sender": "Me <me@example.com>", "subject": "Hi"}, nothing, ""},
		{"outlook", "new_message", outlook("ana@example.com", false), "Ana Lima: Budget", "https://outlook.office365.com/owa/?ItemID=1"},
		{"outlook", "new_message", outlook("ME@example.com", false), nothing, ""},
		{"outlook", "new_message", outlook("ana@example.com", true), nothing, ""},
		{"outlook", "new_message", o{"message": o{"subject": "Old shape", "from_address": o{"email_address": o{"address": "ana@example.com"}}}}, "ana@example.com: Old shape", ""},
		{"calendly", "meeting_booked", booked(nil), "Ana Lima: 30 minutes", "https://calendly.com/app/scheduled_events/user/me"},
		{"calendly", "meeting_canceled", booked(o{"cancellation": o{"canceler_type": "invitee"}}), "Ana Lima: 30 minutes", "https://calendly.com/app/scheduled_events/user/me"},
		{"calendly", "meeting_canceled", booked(o{"cancellation": o{"canceler_type": "host"}}), nothing, ""},
		{"calendly", "meeting_canceled", booked(o{"rescheduled": true}), nothing, ""},
		{"trello", "new_card", board(theirs, nil), "Ana Lima: Fix the login", "https://trello.com/c/Ab12"},
		{"trello", "new_card", board(mine, nil), nothing, ""},
		{"trello", "assigned", board(theirs, o{"id_member": mine}), "Ana Lima: Fix the login", "https://trello.com/c/Ab12"},
		{"trello", "assigned", board(theirs, o{"id_member": theirs}), nothing, ""},
		{"trello", "comment", board(theirs, o{"text": "done?"}), "Ana Lima: Fix the login", "https://trello.com/c/Ab12"},
		{"linear", "issue", o{"actor": o{"id": theirs, "name": "Ana"}, "url": "https://linear.app/a/issue/ENG-7", "data": o{"identifier": "ENG-7", "title": "Crash", "team": o{"name": "Web"}}}, "Ana: ENG-7 Crash", "https://linear.app/a/issue/ENG-7"},
		{"linear", "issue", o{"actor": o{"id": mine, "name": "Me"}, "data": o{"identifier": "ENG-7", "title": "Crash"}}, nothing, ""},
		{"linear", "comment", o{"actor": o{"id": theirs, "name": "Ana"}, "url": "https://linear.app/c", "data": o{"body": "text", "issue": o{"identifier": "ENG-7", "title": "Crash"}}}, "Ana: ENG-7 Crash", "https://linear.app/c"},
		{"notion", "comment", o{"authors": []any{o{"id": theirs}}, "data": o{"page_id": "aa-bb"}}, "", "https://www.notion.so/aabb"},
		{"notion", "comment", o{"authors": []any{o{"id": mine}}, "data": o{"page_id": "aa-bb"}}, nothing, ""},
		{"googledrive", "comment", o{"file_id": "f1", "comment_text": "Looks\ngood", "commenter": o{"displayName": "Ana", "me": false}}, "Ana: Looks good", "https://drive.google.com/open?id=f1"},
		{"googledrive", "comment", o{"file_id": "f1", "comment_text": "Mine", "commenter": o{"me": true}}, nothing, ""},
		{"github", "assigned", o{"number": json.Number("7"), "title": "Crash", "html_url": "https://github.com/a/b/issues/7", "user": o{"login": "ana"}, "repository": o{"full_name": "a/b"}}, "a/b: #7 Crash", "https://github.com/a/b/issues/7"},
		{"github", "commit", o{"author": "ana", "message": "Fix the login\n\nLong story", "url": "https://github.com/a/b/commit/1"}, "ana: Fix the login", "https://github.com/a/b/commit/1"},
		{"github", "star", o{"action": "created", "starred_by": "ana", "repository_url": "https://github.com/a/b"}, "ana", "https://github.com/a/b"},
		{"github", "star", o{"action": "deleted", "starred_by": "ana"}, nothing, ""},
		{"slack", "direct_message", o{"user": theirs, "text": "a secret", "team_id": "T1", "channel": "D1"}, "", "https://app.slack.com/client/T1/D1"},
		{"slack", "direct_message", o{"user": mine, "text": "a secret", "team_id": "T1", "channel": "D1"}, nothing, ""},
	} {
		tk := catalog[c.app]
		ev, ok := tk.event(c.event)
		if !ok {
			t.Fatalf("%s has no %s", c.app, c.event)
		}
		n, ok := ev.Read(c.in, me)
		if !ok {
			n.Text = nothing
		}
		if n.Text != c.text || (ok && n.URL != c.url) {
			t.Errorf("%s %s = %q %q, want %q %q", c.app, c.event, n.Text, n.URL, c.text, c.url)
		}
		if ok && n.URL != "" && tk.link(n.URL) != n.URL {
			t.Errorf("%s %s: %s would not open", c.app, c.event, n.URL)
		}
	}
}

// An event of a whole workspace is told apart by where it happened.
func TestWhereItHappened(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	r.fake.Results["LINEAR_GET_CURRENT_USER"] = json.RawMessage(`{"user":{"id":"id-me","email":"me@example.com"}}`)
	me := createUser(t, r.pool, "wh_"+uuid.NewString()[:8])
	v, account := r.connect(me, "linear")
	if v.Connection.Account != "me@example.com" || eventOf(t, v, "issue").On {
		t.Fatalf("connected = %+v", v)
	}
	if _, err := r.svc.SetEvent(ctx, me, "linear", "issue", EventRequest{On: yes()}); err != nil {
		t.Fatal(err)
	}
	for _, by := range []string{"id-me", "id-ana"} {
		if err := r.deliver(connectors.Delivery{Kind: connectors.DeliveryEvent, AccountID: account, SubscriptionID: r.subscription(account, "LINEAR_PUBLIC_TEAM_ISSUE_CREATED"),
			Event: "LINEAR_PUBLIC_TEAM_ISSUE_CREATED", Data: map[string]any{
				"actor": map[string]any{"id": by, "name": "Ana"},
				"data":  map[string]any{"identifier": "ENG-7", "title": "Crash", "team": map[string]any{"name": "Web"}},
			}}); err != nil {
			t.Fatal(err)
		}
	}
	it := r.feed.take(t, 1)[0]
	if it.Topic.Key != "linear:issue:Web" || it.Detail != `{"app":"linear","name":"Linear","event":"issue","where":"Web"}` {
		t.Fatalf("entry = %+v", it)
	}
	if title, body := it.Topic.Text(2, it.Preview, "pt"); title != "Linear · Web" || body != "2 issues novas: Ana: ENG-7 Crash" {
		t.Fatalf("push = %q / %q", title, body)
	}
}

// The name and the id of the account, wherever the answer has them.
func TestWhoTheAccountIs(t *testing.T) {
	for slug, c := range map[string]struct{ in, label, ref string }{
		"trello":      {`{"details":{"boards":[{"id":"b1"}],"id":"m1","username":"ana"}}`, "ana", "m1"},
		"linear":      {`{"user":{"id":"u1","name":"Ana","email":"ana@example.com"}}`, "ana@example.com", "u1"},
		"notion":      {`{"object":"user","id":"bot1","name":"Zwo","bot":{"owner":{"user":{"id":"u1"}},"workspace_name":"Acme"}}`, "Acme", "u1"},
		"slack":       {`{"ok":true,"team":"Acme","user":"ana","team_id":"T1","user_id":"U1"}`, "Acme", "U1"},
		"outlook":     {`{"response_data":{"mail":null,"userPrincipalName":"ana@example.com"}}`, "ana@example.com", ""},
		"calendly":    {`{"resource":{"email":"ana@example.com","name":"Ana"}}`, "ana@example.com", ""},
		"googledrive": {`{"user":{"emailAddress":"ana@example.com"}}`, "ana@example.com", ""},
		"instagram":   {`{"id":"26","user_id":"178414","username":"ana.pt"}`, "ana.pt", "178414"},
		"facebook":    {`{"id":"10158","name":"Ana Silva"}`, "Ana Silva", "10158"},
		"github":      {`"not an object"`, "", ""},
	} {
		tk := catalog[slug]
		ref := ""
		if len(tk.Ref) > 0 {
			ref = find(json.RawMessage(c.in), tk.Ref...)
		}
		if label := find(json.RawMessage(c.in), tk.Label...); label != c.label || ref != c.ref {
			t.Errorf("%s = %q %q, want %q %q", slug, label, ref, c.label, c.ref)
		}
	}
}
