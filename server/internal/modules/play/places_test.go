package play

import (
	"context"
	"encoding/json"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

// fakePlaces is one call and one live, with who is in each.
type fakePlaces struct {
	call, chat, live        uuid.UUID
	inCall                  []uuid.UUID
	hosts, stage, audience  []uuid.UUID
	callEnded, liveFinished bool
}

func (f *fakePlaces) Call(_ context.Context, chat, user uuid.UUID) (Place, error) {
	if f.callEnded || chat != f.chat || !slices.Contains(f.inCall, user) {
		return Place{}, ErrNoTable
	}
	return Place{ID: f.call, ChatID: &chat, Sit: true, Run: true}, nil
}

func (f *fakePlaces) Live(_ context.Context, live, user uuid.UUID) (Place, error) {
	host, stage := slices.Contains(f.hosts, user), slices.Contains(f.stage, user)
	if f.liveFinished || live != f.live || (!host && !stage && !slices.Contains(f.audience, user)) {
		return Place{}, ErrNoTable
	}
	return Place{ID: live, Sit: host || stage, Run: host}, nil
}

func (f *fakePlaces) Present(_ context.Context, kind Origin, _ uuid.UUID) ([]uuid.UUID, error) {
	if kind == OriginCall {
		return slices.Clone(f.inCall), nil
	}
	return slices.Concat(f.hosts, f.stage, f.audience), nil
}

// lastPlace is the last thing someone who watches was told: the table, or nil
// when the game went away.
func (f *fakeWorld) lastPlace(to uuid.UUID) (view *TableView, told bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, ev := range slices.Backward(f.events) {
		if ev.to == to && ev.typ == "play.place" {
			if v, ok := ev.body["table"].(TableView); ok {
				return &v, true
			}
			return nil, true
		}
	}
	return nil, false
}

func inCall(e *env, people ...uuid.UUID) *fakePlaces {
	p := &fakePlaces{call: uuid.New(), chat: e.chat("group", people...), inCall: people}
	e.svc.WithPlaces(p)
	return p
}

func onAir(e *env, hosts, stage, audience []uuid.UUID) *fakePlaces {
	p := &fakePlaces{live: uuid.New(), hosts: hosts, stage: stage, audience: audience}
	e.svc.WithPlaces(p)
	return p
}

func TestGameInACall(t *testing.T) {
	e := setup(t)
	a, b, c, out := e.user(), e.user(), e.user(), e.user()
	p := inCall(e, a, b, c)

	_, err := e.svc.OpenAt(bg, OriginCall, p.chat, out, engine.GameChess)
	e.want(err, ErrNoTable)
	_, err = e.svc.At(bg, OriginCall, p.chat, out)
	e.want(err, ErrNoTable)

	v, err := e.svc.OpenAt(bg, OriginCall, p.chat, a, engine.GameChess)
	e.ok(err)
	if v.Table == nil || !v.CanRun || !v.CanSit || len(v.Table.People) != 1 {
		t.Fatalf("opened: %+v", v)
	}
	id := v.Table.ID
	if seen, told := e.w.lastPlace(b); !told || seen == nil || seen.ID != id {
		t.Fatalf("b was told %+v", seen)
	}
	if _, told := e.w.lastPlace(out); told {
		t.Error("someone outside the call was told")
	}
	// Pressed at the same time: the same table, not a second one.
	again, err := e.svc.OpenAt(bg, OriginCall, p.chat, b, engine.GameMaka)
	e.ok(err)
	if again.Table.ID != id || again.Table.Game != engine.GameChess {
		t.Errorf("second open: %+v", again.Table)
	}

	_, err = e.svc.Join(bg, id, out)
	e.want(err, ErrNoTable)
	r, err := e.svc.Join(bg, id, b)
	e.ok(err)
	if !r.Table.CanRun {
		t.Error("anyone in a call may start")
	}
	e.ok(e.svc.Start(bg, id, b))

	// The third person sees the board and may move nothing on it.
	seen, _ := e.w.lastPlace(c)
	if seen == nil || seen.Match == nil || seen.Match.Turn == "" {
		t.Fatalf("c sees %+v", seen)
	}
	var board struct {
		Side  int              `json:"side"`
		Legal map[string][]int `json:"legal"`
	}
	e.ok(json.Unmarshal(raw(seen.Match.View), &board))
	if board.Side != -1 || len(board.Legal) != 0 {
		t.Errorf("a watcher got %+v", board)
	}
	e.want(e.svc.Move(bg, id, c, raw(map[string]any{"type": "resign"})), ErrNotAtTable)
	e.ok(e.svc.Move(bg, id, uuid.MustParse(seen.Match.Turn), raw(map[string]any{"type": "move", "from": 52, "to": 36})))

	// None of the ways of a table of its own.
	e.want(e.svc.Invite(bg, id, a, []uuid.UUID{out}), ErrForbidden)
	e.want(e.svc.Kick(bg, id, a, b), ErrForbidden)
	open := AccessOpen
	e.want(e.svc.Patch(bg, id, a, TablePatch{Access: &open}), ErrInvalid)
	_, err = e.svc.Media(bg, id, a)
	e.want(err, ErrMediaOff)
	card, err := e.svc.Look(bg, id, out)
	e.ok(err)
	if card.Can != CanClosed || len(card.People) != 0 {
		t.Errorf("from outside: %+v", card)
	}
	home, err := e.svc.Home(bg, a)
	e.ok(err)
	if home.Current != nil {
		t.Error("the way back to a game in a call is the call")
	}

	e.want(e.svc.Close(bg, id, out), ErrNoTable)
	e.ok(e.svc.Close(bg, id, b))
	if seen, told := e.w.lastPlace(a); !told || seen != nil {
		t.Errorf("a was not told it closed: %+v", seen)
	}
	v, err = e.svc.At(bg, OriginCall, p.chat, a)
	e.ok(err)
	if v.Table != nil {
		t.Error("still there after closing")
	}
	_, err = e.svc.OpenAt(bg, OriginCall, p.chat, a, engine.GameMaka)
	e.ok(err)
}

func TestHangingUpLosesTheSeat(t *testing.T) {
	e := setup(t)
	a, b := e.user(), e.user()
	p := inCall(e, a, b)
	v, err := e.svc.OpenAt(bg, OriginCall, p.chat, a, engine.GameConnect4)
	e.ok(err)
	id := v.Table.ID
	_, err = e.svc.Join(bg, id, b)
	e.ok(err)
	e.ok(e.svc.Start(bg, id, a))
	_, err = e.svc.Heartbeat(bg, id, a)
	e.ok(err)

	p.inCall = []uuid.UUID{b}
	_, err = e.svc.Heartbeat(bg, id, a)
	e.want(err, ErrNotAtTable)
	if got := e.view(id, b); !got.Match.Over || got.Match.Winner != b.String() || len(got.People) != 1 {
		t.Errorf("b sees %+v", got.Match)
	}
	// A new call in the same chat does not inherit the old game.
	p.call = uuid.New()
	_, err = e.svc.Heartbeat(bg, id, b)
	e.want(err, ErrNotAtTable)
	_, err = e.svc.View(bg, id, b)
	e.want(err, ErrNoTable)
}

func TestGameInALive(t *testing.T) {
	e := setup(t)
	host, guest, viewer := e.user(), e.user(), e.user()
	p := onAir(e, []uuid.UUID{host}, []uuid.UUID{guest}, []uuid.UUID{viewer})

	_, err := e.svc.OpenAt(bg, OriginLive, p.live, guest, engine.GameMaka)
	e.want(err, ErrForbidden)
	v, err := e.svc.OpenAt(bg, OriginLive, p.live, host, engine.GameMaka)
	e.ok(err)
	id := v.Table.ID
	_, err = e.svc.Join(bg, id, viewer)
	e.want(err, ErrForbidden)
	r, err := e.svc.Join(bg, id, guest)
	e.ok(err)
	if r.Table.CanRun {
		t.Error("a guest runs someone else's live")
	}
	e.want(e.svc.Start(bg, id, guest), ErrForbidden)
	e.want(e.svc.Close(bg, id, guest), ErrForbidden)
	e.want(e.svc.Close(bg, id, viewer), ErrForbidden)
	e.ok(e.svc.Start(bg, id, host))

	at, err := e.svc.At(bg, OriginLive, p.live, viewer)
	e.ok(err)
	pushed, _ := e.w.lastPlace(viewer)
	for name, seen := range map[string]*TableView{"asked": at.Table, "pushed": pushed} {
		if seen == nil || seen.Match == nil {
			t.Fatalf("%s: %+v", name, seen)
		}
		var maka struct {
			Seats []struct{ Cards int } `json:"seats"`
			Hand  []any                 `json:"hand"`
		}
		e.ok(json.Unmarshal(raw(seen.Match.View), &maka))
		if len(maka.Hand) != 0 || len(maka.Seats) != 2 || maka.Seats[0].Cards != 7 {
			t.Errorf("%s: a viewer sees %+v", name, maka)
		}
		if seen.CanRun || seen.MediaOpen || seen.People[0].Username != "" || seen.People[0].Name == "" {
			t.Errorf("%s: %+v", name, seen)
		}
	}
	if at.CanSit || at.CanRun {
		t.Errorf("a viewer may %+v", at)
	}
	e.ok(e.svc.React(bg, id, guest, "gg"))
	if !e.w.got(viewer, "play.reaction") {
		t.Error("a viewer missed the reaction")
	}

	// Taken off the stage: out of the game, and watching.
	p.stage, p.audience = nil, append(p.audience, guest)
	_, err = e.svc.Heartbeat(bg, id, guest)
	e.want(err, ErrNotAtTable)
	if seen, _ := e.w.lastPlace(guest); seen == nil || !seen.Match.Over {
		t.Errorf("the guest sees %+v", seen)
	}

	p.liveFinished = true
	_, err = e.svc.At(bg, OriginLive, p.live, viewer)
	e.want(err, ErrNoTable)
	_, err = e.svc.Heartbeat(bg, id, host)
	e.want(err, ErrNotAtTable)
}

// A host who stood up still runs their live.
func TestHostRunsWithoutPlaying(t *testing.T) {
	e := setup(t)
	host, x, y := e.user(), e.user(), e.user()
	p := onAir(e, []uuid.UUID{host}, []uuid.UUID{x, y}, nil)
	v, err := e.svc.OpenAt(bg, OriginLive, p.live, host, engine.GameChess)
	e.ok(err)
	id := v.Table.ID
	for _, u := range []uuid.UUID{x, y} {
		_, err := e.svc.Join(bg, id, u)
		e.ok(err)
	}
	e.ok(e.svc.Leave(bg, id, host))
	at, err := e.svc.At(bg, OriginLive, p.live, host)
	e.ok(err)
	if !at.CanRun || at.Table == nil || len(at.Table.People) != 2 {
		t.Fatalf("host sees %+v", at)
	}
	e.ok(e.svc.Start(bg, id, host))
	if got := e.view(id, x); got.Match == nil || got.Match.Turn == "" {
		t.Errorf("x sees %+v", got.Match)
	}
	maka := engine.GameMaka
	e.want(e.svc.Patch(bg, id, host, TablePatch{Game: &maka}), ErrPlaying)
	e.ok(e.svc.Close(bg, id, host))
}

func TestSeventhInACallWatches(t *testing.T) {
	e := setup(t)
	people := make([]uuid.UUID, MaxPeople+1)
	for i := range people {
		people[i] = e.user()
	}
	p := inCall(e, people...)
	v, err := e.svc.OpenAt(bg, OriginCall, p.chat, people[0], engine.GameMaka)
	e.ok(err)
	for _, u := range people[1:MaxPeople] {
		_, err := e.svc.Join(bg, v.Table.ID, u)
		e.ok(err)
	}
	last := people[MaxPeople]
	_, err = e.svc.Join(bg, v.Table.ID, last)
	e.want(err, ErrFull)
	e.ok(e.svc.Start(bg, v.Table.ID, people[3]))
	if seen, _ := e.w.lastPlace(last); seen == nil || seen.Match == nil {
		t.Errorf("the seventh sees %+v", seen)
	}
}

func TestGameCardInAChat(t *testing.T) {
	e := setup(t)
	a, b, out := e.user(), e.user(), e.user()
	chat := e.befriend(a, b)

	_, _, err := e.svc.Meet(bg, chat, out, engine.GameChess)
	e.want(err, ErrInvalid)
	_, err = e.svc.InChat(bg, chat, out)
	e.want(err, ErrInvalid)

	// Both tap at once: one table, opened by one of them, with both at it.
	var wg sync.WaitGroup
	ids, opened := make([]uuid.UUID, 2), make([]bool, 2)
	for i, u := range []uuid.UUID{a, b} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			v, fresh, err := e.svc.Meet(bg, chat, u, engine.GameChess)
			if err != nil {
				t.Error(err)
			}
			ids[i], opened[i] = v.ID, fresh
		}()
	}
	wg.Wait()
	if ids[0] != ids[1] || len(e.view(ids[0], a).People) != 2 {
		t.Fatalf("tables %v", ids)
	}
	if opened[0] == opened[1] {
		t.Errorf("opened by %v, want exactly one", opened)
	}
	cards, err := e.svc.InChat(bg, chat, a)
	e.ok(err)
	if len(cards) != 1 || cards[0].Can != CanIn {
		t.Errorf("cards: %+v", cards)
	}

	// Another game is another table, and nobody is at two.
	v, _, err := e.svc.Meet(bg, chat, b, engine.GameMaka)
	e.ok(err)
	if v.ID == ids[0] {
		t.Error("sat at the wrong game")
	}
	// The card itself is a message in the chat: one notice is enough.
	if e.w.got(a, "play.invite") {
		t.Error("a was told twice")
	}
	e.ok(e.svc.Leave(bg, ids[0], a))
	// Long after: the card opens a new one.
	v, _, err = e.svc.Meet(bg, chat, a, engine.GameChess)
	e.ok(err)
	if v.ID == ids[0] || v.Status != StatusLobby {
		t.Errorf("reopened: %+v", v)
	}
}

// The clock of a game in a live runs out like any other, and viewers see it.
func TestAChatsTableIsItsOwn(t *testing.T) {
	e := setup(t)
	a, member, friend := e.user(), e.user(), e.user()
	e.befriend(a, friend)
	e.exec(`INSERT INTO play_favorites (user_id, game) VALUES ($1, 'chess')`, friend)
	group := e.chat("group", a, member)
	onHome := func(u, id uuid.UUID) string {
		h, err := e.svc.Home(bg, u)
		e.ok(err)
		for _, c := range h.Tables {
			if c.ID == id {
				return c.Can
			}
		}
		return ""
	}

	v, opened, err := e.svc.Meet(bg, group, a, engine.GameChess)
	e.ok(err)
	if !opened || v.ChatID == nil || *v.ChatID != group || !v.FromChat {
		t.Fatalf("a's table: opened %v, %+v", opened, v)
	}

	// The members learn of it, with no notice of its own.
	if !e.w.got(member, "play.home") || e.w.got(member, "play.invite") || e.w.buzzed(member) {
		t.Error("a member should be told quietly, and only so")
	}
	cards, err := e.svc.InChat(bg, group, member)
	e.ok(err)
	if len(cards) != 1 || cards[0].Can != CanJoin || cards[0].ChatID == nil || *cards[0].ChatID != group || !cards[0].FromChat {
		t.Errorf("the chat's cards: %+v", cards)
	}

	// Friends outside the chat do not, not even through a favourite. That is
	// told from its own goroutine, so there is time for it to be wrong.
	time.Sleep(150 * time.Millisecond)
	if e.w.got(friend, "play.home") || e.w.got(friend, "play.wanted") || e.w.buzzed(friend) {
		t.Error("a friend outside the chat heard of its table")
	}
	if got := onHome(friend, v.ID); got != "" {
		t.Errorf("on a friend's home: %q", got)
	}
	look, err := e.svc.Look(bg, v.ID, friend)
	e.ok(err)
	if look.Can != CanFriendsOnly || !look.FromChat || look.ChatID != nil {
		t.Errorf("a friend looks: %+v", look)
	}
	_, err = e.svc.Join(bg, v.ID, friend)
	e.want(err, ErrFriendsOnly)

	// Unless someone at it asks them in. Which chat it is stays the chat's.
	e.ok(e.svc.Invite(bg, v.ID, a, []uuid.UUID{friend}))
	if !e.w.got(friend, "play.invite") {
		t.Error("the friend was not invited")
	}
	if got := onHome(friend, v.ID); got != CanJoin {
		t.Errorf("on the invited friend's home: %q", got)
	}
	r, err := e.svc.Join(bg, v.ID, friend)
	e.ok(err)
	if !r.Table.FromChat || r.Table.ChatID != nil {
		t.Errorf("the guest sees %+v", r.Table)
	}

	// Closing it is told to the same people.
	other := e.user()
	e.befriend(friend, other)
	e.w.forget()
	e.ok(e.svc.Leave(bg, v.ID, a))
	e.ok(e.svc.Leave(bg, v.ID, friend))
	if !e.w.got(member, "play.home") || e.w.got(other, "play.home") {
		t.Error("closing should be told to the chat, not to friends")
	}

	// Opened up, it is a table like any other.
	v, _, err = e.svc.Meet(bg, group, a, engine.GameChess)
	e.ok(err)
	ask := AccessAsk
	e.ok(e.svc.Patch(bg, v.ID, a, TablePatch{Access: &ask}))
	if got := onHome(friend, v.ID); got != CanJoin {
		t.Errorf("opened up, on a friend's home: %q", got)
	}
	if _, err := e.svc.Join(bg, v.ID, friend); err != nil {
		t.Errorf("a friend at a table opened up: %v", err)
	}
}

func TestMeetingTwice(t *testing.T) {
	e := setup(t)
	a, b := e.user(), e.user()
	chat := e.befriend(a, b)
	meet := func(chat, u uuid.UUID) (uuid.UUID, bool) {
		t.Helper()
		v, opened, err := e.svc.Meet(bg, chat, u, engine.GameChess)
		e.ok(err)
		return v.ID, opened
	}

	first, opened := meet(chat, a)
	if !opened {
		t.Error("the first tap opens")
	}
	if again, opened := meet(chat, a); opened || again != first {
		t.Errorf("a second tap: %v, opened %v", again, opened)
	}
	if theirs, opened := meet(chat, b); opened || theirs != first || len(e.view(first, b).People) != 2 {
		t.Errorf("the other one: %v, opened %v", theirs, opened)
	}
	e.ok(e.svc.Leave(bg, first, a))
	e.ok(e.svc.Leave(bg, first, b))
	if third, opened := meet(chat, b); !opened || third == first {
		t.Errorf("after it closed: %v, opened %v", third, opened)
	}

	// Seven in a group: six fit, the seventh gets a table of their own.
	var seven []uuid.UUID
	for range MaxPeople + 1 {
		seven = append(seven, e.user())
	}
	group := e.chat("group", seven...)
	full, _ := meet(group, seven[0])
	for _, u := range seven[1:MaxPeople] {
		if id, opened := meet(group, u); opened || id != full {
			t.Fatalf("%v, opened %v", id, opened)
		}
	}
	if id, opened := meet(group, seven[MaxPeople]); !opened || id == full {
		t.Errorf("the seventh: %v, opened %v", id, opened)
	}
}

func TestTimeRunsOutOnAir(t *testing.T) {
	e := setup(t)
	host, guest, viewer := e.user(), e.user(), e.user()
	p := onAir(e, []uuid.UUID{host}, []uuid.UUID{guest}, []uuid.UUID{viewer})
	v, err := e.svc.OpenAt(bg, OriginLive, p.live, host, engine.GameConnect4)
	e.ok(err)
	_, err = e.svc.Join(bg, v.Table.ID, guest)
	e.ok(err)
	e.ok(e.svc.Start(bg, v.Table.ID, host))
	before, _ := e.w.lastPlace(viewer)
	e.now = e.now.Add(10 * time.Minute)
	e.ok(e.svc.timeout(bg, v.Table.ID))
	after, _ := e.w.lastPlace(viewer)
	if after.Version <= before.Version {
		t.Errorf("version %d after %d", after.Version, before.Version)
	}
}
