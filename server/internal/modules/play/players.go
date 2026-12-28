package play

import (
	"context"
	"slices"

	"github.com/google/uuid"
)

// chosen is who plays, as somebody asked for it: no more and no fewer than the
// game takes, and each of them once.
func (t Table) chosen(ids []uuid.UUID) ([]uuid.UUID, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	rules, err := t.rules()
	if err != nil {
		return nil, err
	}
	out := make([]uuid.UUID, 0, len(ids))
	for _, id := range ids {
		if id == uuid.Nil || slices.Contains(out, id) {
			return nil, ErrInvalid
		}
		out = append(out, id)
	}
	if lo, hi := rules.Seats(); len(out) < lo || len(out) > hi {
		return nil, ErrInvalid
	}
	return out, nil
}

// mayPlay: a seat is for them, as far as whoever chose the players goes.
func (t Table) mayPlay(user uuid.UUID) bool {
	return len(t.Players) == 0 || slices.Contains(t.Players, user)
}

// putPlayers gives the first seats to whoever was chosen, where a game can begin.
// At a game that runs in a page whoever else had one waits for it again.
func (tt *TableTx) putPlayers() {
	if len(tt.T.Players) == 0 {
		return
	}
	if tt.T.Web != nil {
		for i := range tt.People {
			if tt.T.plays(tt.People[i]) && !tt.T.mayPlay(tt.People[i].UserID) {
				tt.People[i].Seat = tt.afterSeats()
			}
		}
		tt.fillSeats()
		return
	}
	if tt.T.Status == StatusPlaying || tt.waiting() {
		return
	}
	order := make([]string, 0, len(tt.People))
	for _, id := range tt.T.Players {
		order = append(order, id.String())
	}
	tt.arrange(order)
}

// Choose says who plays at a table that is there, or with nobody that the seats
// are for whoever comes. Whoever runs it decides, and not in the middle of a match.
func (s *Service) Choose(ctx context.Context, id, user uuid.UUID, players []uuid.UUID) error {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return err
	}
	run, err := s.mayRun(ctx, t, user)
	if err != nil {
		return err
	}
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		if !run || (!tt.T.Origin.placed() && tt.T.HostID != user) {
			return ErrForbidden
		}
		if tt.T.Web == nil && (tt.T.Status == StatusPlaying || tt.waiting()) {
			return ErrPlaying
		}
		for _, p := range players {
			if tt.find(p) == nil {
				return ErrNotAtTable
			}
		}
		chosen, err := tt.T.chosen(players)
		if err != nil {
			return err
		}
		tt.T.Players = chosen
		// They were picked, whatever they had said before.
		for i := range tt.People {
			if slices.Contains(chosen, tt.People[i].UserID) {
				tt.People[i].Watching = false
			}
		}
		tt.putPlayers()
		if tt.T.Web != nil {
			tt.fillSeats()
		}
		return nil
	})
	if err != nil {
		return err
	}
	// LiveKit first: the app sends as soon as it hears that it has a seat.
	if tt.T.Web != nil {
		s.syncWire(ctx, tt)
	}
	s.broadcast(ctx, tt)
	s.syncMedia(ctx, tt)
	return nil
}

func sameOnes(a, b []uuid.UUID) bool {
	return len(a) == len(b) && !slices.ContainsFunc(a, func(id uuid.UUID) bool { return !slices.Contains(b, id) })
}
