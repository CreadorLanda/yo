package stories

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/google/uuid"
)

var (
	// ErrNotPoll is a vote on a story that carries no poll.
	ErrNotPoll = errors.New("story_has_no_poll")
	// ErrInvalidOption is a vote for an option the poll does not have.
	ErrInvalidOption = errors.New("invalid_poll_option")
)

// PollResults is how a poll story has been answered.
//
// Everyone who can see the story sees the counts, the way Instagram shows the
// percentages once you have voted; the client decides when to reveal them.
// Who picked what is for the author alone, through the viewers list.
type PollResults struct {
	// Counts has one entry per option, in the poll's order.
	Counts []int `json:"counts"`
	Total  int   `json:"total"`
	// MyVote is the option the reader picked, absent until they vote.
	MyVote *int `json:"my_vote,omitempty"`
}

// VoteRequest picks one option of a poll story. Voting again replaces the
// earlier pick.
type VoteRequest struct {
	// A pointer so a missing field is told apart from option 0.
	Option *int `json:"option" binding:"required"`
}

// pollOptionCount reads how many options a poll caption carries, 0 when the
// caption is not a valid poll.
func pollOptionCount(caption string) int {
	if !validatePollCaption(caption) {
		return 0
	}
	var poll pollCaption
	_ = json.Unmarshal([]byte(caption), &poll)
	if poll.Options == nil {
		return 2 // the older `{q, a, b}` form
	}
	return len(poll.Options)
}

// Vote records the caller's pick on a poll story and returns the story with
// its new counts.
//
// Reading the story first applies its audience: someone who may not see it
// gets ErrNotFound, the same as for a story that does not exist.
func (s *Service) Vote(ctx context.Context, id, user uuid.UUID, req VoteRequest) (Story, error) {
	st, err := s.Get(ctx, id, user)
	if err != nil {
		return Story{}, err
	}
	if st.Kind != KindPoll {
		return Story{}, ErrNotPoll
	}
	n := pollOptionCount(st.Caption)
	if req.Option == nil || *req.Option < 0 || *req.Option >= n {
		return Story{}, ErrInvalidOption
	}
	if err := s.repo.SetPollVote(ctx, id, user, 0, *req.Option); err != nil {
		return Story{}, err
	}
	return s.Get(ctx, id, user)
}

// attachPolls fills in the results of every poll story in the slice, in
// place. One pair of queries for the whole slice, like the reactions.
func (s *Service) attachPolls(ctx context.Context, list []Story, viewer uuid.UUID) error {
	ids := make([]uuid.UUID, 0, len(list))
	for _, st := range list {
		if st.Kind == KindPoll {
			ids = append(ids, st.ID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	counts, err := s.repo.PollCountsFor(ctx, ids)
	if err != nil {
		return err
	}
	mine, err := s.repo.MyPollVotesFor(ctx, ids, viewer)
	if err != nil {
		return err
	}
	for i := range list {
		if list[i].Kind != KindPoll {
			continue
		}
		n := pollOptionCount(list[i].Caption)
		res := &PollResults{Counts: make([]int, n)}
		for option, c := range counts[list[i].ID] {
			// A vote for an option the caption no longer has is not
			// counted; captions cannot change today, but a count that
			// sums past the options would be worse than a missing vote.
			if option < n {
				res.Counts[option] = c
				res.Total += c
			}
		}
		if v, ok := mine[list[i].ID]; ok && v < n {
			vote := v
			res.MyVote = &vote
		}
		list[i].Poll = res
	}
	return nil
}
