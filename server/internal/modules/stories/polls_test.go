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
