package stories

import (
	"context"
	"errors"

	"github.com/google/uuid"
)

var (
	// ErrNotPoll is a vote on a story, or a sticker, that is not a poll.
	ErrNotPoll = errors.New("story_has_no_poll")
	// ErrInvalidOption is a vote for an option the poll does not have.
	ErrInvalidOption = errors.New("invalid_poll_option")
)

// PollResults is how one poll on a story has been answered.
//
// Everyone who can see the story sees the counts, the way Instagram shows the
// percentages once you have voted; the client decides when to reveal them.
// Who picked what is for the author alone, through the viewers list.
type PollResults struct {
	// Sticker is the poll's index in the story's sticker list.
	Sticker int `json:"sticker"`
	// Counts has one entry per option, in the poll's order.
	Counts []int `json:"counts"`
	Total  int   `json:"total"`
	// MyVote is the option the reader picked, absent until they vote.
	MyVote *int `json:"my_vote,omitempty"`
}

// VoteRequest picks one option of a poll on a story. Voting again replaces
// the earlier pick on that poll.
type VoteRequest struct {
	// A pointer so a missing field is told apart from option 0.
	Option *int `json:"option" binding:"required"`
	// Sticker is the poll's index in the sticker list. Absent means the
	// story's first poll, which is all clients from before several stickers
	// know about.
	Sticker *int `json:"sticker"`
}

// pollOptionCount reads how many options a single-poll caption carries, 0
// when the caption is not a valid poll.
func pollOptionCount(caption string) int {
	polls := pollsOf(KindPoll, caption)
	if len(polls) == 0 {
		return 0
	}
	return polls[0].Options
}

// Vote records the caller's pick on a poll and returns the story with its new
// counts.
//
// Reading the story first applies its audience: someone who may not see it
// gets ErrNotFound, the same as for a story that does not exist.
func (s *Service) Vote(ctx context.Context, id, user uuid.UUID, req VoteRequest) (Story, error) {
	st, err := s.Get(ctx, id, user)
	if err != nil {
		return Story{}, err
	}
	polls := pollsOf(st.Kind, st.Caption)
	if len(polls) == 0 {
		return Story{}, ErrNotPoll
	}
	poll := polls[0]
	if req.Sticker != nil {
		found := false
		for _, p := range polls {
			if p.Index == *req.Sticker {
				poll, found = p, true
				break
			}
		}
		if !found {
			return Story{}, ErrNotPoll
		}
	}
	if req.Option == nil || *req.Option < 0 || *req.Option >= poll.Options {
		return Story{}, ErrInvalidOption
	}
	if err := s.repo.SetPollVote(ctx, id, user, poll.Index, *req.Option); err != nil {
		return Story{}, err
	}
	return s.Get(ctx, id, user)
}

// attachPolls fills in the results of every poll in the slice, in place. One
// pair of queries for the whole slice, like the reactions.
func (s *Service) attachPolls(ctx context.Context, list []Story, viewer uuid.UUID) error {
	polls := make(map[uuid.UUID][]pollSticker, len(list))
	ids := make([]uuid.UUID, 0, len(list))
	for _, st := range list {
		if p := pollsOf(st.Kind, st.Caption); len(p) > 0 {
			polls[st.ID] = p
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
		ps := polls[list[i].ID]
		if len(ps) == 0 {
			continue
		}
		results := make([]PollResults, 0, len(ps))
		for _, p := range ps {
			res := PollResults{Sticker: p.Index, Counts: make([]int, p.Options)}
			for option, c := range counts[list[i].ID][p.Index] {
				// A vote for an option the caption no longer has is not
				// counted; captions cannot change today, but a count that
				// sums past the options would be worse than a missing vote.
				if option < p.Options {
					res.Counts[option] = c
					res.Total += c
				}
			}
			if v, ok := mine[list[i].ID][p.Index]; ok && v < p.Options {
				vote := v
				res.MyVote = &vote
			}
			results = append(results, res)
		}
		list[i].Polls = results
		first := results[0]
		list[i].Poll = &first
	}
	return nil
}
