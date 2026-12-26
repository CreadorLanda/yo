package activity

import (
	"context"
	"errors"
	"go/ast"
	"go/parser"
	"go/token"
	"slices"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// A kind that is not in the list is one nobody can turn off by accident of
// writing, not by choice.
func TestEveryKindIsListed(t *testing.T) {
	file, err := parser.ParseFile(token.NewFileSet(), "../../platform/activityfeed/activityfeed.go", nil, 0)
	if err != nil {
		t.Fatal(err)
	}
	n := 0
	ast.Inspect(file, func(node ast.Node) bool {
		spec, ok := node.(*ast.ValueSpec)
		if !ok {
			return true
		}
		if typ, ok := spec.Type.(*ast.Ident); ok && typ.Name == "Kind" && len(spec.Values) == 1 {
			n++
			value := spec.Values[0].(*ast.BasicLit).Value
			if !slices.Contains(activityfeed.Kinds, activityfeed.Kind(value[1:len(value)-1])) {
				t.Errorf("%s is not in activityfeed.Kinds", spec.Names[0].Name)
			}
		}
		return true
	})
	if n == 0 || n != len(activityfeed.Kinds) {
		t.Fatalf("%d kinds written, %d listed", n, len(activityfeed.Kinds))
	}
}

func TestWhatSomeoneTurnedOffDoesNotReachThem(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	out := &sent{}
	svc := NewService(NewRepository(pool)).WithBroadcaster(out).WithNotifier(out)
	me := createUser(t, pool, "ru_me_"+uuid.NewString()[:8])
	other := createUser(t, pool, "ru_ot_"+uuid.NewString()[:8])
	friend := createUser(t, pool, "ru_fr_"+uuid.NewString()[:8])
	story := uuid.New()
	comment := func(to uuid.UUID, kind activityfeed.Kind) activityfeed.Item {
		return activityfeed.Item{UserID: to, ActorID: &friend, Kind: kind, StoryID: &story, Preview: "olá"}
	}
	count := func(user uuid.UUID) int {
		t.Helper()
		page, err := svc.ListPage(ctx, user, PageRequest{IsCursor: true})
		if err != nil {
			t.Fatal(err)
		}
		return len(page.Items)
	}

	set := func(level Level, kinds ...string) {
		t.Helper()
		if _, err := svc.SetRules(ctx, me, kinds, level); err != nil {
			t.Fatal(err)
		}
	}
	set(LevelOff, "story_mention", "story_reaction", "story_mention")
	set(LevelQuiet, "story_comment_reply")
	rules, err := svc.Rules(ctx, me)
	if err != nil || len(rules) != 3 || rules["story_mention"] != LevelOff || rules["story_comment_reply"] != LevelQuiet {
		t.Fatalf("rules = %v %v", rules, err)
	}

	// The same thing told to two people: only one of them turned it off.
	svc.Record(ctx, comment(me, activityfeed.StoryMention), comment(other, activityfeed.StoryMention), reaction(me, friend, story, "🔥"))
	if count(me) != 0 || count(other) != 1 || len(out.push) != 1 || len(out.live) != 1 {
		t.Fatalf("me %d, other %d, %d pushes, live %v", count(me), count(other), len(out.push), out.live)
	}
	svc.Record(ctx, comment(me, activityfeed.StoryCommentReply))
	if count(me) != 1 || len(out.push) != 1 || len(out.live) != 2 {
		t.Fatalf("quiet: %d entries, %d pushes, live %v", count(me), len(out.push), out.live)
	}

	// Wanted again: from now on, and what was left out stays out.
	set(LevelAll, "story_mention", "story_comment_reply", "story_reaction")
	if rules, _ = svc.Rules(ctx, me); len(rules) != 0 {
		t.Fatalf("rules left = %v", rules)
	}
	svc.Record(ctx, comment(me, activityfeed.StoryMention))
	if count(me) != 2 || len(out.push) != 2 {
		t.Fatalf("back: %d entries, %d pushes", count(me), len(out.push))
	}

	// An entry that is there is still corrected.
	svc.Record(ctx, reaction(me, friend, story, "🔥"))
	set(LevelOff, "story_reaction")
	svc.Record(ctx, reaction(me, other, story, "🔥"), reaction(me, friend, story, ""))
	if count(me) != 2 {
		t.Fatalf("a reaction taken back stayed: %d entries", count(me))
	}
}

func TestSecurityCannotBeTurnedOff(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool))
	me := createUser(t, pool, "ru_se_"+uuid.NewString()[:8])
	for _, bad := range []struct {
		kinds []string
		level Level
	}{
		{[]string{"new_login"}, LevelOff}, {[]string{"story_mention", "credential_changed"}, LevelQuiet},
		{[]string{"app_expired"}, LevelOff}, {[]string{"chat_no_contact"}, LevelOff},
		{[]string{"nothing"}, LevelOff}, {nil, LevelOff}, {[]string{"story_mention"}, "loud"},
	} {
		if _, err := svc.SetRules(ctx, me, bad.kinds, bad.level); !errors.Is(err, ErrInvalidRule) {
			t.Errorf("%v at %q = %v", bad.kinds, bad.level, err)
		}
	}
	if rules, _ := svc.Rules(ctx, me); len(rules) != 0 {
		t.Fatalf("rules = %v", rules)
	}
	// Whatever is in the table, someone in the account is told.
	if _, err := pool.Exec(ctx, `INSERT INTO activity_rules (user_id, kind, level) VALUES ($1, 'new_login', 'off')`, me); err != nil {
		t.Fatal(err)
	}
	svc.Record(ctx, activityfeed.Item{UserID: me, Kind: activityfeed.NewLogin, Preview: "Pixel"})
	if page, _ := svc.ListPage(ctx, me, PageRequest{IsCursor: true}); len(page.Items) != 1 {
		t.Fatalf("list = %+v", page.Items)
	}
}
