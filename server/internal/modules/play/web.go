package play

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
)

// A table can also be for a game that runs in a closed page (#770): a program of
// ours, or of a creator. The server knows who is at it and who has a seat, and
// nothing of the game. The moves go from phone to phone through LiveKit, sealed
// with a key that never comes here, so there is nobody to judge them: no result,
// no clock, no ranking.
//
// Such a table does not start. Whoever arrives sits while there is a seat, and
// the rest watch. A seat is a number that a person keeps until they leave it, and
// then it goes to whoever has waited longest.

// webPrefix is before the id of a game that runs in a page.
const webPrefix = "web:"

const (
	// maxWebSeats is how many can play such a game at once, and maxWebPeople how
	// many can be at its table with those who watch: a room of LiveKit takes no more.
	maxWebSeats  = 8
	maxWebPeople = 16
)

// ErrOldBuild: the table began with a build of the game that is no longer handed
// out. Whoever has it open goes on, and nobody else can come in.
var ErrOldBuild = errors.New("old_build")

// ErrTestOnly: the table is for a version under test, and this person is not in
// the test. They are told so, and by whom it is made, for them to ask.
var ErrTestOnly = errors.New("test_only")

// Web is the game of a table when it runs in a page, as the table began with it.
type Web struct {
	// ID is the game's own, without what a table puts before it.
	ID    string `json:"id"`
	Build string `json:"build"`
	Name  string `json:"name"`
	Seats int    `json:"seats"`
	// Channel is "beta" or "dev" for a version under test, and By who makes it.
	Channel string `json:"channel,omitempty"`
	By      string `json:"by,omitempty"`
}

// WebGames knows the games that run in a page.
type WebGames interface {
	// WebGame is what this person would open now or, with a build, that very one.
	// It is engine.ErrUnknownGame when there is no such game to play with others, or
	// none that they may open, ErrOldBuild for a build that is gone, and ErrTestOnly
	// for a build under test that others may open and this person may not.
	WebGame(ctx context.Context, user uuid.UUID, id, build string) (Web, error)
}

// WithWebGames adds the tables of games that run in a page.
func (s *Service) WithWebGames(g WebGames) *Service { s.web = g; return s }

// openWeb is the game that a new table would be for. Nil when it is one of the
// games whose rules are here.
func (s *Service) openWeb(ctx context.Context, user uuid.UUID, game, build string) (*Web, error) {
	id, ok := strings.CutPrefix(game, webPrefix)
	if !ok {
		return nil, s.offers(game)
	}
	if s.web == nil {
		return nil, engine.ErrUnknownGame
	}
	w, err := s.web.WebGame(ctx, user, id, build)
	if err != nil {
		return nil, err
	}
	w.ID, w.Seats = id, min(max(w.Seats, 1), maxWebSeats)
	return &w, nil
}

// mayOpen: this person can open the page that the others at the table have open.
func (s *Service) mayOpen(ctx context.Context, t Table, user uuid.UUID) error {
	if t.Web == nil {
		return nil
	}
	_, err := s.openWeb(ctx, user, t.Game, t.Web.Build)
	return err
}

// closedTo says that a table is for a version under test that this person is not
// let into.
func (s *Service) closedTo(ctx context.Context, t Table, user uuid.UUID) (bool, error) {
	if t.Web == nil || t.Web.Channel == "" {
		return false, nil
	}
	err := s.mayOpen(ctx, t, user)
	if errors.Is(err, ErrTestOnly) {
		return true, nil
	}
	if errors.Is(err, engine.ErrUnknownGame) || errors.Is(err, ErrOldBuild) {
		return false, nil
	}
	return false, err
}

// most is how many fit at the table, players and those who watch.
func (t Table) most() int {
	if t.Web != nil {
		return maxWebPeople
	}
	return MaxPeople
}

// called is the name of the game in a language.
func (t Table) called(lang string) string {
	if t.Web != nil {
		return t.Web.Name
	}
	return gameNames[lang][t.Game]
}

// rules are those of the game of a table.
func (t Table) rules() (engine.Rules, error) {
	if t.Web != nil {
		return pageRules{game: t.Game, seats: t.Web.Seats}, nil
	}
	return engine.Get(t.Game)
}

// pageRules is a game that the server knows nothing of, except how many play it.
type pageRules struct {
	game  string
	seats int
}

func (r pageRules) ID() string            { return r.game }
func (r pageRules) Seats() (min, max int) { return 1, r.seats }
func (pageRules) Start([]string, time.Time, *rand.Rand) (json.RawMessage, error) {
	return nil, ErrInvalid
}
func (pageRules) Move(json.RawMessage, string, json.RawMessage, time.Time, *rand.Rand) (json.RawMessage, error) {
	return nil, ErrInvalid
}
func (pageRules) Timeout(json.RawMessage, time.Time, *rand.Rand) (json.RawMessage, error) {
	return nil, ErrInvalid
}
func (pageRules) Leave(json.RawMessage, string, time.Time, *rand.Rand) (json.RawMessage, error) {
	return nil, nil
}
func (pageRules) View(json.RawMessage, string) (any, error)     { return nil, nil }
func (pageRules) Status(json.RawMessage) (engine.Status, error) { return engine.Status{}, nil }

// ── seats ───────────────────────────────────────────────────────────────────

// plays says whether somebody has a seat, and does not only watch.
func (t Table) plays(p Person) bool { return t.Web != nil && p.Seat < t.Web.Seats }

// come puts somebody at the end of the line, and in a seat if one is free.
func (tt *TableTx) come(user uuid.UUID, mediaOK, watching bool) {
	tt.People = append(tt.People, Person{UserID: user, Seat: tt.afterSeats(), MediaOK: mediaOK, Watching: watching})
	tt.fillSeats()
}

// afterSeats is the place after everybody who is there, and after the seats.
func (tt *TableTx) afterSeats() int { return max(tt.lastSeat(), tt.T.Web.Seats-1) + 1 }

// fillSeats gives each free seat to whoever has waited longest for one.
func (tt *TableTx) fillSeats() {
	bySeat := func(a, b Person) int { return cmp.Compare(a.Seat, b.Seat) }
	slices.SortStableFunc(tt.People, bySeat)
	for seat := range tt.T.Web.Seats {
		if slices.ContainsFunc(tt.People, func(p Person) bool { return p.Seat == seat }) {
			continue
		}
		next := slices.IndexFunc(tt.People, func(p Person) bool { return !tt.T.plays(p) && !p.Watching && tt.T.mayPlay(p.UserID) })
		if next < 0 {
			break
		}
		tt.People[next].Seat = seat
		slices.SortStableFunc(tt.People, bySeat)
	}
}

// moved is who came to a seat or lost it in this change, of those who were there.
func (tt *TableTx) moved() []Person {
	var out []Person
	for _, p := range tt.People {
		if was, ok := tt.kept[p.UserID]; ok && tt.T.plays(was) != tt.T.plays(p) {
			out = append(out, p)
		}
	}
	return out
}

// SeatChange is what somebody wants to do at a table: play, or only watch. Whoever
// has a seat can leave it to somebody who watches, and otherwise it goes to
// whoever has waited longest.
type SeatChange struct {
	Play bool       `json:"play"`
	To   *uuid.UUID `json:"to"`
}

// Sit changes whether somebody plays or watches.
func (s *Service) Sit(ctx context.Context, id, user uuid.UUID, c SeatChange) error {
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		if tt.T.Web == nil || c.Play && c.To != nil {
			return ErrInvalid
		}
		me := tt.find(user)
		if me == nil {
			return ErrNotAtTable
		}
		if c.Play {
			if !tt.T.mayPlay(user) {
				return ErrForbidden
			}
			me.Watching = false
			tt.fillSeats()
			return nil
		}
		if c.To != nil {
			to := tt.find(*c.To)
			if to == nil {
				return ErrNotAtTable
			}
			if !tt.T.plays(*me) || tt.T.plays(*to) {
				return ErrInvalid
			}
			to.Watching = false
			to.Seat, me.Seat = me.Seat, to.Seat
			if i := slices.Index(tt.T.Players, user); i >= 0 {
				tt.T.Players[i] = *c.To
			}
		} else if tt.T.plays(*me) {
			me.Seat = tt.afterSeats()
		}
		me.Watching = true
		tt.fillSeats()
		return nil
	})
	if err != nil {
		return err
	}
	// LiveKit first: the app sends as soon as it hears that it has a seat.
	s.syncWire(ctx, tt)
	s.broadcast(ctx, tt)
	s.syncMedia(ctx, tt)
	return nil
}

// ── strangers ───────────────────────────────────────────────────────────────

// parted keeps two strangers apart for a while after one of them got up from a
// game that runs in a page. Short, for there may be few people looking.
const parted = 2 * time.Minute

// seatFresh: with nobody heard from for longer, there is nobody at the table. An
// app says that it is there every fifteen seconds or so.
const seatFresh = 35 * time.Second

// matchPage sits somebody down with whoever wants to play the same game. Such a
// table has no beginning, so nobody waits in a queue: the first one is at a
// table alone, with the game open, and the next ones come to it while there is a
// seat. Nobody else can, not with the address of it.
func (s *Service) matchPage(ctx context.Context, user uuid.UUID, game, build string) (MatchResult, error) {
	web, err := s.openWeb(ctx, user, game, build)
	if err != nil {
		return MatchResult{}, err
	}
	// Alone, or under test: there are no strangers to play with.
	if web.Seats < 2 || web.Channel != "" {
		return MatchResult{}, ErrInvalid
	}
	if err := s.consented(ctx, user); err != nil {
		return MatchResult{}, err
	}
	// Two people who press it together have to find each other.
	s.matching.Lock()
	defer s.matching.Unlock()
	at, err := s.repo.TablesOf(ctx, user)
	if err != nil {
		return MatchResult{}, err
	}
	for _, id := range at {
		t, err := s.repo.Get(ctx, id)
		if err != nil {
			return MatchResult{}, err
		}
		if t.Origin == OriginMatch && t.Web != nil && t.Game == game && t.Web.Build == web.Build {
			// The answer to the last time got lost.
			return MatchResult{TableID: &id}, nil
		}
	}
	if err := s.leaveOthers(ctx, user, uuid.Nil); err != nil {
		return MatchResult{}, err
	}
	open, err := s.repo.OpenToStrangers(ctx, user, game, web.Build, web.Seats)
	if err != nil {
		return MatchResult{}, err
	}
	for _, id := range open {
		tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
			if len(tt.People) == 0 || len(tt.People) >= tt.T.Web.Seats {
				return ErrFull
			}
			tt.come(user, false, false)
			return nil
		})
		if errors.Is(err, ErrFull) || errors.Is(err, ErrNoTable) {
			continue
		}
		if err != nil {
			return MatchResult{}, err
		}
		s.broadcast(ctx, tt)
		return MatchResult{TableID: &id}, nil
	}
	id, err := s.repo.Create(ctx, Table{
		HostID: user, Game: game, Web: web, Access: AccessFriends, Origin: OriginMatch, Status: StatusLobby,
	}, []Person{{UserID: user}})
	if err != nil {
		return MatchResult{}, err
	}
	return MatchResult{TableID: &id}, nil
}

// ── the wire ────────────────────────────────────────────────────────────────

// Wire is where the moves of a table go.
type Wire struct {
	URL   string `json:"url,omitempty"`
	Token string `json:"token,omitempty"`
	Room  string `json:"room,omitempty"`
	// Place is the call or the live whose own room it is, and then there is no
	// other room to go into.
	Place Origin `json:"place,omitempty"`
	// Seat is nobody's when they only watch.
	Seat *int `json:"seat"`
}

// gameRoom is where phones pass each other the moves. It is apart from the voice
// and the video: whoever only watches hears people, and cannot send here.
func gameRoom(id uuid.UUID) string { return "game:" + id.String() }

func wireRole(plays bool) livekit.Role { return livekit.Role{Subscribe: true, Data: plays} }

// Wire lets somebody at a table into the room where the moves go.
func (s *Service) Wire(ctx context.Context, id, user uuid.UUID) (Wire, error) {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return Wire{}, err
	}
	if t.Web == nil {
		return Wire{}, ErrInvalid
	}
	people, err := seated(ctx, s.repo.db, id)
	if err != nil {
		return Wire{}, err
	}
	i := slices.IndexFunc(people, func(p Person) bool { return p.UserID == user })
	if t.ClosedAt != nil || i < 0 && !t.Origin.placed() {
		return Wire{}, ErrNotAtTable
	}
	var w Wire
	if i >= 0 && t.plays(people[i]) {
		w.Seat = &people[i].Seat
	}
	if t.Origin.placed() {
		// Whoever is there is in its room already, with or without a place at the table.
		if _, err := s.placeOf(ctx, t, user); err != nil {
			return Wire{}, err
		}
		w.Place = t.Origin
		return w, nil
	}
	if s.signer == nil || !s.signer.Enabled() {
		return Wire{}, ErrMediaOff
	}
	w.URL, w.Room = s.signer.URL(), gameRoom(id)
	// Without a name: the phones know each other by the table.
	if w.Token, _, err = s.signer.Sign(user.String(), "", w.Room, wireRole(w.Seat != nil)); err != nil {
		return Wire{}, fmt.Errorf("sign wire token: %w", err)
	}
	return w, nil
}

// syncWire makes LiveKit agree with who has a seat, for people who are connected:
// a token was only looked at when they came in.
func (s *Service) syncWire(ctx context.Context, tt *TableTx) {
	if s.sfu == nil || tt.T.Web == nil || tt.T.Origin.placed() {
		return
	}
	for _, p := range tt.moved() {
		if err := s.sfu.SetRole(ctx, gameRoom(tt.T.ID), p.UserID.String(), wireRole(tt.T.plays(p))); err != nil {
			log.Warn().Err(err).Str("table", tt.T.ID.String()).Msg("play: the right to send did not follow the seat")
		}
	}
}

// Playing says which of these builds somebody is playing at a table now.
func (s *Service) Playing(ctx context.Context, builds []uuid.UUID) (map[uuid.UUID]bool, error) {
	ids, err := s.repo.uuids(ctx, `
		SELECT DISTINCT web_build::uuid FROM play_tables
		WHERE closed_at IS NULL AND web_build = ANY($1::text[])`, texts(builds))
	if err != nil {
		return nil, err
	}
	out := make(map[uuid.UUID]bool, len(ids))
	for _, id := range ids {
		out[id] = true
	}
	return out, nil
}

// event is what something is called when it is told about this table. Apps from
// before these games do not know the name, and leave it alone: they would fail to
// draw a game that they do not know.
func (t Table) event(name string) string {
	if t.Web != nil {
		return strings.Replace(name, "play.", "play.web.", 1)
	}
	return name
}
