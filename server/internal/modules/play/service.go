package play

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"math/rand/v2"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
)

// Live reaches people's open apps.
type Live interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
	Online(userID uuid.UUID) bool
}

// Push reaches the phones of people whose app is closed. NotifyUserNative is
// for someone online on Android, where the app may be in the background.
type Push interface {
	NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
	NotifyUserNative(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
	UserLocale(ctx context.Context, userID uuid.UUID) string
}

// Names is how a person is called in a push.
type Names interface {
	DisplayName(ctx context.Context, userID uuid.UUID) (string, error)
}

// Signer lets someone into the table's voice and video.
type Signer interface {
	Enabled() bool
	URL() string
	Sign(identity, name, room string, role livekit.Role) (string, time.Time, error)
}

// SFU changes what someone already connected may do.
type SFU interface {
	SetPublish(ctx context.Context, room, identity string, publish, audioOnly bool) error
	SetRole(ctx context.Context, room, identity string, role livekit.Role) error
	Remove(ctx context.Context, room, identity string) error
}

type Service struct {
	repo     *Repository
	live     Live
	push     Push
	activity activityfeed.Recorder
	names    Names
	signer   Signer
	sfu      SFU
	places   Places
	web      WebGames
	mover    Mover
	openings *Openings
	// meeting is held while someone opens or joins a chat's table.
	meeting [64]sync.Mutex
	// matching is held while someone is sat down with strangers at a game that runs in a page.
	matching sync.Mutex
	// held: only the games every app knows are offered.
	held bool
	now  func() time.Time
	rnd  func() *rand.Rand
}

func NewService(repo *Repository, live Live, names Names) *Service {
	return &Service{
		repo: repo, live: live, names: names, now: time.Now,
		rnd: func() *rand.Rand { return rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())) },
	}
}

func (s *Service) WithPush(p Push) *Service { s.push = p; return s }

// WithActivity leaves each notice in the person's activity tab, which then
// sends the push.
func (s *Service) WithActivity(a activityfeed.Recorder) *Service { s.activity = a; return s }

// WithMedia adds voice and video. Without it tables work, silently.
func (s *Service) WithMedia(signer Signer, sfu SFU) *Service {
	s.signer, s.sfu = signer, sfu
	return s
}

// WithoutNewGames offers only the games the apps people have can draw, until
// the one that knows the rest has reached them.
func (s *Service) WithoutNewGames() *Service { s.held = true; return s }

// Games is what may be played here, in the order the app shows it.
func (s *Service) Games() []string {
	out := []string{}
	for _, r := range engine.All() {
		if !s.held || slices.Contains(engine.Released, r.ID()) {
			out = append(out, r.ID())
		}
	}
	return out
}

func (s *Service) offers(game string) error {
	if !slices.Contains(s.Games(), game) {
		return engine.ErrUnknownGame
	}
	return nil
}

// roomName keeps tables apart from calls, lives and hangout rooms on the SFU.
func roomName(id uuid.UUID) string { return "play:" + id.String() }

// ── the home screen ─────────────────────────────────────────────────────────

func (s *Service) Home(ctx context.Context, user uuid.UUID) (Home, error) {
	favorites, err := s.repo.Favorites(ctx, user)
	if err != nil {
		return Home{}, err
	}
	active, waiting, err := s.repo.Counts(ctx)
	if err != nil {
		return Home{}, err
	}
	settings, err := s.repo.Settings(ctx, user)
	if err != nil {
		return Home{}, err
	}
	tables, err := s.repo.OpenFor(ctx, user)
	if err != nil {
		return Home{}, err
	}
	cards, err := s.cards(ctx, user, tables)
	if err != nil {
		return Home{}, err
	}
	// Somebody at a version under test is nobody else's news, and there is nothing to do about it here.
	cards = slices.DeleteFunc(cards, func(c Card) bool { return c.Can == CanTesting })
	h := Home{Tables: cards, Settings: settings, Founders: s.founders()}
	if h.Current, h.currentWeb, err = s.repo.ReturnTo(ctx, user); err != nil {
		return Home{}, err
	}
	for _, r := range engine.All() {
		if s.offers(r.ID()) != nil {
			continue
		}
		lo, hi := r.Seats()
		h.Games = append(h.Games, GameInfo{
			ID: r.ID(), MinPlayers: lo, MaxPlayers: hi, Favorite: favorites[r.ID()],
			Active: active[r.ID()], Waiting: waiting[r.ID()],
		})
	}
	return h, nil
}

func (s *Service) cards(ctx context.Context, user uuid.UUID, tables []Table) ([]Card, error) {
	ids := make([]uuid.UUID, 0, len(tables))
	for _, t := range tables {
		ids = append(ids, t.ID)
	}
	people, err := s.repo.PeopleFor(ctx, user, ids...)
	if err != nil {
		return nil, err
	}
	out := make([]Card, 0, len(tables))
	for _, t := range tables {
		st, err := standingOf(ctx, s.repo.db, t, user)
		if err != nil {
			return nil, err
		}
		c := card(t, people[t.ID], st, user)
		if c.Can != CanIn && c.Can != CanClosed {
			if closed, err := s.closedTo(ctx, t, user); err != nil {
				return nil, err
			} else if closed {
				c.Can = CanTesting
			}
		}
		out = append(out, c)
	}
	return out, nil
}

func card(t Table, people []Person, st standing, user uuid.UUID) Card {
	if people == nil {
		people = []Person{}
	}
	c := Card{
		ID: t.ID, Game: t.Game, Access: t.Access, Status: t.Status, HostID: t.HostID, FromChat: t.ofChat(),
		People: people, Web: t.Web, MaxPeople: t.most(), Friend: st.Friend, CreatedAt: t.CreatedAt,
		Can: can(t, people, st, user),
	}
	if c.FromChat && st.InChat {
		c.ChatID = t.ChatID
	}
	return c
}

// can is the one answer to "what may this person do about this table". Join
// decides by it too, so the button and the server never disagree.
func can(t Table, people []Person, st standing, user uuid.UUID) string {
	inside := slices.ContainsFunc(people, func(p Person) bool { return p.UserID == user })
	switch {
	case t.ClosedAt != nil:
		return CanClosed
	case inside:
		return CanIn
	case t.Origin != OriginTable, st.Apart, st.Kicked:
		// Nothing that says a block is why.
		return CanClosed
	case len(people) >= t.most():
		return CanFull
	case st.known(t), t.Access == AccessOpen, keepsSeat(t, user):
		return CanJoin
	case st.Request == "pending":
		return CanPending
	case st.Request == "declined":
		return CanDeclined
	case t.Access == AccessAsk:
		return CanAsk
	}
	return CanFriendsOnly
}

// keepsSeat: a match that has not ended is keeping their place for them, so the
// door is open to them whoever the host is by now.
func keepsSeat(t Table, user uuid.UUID) bool {
	rules, err := t.rules()
	if err != nil || len(t.State) == 0 || t.Status == StatusFinished {
		return false
	}
	lasting, ok := rules.(engine.Lasting)
	if !ok {
		return false
	}
	seated, err := lasting.Seated(t.State)
	return err == nil && slices.Contains(seated, user.String())
}

func (s *Service) SetFavorite(ctx context.Context, user uuid.UUID, game string, on bool) error {
	if err := s.offers(game); err != nil {
		return err
	}
	return s.repo.SetFavorite(ctx, user, game, on)
}

func (s *Service) PatchSettings(ctx context.Context, user uuid.UUID, p SettingsPatch) (Settings, error) {
	if p.Ranking != nil && *p.Ranking != RankFriends && *p.Ranking != RankEveryone && *p.Ranking != RankNobody {
		return Settings{}, ErrInvalid
	}
	return s.repo.PatchSettings(ctx, user, p)
}

// ── sitting down ────────────────────────────────────────────────────────────

// Open starts a table and tells the people who may want to know.
func (s *Service) Open(ctx context.Context, user uuid.UUID, game string, access Access, chat *uuid.UUID) (TableView, error) {
	return s.OpenBuild(ctx, user, game, "", access, chat)
}

// OpenBuild is the same for one version of a game that runs in a page: the one on
// the screen of who opens it.
func (s *Service) OpenBuild(ctx context.Context, user uuid.UUID, game, build string, access Access, chat *uuid.UUID, players ...uuid.UUID) (TableView, error) {
	web, err := s.openWeb(ctx, user, game, build)
	if err != nil {
		return TableView{}, err
	}
	if !access.valid() {
		return TableView{}, ErrInvalid
	}
	if access == AccessOpen {
		if err := s.consented(ctx, user); err != nil {
			return TableView{}, err
		}
	}
	if chat != nil {
		in, err := s.repo.InChat(ctx, *chat, user)
		if err != nil {
			return TableView{}, err
		}
		if !in {
			return TableView{}, ErrInvalid
		}
	}
	t := Table{HostID: user, Game: game, Web: web, Access: access, Origin: OriginTable, Status: StatusLobby, ChatID: chat}
	if len(players) > 0 && !slices.Contains(players, user) {
		return TableView{}, ErrInvalid
	}
	if t.Players, err = t.chosen(players); err != nil {
		return TableView{}, err
	}
	if err := s.leaveOthers(ctx, user, uuid.Nil); err != nil {
		return TableView{}, err
	}
	id, err := s.repo.Create(ctx, t, []Person{{UserID: user, MediaOK: true}})
	if err != nil {
		return TableView{}, err
	}
	t.ID = id
	s.tellHomes(ctx, user, t)
	// A chat's own table is the chat's news: the app sends a message there. Nobody
	// has a game that runs in a page as a favourite here.
	if !t.chatOnly() && t.Web == nil {
		go s.tellFans(context.WithoutCancel(ctx), user, game, access != AccessFriends, id)
	}
	return s.View(ctx, id, user)
}

func (s *Service) consented(ctx context.Context, user uuid.UUID) error {
	settings, err := s.repo.Settings(ctx, user)
	if err != nil {
		return err
	}
	if !settings.StrangersOK {
		return ErrConsent
	}
	return nil
}

// leaveOthers takes someone out of any other table: nobody plays at two.
func (s *Service) leaveOthers(ctx context.Context, user, keep uuid.UUID) error {
	ids, err := s.repo.TablesOf(ctx, user)
	if err != nil {
		return err
	}
	for _, id := range ids {
		if id == keep {
			continue
		}
		if err := s.Leave(ctx, id, user); err != nil && !errors.Is(err, ErrNoTable) && !errors.Is(err, ErrNotAtTable) {
			return err
		}
	}
	return s.repo.LeaveQueue(ctx, user)
}

// Look is a table from the outside.
func (s *Service) Look(ctx context.Context, id, user uuid.UUID) (Card, error) {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return Card{}, err
	}
	cards, err := s.cards(ctx, user, []Table{t})
	if err != nil {
		return Card{}, err
	}
	c := cards[0]
	if c.Can == CanClosed {
		// Who was there is no longer this person's to know.
		c.People = []Person{}
	}
	return c, nil
}

// Join sits someone down, or asks the host when that is what it takes.
func (s *Service) Join(ctx context.Context, id, user uuid.UUID) (JoinResult, error) {
	return s.join(ctx, id, user, false)
}

// Watch is coming to a table without wanting a seat, where there are seats that
// people keep: at a game that runs in a page.
func (s *Service) Watch(ctx context.Context, id, user uuid.UUID) (JoinResult, error) {
	return s.join(ctx, id, user, true)
}

func (s *Service) join(ctx context.Context, id, user uuid.UUID, watching bool) (JoinResult, error) {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return JoinResult{}, err
	}
	if t.Origin.placed() && t.ClosedAt == nil {
		return s.joinAt(ctx, t, user, watching)
	}
	st, err := standingOf(ctx, s.repo.db, t, user)
	if err != nil {
		return JoinResult{}, err
	}
	people, err := seated(ctx, s.repo.db, id)
	if err != nil {
		return JoinResult{}, err
	}
	stranger := !st.known(t) && !keepsSeat(t, user)
	door := can(t, people, st, user)
	switch door {
	case CanIn:
		// Back after a while away: they count as here from now on, not from the next heartbeat.
		if _, err := s.repo.Heartbeat(ctx, id, user); err != nil {
			return JoinResult{}, err
		}
		view, err := s.View(ctx, id, user)
		return JoinResult{Table: &view}, err
	case CanClosed:
		return JoinResult{}, ErrNoTable
	case CanFull:
		return JoinResult{}, ErrFull
	case CanFriendsOnly:
		return JoinResult{}, ErrFriendsOnly
	case CanDeclined:
		return JoinResult{}, ErrDeclined
	case CanPending:
		return JoinResult{Requested: true}, nil
	}
	if err := s.mayOpen(ctx, t, user); err != nil {
		return JoinResult{}, err
	}
	if door == CanAsk {
		if err := s.consented(ctx, user); err != nil {
			return JoinResult{}, err
		}
		asked, err := s.repo.Ask(ctx, id, user)
		if err != nil {
			return JoinResult{}, err
		}
		if asked {
			s.requested(ctx, t, user)
		}
		return JoinResult{Requested: true}, nil
	}
	if stranger {
		if err := s.consented(ctx, user); err != nil {
			return JoinResult{}, err
		}
	}
	if err := s.leaveOthers(ctx, user, id); err != nil {
		return JoinResult{}, err
	}
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		if tt.find(user) != nil {
			return nil
		}
		// Asked again under the lock: two people may want the last place.
		if len(tt.People) >= tt.T.most() {
			return ErrFull
		}
		// Someone nobody at the table knows sits down muted, until the host
		// lets them be heard and seen.
		if tt.T.Web != nil {
			tt.come(user, !stranger, watching)
			return nil
		}
		tt.sit(user, !stranger)
		tt.putPlayers()
		return s.arrived(ctx, tt, user)
	})
	if err != nil {
		return JoinResult{}, err
	}
	s.broadcast(ctx, tt)
	view, err := s.View(ctx, id, user)
	return JoinResult{Table: &view}, err
}

// Answer is the host letting someone in, or not.
func (s *Service) Answer(ctx context.Context, id, host, user uuid.UUID, accept bool) error {
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		if tt.T.HostID != host {
			return ErrForbidden
		}
		return tt.answer(ctx, user, accept)
	})
	if err != nil {
		return err
	}
	s.broadcast(ctx, tt)
	s.tell([]uuid.UUID{user}, tt.T.event("play.answer"), map[string]any{"table_id": id, "accepted": accept, "game": tt.T.Game, "web": tt.T.Web})
	if accept {
		name := s.name(ctx, host)
		s.notify(ctx, user, pushAccepted, &host, name, tt.T)
	}
	return nil
}

func (s *Service) requested(ctx context.Context, t Table, user uuid.UUID) {
	if tt, err := s.repo.Change(ctx, t.ID, func(*TableTx) error { return nil }); err == nil {
		s.broadcast(ctx, tt)
	}
	s.notify(ctx, t.HostID, pushRequest, &user, s.name(ctx, user), t)
}

// Invite tells friends, by name, that there is a place for them.
func (s *Service) Invite(ctx context.Context, id, by uuid.UUID, users []uuid.UUID) error {
	if len(users) == 0 || len(users) > MaxInvites {
		return ErrInvalid
	}
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		if tt.find(by) == nil {
			return ErrNotAtTable
		}
		// A call and a live have their own way of bringing people in.
		if tt.T.Origin != OriginTable {
			return ErrForbidden
		}
		return nil
	})
	if err != nil {
		return err
	}
	// Nobody is called to a door that will not open for them.
	may := make([]uuid.UUID, 0, len(users))
	for _, u := range users {
		if closed, err := s.closedTo(ctx, tt.T, u); err != nil {
			return err
		} else if !closed {
			may = append(may, u)
		}
	}
	if len(may) == 0 {
		return ErrTestOnly
	}
	invited, err := s.repo.Invite(ctx, id, by, may)
	if err != nil {
		return err
	}
	name := s.name(ctx, by)
	for _, uid := range invited {
		s.tell([]uuid.UUID{uid}, tt.T.event("play.invite"), map[string]any{
			"table_id": id, "game": tt.T.Game, "from": name, "from_id": by, "web": tt.T.Web,
		})
		s.notify(ctx, uid, pushInvite, &by, name, tt.T)
	}
	return nil
}

// Leave stands someone up. Leaving a running game is losing it.
func (s *Service) Leave(ctx context.Context, id, user uuid.UUID) error {
	return s.out(ctx, id, user, false)
}

// Kick is the host removing someone, who may not come back.
func (s *Service) Kick(ctx context.Context, id, host, user uuid.UUID) error {
	if host == user {
		return ErrInvalid
	}
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return err
	}
	if t.HostID != host || t.Origin != OriginTable {
		return ErrForbidden
	}
	if err := s.out(ctx, id, user, true); err != nil {
		return err
	}
	s.tell([]uuid.UUID{user}, "play.closed", map[string]any{"table_id": id, "reason": "kicked"})
	return nil
}

func (s *Service) out(ctx context.Context, id, user uuid.UUID, kicked bool) error {
	var halfway []uuid.UUID
	apartFor := skipFor
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		if tt.find(user) == nil {
			return ErrNotAtTable
		}
		if tt.T.Status == StatusPlaying {
			rules, err := tt.T.rules()
			if err != nil {
				return err
			}
			if tt.T.State, err = rules.Leave(tt.T.State, user.String(), s.now(), s.rnd()); err != nil {
				return fmt.Errorf("leave game: %w", err)
			}
			if tt.T.Origin == OriginMatch {
				halfway = tt.ids()
			}
			// Settled with them still seated, so whoever is left gets the win.
			if err := s.settle(ctx, tt); err != nil {
				return err
			}
		}
		if tt.T.Origin == OriginMatch && tt.T.Web != nil {
			halfway, apartFor = tt.ids(), parted
		}
		if err := tt.remove(ctx, user, kicked); err != nil {
			return err
		}
		if len(tt.People) == 0 {
			now := s.now()
			tt.T.ClosedAt, tt.T.Deadline = &now, nil
			return nil
		}
		if tt.T.Web != nil {
			tt.fillSeats()
		}
		if tt.T.HostID == user {
			tt.T.HostID = tt.People[0].UserID
		}
		return nil
	})
	if err != nil {
		return err
	}
	for _, other := range halfway {
		if other != user {
			if err := s.repo.Skip(ctx, user, other, apartFor); err != nil {
				log.Warn().Err(err).Msg("play: skip not kept")
			}
		}
	}
	if s.sfu != nil && !tt.T.Origin.placed() {
		if err := s.sfu.Remove(ctx, roomName(id), user.String()); err != nil {
			log.Warn().Err(err).Msg("play: still in the media room")
		}
		if tt.T.Web != nil {
			if err := s.sfu.Remove(ctx, gameRoom(id), user.String()); err != nil {
				log.Warn().Err(err).Msg("play: still in the room of the moves")
			}
		}
	}
	// Before they hear of it: whoever got the seat sends right away.
	s.syncWire(ctx, tt)
	s.broadcast(ctx, tt)
	s.syncMedia(ctx, tt)
	if tt.T.ClosedAt != nil && !tt.T.Origin.placed() {
		s.tellHomes(ctx, user, tt.T)
	}
	return nil
}

// Patch changes the game, its options or who may come in. The host's to decide.
func (s *Service) Patch(ctx context.Context, id, host uuid.UUID, p TablePatch) error {
	game, access := p.Game, p.Access
	if access != nil && *access == AccessOpen {
		if err := s.consented(ctx, host); err != nil {
			return err
		}
	}
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return err
	}
	run, err := s.mayRun(ctx, t, host)
	if err != nil {
		return err
	}
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		// The host may have changed since; a place's answer stands.
		if !run || (!tt.T.Origin.placed() && tt.T.HostID != host) {
			return ErrForbidden
		}
		if access != nil {
			if !access.valid() || tt.T.Origin.placed() {
				return ErrInvalid
			}
			tt.T.Access = *access
		}
		if game != nil && *game != tt.T.Game {
			// A page that people have open does not become a board, nor the other way.
			if tt.T.Web != nil {
				return ErrInvalid
			}
			if err := s.offers(*game); err != nil {
				return err
			}
			if tt.T.Status == StatusPlaying {
				return ErrPlaying
			}
			// The old result and the old options belong to the old game.
			tt.T.Game, tt.T.Status, tt.T.State, tt.T.Options = *game, StatusLobby, nil, nil
			// And so do the two that were chosen for it, where more can play or fewer.
			if _, err := tt.T.chosen(tt.T.Players); err != nil {
				tt.T.Players = nil
			}
		}
		if len(p.Options) > 0 {
			if tt.T.Status == StatusPlaying {
				return ErrPlaying
			}
			var err error
			if tt.T.Options, err = options(tt.T, p.Options); err != nil {
				return err
			}
			if tt.T.Options == nil {
				return engine.ErrOptions
			}
			if tt.T.Status == StatusLobby {
				// A match that waited for people was played by the old ones.
				tt.T.State = nil
			}
		}
		if p.Seats != nil {
			// A match that waits has its people in their places.
			if tt.T.Status == StatusPlaying || tt.waiting() {
				return ErrPlaying
			}
			// There, a seat is of whoever has it, to keep or to give (Sit).
			if tt.T.Web != nil {
				return ErrInvalid
			}
			order := make([]string, 0, len(p.Seats))
			for _, u := range p.Seats {
				if tt.find(u) == nil || slices.Contains(order, u.String()) {
					return ErrInvalid
				}
				order = append(order, u.String())
			}
			if len(order) != len(tt.People) {
				return ErrInvalid
			}
			tt.arrange(order)
			// Whoever puts people in their places by hand has chosen anew.
			tt.T.Players = nil
		}
		return nil
	})
	if err != nil {
		return err
	}
	s.broadcast(ctx, tt)
	return nil
}

func (s *Service) Heartbeat(ctx context.Context, id, user uuid.UUID) (int64, error) {
	if err := s.stillThere(ctx, id, user); err != nil {
		return 0, err
	}
	return s.repo.Heartbeat(ctx, id, user)
}

// ── playing ─────────────────────────────────────────────────────────────────

// Start deals a game. At a table its host decides; two people the queue put
// together each say they want another, and it starts when both have.
func (s *Service) Start(ctx context.Context, id, user uuid.UUID) error {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return err
	}
	run, err := s.mayRun(ctx, t, user)
	if err != nil {
		return err
	}
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		me := tt.find(user)
		// Whoever runs a live may start a game they are not in.
		if me == nil && !(run && tt.T.Origin.placed()) {
			return ErrNotAtTable
		}
		if tt.T.Web != nil {
			return ErrInvalid
		}
		if tt.T.Status == StatusPlaying {
			return ErrPlaying
		}
		if tt.T.Origin == OriginMatch {
			if len(tt.People) < 2 {
				return ErrNotEnough
			}
			me.Ready = true
			if slices.ContainsFunc(tt.People, func(p Person) bool { return !p.Ready }) {
				return nil
			}
		} else if !run || (!tt.T.Origin.placed() && tt.T.HostID != user) {
			return ErrForbidden
		}
		if tt.waiting() {
			// It goes on by itself once there are enough people.
			return ErrNotEnough
		}
		for _, id := range tt.T.Players {
			if tt.find(id) == nil {
				return ErrNotEnough
			}
		}
		tt.putPlayers()
		players := make([]uuid.UUID, 0, len(tt.People))
		for i := range tt.People {
			tt.People[i].Ready = false
			players = append(players, tt.People[i].UserID)
		}
		state, deadline, err := s.deal(tt.T.Game, tt.T.Options, players)
		if err != nil {
			return err
		}
		tt.T.State, tt.T.Deadline, tt.T.Status = state, deadline, StatusPlaying
		return nil
	})
	if err != nil {
		return err
	}
	s.broadcast(ctx, tt)
	return nil
}

// options is all the options of a game, with what was asked for in them. Nil
// for a game that has none.
func options(t Table, asked json.RawMessage) (json.RawMessage, error) {
	rules, err := t.rules()
	if err != nil {
		return nil, err
	}
	if c, ok := rules.(engine.Configurable); ok {
		return c.Options(asked)
	}
	return nil, nil
}

// deal starts a game for as many of these people as it takes, in order.
func (s *Service) deal(game string, asked json.RawMessage, people []uuid.UUID) (json.RawMessage, *time.Time, error) {
	rules, err := engine.Get(game)
	if err != nil {
		return nil, nil, err
	}
	lo, hi := rules.Seats()
	if len(people) < lo {
		return nil, nil, ErrNotEnough
	}
	players := make([]string, 0, hi)
	for _, p := range people[:min(hi, len(people))] {
		players = append(players, p.String())
	}
	var state json.RawMessage
	if c, ok := rules.(engine.Configurable); ok {
		state, err = c.StartWith(players, asked, s.now(), s.rnd())
	} else {
		state, err = rules.Start(players, s.now(), s.rnd())
	}
	if err != nil {
		return nil, nil, fmt.Errorf("deal %s: %w", game, err)
	}
	st, err := rules.Status(state)
	if err != nil {
		return nil, nil, fmt.Errorf("deal %s: %w", game, err)
	}
	return state, &st.Deadline, nil
}

// errAgain: this very move was played already.
var errAgain = errors.New("played already")

// Move plays one move. The engine is the only judge of it. The same request
// sent again, because its answer got lost, is one move and no error.
func (s *Service) Move(ctx context.Context, id, user uuid.UUID, move json.RawMessage) error {
	err := s.play(ctx, id, func(tt *TableTx, rules engine.Rules) (json.RawMessage, error) {
		if tt.find(user) == nil {
			return nil, ErrNotAtTable
		}
		// Asked before anything else: it may have been the last of the game.
		if once, ok := rules.(engine.Once); ok && len(tt.T.State) > 0 && once.Repeated(tt.T.State, user.String(), move) {
			return nil, errAgain
		}
		if tt.T.Status != StatusPlaying && !tt.waiting() {
			return nil, ErrNotPlaying
		}
		return rules.Move(tt.T.State, user.String(), move, s.now(), s.rnd())
	})
	if errors.Is(err, errAgain) {
		return nil
	}
	return err
}

// errOnTime: the move arrived just before the sweeper did.
var errOnTime = errors.New("on time after all")

func (s *Service) timeout(ctx context.Context, id uuid.UUID) error {
	err := s.play(ctx, id, func(tt *TableTx, rules engine.Rules) (json.RawMessage, error) {
		if tt.T.Status != StatusPlaying || tt.T.Deadline == nil || tt.T.Deadline.After(s.now()) {
			return nil, errOnTime
		}
		return rules.Timeout(tt.T.State, s.now(), s.rnd())
	})
	if errors.Is(err, errOnTime) || errors.Is(err, ErrNoTable) {
		return nil
	}
	return err
}

func (s *Service) play(ctx context.Context, id uuid.UUID, do func(*TableTx, engine.Rules) (json.RawMessage, error)) error {
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		rules, err := tt.T.rules()
		if err != nil {
			return err
		}
		if tt.T.State, err = do(tt, rules); err != nil {
			return err
		}
		return s.settle(ctx, tt)
	})
	if err != nil {
		return err
	}
	s.broadcast(ctx, tt)
	return nil
}

// settle reads the game after a change: whose clock runs now, or who won.
func (s *Service) settle(ctx context.Context, tt *TableTx) error {
	rules, err := tt.T.rules()
	if err != nil {
		return err
	}
	st, err := rules.Status(tt.T.State)
	if err != nil {
		return fmt.Errorf("read game: %w", err)
	}
	if st.Paused {
		return s.wait(ctx, tt, rules)
	}
	if !st.Over {
		tt.T.Status, tt.T.Deadline = StatusPlaying, &st.Deadline
		return nil
	}
	tt.T.Status, tt.T.Deadline = StatusFinished, nil
	if err := tt.rank(ctx, st); err != nil {
		return err
	}
	won := func(p Person) bool {
		return p.UserID.String() == st.Winner || slices.Contains(st.Winners, p.UserID.String())
	}
	for i := range tt.People {
		if won(tt.People[i]) {
			tt.People[i].Wins++
		}
	}
	if lasting, ok := rules.(engine.Lasting); ok {
		return s.reseat(tt, lasting, won)
	}
	// With people waiting to play, one who lost gives up the seat and goes to
	// the back of the line.
	if _, hi := rules.Seats(); len(tt.People) > hi && st.Winner != "" && len(tt.T.Players) == 0 {
		for i := range tt.People[:hi] {
			if !won(tt.People[i]) {
				tt.People[i].Seat = tt.lastSeat() + 1
				break
			}
		}
		slices.SortStableFunc(tt.People, func(a, b Person) int { return a.Seat - b.Seat })
	}
	return nil
}

// reseat is who sits where after a match that people may have left and come
// back to: everyone where they played, so that partners stay across from each
// other. Whoever waited takes the seats left empty, and then those of whoever
// lost, drawn when there are more of them, who go to the back of the line.
func (s *Service) reseat(tt *TableTx, rules engine.Lasting, won func(Person) bool) error {
	order, err := rules.Seated(tt.T.State)
	if err != nil {
		return err
	}
	order = slices.Clone(order)
	line := []string{}
	for _, p := range tt.People {
		if id := p.UserID.String(); !slices.Contains(order, id) {
			line = append(line, id)
		}
	}
	empty, lost := []int{}, []int{}
	for i, id := range order {
		p := tt.find(uuid.MustParse(id))
		switch {
		case p == nil:
			empty = append(empty, i)
		case !won(*p):
			lost = append(lost, i)
		}
	}
	s.rnd().Shuffle(len(lost), func(i, j int) { lost[i], lost[j] = lost[j], lost[i] })
	out := []string{}
	for _, seat := range slices.Concat(empty, lost) {
		if len(line) == 0 {
			break
		}
		out = append(out, order[seat])
		order[seat], line = line[0], line[1:]
	}
	tt.arrange(slices.Concat(order, line, out))
	return nil
}

// waiting: a match stands here until there are enough people again.
func (tt *TableTx) waiting() bool { return tt.T.Status == StatusLobby && len(tt.T.State) > 0 }

// wait goes on with a match that stopped for lack of people, if there are
// enough now, and keeps it in the waiting room if not.
func (s *Service) wait(ctx context.Context, tt *TableTx, rules engine.Rules) error {
	lasting, ok := rules.(engine.Lasting)
	if !ok {
		return fmt.Errorf("%s stopped and cannot go on", rules.ID())
	}
	here := make([]string, 0, len(tt.People))
	for _, p := range tt.People {
		here = append(here, p.UserID.String())
	}
	state, err := lasting.Resume(tt.T.State, here, s.now(), s.rnd())
	if errors.Is(err, engine.ErrPlayers) {
		tt.T.Status, tt.T.Deadline = StatusLobby, nil
		return nil
	}
	if err != nil {
		return fmt.Errorf("go on with the match: %w", err)
	}
	tt.T.State = state
	order, err := lasting.Seated(state)
	if err != nil {
		return err
	}
	tt.arrange(order)
	return s.settle(ctx, tt)
}

// arrived tells a match that outlives people leaving it who has just sat down:
// one of its own, back for their cards, or the one it was waiting for.
func (s *Service) arrived(ctx context.Context, tt *TableTx, user uuid.UUID) error {
	if tt.T.Status != StatusPlaying && !tt.waiting() {
		return nil
	}
	rules, err := tt.T.rules()
	if err != nil {
		return err
	}
	lasting, ok := rules.(engine.Lasting)
	if !ok {
		return nil
	}
	if tt.T.State, err = lasting.Back(tt.T.State, user.String(), s.now()); err != nil {
		return fmt.Errorf("back in the game: %w", err)
	}
	return s.settle(ctx, tt)
}

func (s *Service) React(ctx context.Context, id, user uuid.UUID, what string) error {
	if !slices.Contains(Reactions, what) {
		return ErrInvalid
	}
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return err
	}
	people, err := seated(ctx, s.repo.db, id)
	if err != nil {
		return err
	}
	ids := make([]uuid.UUID, 0, len(people))
	for _, p := range people {
		ids = append(ids, p.UserID)
	}
	if !slices.Contains(ids, user) {
		return ErrNotAtTable
	}
	ids = append(ids, s.watchers(ctx, t, people)...)
	s.tell(ids, "play.reaction", map[string]any{"id": uuid.NewString(), "table_id": id, "user_id": user, "reaction": what})
	return nil
}

// ── finding someone to play with ────────────────────────────────────────────

// Match looks for someone who wants the same game. Called again every few
// seconds while searching, which is also what keeps the place in the queue.
func (s *Service) Match(ctx context.Context, user uuid.UUID, game string) (MatchResult, error) {
	return s.MatchBuild(ctx, user, game, "")
}

// MatchBuild is the same for one version of a game that runs in a page.
func (s *Service) MatchBuild(ctx context.Context, user uuid.UUID, game, build string) (MatchResult, error) {
	if strings.HasPrefix(game, webPrefix) {
		return s.matchPage(ctx, user, game, build)
	}
	if err := s.offers(game); err != nil {
		return MatchResult{}, err
	}
	// It puts two people together, and no more.
	if rules, err := engine.Get(game); err != nil {
		return MatchResult{}, err
	} else if lo, _ := rules.Seats(); lo > 2 {
		return MatchResult{}, ErrInvalid
	}
	if err := s.consented(ctx, user); err != nil {
		return MatchResult{}, err
	}
	at, err := s.repo.TablesOf(ctx, user)
	if err != nil {
		return MatchResult{}, err
	}
	for _, id := range at {
		t, err := s.repo.Get(ctx, id)
		if err != nil {
			return MatchResult{}, err
		}
		if t.Origin == OriginMatch && t.Status == StatusPlaying {
			// Found already; the answer to the last search got lost.
			if err := s.repo.LeaveQueue(ctx, user); err != nil {
				return MatchResult{}, err
			}
			return MatchResult{TableID: &id}, nil
		}
		if err := s.Leave(ctx, id, user); err != nil && !errors.Is(err, ErrNoTable) && !errors.Is(err, ErrNotAtTable) {
			return MatchResult{}, err
		}
	}
	f, err := s.repo.FindMatch(ctx, user, game, func(players []uuid.UUID) (json.RawMessage, *time.Time, error) {
		return s.deal(game, nil, players)
	})
	if err != nil {
		return MatchResult{}, err
	}
	if f.TableID != uuid.Nil {
		if f.Partner != uuid.Nil {
			s.tell([]uuid.UUID{f.Partner}, "play.matched", map[string]any{"table_id": f.TableID, "game": game})
		}
		return MatchResult{TableID: &f.TableID}, nil
	}
	if f.New {
		go s.tellFans(context.WithoutCancel(ctx), user, game, true, uuid.Nil)
	}
	return MatchResult{Waiting: f.Waiting}, nil
}

func (s *Service) StopMatching(ctx context.Context, user uuid.UUID) error {
	return s.repo.LeaveQueue(ctx, user)
}

// Report keeps what someone says about a person they played with, and keeps
// the two apart from then on.
func (s *Service) Report(ctx context.Context, id, by, about uuid.UUID, reason, note string) error {
	if !slices.Contains(reportReasons, reason) || by == about {
		return ErrInvalid
	}
	together, err := s.repo.WereTogether(ctx, id, by, about)
	if err != nil {
		return err
	}
	if !together {
		return ErrNotAtTable
	}
	note = strings.TrimSpace(note)
	if r := []rune(note); len(r) > 500 {
		note = string(r[:500])
	}
	if err := s.repo.Report(ctx, id, by, about, reason, note); err != nil {
		return err
	}
	return s.repo.Skip(ctx, by, about, 10*365*24*time.Hour)
}

// ── voice and video ─────────────────────────────────────────────────────────

// mayPublish: at a table, whoever is not muted by default. Between two
// strangers, only once both have said yes.
func mayPublish(t Table, people []Person, user uuid.UUID) bool {
	if t.Origin == OriginMatch {
		return len(people) > 1 && !slices.ContainsFunc(people, func(p Person) bool { return !p.MediaOK })
	}
	// Sixteen voices at once are too many. At a table that takes that many, those who play are heard.
	return slices.ContainsFunc(people, func(p Person) bool { return p.UserID == user && p.MediaOK && (t.Web == nil || t.plays(p)) })
}

func (s *Service) Media(ctx context.Context, id, user uuid.UUID) (MediaGrant, error) {
	if s.signer == nil || !s.signer.Enabled() {
		return MediaGrant{}, ErrMediaOff
	}
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return MediaGrant{}, err
	}
	people, err := seated(ctx, s.repo.db, id)
	if err != nil {
		return MediaGrant{}, err
	}
	if t.ClosedAt != nil || !slices.ContainsFunc(people, func(p Person) bool { return p.UserID == user }) {
		return MediaGrant{}, ErrNotAtTable
	}
	if t.Origin.placed() {
		// People there already hear each other.
		return MediaGrant{}, ErrMediaOff
	}
	role := livekit.Broadcaster
	role.Publish = mayPublish(t, people, user)
	token, _, err := s.signer.Sign(user.String(), s.name(ctx, user), roomName(id), role)
	if err != nil {
		return MediaGrant{}, fmt.Errorf("sign media token: %w", err)
	}
	return MediaGrant{URL: s.signer.URL(), Token: token, Publish: role.Publish}, nil
}

// SetMedia says whether someone may be heard and seen: each of two strangers
// for themselves, the host for a guest at their table.
func (s *Service) SetMedia(ctx context.Context, id, by, user uuid.UUID, on bool) error {
	tt, err := s.repo.Change(ctx, id, func(tt *TableTx) error {
		target := tt.find(user)
		if tt.find(by) == nil || target == nil {
			return ErrNotAtTable
		}
		if tt.T.Origin == OriginMatch {
			if by != user {
				return ErrForbidden
			}
		} else if tt.T.HostID != by || tt.T.Origin.placed() {
			return ErrForbidden
		}
		target.MediaOK = on
		return nil
	})
	if err != nil {
		return err
	}
	// The SFU first: the app starts its camera when the update says it may.
	s.syncMedia(ctx, tt)
	s.broadcast(ctx, tt)
	return nil
}

// syncMedia makes the SFU agree with the table, for people already connected.
func (s *Service) syncMedia(ctx context.Context, tt *TableTx) {
	if s.sfu == nil || tt.T.Origin.placed() {
		return
	}
	for _, p := range tt.People {
		if err := s.sfu.SetPublish(ctx, roomName(tt.T.ID), p.UserID.String(), mayPublish(tt.T, tt.People, p.UserID), false); err != nil {
			log.Warn().Err(err).Str("table", tt.T.ID.String()).Msg("play: media permission not applied")
		}
	}
}

// ── telling people ──────────────────────────────────────────────────────────

// View is the table as someone at it sees it.
func (s *Service) View(ctx context.Context, id, user uuid.UUID) (TableView, error) {
	t, err := s.repo.Get(ctx, id)
	if err != nil {
		return TableView{}, err
	}
	if t.ClosedAt != nil {
		return TableView{}, ErrNoTable
	}
	return s.viewOf(ctx, t, user)
}

func (s *Service) viewOf(ctx context.Context, t Table, user uuid.UUID) (TableView, error) {
	seen, err := s.repo.Look(ctx, t, user)
	if err != nil {
		return TableView{}, err
	}
	return s.viewFrom(ctx, t, user, seen[0])
}

func (s *Service) viewFrom(ctx context.Context, t Table, user uuid.UUID, seen look) (TableView, error) {
	if !slices.ContainsFunc(seen.People, func(p Person) bool { return p.UserID == user }) {
		return TableView{}, ErrNotAtTable
	}
	v, err := s.draw(t, seen.People, user)
	if err != nil {
		return TableView{}, err
	}
	v.Requests = seen.Askers
	if v.CanRun, err = s.mayRun(ctx, t, user); err != nil && !errors.Is(err, ErrNoTable) {
		return TableView{}, err
	}
	// Someone invited from outside knows it is a chat's, not whose.
	if v.FromChat && seen.InChat {
		v.ChatID = t.ChatID
	}
	return v, nil
}

// draw is the part of a table anyone who may see it sees. Whose it is decides
// what of the game is in it.
func (s *Service) draw(t Table, people []Person, user uuid.UUID) (TableView, error) {
	rules, err := t.rules()
	if err != nil {
		return TableView{}, err
	}
	v := TableView{
		ID: t.ID, HostID: t.HostID, Game: t.Game, Access: t.Access, Origin: t.Origin, Status: t.Status,
		Version: t.Version, People: people, Requests: []Asker{}, Now: s.now(), FromChat: t.ofChat(),
		MediaOpen: mayPublish(t, people, user), Web: t.Web, Players: t.Players,
	}
	v.MinPlayers, v.MaxPlayers = rules.Seats()
	if v.Options, err = options(t, t.Options); err != nil {
		return TableView{}, err
	}
	if len(t.State) > 0 {
		if v.Match, err = matchOf(rules, t.State, user); err != nil {
			return TableView{}, err
		}
	}
	return v, nil
}

func matchOf(rules engine.Rules, state json.RawMessage, user uuid.UUID) (*Match, error) {
	seen, err := rules.View(state, user.String())
	if err != nil {
		return nil, fmt.Errorf("view game: %w", err)
	}
	st, err := rules.Status(state)
	if err != nil {
		return nil, fmt.Errorf("read game: %w", err)
	}
	m := &Match{View: seen, Turn: st.Turn, Over: st.Over, Winner: st.Winner, Winners: st.Winners, Reason: st.Reason}
	if !st.Over && !st.Paused {
		m.Started, m.Deadline = &st.Started, &st.Deadline
	}
	return m, nil
}

// broadcast sends everyone at the table their own view of it, all at once:
// nobody waits for the others' to be drawn.
func (s *Service) broadcast(ctx context.Context, tt *TableTx) {
	ctx = context.WithoutCancel(ctx)
	online := []uuid.UUID{}
	for _, p := range tt.People {
		if s.live.Online(p.UserID) {
			online = append(online, p.UserID)
		}
	}
	seen, err := s.repo.Look(ctx, tt.T, online...)
	if err != nil {
		log.Warn().Err(err).Str("table", tt.T.ID.String()).Msg("play: update not sent")
	}
	var wg sync.WaitGroup
	for i := range seen {
		wg.Go(func() {
			view, err := s.viewFrom(ctx, tt.T, online[i], seen[i])
			if err != nil {
				if !errors.Is(err, ErrNotAtTable) {
					log.Warn().Err(err).Str("table", tt.T.ID.String()).Msg("play: update not sent")
				}
				return
			}
			s.tell([]uuid.UUID{online[i]}, "play.table", map[string]any{"table": view})
		})
	}
	wg.Wait()
	s.tellPlace(ctx, tt.T, tt.People)
}

func (s *Service) tell(users []uuid.UUID, event string, body map[string]any) {
	body["type"] = event
	s.live.PublishJSON(users, event, "", body)
}

// tellHomes says a table opened or closed, so whatever lists it refreshes: the
// members of the chat it was opened in, and the person's friends when it is
// not the chat's alone. No push: this is not news to anyone who did not ask.
func (s *Service) tellHomes(ctx context.Context, user uuid.UUID, t Table) {
	ids := map[uuid.UUID]bool{}
	add := func(people []uuid.UUID, err error) {
		if err != nil {
			log.Warn().Err(err).Str("table", t.ID.String()).Msg("play: homes not told")
		}
		for _, u := range people {
			if u != user && s.live.Online(u) {
				ids[u] = true
			}
		}
	}
	if t.ofChat() {
		add(s.repo.ChatPeople(ctx, *t.ChatID))
	}
	if !t.chatOnly() {
		add(s.repo.FriendsOf(ctx, user))
	}
	if len(ids) > 0 {
		s.tell(slices.Collect(maps.Keys(ids)), "play.home", map[string]any{"table_id": t.ID})
	}
}

// tellFans tells people who made this game a favourite that someone wants to
// play it. A stranger is never named.
func (s *Service) tellFans(ctx context.Context, user uuid.UUID, game string, toAnyone bool, table uuid.UUID) {
	people, known, err := s.repo.ClaimNotices(ctx, user, game, toAnyone, table)
	if err != nil {
		log.Warn().Err(err).Msg("play: fans not told")
		return
	}
	name := s.name(ctx, user)
	for _, uid := range people {
		actor, who, kind := &user, name, pushWantedFriend
		if !known[uid] {
			actor, who, kind = nil, "", pushWantedAnyone
		}
		body := map[string]any{"game": game, "from": who}
		if table != uuid.Nil {
			body["table_id"] = table
		}
		s.tell([]uuid.UUID{uid}, "play.wanted", body)
		s.notify(ctx, uid, kind, actor, who, Table{ID: table, Game: game})
	}
}

func (s *Service) name(ctx context.Context, user uuid.UUID) string {
	name, err := s.names.DisplayName(ctx, user)
	if err != nil {
		return ""
	}
	return name
}

// notify pushes a notice and leaves it in the person's activity tab. actor is
// nil for a stranger, who is never named. The table may have no id: somebody is
// only looking for others.
func (s *Service) notify(ctx context.Context, to uuid.UUID, kind pushKind, actor *uuid.UUID, from string, t Table) {
	if s.push == nil {
		return
	}
	title, body := pushText(kind, from, t, s.push.UserLocale(ctx, to))
	data := map[string]string{"type": t.event(string(kind)), "game": t.Game}
	if t.ID != uuid.Nil {
		data["table_id"] = t.ID.String()
	}
	// They have it on screen already, unless the app is in the background.
	online := s.live.Online(to)
	if s.activity != nil {
		it := activityfeed.Item{
			UserID: to, ActorID: actor, Kind: activityKinds[kind], Detail: t.Game,
			Push: &activityfeed.Push{Category: "games", Title: title, Body: body, Data: data, NativeOnly: online},
		}
		if t.ID != uuid.Nil {
			it.TableID = &t.ID
		}
		s.activity.Record(ctx, it)
		return
	}
	send := s.push.NotifyUser
	if online {
		send = s.push.NotifyUserNative
	}
	if err := send(ctx, to, "games", title, body, pushfrom.Mark(data, pushfrom.Of(pushfrom.Game, t.Game))); err != nil {
		log.Warn().Err(err).Str("kind", string(kind)).Msg("play: push not sent")
	}
}
