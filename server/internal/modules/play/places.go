package play

import (
	"context"
	"encoding/json"
	"errors"
	"slices"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

// A game can happen where people already are: in a call, or on the stage of a
// live. The table then belongs to that place. It has no voice and video of its
// own, nobody is invited to it, and people who are there without a seat watch.

// Place is a call or a live as one person finds it.
type Place struct {
	// ID is the call's or the live's own id.
	ID uuid.UUID
	// ChatID is the chat of a call, which is how the app knows it.
	ChatID *uuid.UUID
	// Sit: may take a seat. In a live, only people on stage.
	Sit bool
	// Run: may choose, start and close the game. In a call, whoever is in it.
	Run bool
}

// Places answers for calls and lives. Both return ErrNoTable for a place that
// is over or that this person may not know about.
type Places interface {
	// Call finds the running call of a chat, Live a live by its id.
	Call(ctx context.Context, chat, user uuid.UUID) (Place, error)
	Live(ctx context.Context, live, user uuid.UUID) (Place, error)
	// Present is everyone there now, whoever only watches included.
	Present(ctx context.Context, kind Origin, id uuid.UUID) ([]uuid.UUID, error)
}

func (s *Service) WithPlaces(p Places) *Service { s.places = p; return s }

func (o Origin) placed() bool { return o == OriginCall || o == OriginLive }

// PlaceView is the game in a call or a live, if there is one.
type PlaceView struct {
	Kind Origin `json:"kind"`
	// ID is what the app calls it: the chat of a call, the live itself.
	ID     uuid.UUID  `json:"id"`
	CanRun bool       `json:"can_run"`
	CanSit bool       `json:"can_sit"`
	Table  *TableView `json:"table"`
}

func (s *Service) place(ctx context.Context, kind Origin, ref, user uuid.UUID) (Place, error) {
	switch {
	case s.places == nil:
		return Place{}, ErrNoTable
	case kind == OriginCall:
		return s.places.Call(ctx, ref, user)
	case kind == OriginLive:
		return s.places.Live(ctx, ref, user)
	}
	return Place{}, ErrInvalid
}

// placeOf is the place of a table, as this person finds it now. A call that
// ended and began again in the same chat is another place.
func (s *Service) placeOf(ctx context.Context, t Table, user uuid.UUID) (Place, error) {
	if t.PlaceID == nil {
		return Place{}, ErrInvalid
	}
	ref := t.PlaceID
	if t.Origin == OriginCall {
		if ref = t.ChatID; ref == nil {
			return Place{}, ErrNoTable
		}
	}
	p, err := s.place(ctx, t.Origin, *ref, user)
	if err != nil {
		return Place{}, err
	}
	if p.ID != *t.PlaceID {
		return Place{}, ErrNoTable
	}
	return p, nil
}

// mayRun: the host at a table of its own, whoever the place says in one.
func (s *Service) mayRun(ctx context.Context, t Table, user uuid.UUID) (bool, error) {
	if !t.Origin.placed() {
		return t.Origin == OriginTable && t.HostID == user, nil
	}
	p, err := s.placeOf(ctx, t, user)
	if err != nil {
		return false, err
	}
	return p.Run, nil
}

// At is the game in a call or a live.
func (s *Service) At(ctx context.Context, kind Origin, ref, user uuid.UUID) (PlaceView, error) {
	p, err := s.place(ctx, kind, ref, user)
	if err != nil {
		return PlaceView{}, err
	}
	v := PlaceView{Kind: kind, ID: ref, CanRun: p.Run, CanSit: p.Sit}
	t, err := s.repo.AtPlace(ctx, p.ID)
	if errors.Is(err, ErrNoTable) {
		return v, nil
	}
	if err != nil {
		return PlaceView{}, err
	}
	table, err := s.viewOf(ctx, t, user)
	if errors.Is(err, ErrNotAtTable) {
		table, err = s.outside(ctx, t)
	}
	if err != nil {
		return PlaceView{}, err
	}
	v.Table = &table
	return v, nil
}

// OpenAt starts a game in a call or a live. When there already is one, that is
// the answer: two people may press at once.
func (s *Service) OpenAt(ctx context.Context, kind Origin, ref, user uuid.UUID, game string) (PlaceView, error) {
	return s.OpenBuildAt(ctx, kind, ref, user, game, "")
}

// OpenBuildAt is the same for one version of a game that runs in a page.
func (s *Service) OpenBuildAt(ctx context.Context, kind Origin, ref, user uuid.UUID, game, build string, players ...uuid.UUID) (PlaceView, error) {
	web, err := s.openWeb(ctx, user, game, build)
	if err != nil {
		return PlaceView{}, err
	}
	p, err := s.place(ctx, kind, ref, user)
	if err != nil {
		return PlaceView{}, err
	}
	if !p.Run || !p.Sit {
		return PlaceView{}, ErrForbidden
	}
	if err := s.leaveOthers(ctx, user, uuid.Nil); err != nil {
		return PlaceView{}, err
	}
	t := Table{
		HostID: user, Game: game, Web: web, Access: AccessFriends, Origin: kind, Status: StatusLobby,
		ChatID: p.ChatID, PlaceID: &p.ID,
	}
	if len(players) > 0 && !slices.Contains(players, user) {
		return PlaceView{}, ErrInvalid
	}
	if t.Players, err = t.chosen(players); err != nil {
		return PlaceView{}, err
	}
	id, err := s.repo.Create(ctx, t, []Person{{UserID: user, MediaOK: true}})
	if err != nil && !errors.Is(err, errPlaceTaken) {
		return PlaceView{}, err
	}
	if err == nil {
		s.announce(ctx, id)
	}
	return s.At(ctx, kind, ref, user)
}

// joinAt sits down someone who is in the call or on the stage.
func (s *Service) joinAt(ctx context.Context, t Table, user uuid.UUID, watching bool) (JoinResult, error) {
	p, err := s.placeOf(ctx, t, user)
	if err != nil {
		return JoinResult{}, err
	}
	if !p.Sit {
		return JoinResult{}, ErrForbidden
	}
	if err := s.mayOpen(ctx, t, user); err != nil {
		return JoinResult{}, err
	}
	if err := s.leaveOthers(ctx, user, t.ID); err != nil {
		return JoinResult{}, err
	}
	tt, err := s.repo.Change(ctx, t.ID, func(tt *TableTx) error {
		if tt.find(user) != nil {
			return nil
		}
		if len(tt.People) >= tt.T.most() {
			return ErrFull
		}
		if tt.T.Web != nil {
			tt.come(user, true, watching)
			return nil
		}
		tt.sit(user, true)
		tt.putPlayers()
		return s.arrived(ctx, tt, user)
	})
	if err != nil {
		return JoinResult{}, err
	}
	s.broadcast(ctx, tt)
	view, err := s.View(ctx, t.ID, user)
	return JoinResult{Table: &view}, err
}

// Close ends the game in a call or a live, for everyone.
func (s *Service) Close(ctx context.Context, id, user uuid.UUID) error {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return err
	}
	if !t.Origin.placed() {
		return ErrForbidden
	}
	if ok, err := s.mayRun(ctx, t, user); err != nil {
		return err
	} else if !ok {
		return ErrForbidden
	}
	return s.shut(ctx, id)
}

func (s *Service) shut(ctx context.Context, id uuid.UUID) error {
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		for _, p := range tt.People {
			if err := tt.remove(ctx, p.UserID, false); err != nil {
				return err
			}
		}
		now := s.now()
		tt.T.ClosedAt, tt.T.Deadline = &now, nil
		return nil
	})
	if err != nil {
		return err
	}
	s.tellPlace(ctx, tt.T, nil)
	return nil
}

// stillThere stands up someone who hung up or was taken off the stage, and
// everybody at a game that was switched off. Asked with every heartbeat, so an
// app that forgets to leave does not keep a seat.
func (s *Service) stillThere(ctx context.Context, id, user uuid.UUID) error {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return err
	}
	err = s.mayOpen(ctx, t, user)
	if err == nil || errors.Is(err, ErrOldBuild) {
		if !t.Origin.placed() {
			return nil
		}
		var p Place
		if p, err = s.placeOf(ctx, t, user); err == nil && p.Sit {
			return nil
		}
	}
	if err != nil && !errors.Is(err, ErrNoTable) && !errors.Is(err, engine.ErrUnknownGame) && !errors.Is(err, ErrTestOnly) {
		return err
	}
	if err := s.Leave(ctx, id, user); err != nil && !errors.Is(err, ErrNotAtTable) {
		return err
	}
	return ErrNotAtTable
}

// ── telling who is there ────────────────────────────────────────────────────

// outside is a table as someone who only watches sees it: no hand, no moves,
// and no photo or username that is not for everyone. One picture for all of
// them, however many there are.
func (s *Service) outside(ctx context.Context, t Table) (TableView, error) {
	byTable, err := s.repo.PeopleFor(ctx, uuid.Nil, t.ID)
	if err != nil {
		return TableView{}, err
	}
	people := byTable[t.ID]
	if people == nil {
		people = []Person{}
	}
	for i := range people {
		people[i].Username = ""
	}
	return s.draw(t, people, uuid.Nil)
}

func (s *Service) announce(ctx context.Context, id uuid.UUID) {
	if tt, err := s.repo.Change(ctx, id, func(*TableTx) error { return nil }); err == nil {
		s.broadcast(ctx, tt)
	}
}

// watchers is who is in the call or the live without a seat at its table.
func (s *Service) watchers(ctx context.Context, t Table, seated []Person) []uuid.UUID {
	if !t.Origin.placed() || t.PlaceID == nil || s.places == nil {
		return nil
	}
	ids, err := s.places.Present(ctx, t.Origin, *t.PlaceID)
	if err != nil {
		log.Warn().Err(err).Str("table", t.ID.String()).Msg("play: watchers not read")
		return nil
	}
	return slices.DeleteFunc(ids, func(u uuid.UUID) bool {
		return !s.live.Online(u) || slices.ContainsFunc(seated, func(p Person) bool { return p.UserID == u })
	})
}

// tellPlace sends the game to whoever watches it. A nil table is the end.
func (s *Service) tellPlace(ctx context.Context, t Table, seated []Person) {
	to := s.watchers(ctx, t, seated)
	if len(to) == 0 {
		return
	}
	ref := t.PlaceID
	if t.Origin == OriginCall && t.ChatID != nil {
		ref = t.ChatID
	}
	body := map[string]any{"kind": t.Origin, "place_id": ref, "table_id": t.ID, "table": nil}
	if t.ClosedAt == nil {
		view, err := s.outside(ctx, t)
		if err != nil {
			log.Warn().Err(err).Str("table", t.ID.String()).Msg("play: watchers not told")
			return
		}
		body["table"] = view
	}
	s.tell(to, t.event("play.place"), body)
}

// ── the game card in a chat ─────────────────────────────────────────────────

// InChat lists the tables open in a chat, for the game cards in it.
func (s *Service) InChat(ctx context.Context, chat, user uuid.UUID) ([]Card, error) {
	if err := s.member(ctx, chat, user); err != nil {
		return nil, err
	}
	tables, err := s.repo.InChatTables(ctx, chat)
	if err != nil {
		return nil, err
	}
	return s.cards(ctx, user, tables)
}

func (s *Service) member(ctx context.Context, chat, user uuid.UUID) error {
	in, err := s.repo.InChat(ctx, chat, user)
	if err != nil {
		return err
	}
	if !in {
		return ErrInvalid
	}
	return nil
}

// Meet is a tap on a game in a chat: sit at the chat's table for it, or open
// one. It always leads to a table. `opened` says it was opened now, which is
// when the app sends the chat a message about it.
func (s *Service) Meet(ctx context.Context, chat, user uuid.UUID, game string) (v TableView, opened bool, err error) {
	return s.MeetBuild(ctx, chat, user, game, "")
}

// MeetBuild is the same for one version of a game that runs in a page. Whoever has
// the one of the gallery does not end up at a table of the test, nor the other way.
func (s *Service) MeetBuild(ctx context.Context, chat, user uuid.UUID, game, build string, players ...uuid.UUID) (v TableView, opened bool, err error) {
	web, err := s.openWeb(ctx, user, game, build)
	if err != nil {
		return TableView{}, false, err
	}
	if err := s.member(ctx, chat, user); err != nil {
		return TableView{}, false, err
	}
	// Two people who tap together end up at one table.
	turn := &s.meeting[int(chat[15])%len(s.meeting)]
	turn.Lock()
	defer turn.Unlock()
	tables, err := s.repo.InChatTables(ctx, chat)
	if err != nil {
		return TableView{}, false, err
	}
	for _, t := range tables {
		if t.Game != game || web != nil && t.Web.Channel != web.Channel || web != nil && web.Channel != "" && t.Web.Build != web.Build {
			continue
		}
		// One that is for others would only be watched, and whoever chose wants that very match.
		if len(players) > 0 && !sameOnes(t.Players, players) || !t.mayPlay(user) {
			continue
		}
		r, err := s.Join(ctx, t.ID, user)
		if err == nil && r.Table != nil {
			return *r.Table, false, nil
		}
		// Full, gone in between, or of a build that is no longer here: another table will do.
		if err != nil && !errors.Is(err, ErrFull) && !errors.Is(err, ErrNoTable) && !errors.Is(err, ErrOldBuild) {
			return TableView{}, false, err
		}
	}
	v, err = s.OpenBuild(ctx, user, game, build, AccessFriends, &chat, players...)
	return v, err == nil, err
}

func jsonOrNil(state json.RawMessage) any {
	if len(state) == 0 {
		return nil
	}
	return string(state)
}
