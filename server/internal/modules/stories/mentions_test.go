package stories

import (
	"context"
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestMentionedUsernames(t *testing.T) {
	cases := []struct {
		kind    Kind
		caption string
		want    []string
	}{
		{KindImage, "dinner with @Ana and @rui. mail me at x@y.com", []string{"ana", "rui"}},
		{KindText, `{"v":1,"text":"hi @bia","mention":"carlos","position":{"x":0.5,"y":0.5}}`, []string{"carlos", "bia"}},
		{KindPoll, `{"v":2,"text":"","stickers":[{"type":"mention","username":"@dani"},` +
			`{"type":"poll","q":"@eva or @dani?","options":["a","b"]}]}`, []string{"dani", "eva"}},
		{KindVideo, "no mentions here", nil},
	}
	for _, tc := range cases {
		got := mentionedUsernames(tc.kind, tc.caption)
		if !reflect.DeepEqual(got, tc.want) {
			t.Errorf("mentionedUsernames(%q) = %v, want %v", tc.caption, got, tc.want)
		}
	}
}

type pushRecorder struct {
	mu   sync.Mutex
	sent map[uuid.UUID]map[string]string
	done chan struct{}
}

func (p *pushRecorder) NotifyUser(_ context.Context, uid uuid.UUID, category, _, _ string, data map[string]string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if category == "stories" {
		p.sent[uid] = data
	}
	select {
	case p.done <- struct{}{}:
	default:
	}
	return nil
}

// TestStoryMentionsNotifyTheAudienceOnly: a mention reaches someone who may
// see the story, and never someone it is hidden from.
func TestStoryMentionsNotifyTheAudienceOnly(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	rec := &pushRecorder{sent: map[uuid.UUID]map[string]string{}, done: make(chan struct{}, 8)}
	svc := NewService(NewRepository(pool), nil).WithNotifier(rec)

	author := createUser(t, pool, "men_a_"+uuid.NewString()[:8])
	friendName := "men_f_" + uuid.NewString()[:8]
	hiddenName := "men_h_" + uuid.NewString()[:8]
	friend := createUser(t, pool, friendName)
	hidden := createUser(t, pool, hiddenName)

	st, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindText, Visibility: VisPublic,
		Caption:  "with @" + friendName + " and @" + hiddenName + " and @nobody_" + uuid.NewString()[:6],
		HideFrom: []uuid.UUID{hidden},
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	select {
	case <-rec.done:
	case <-time.After(5 * time.Second):
		t.Fatal("no mention push")
	}
	time.Sleep(200 * time.Millisecond) // any further (wrong) push
	rec.mu.Lock()
	defer rec.mu.Unlock()
	if got := rec.sent[friend]; got["story_id"] != st.ID.String() || got["type"] != "story.mention" {
		t.Fatalf("push to the mentioned friend = %v", got)
	}
	if _, ok := rec.sent[hidden]; ok {
		t.Fatal("someone the story is hidden from was told about it")
	}
	if len(rec.sent) != 1 {
		t.Fatalf("pushes = %v, want only the friend", rec.sent)
	}
}
