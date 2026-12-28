package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
)

func TestReadChosen(t *testing.T) {
	ana := uuid.NewString()
	for _, c := range []struct {
		name, category string
		chosen         []Source
		want           error
	}{
		{"a person for messages", "messages", []Source{{Kind: "person", ID: ana}}, nil},
		{"a group is not a person", "messages", []Source{{Kind: "group", ID: ana}}, ErrInvalidSource},
		{"a call can come from both", "calls", []Source{{Kind: "person", ID: ana}, {Kind: "group", ID: uuid.NewString()}}, nil},
		{"a game by its name", "games", []Source{{Kind: "game", ID: "chess"}}, nil},
		{"a game that would be two sources", "games", []Source{{Kind: "game", ID: "chess game:checkers"}}, ErrInvalidSource},
		{"no name", "games", []Source{{Kind: "game", ID: ""}}, ErrInvalidSource},
		{"a game of a page", "games", []Source{{Kind: "game", ID: "web:trumuno"}, {Kind: "game", ID: "web:ana.saltos"}}, nil},
		{"a page that would be two sources", "games", []Source{{Kind: "game", ID: "web:ana.saltos game:chess"}}, ErrInvalidSource},
		{"not an id", "groups", []Source{{Kind: "group", ID: "x"}}, ErrInvalidSource},
		{"security is never narrowed", "security", nil, ErrInvalidCategory},
		{"nobody", "messages", nil, nil},
		{"too many", "messages", make([]Source, maxChosen+1), ErrTooManyChosen},
	} {
		if _, err := readChosen(c.category, c.chosen); !errors.Is(err, c.want) {
			t.Errorf("%s: err = %v, want %v", c.name, err, c.want)
		}
	}
	got, err := readChosen("messages", []Source{{Kind: "person", ID: strings.ToUpper(ana)}, {Kind: "person", ID: ana}})
	if err != nil || len(got) != 1 || got[0] != "person:"+ana {
		t.Errorf("twice the same person = %v, %v, want them once", got, err)
	}
}

func TestOnlyTheChosenAreHeard(t *testing.T) {
	ctx := context.Background()
	pool := devicesDB(t)
	svc := NewService(NewRepository(pool), nil)
	me, rui, ana := mkDeviceUser(t, pool), mkDeviceUser(t, pool), mkDeviceUser(t, pool)
	hears := func(category string, from ...string) bool {
		t.Helper()
		ok, err := svc.wanted(ctx, me, category, from)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	fromRui, fromAna := pushfrom.ID(pushfrom.Person, &rui), pushfrom.ID(pushfrom.Person, &ana)
	if !hears("messages", fromAna) || !hears("messages") {
		t.Fatal("with nobody chosen, everybody is heard")
	}

	off := false
	if _, err := svc.PatchPrefs(ctx, me, PatchPrefsRequest{Messages: &off}); err != nil {
		t.Fatal(err)
	}
	p, err := svc.SetOnly(ctx, me, "messages", []Source{{Kind: pushfrom.Person, ID: rui.String()}})
	if err != nil {
		t.Fatal(err)
	}
	if !p.Messages || len(p.Only["messages"]) != 1 || p.Only["messages"][0].ID != rui.String() ||
		p.Only["messages"][0].Name == "" || p.Only["messages"][0].Username == "" {
		t.Fatalf("after choosing: %+v, want messages on and only from rui", p)
	}
	if !hears("messages", fromRui) || hears("messages", fromAna) {
		t.Error("want rui heard and ana not")
	}
	if hears("messages") {
		t.Error("an anonymous message is from nobody that was chosen")
	}
	if !hears("messages", pushfrom.Everyone) {
		t.Error("a notice about the account must get through")
	}
	if !hears("groups", fromAna) || !hears("security") {
		t.Error("the other categories stay as they were")
	}
	if ok, err := svc.wanted(ctx, ana, "messages", []string{fromAna}); err != nil || !ok {
		t.Errorf("somebody else's choice counted for ana: %v %v", ok, err)
	}

	// A call that will not ring through CallKit has to be known as such.
	fromRuiData := pushfrom.Mark(nil, fromRui)
	if _, err := svc.PatchPrefs(ctx, me, PatchPrefsRequest{Calls: &off}); err != nil {
		t.Fatal(err)
	}
	if !svc.Wants(ctx, me, "messages", fromRuiData) || svc.Wants(ctx, me, "messages", nil) || svc.Wants(ctx, me, "calls", fromRuiData) {
		t.Error("Wants must agree with the list and with the switch, which is off for calls")
	}

	// The switches of older apps leave the list alone.
	on := true
	if p, err = svc.PatchPrefs(ctx, me, PatchPrefsRequest{Messages: &off}); err != nil || p.Messages || len(p.Only["messages"]) != 1 {
		t.Fatalf("switched off: %+v, %v", p, err)
	}
	if p, err = svc.PatchPrefs(ctx, me, PatchPrefsRequest{Messages: &on}); err != nil || !p.Messages || len(p.Only["messages"]) != 1 {
		t.Fatalf("switched on again: %+v, %v", p, err)
	}

	// The one person chosen deletes their account: still nobody else.
	if _, err := pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, rui); err != nil {
		t.Fatal(err)
	}
	if hears("messages", fromAna) {
		t.Error("the chosen one is gone and now everybody is heard")
	}

	if p, err = svc.SetOnly(ctx, me, "messages", nil); err != nil || len(p.Only) != 0 || !hears("messages", fromAna) {
		t.Errorf("back to everybody: %+v, %v", p, err)
	}
}

func TestChannelsAndGamesHaveASwitch(t *testing.T) {
	ctx := context.Background()
	pool := devicesDB(t)
	svc := NewService(NewRepository(pool), nil)
	me := mkDeviceUser(t, pool)
	p, err := svc.GetPrefs(ctx, me)
	if err != nil || !p.Channels || !p.Games {
		t.Fatalf("a new account: %+v, %v, want both on", p, err)
	}
	off := false
	if p, err = svc.PatchPrefs(ctx, me, PatchPrefsRequest{Games: &off}); err != nil || p.Games || !p.Channels || !p.Messages {
		t.Fatalf("games off: %+v, %v", p, err)
	}
	if categoryEnabled(p, "games") || !categoryEnabled(p, "security") {
		t.Error("the switch does not hold games back, or holds back security")
	}
	// Order of choosing is order of reading.
	p, err = svc.SetOnly(ctx, me, "games", []Source{{Kind: pushfrom.Game, ID: "checkers"}, {Kind: pushfrom.Game, ID: "chess"}})
	if err != nil || !p.Games || len(p.Only["games"]) != 2 || p.Only["games"][0].ID != "checkers" {
		t.Fatalf("two games: %+v, %v", p, err)
	}
}

// What is queued goes to Google and Apple.
func TestWhereAPushComesFromIsNotSent(t *testing.T) {
	url := os.Getenv("TEST_REDIS_URL")
	if url == "" {
		t.Skip("TEST_REDIS_URL not set — skipping integration test")
	}
	opts, err := redis.ParseURL(url)
	if err != nil {
		t.Fatal(err)
	}
	rdb := redis.NewClient(opts)
	t.Cleanup(func() { rdb.Close() })
	ctx := context.Background()
	pool := devicesDB(t)
	repo := NewRepository(pool)
	svc := NewService(repo, rdb)
	me, rui, ana := mkDeviceUser(t, pool), mkDeviceUser(t, pool), mkDeviceUser(t, pool)
	if _, err := repo.UpsertDevice(ctx, me, uuid.New(), PlatformAndroid, "fcm-"+uuid.NewString(), "pt"); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.SetOnly(ctx, me, "messages", []Source{{Kind: pushfrom.Person, ID: rui.String()}}); err != nil {
		t.Fatal(err)
	}
	for _, who := range []uuid.UUID{ana, rui} {
		data := pushfrom.Mark(map[string]string{"type": "message.new", "who": who.String()}, pushfrom.ID(pushfrom.Person, &who))
		if err := svc.NotifyUser(ctx, me, "messages", "", "", data); err != nil {
			t.Fatal(err)
		}
	}
	jobs, err := rdb.LRange(ctx, pushQueueKey, 0, -1).Result()
	if err != nil {
		t.Fatal(err)
	}
	var mine []PushJob
	for _, raw := range jobs {
		var j PushJob
		if json.Unmarshal([]byte(raw), &j) == nil && j.UserID == me.String() {
			mine = append(mine, j)
			rdb.LRem(ctx, pushQueueKey, 1, raw)
		}
	}
	if len(mine) != 1 || mine[0].Data["who"] != rui.String() || len(mine[0].Data) != 2 {
		t.Fatalf("queued %+v, want rui's alone and nothing about where it is from", mine)
	}
}

// The list has to be readable, without telling what the person may not see.
func TestTheChosenHaveNames(t *testing.T) {
	ctx := context.Background()
	pool := devicesDB(t)
	svc := NewService(NewRepository(pool), nil)
	me, other := mkDeviceUser(t, pool), mkDeviceUser(t, pool)
	mk := func(q string, args ...any) string {
		t.Helper()
		var id uuid.UUID
		if err := pool.QueryRow(ctx, q, args...).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id.String()
	}
	const group = `INSERT INTO chats (type, title, created_by, avatar_url) VALUES ('group', $2, $1, '/g.jpg') RETURNING id`
	mine, theirs := mk(group, me, "Mine"), mk(group, other, "Theirs")
	if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, mine, me); err != nil {
		t.Fatal(err)
	}
	const channel = `INSERT INTO channels (owner_id, name, handle, visibility) VALUES ($1, $2, $3, $4) RETURNING id`
	open := mk(channel, other, "Open", "open_"+uuid.NewString()[:8], "public")
	closed := mk(channel, other, "Closed", "closed_"+uuid.NewString()[:8], "private")
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM chats WHERE id::text = ANY($1)`, []string{mine, theirs}) })

	if _, err := svc.SetOnly(ctx, me, "groups", []Source{{Kind: pushfrom.Group, ID: mine}, {Kind: pushfrom.Group, ID: theirs}}); err != nil {
		t.Fatal(err)
	}
	p, err := svc.SetOnly(ctx, me, "channels", []Source{{Kind: pushfrom.Channel, ID: open}, {Kind: pushfrom.Channel, ID: closed}})
	if err != nil {
		t.Fatal(err)
	}
	if got := p.Only["groups"][0].Avatar; got != "/g.jpg" {
		t.Errorf("the group's photo = %q", got)
	}
	var names []string
	for _, s := range append(p.Only["groups"], p.Only["channels"]...) {
		names = append(names, s.Name)
	}
	if got := strings.Join(names, ","); got != "Mine,,Open," {
		t.Errorf("names = %q, want those the person can see", got)
	}
}

// The last step of an older app turns the calls off with the messages, and says
// nothing of it. Whoever turns them off by themselves keeps them off (#810).
func TestTheSignUpOfAnOlderAppLeavesTheCallsOn(t *testing.T) {
	ctx := context.Background()
	pool := devicesDB(t)
	svc := NewService(NewRepository(pool), nil)
	me, off := mkDeviceUser(t, pool), false
	p, err := svc.PatchPrefs(ctx, me, PatchPrefsRequest{Messages: &off, Groups: &off, Calls: &off, Stories: &off})
	if err != nil || !p.Calls || p.Messages || p.Groups || p.Stories {
		t.Fatalf("%+v, %v", p, err)
	}
	if p, err = svc.PatchPrefs(ctx, me, PatchPrefsRequest{Calls: &off}); err != nil || p.Calls {
		t.Fatalf("%+v, %v", p, err)
	}
}
