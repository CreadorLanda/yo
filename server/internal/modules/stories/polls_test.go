package stories

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestPollOptionCount(t *testing.T) {
	cases := map[string]int{
		`{"q":"Pick","options":["A","B","C"]}`: 3,
		`{"q":"Pick","options":["A","B"]}`:     2,
		`{"q":"Pick","a":"Yes","b":"No"}`:      2,
		`not json`:                             0,
		`{"q":"","options":["A","B"]}`:         0,
	}
	for caption, want := range cases {
		if got := pollOptionCount(caption); got != want {
			t.Errorf("pollOptionCount(%q) = %d, want %d", caption, got, want)
		}
	}
}

// TestPollVoting covers the whole loop: a vote is counted, changing it moves
// the count instead of adding one, the author sees who picked what, and the
// poll's audience still applies.
func TestPollVoting(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)

	author := createUser(t, pool, "pa_"+uuid.NewString()[:8])
	alice := createUser(t, pool, "pv1_"+uuid.NewString()[:8])
	bob := createUser(t, pool, "pv2_"+uuid.NewString()[:8])
	stranger := createUser(t, pool, "ps_"+uuid.NewString()[:8])

	poll, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindPoll, Caption: `{"q":"Beach or city?","options":["Beach","City","Both"]}`, Visibility: VisPublic,
	})
	if err != nil {
		t.Fatalf("Create poll: %v", err)
	}
	if poll.Poll == nil || len(poll.Poll.Counts) != 3 || poll.Poll.Total != 0 || poll.Poll.MyVote != nil {
		t.Fatalf("fresh poll results = %+v", poll.Poll)
	}

	vote := func(user uuid.UUID, option int) (Story, error) {
		return svc.Vote(ctx, poll.ID, user, VoteRequest{Option: &option})
	}

	st, err := vote(alice, 1)
	if err != nil {
		t.Fatalf("alice votes: %v", err)
	}
	if st.Poll.Total != 1 || st.Poll.Counts[1] != 1 || st.Poll.MyVote == nil || *st.Poll.MyVote != 1 {
		t.Fatalf("after alice: %+v", st.Poll)
	}
	if _, err := vote(bob, 1); err != nil {
		t.Fatalf("bob votes: %v", err)
	}
	// Changing a vote moves it rather than counting twice.
	st, err = vote(alice, 0)
	if err != nil {
		t.Fatalf("alice changes vote: %v", err)
	}
	if st.Poll.Total != 2 || st.Poll.Counts[0] != 1 || st.Poll.Counts[1] != 1 {
		t.Fatalf("after alice changed her vote: %+v", st.Poll)
	}

	// Out of range options and non-poll stories are refused.
	if _, err := vote(bob, 3); !errors.Is(err, ErrInvalidOption) {
		t.Fatalf("option 3 of 3: got %v, want ErrInvalidOption", err)
	}
	if _, err := vote(bob, -1); !errors.Is(err, ErrInvalidOption) {
		t.Fatalf("option -1: got %v, want ErrInvalidOption", err)
	}
	text, err := svc.Create(ctx, author, CreateRequest{Kind: KindText, Caption: "hi", Visibility: VisPublic})
	if err != nil {
		t.Fatalf("Create text: %v", err)
	}
	zero := 0
	if _, err := svc.Vote(ctx, text.ID, bob, VoteRequest{Option: &zero}); !errors.Is(err, ErrNotPoll) {
		t.Fatalf("vote on a text story: got %v, want ErrNotPoll", err)
	}
	if text.Poll != nil {
		t.Fatalf("text story carries poll results: %+v", text.Poll)
	}

	// The author reads who picked what from the viewers list.
	for _, u := range []uuid.UUID{alice, bob} {
		if _, err := svc.View(ctx, poll.ID, u); err != nil {
			t.Fatalf("View: %v", err)
		}
	}
	viewers, err := svc.Viewers(ctx, poll.ID, author)
	if err != nil {
		t.Fatalf("Viewers: %v", err)
	}
	picked := map[uuid.UUID]int{}
	for _, v := range viewers {
		if v.PollVote != nil {
			picked[v.UserID] = *v.PollVote
		}
	}
	if picked[alice] != 0 || picked[bob] != 1 || len(picked) != 2 {
		t.Fatalf("viewer votes = %v", picked)
	}

	// A story the caller may not see cannot be voted on, and says so the
	// same way as one that does not exist.
	closed, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindPoll, Caption: `{"q":"Secret?","options":["Yes","No"]}`, Visibility: VisClose,
	})
	if err != nil {
		t.Fatalf("Create close poll: %v", err)
	}
	if _, err := svc.Vote(ctx, closed.ID, stranger, VoteRequest{Option: &zero}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("stranger voting on a close-friends poll: got %v, want ErrNotFound", err)
	}
}

func TestStickersOf(t *testing.T) {
	legacy := stickersOf(KindPoll, `{"q":"Pick","a":"Yes","b":"No"}`)
	if len(legacy) != 1 || legacy[0].Type != StickerPoll || len(legacy[0].Options) != 2 {
		t.Fatalf("legacy poll = %+v", legacy)
	}
	if got := stickersOf(KindQuestion, `{"q":"Ask me"}`); len(got) != 1 || got[0].Type != StickerQuestion {
		t.Fatalf("legacy question = %+v", got)
	}
	v2 := `{"v":2,"q":"A?","options":["x","y"],"stickers":[` +
		`{"type":"question","q":"Ask"},{"type":"poll","q":"A?","options":["x","y"]},` +
		`{"type":"mention","username":"bia"},{"type":"poll","q":"B?","options":["1","2","3"]}]}`
	polls := pollsOf(KindPoll, v2)
	if len(polls) != 2 || polls[0] != (pollSticker{1, 2}) || polls[1] != (pollSticker{3, 3}) {
		t.Fatalf("polls of a sticker list = %+v", polls)
	}
	if !validateStickers(v2) {
		t.Fatal("a valid sticker list was refused")
	}
	for _, bad := range []string{
		`{"v":2,"stickers":[]}`,
		`{"v":2,"stickers":[{"type":"poll","q":"A?","options":["x"]}]}`,
		`{"v":2,"stickers":[{"type":"gif"}]}`,
		`{"v":2,"stickers":[{"type":"mention","username":"@"}]}`,
	} {
		if validateStickers(bad) {
			t.Errorf("validateStickers(%s) = true", bad)
		}
	}
}

// TestSeveralPolls votes on two polls of one story independently, and checks
// a client that knows only one poll still lands on the first.
func TestSeveralPolls(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	author := createUser(t, pool, "mp_a_"+uuid.NewString()[:8])
	voter := createUser(t, pool, "mp_v_"+uuid.NewString()[:8])

	st, err := svc.Create(ctx, author, CreateRequest{
		Kind: KindPoll, Visibility: VisPublic,
		Caption: `{"v":2,"q":"A?","options":["x","y"],"stickers":[` +
			`{"type":"question","q":"Ask"},{"type":"poll","q":"A?","options":["x","y"]},` +
			`{"type":"poll","q":"B?","options":["1","2","3"]}]}`,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if len(st.Polls) != 2 || st.Polls[0].Sticker != 1 || st.Polls[1].Sticker != 2 || len(st.Polls[1].Counts) != 3 {
		t.Fatalf("polls = %+v", st.Polls)
	}
	two, one, zero := 2, 1, 0
	sticker2 := 2
	got, err := svc.Vote(ctx, st.ID, voter, VoteRequest{Option: &two, Sticker: &sticker2})
	if err != nil {
		t.Fatalf("vote on the second poll: %v", err)
	}
	if got.Polls[1].Counts[2] != 1 || got.Polls[0].Total != 0 {
		t.Fatalf("after voting on the second poll: %+v", got.Polls)
	}
	// No sticker: the first poll, as an older client sends it.
	got, err = svc.Vote(ctx, st.ID, voter, VoteRequest{Option: &one})
	if err != nil {
		t.Fatalf("vote without a sticker: %v", err)
	}
	if got.Poll == nil || got.Poll.Sticker != 1 || got.Poll.Counts[1] != 1 || *got.Poll.MyVote != 1 {
		t.Fatalf("first poll = %+v", got.Poll)
	}
	if got.Polls[1].MyVote == nil || *got.Polls[1].MyVote != 2 {
		t.Fatalf("the second poll lost its vote: %+v", got.Polls[1])
	}
	// The question sticker is not a poll.
	if _, err := svc.Vote(ctx, st.ID, voter, VoteRequest{Option: &zero, Sticker: &zero}); !errors.Is(err, ErrNotPoll) {
		t.Fatalf("vote on the question sticker: got %v, want ErrNotPoll", err)
	}

	if _, err := svc.View(ctx, st.ID, voter); err != nil {
		t.Fatalf("View: %v", err)
	}
	viewers, err := svc.Viewers(ctx, st.ID, author)
	if err != nil || len(viewers) != 1 {
		t.Fatalf("Viewers: %v %+v", err, viewers)
	}
	if len(viewers[0].PollVotes) != 2 || viewers[0].PollVote == nil || *viewers[0].PollVote != 1 {
		t.Fatalf("viewer votes = %+v / %v", viewers[0].PollVotes, viewers[0].PollVote)
	}
}

// TestStickersOverMedia votes and answers on a photo and a video: a poll or
// a question is a sticker on them, and the story keeps its file.
func TestStickersOverMedia(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)
	author := createUser(t, pool, "sm_a_"+uuid.NewString()[:8])
	voter := createUser(t, pool, "sm_v_"+uuid.NewString()[:8])

	for _, kind := range []Kind{KindImage, KindVideo} {
		st, err := svc.Create(ctx, author, CreateRequest{
			Kind: kind, Visibility: VisPublic, MediaURL: "/api/media/" + uuid.NewString() + "/file",
			Caption: `{"v":2,"text":"","stickers":[{"type":"poll","q":"A?","options":["x","y"]},{"type":"question","q":"Ask"}]}`,
		})
		if err != nil {
			t.Fatalf("%s: Create: %v", kind, err)
		}
		if st.Kind != kind || st.MediaURL == "" || len(st.Polls) != 1 || st.Polls[0].Sticker != 0 {
			t.Fatalf("%s: story = %+v", kind, st)
		}
		one := 1
		got, err := svc.Vote(ctx, st.ID, voter, VoteRequest{Option: &one, Sticker: &st.Polls[0].Sticker})
		if err != nil || got.Polls[0].Counts[1] != 1 {
			t.Fatalf("%s: vote: %v %+v", kind, err, got.Polls)
		}
		if err := svc.AnswerQuestion(ctx, st.ID, voter, AnswerRequest{Sticker: &one, Body: "Here"}); err != nil {
			t.Fatalf("%s: answer: %v", kind, err)
		}
		answers, err := svc.Answers(ctx, st.ID, author)
		if err != nil || len(answers) != 1 || answers[0].Question != "Ask" {
			t.Fatalf("%s: answers: %v %+v", kind, err, answers)
		}
	}
}
