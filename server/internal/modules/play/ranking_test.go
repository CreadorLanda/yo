package play

import (
	"encoding/json"
	"testing"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

func TestPointsMoved(t *testing.T) {
	sum := func(m map[string]int) (n int) {
		for _, v := range m {
			n += v
		}
		return n
	}
	even := moved(map[string]int{"a": 1000, "b": 1000}, "a")
	if even["a"] != 16 || even["b"] != -16 {
		t.Errorf("equals: %v", even)
	}
	if up, down := moved(map[string]int{"a": 1000, "b": 1400}, "a"), moved(map[string]int{"a": 1400, "b": 1000}, "a"); up["a"] <= 24 || down["a"] >= 8 {
		t.Errorf("beating someone stronger %v, someone weaker %v", up, down)
	}
	// Farming a friend is worth less every time, and in the end nothing.
	if far := moved(map[string]int{"a": 2200, "b": 1000}, "a"); far["a"] != 0 {
		t.Errorf("farming still pays: %v", far)
	}
	four := moved(map[string]int{"a": 1000, "b": 1000, "c": 1000, "d": 1000}, "c")
	if four["c"] <= 0 || four["a"] >= 0 || four["a"] != four["b"] || sum(four) != 0 {
		t.Errorf("four at a table: %v", four)
	}
	draw := moved(map[string]int{"a": 1000, "b": 1200})
	if draw["a"] <= 0 || draw["b"] >= 0 || sum(draw) != 0 {
		t.Errorf("a draw favours the weaker: %v", draw)
	}
	// Two win together: each of them gains, each of the others loses the same.
	pairs := moved(map[string]int{"a": 1000, "b": 1000, "c": 1000, "d": 1000}, "a", "c")
	if pairs["a"] != 16 || pairs["c"] != 16 || pairs["b"] != -16 || pairs["d"] != -16 {
		t.Errorf("a pair wins: %v", pairs)
	}
	if weak := moved(map[string]int{"a": 900, "b": 1300, "c": 900, "d": 1300}, "a", "c"); weak["a"] <= 24 || sum(weak) != 0 {
		t.Errorf("a pair beats a stronger one: %v", weak)
	}
	if len(moved(map[string]int{"a": 1000}, "a")) != 0 {
		t.Error("one person cannot play alone")
	}
}

func (e *env) rating(user uuid.UUID, game string) Ranked {
	e.t.Helper()
	r, err := e.svc.Ranking(bg, user, game, RankFriends)
	e.ok(err)
	if r.Me == nil {
		return Ranked{}
	}
	return *r.Me
}

// drops plays connect four until whoever starts has four in a column.
func (e *env) drops(id uuid.UUID, turns int) {
	e.t.Helper()
	for i := range turns {
		var up string
		e.ok(e.db.QueryRow(bg, `SELECT state->'players'->>((state->>'turn')::int) FROM play_tables WHERE id = $1`, id).Scan(&up))
		e.ok(e.svc.Move(bg, id, uuid.MustParse(up), json.RawMessage(raw(map[string]any{"type": "drop", "col": i % 2}))))
	}
}

func TestRankingCountsWhatTheServerDecided(t *testing.T) {
	e := setup(t)
	a, b, friend, stranger := e.user(), e.user(), e.user(), e.user()
	e.befriend(a, b)
	e.befriend(a, friend)
	id := e.open(a, engine.GameConnect4, AccessFriends)
	_, err := e.svc.Join(bg, id, b)
	e.ok(err)

	// Leaving before both played is not a result.
	e.ok(e.svc.Start(bg, id, a))
	e.ok(e.svc.Leave(bg, id, b))
	if r := e.rating(a, engine.GameConnect4); r.Played != 0 {
		t.Fatalf("a game nobody played counted: %+v", r)
	}

	_, err = e.svc.Join(bg, id, b)
	e.ok(err)
	e.ok(e.svc.Start(bg, id, a))
	e.drops(id, 7)
	ra, rb := e.rating(a, engine.GameConnect4), e.rating(b, engine.GameConnect4)
	if ra.Points+rb.Points != 2*firstPoints || max(ra.Points, rb.Points) != 1016 || ra.Won+rb.Won != 1 || ra.Played != 1 || rb.Played != 1 {
		t.Fatalf("after one game: %+v and %+v", ra, rb)
	}
	first, last := a, b
	if rb.Points > ra.Points {
		first, last = b, a
	}
	r, err := e.svc.Ranking(bg, last, engine.GameConnect4, RankFriends)
	e.ok(err)
	if len(r.People) != 2 || r.Total != 2 || r.People[0].UserID != first || r.People[0].Streak != 1 || r.Me.Place != 2 {
		t.Fatalf("ranking: %+v", r)
	}
	if e.rating(a, engine.GameChess).Played != 0 {
		t.Error("one game moved another game's ranking")
	}

	// Among everyone only who agreed is there, besides oneself.
	see := func(who uuid.UUID, scope string) map[uuid.UUID]bool {
		r, err := e.svc.Ranking(bg, who, engine.GameConnect4, scope)
		e.ok(err)
		out := map[uuid.UUID]bool{}
		for _, p := range r.People {
			out[p.UserID] = true
		}
		return out
	}
	show := func(who uuid.UUID, v string) {
		_, err := e.svc.PatchSettings(bg, who, SettingsPatch{Ranking: &v})
		e.ok(err)
	}
	if got := see(stranger, RankEveryone); got[a] || got[b] {
		t.Error("shown to everyone without asking")
	}
	show(a, RankEveryone)
	if got := see(stranger, RankEveryone); !got[a] || got[b] {
		t.Errorf("everyone sees %v", got)
	}
	if got := see(stranger, RankFriends); got[a] {
		t.Error("a stranger among friends")
	}
	if got := see(friend, RankFriends); !got[a] || got[b] {
		t.Errorf("a friend of a sees %v", got)
	}
	e.exec(`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, a, stranger)
	if got := see(stranger, RankEveryone); got[a] {
		t.Error("a blocked person still sees them")
	}
	show(a, RankNobody)
	if got := see(friend, RankFriends); got[a] {
		t.Error("shown to a friend after choosing nobody")
	}
	if !see(a, RankFriends)[a] {
		t.Error("nobody includes oneself")
	}
	bad := "all"
	_, err = e.svc.PatchSettings(bg, a, SettingsPatch{Ranking: &bad})
	e.want(err, ErrInvalid)
	_, err = e.svc.Ranking(bg, a, "poker", RankFriends)
	e.want(err, engine.ErrUnknownGame)
	_, err = e.svc.Ranking(bg, a, engine.GameChess, "all")
	e.want(err, ErrInvalid)
}

// Whoever walks out of a game of cards loses it, though it goes on without them.
func TestLeavingACardGameLosesIt(t *testing.T) {
	e := setup(t)
	host, two, three := e.user(), e.user(), e.user()
	e.befriend(host, two)
	e.befriend(host, three)
	id := e.open(host, engine.GameMaka, AccessFriends)
	for _, u := range []uuid.UUID{two, three} {
		_, err := e.svc.Join(bg, id, u)
		e.ok(err)
	}
	e.ok(e.svc.Start(bg, id, host))
	for range 3 {
		var up string
		e.ok(e.db.QueryRow(bg, `SELECT state->'players'->>((state->>'turn')::int) FROM play_tables WHERE id = $1`, id).Scan(&up))
		e.ok(e.svc.Move(bg, id, uuid.MustParse(up), raw(map[string]any{"type": "draw"})))
		var still string
		e.ok(e.db.QueryRow(bg, `SELECT state->'players'->>((state->>'turn')::int) FROM play_tables WHERE id = $1`, id).Scan(&still))
		if still == up {
			e.ok(e.svc.Move(bg, id, uuid.MustParse(up), raw(map[string]any{"type": "pass"})))
		}
	}
	e.ok(e.svc.Leave(bg, id, two))
	if e.rating(two, engine.GameMaka).Played != 0 {
		t.Fatal("counted before the game was over")
	}
	// Someone who deleted their account in the middle does not stop the others.
	e.exec(`DELETE FROM users WHERE id = $1`, two)
	e.ok(e.svc.Leave(bg, id, three))
	won, lost := e.rating(host, engine.GameMaka), e.rating(three, engine.GameMaka)
	if won.Won != 1 || won.Points <= firstPoints || lost.Played != 1 || lost.Won != 0 || lost.Points >= firstPoints {
		t.Fatalf("winner %+v, loser %+v", won, lost)
	}
}

// Every game the server knows is ranked, with whoever was dealt in. In Burro
// the first to run out of cards wins, and all the others lose to them.
func TestRankingCountsBurro(t *testing.T) {
	e := setup(t)
	id, people := e.burroTable(3)
	e.rig(id, people, hearts(13), hearts(5, 6), hearts(3, 4))
	for range 20 {
		var status, up string
		e.ok(e.db.QueryRow(bg, `SELECT status, COALESCE(state->>'up', '') FROM play_tables WHERE id = $1`, id).Scan(&status, &up))
		if status != "playing" || up == "" {
			break
		}
		who := uuid.MustParse(up)
		seen, _ := e.burro(id, who)
		e.ok(e.svc.Move(bg, id, who, raw(seen.move())))
	}
	total := 0
	for i, p := range people {
		r := e.rating(p, engine.GameBurro)
		total += r.Points
		if r.Played != 1 || (r.Won == 1) != (i == 0) || (r.Points > firstPoints) != (i == 0) {
			t.Errorf("person %d: %+v", i, r)
		}
	}
	if total != 3*firstPoints {
		t.Errorf("points went from %d to %d", 3*firstPoints, total)
	}
}
