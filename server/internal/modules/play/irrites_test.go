package play

import (
	"encoding/json"
	"slices"
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/google/uuid"
)

// A whole match of Não te irrites over the service, every move taken from what
// the app is shown, and both sides of the game read the same board.
func TestIrritesAtATable(t *testing.T) {
	e := setup(t)
	host, guest := e.user(), e.user()
	e.befriend(host, guest)
	id := e.open(host, engine.GameIrrites, AccessFriends)
	_, err := e.svc.Join(bg, id, guest)
	e.ok(err)
	e.ok(e.svc.Start(bg, id, host))
	type seen struct {
		Seats []struct {
			Pieces []int `json:"pieces"`
		} `json:"seats"`
		Ply     int  `json:"ply"`
		CanRoll bool `json:"can_roll"`
		Moves   []struct {
			Piece int `json:"piece"`
			N     int `json:"n"`
		} `json:"moves"`
		Standings []uuid.UUID `json:"standings"`
	}
	look := func(who uuid.UUID) (s seen, v TableView) {
		v = e.view(id, who)
		e.ok(json.Unmarshal(raw(v.Match.View), &s))
		return s, v
	}
	for range 3000 {
		s, v := look(host)
		other, _ := look(guest)
		for i := range s.Seats {
			if len(s.Seats[i].Pieces) != 3 || !slices.Equal(s.Seats[i].Pieces, other.Seats[i].Pieces) {
				t.Fatalf("two boards: %+v %+v", s, other)
			}
		}
		if v.Match.Over {
			if len(s.Standings) != 2 {
				t.Fatalf("%+v", s)
			}
			return
		}
		up := host
		if other.CanRoll || len(other.Moves) > 0 {
			s, up = other, guest
		}
		mv := map[string]any{"type": "roll", "ply": s.Ply}
		if !s.CanRoll {
			m := s.Moves[len(s.Moves)-1]
			mv = map[string]any{"type": "move", "piece": m.Piece, "n": m.N, "ply": s.Ply}
		}
		e.ok(e.svc.Move(bg, id, up, raw(mv)))
	}
	t.Fatal("it never ends")
}
