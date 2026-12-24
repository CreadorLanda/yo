package play

import (
	"context"
	"fmt"
	"math"
	"slices"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

// Who a ranking is among, and who a person is shown to in one.
const (
	RankFriends  = "friends"
	RankEveryone = "everyone"
	RankNobody   = "nobody"
)

const (
	// firstPoints is where everyone starts in every game.
	firstPoints = 1000
	// leastPoints: a bad run never goes below it.
	leastPoints = 100
	// stake is the most one game can move.
	stake = 32
	// rankShown is how many people a ranking lists.
	rankShown = 100
)

// Ranked is where one person stands in one game.
type Ranked struct {
	UserID     uuid.UUID `json:"user_id"`
	Name       string    `json:"name"`
	Username   string    `json:"username"`
	Avatar     string    `json:"avatar"`
	Place      int       `json:"place"`
	Points     int       `json:"points"`
	Played     int       `json:"played"`
	Won        int       `json:"won"`
	Drawn      int       `json:"drawn"`
	Streak     int       `json:"streak"`
	BestStreak int       `json:"best_streak"`
}

// Ranking is one game's, among friends or among everyone who agreed to it.
type Ranking struct {
	Game   string   `json:"game"`
	Scope  string   `json:"scope"`
	People []Ranked `json:"people"`
	// Me is absent until the first game that counted. It is there even when I
	// am too far down to be listed.
	Me    *Ranked `json:"me,omitempty"`
	Total int     `json:"total"`
	// Shown is who sees me in rankings.
	Shown string `json:"shown"`
}

// Ranking is where people stand in a game, as this person may see it.
func (s *Service) Ranking(ctx context.Context, user uuid.UUID, game, scope string) (Ranking, error) {
	if _, err := engine.Get(game); err != nil {
		return Ranking{}, err
	}
	if scope != RankFriends && scope != RankEveryone {
		return Ranking{}, ErrInvalid
	}
	settings, err := s.repo.Settings(ctx, user)
	if err != nil {
		return Ranking{}, err
	}
	r := Ranking{Game: game, Scope: scope, Shown: settings.Ranking}
	r.People, r.Me, r.Total, err = s.repo.Ranking(ctx, user, game, scope)
	return r, err
}

// Ranking reads it best first. People with the same points and wins share a
// place. The reader is always in it, whoever they are shown to.
func (r *Repository) Ranking(ctx context.Context, user uuid.UUID, game, scope string) (people []Ranked, me *Ranked, total int, err error) {
	among := `COALESCE(s.ranking, 'friends') = 'everyone'`
	if scope == RankFriends {
		among = `COALESCE(s.ranking, 'friends') <> 'nobody' AND ` + friends("r.user_id", "$1::uuid")
	}
	rows, err := r.db.Query(ctx, `
		WITH placed AS (
			SELECT r.*, RANK() OVER (ORDER BY r.points DESC, r.won DESC)::int AS place, COUNT(*) OVER ()::int AS total
			FROM play_ratings r
			JOIN users u ON u.id = r.user_id AND u.kind = 'person'
			LEFT JOIN play_settings s ON s.user_id = r.user_id
			WHERE r.game = $2 AND (r.user_id = $1 OR (`+among+` AND NOT `+apart("r.user_id", "$1::uuid")+`))
		)
		SELECT p.user_id, COALESCE(NULLIF(u.display_name, ''), u.username, ''), COALESCE(u.username, ''),
		       `+contacts.Avatar("u", "$1::uuid")+`, p.place, p.points, p.played, p.won, p.drawn, p.streak, p.best_streak, p.total
		FROM placed p JOIN users u ON u.id = p.user_id
		WHERE p.place <= $3 OR p.user_id = $1
		ORDER BY p.place, p.updated_at, p.user_id`, user, game, rankShown)
	if err != nil {
		return nil, nil, 0, fmt.Errorf("ranking: %w", err)
	}
	defer rows.Close()
	people = []Ranked{}
	for rows.Next() {
		var p Ranked
		if err := rows.Scan(&p.UserID, &p.Name, &p.Username, &p.Avatar, &p.Place, &p.Points, &p.Played,
			&p.Won, &p.Drawn, &p.Streak, &p.BestStreak, &total); err != nil {
			return nil, nil, 0, fmt.Errorf("scan ranking: %w", err)
		}
		if p.UserID == user {
			mine := p
			me = &mine
		}
		if p.Place <= rankShown {
			people = append(people, p)
		}
	}
	return people, me, total, rows.Err()
}

// rank moves the points of everyone who was dealt into a game that just ended,
// whoever left halfway included. A game nobody got to play moves nothing.
func (tt *TableTx) rank(ctx context.Context, st engine.Status) error {
	if !st.Over || !st.Played || len(st.Players) < 2 {
		return nil
	}
	// Someone may have deleted their account since the deal.
	if _, err := tt.tx.Exec(ctx, `
		INSERT INTO play_ratings (user_id, game, points)
		SELECT u.id, $2::text, $3::int FROM users u WHERE u.id = ANY($1::uuid[]) AND u.kind = 'person' ORDER BY u.id
		ON CONFLICT DO NOTHING`, st.Players, tt.T.Game, firstPoints); err != nil {
		return fmt.Errorf("first rating: %w", err)
	}
	// In one order, so that two games ending together cannot wait on each other.
	rows, err := tt.tx.Query(ctx, `
		SELECT user_id::text, points FROM play_ratings
		WHERE game = $2 AND user_id = ANY($1::uuid[]) ORDER BY user_id FOR UPDATE`, st.Players, tt.T.Game)
	if err != nil {
		return fmt.Errorf("ratings: %w", err)
	}
	defer rows.Close()
	points := map[string]int{}
	for rows.Next() {
		var id string
		var n int
		if err := rows.Scan(&id, &n); err != nil {
			return fmt.Errorf("scan rating: %w", err)
		}
		points[id] = n
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("ratings: %w", err)
	}
	winners := st.Winners
	if len(winners) == 0 && st.Winner != "" {
		winners = []string{st.Winner}
	}
	for id, by := range moved(points, winners...) {
		if _, err := tt.tx.Exec(ctx, `
			UPDATE play_ratings SET points = GREATEST($4, points + $3), played = played + 1,
			       won = won + CASE WHEN $5 THEN 1 ELSE 0 END,
			       drawn = drawn + CASE WHEN $6 THEN 1 ELSE 0 END,
			       streak = CASE WHEN $5 THEN streak + 1 ELSE 0 END,
			       best_streak = CASE WHEN $5 THEN GREATEST(best_streak, streak + 1) ELSE best_streak END,
			       updated_at = NOW()
			WHERE user_id = $1 AND game = $2`,
			id, tt.T.Game, by, leastPoints, slices.Contains(winners, id), len(winners) == 0); err != nil {
			return fmt.Errorf("save rating: %w", err)
		}
	}
	return nil
}

// moved is how many points a game is worth to each player: Elo, with whoever
// won set against everyone who did not, and nobody against their own partner.
// What one side gains the other loses, and beating the same weaker person again
// and again is worth less each time.
func moved(points map[string]int, winners ...string) map[string]int {
	out := make(map[string]int, len(points))
	if len(points) < 2 {
		return out
	}
	expected := func(a, b int) float64 { return 1 / (1 + math.Pow(10, float64(b-a)/400)) }
	won := slices.DeleteFunc(slices.Clone(winners), func(id string) bool { _, ok := points[id]; return !ok })
	if len(won) > 0 {
		// Nobody has more than the stake in one game, however many win or lose it.
		share := stake / float64(max(len(won), len(points)-len(won), 1))
		for id, n := range points {
			if slices.Contains(won, id) {
				continue
			}
			for _, w := range won {
				by := int(math.Round(share)) - int(math.Round(share*expected(points[w], n)))
				out[id] -= by
				out[w] += by
			}
		}
		return out
	}
	share := stake / float64(len(points)-1)
	for a, n := range points {
		var by float64
		for b, m := range points {
			if a != b {
				by += share * (0.5 - expected(n, m))
			}
		}
		out[a] = int(math.Round(by))
	}
	return out
}
