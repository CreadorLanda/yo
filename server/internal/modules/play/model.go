// Package play runs game tables: a video room with a game in the middle.
//
// A table is not a call (it rings nobody) and not a hangout room (it need not
// belong to a chat): people sit down, ask to, or are put together because they
// want the same game. The rules live in the engine package; this one decides
// who may be at a table, whose move it is and who is told about it.
//
// The server holds the game and sends each person only what they may see. The
// voice and video are not end-to-end encrypted: people at a table may share no
// chat to derive a key from, and a key handed out by the server would be
// encryption in name only. The app says so on the screen.
package play

import (
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"
)

var (
	// ErrNoTable: no such table, or none this person may know about.
	ErrNoTable = errors.New("no_table")
	// ErrFull: every place is taken.
	ErrFull = errors.New("table_full")
	// ErrFriendsOnly: the host lets in only people they know.
	ErrFriendsOnly = errors.New("friends_only")
	// ErrForbidden: something only the host may do.
	ErrForbidden = errors.New("forbidden")
	// ErrNotAtTable: acting at a table you are not at, or on someone who is not.
	ErrNotAtTable = errors.New("not_at_table")
	// ErrDeclined: the host already said no.
	ErrDeclined = errors.New("declined")
	// ErrConsent: playing with strangers needs the rules accepted first.
	ErrConsent = errors.New("consent_required")
	// ErrNotEnough: the game needs more people than there are.
	ErrNotEnough = errors.New("not_enough_players")
	// ErrPlaying: a game is running, and this has to wait for it to end.
	ErrPlaying = errors.New("game_running")
	// ErrNotPlaying: a move with no game running.
	ErrNotPlaying = errors.New("no_game_running")
	// ErrInvalid: a request that makes no sense.
	ErrInvalid = errors.New("invalid_request")
	// ErrFounderAway: there is no chess program here, or it did not answer.
	ErrFounderAway = errors.New("founder_away")
	// ErrMediaOff: no SFU is configured. The game works without it.
	ErrMediaOff = errors.New("media_disabled")
)

type Access string

const (
	AccessFriends Access = "friends"
	AccessAsk     Access = "ask"
	AccessOpen    Access = "open"
)

func (a Access) valid() bool { return a == AccessFriends || a == AccessAsk || a == AccessOpen }

type Origin string

const (
	OriginTable Origin = "table"
	OriginMatch Origin = "match"
	OriginCall  Origin = "call"
	OriginLive  Origin = "live"
)

type Status string

const (
	StatusLobby    Status = "lobby"
	StatusPlaying  Status = "playing"
	StatusFinished Status = "finished"
)

// MaxPeople is how many fit at a table, players and those watching. Six faces
// are what a phone shows above a board and still lets you recognise. One for a
// game that runs in a page takes more (web.go).
const MaxPeople = 6

const (
	// queueFresh: someone whose app went quiet for longer is not waiting.
	queueFresh = 20 * time.Second
	// skipFor keeps apart two people after one left halfway.
	skipFor = 30 * time.Minute
	// noticeEvery is the least time between two "someone wants to play".
	noticeEvery = time.Hour
	// noticeMax is how many people one table or search tells.
	noticeMax = 30
	// MaxInvites bounds one invitation.
	MaxInvites = 30
)

// Table is the row, as stored.
type Table struct {
	ID     uuid.UUID
	HostID uuid.UUID
	Game   string
	Access Access
	Origin Origin
	ChatID *uuid.UUID
	// PlaceID is the call or live the table is in, by origin.
	PlaceID *uuid.UUID
	Status  Status
	State   json.RawMessage
	// Options is what the host chose for the game, nil for the usual one.
	Options json.RawMessage
	// Web is the game when it runs in a page, nil when its rules are here.
	Web *Web
	// Players are the ones who play, in their seats, when somebody chose them. The
	// others at the table watch. Empty when the seats are for whoever comes first.
	Players   []uuid.UUID
	Version   int64
	Deadline  *time.Time
	CreatedAt time.Time
	ClosedAt  *time.Time
}

// ofChat: opened from a chat, not inside its call.
func (t Table) ofChat() bool { return t.ChatID != nil && t.Origin == OriginTable }

// chatOnly: opened in a chat and never opened up. Only its members, and
// whoever was invited, are of it.
func (t Table) chatOnly() bool { return t.ofChat() && t.Access == AccessFriends }

// Person is someone at a table. The names are filled only when it is read to
// be shown.
type Person struct {
	UserID   uuid.UUID `json:"user_id"`
	Name     string    `json:"name"`
	Username string    `json:"username"`
	Avatar   string    `json:"avatar"`
	Seat     int       `json:"seat"`
	Wins     int       `json:"wins"`
	MediaOK  bool      `json:"media_ok"`
	Ready    bool      `json:"ready"`
	// Watching: came only to watch, and is not waiting for a seat.
	Watching bool `json:"watching,omitempty"`
	// Friend: the viewer already has a chat with them.
	Friend bool `json:"friend"`
}

// Asker is someone waiting for the host's answer.
type Asker struct {
	UserID   uuid.UUID `json:"user_id"`
	Name     string    `json:"name"`
	Username string    `json:"username"`
	Avatar   string    `json:"avatar"`
}

// Match is the running or finished game, as one person sees it.
type Match struct {
	View any `json:"view"`
	// Turn is who is up, absent when the game is over.
	Turn     string     `json:"turn,omitempty"`
	Started  *time.Time `json:"turn_started_at,omitempty"`
	Deadline *time.Time `json:"turn_deadline,omitempty"`
	Over     bool       `json:"over"`
	Winner   string     `json:"winner,omitempty"`
	// Winners is everyone who won, in a game that pairs win.
	Winners []string `json:"winners,omitempty"`
	Reason  string   `json:"reason,omitempty"`
}

// TableView is a table as someone at it sees it.
type TableView struct {
	ID     uuid.UUID `json:"id"`
	HostID uuid.UUID `json:"host_id"`
	Game   string    `json:"game"`
	Access Access    `json:"access"`
	Origin Origin    `json:"origin"`
	Status Status    `json:"status"`
	// ChatID is the chat the table was opened in, for its members alone.
	ChatID *uuid.UUID `json:"chat_id,omitempty"`
	// FromChat: it was opened in a chat, whichever that is.
	FromChat bool     `json:"from_chat"`
	Version  int64    `json:"version"`
	People   []Person `json:"people"`
	// Requests is filled for the host alone.
	Requests []Asker `json:"requests"`
	Match    *Match  `json:"match,omitempty"`
	// Options is the game's options in full, absent when it has none.
	Options json.RawMessage `json:"options,omitempty"`
	// Web is there when the game runs in a page. The people whose seat is below
	// its seats play, and the others watch.
	Web *Web `json:"web,omitempty"`
	// Players are who was chosen to play. Absent when nobody chose.
	Players []uuid.UUID `json:"players,omitempty"`
	// CanRun: may choose the game and start it.
	CanRun bool `json:"can_run"`
	// MediaOpen: this person may send voice and video now.
	MediaOpen bool `json:"media_open"`
	// MinPlayers and MaxPlayers are the game's; people past the maximum watch.
	MinPlayers int `json:"min_players"`
	MaxPlayers int `json:"max_players"`
	// Now is the server's clock, so a countdown does not depend on the phone's.
	Now time.Time `json:"now"`
}

// What someone who is not at a table can do about it.
const (
	CanIn       = "in"
	CanJoin     = "join"
	CanAsk      = "ask"
	CanPending  = "pending"
	CanDeclined = "declined"
	CanFull     = "full"
	// CanTesting: it is for a version under test, and this person is not in the test.
	CanTesting     = "testing"
	CanFriendsOnly = "friends_only"
	CanClosed      = "closed"
)

// Card is a table from the outside: on the home screen, in a story, in a link.
type Card struct {
	ID     uuid.UUID `json:"id"`
	Game   string    `json:"game"`
	Access Access    `json:"access"`
	Status Status    `json:"status"`
	HostID uuid.UUID `json:"host_id"`
	// ChatID and FromChat are as in TableView.
	ChatID    *uuid.UUID `json:"chat_id,omitempty"`
	FromChat  bool       `json:"from_chat"`
	People    []Person   `json:"people"`
	Web       *Web       `json:"web,omitempty"`
	MaxPeople int        `json:"max_people"`
	Can       string     `json:"can"`
	// Friend: the host is someone the viewer knows.
	Friend    bool      `json:"friend"`
	CreatedAt time.Time `json:"created_at"`
}

// GameInfo is one game on the home screen.
type GameInfo struct {
	ID         string `json:"id"`
	MinPlayers int    `json:"min_players"`
	MaxPlayers int    `json:"max_players"`
	Favorite   bool   `json:"favorite"`
	// Active is how many people are playing or looking for someone now.
	Active int `json:"active"`
	// Waiting is how many are looking for someone.
	Waiting int `json:"waiting"`
}

type Settings struct {
	NotifyFriends bool `json:"notify_friends"`
	NotifyAnyone  bool `json:"notify_anyone"`
	StrangersOK   bool `json:"strangers_ok"`
	// Ranking is who sees this person in rankings: friends, everyone or nobody.
	Ranking string `json:"ranking"`
}

type SettingsPatch struct {
	NotifyFriends *bool   `json:"notify_friends"`
	NotifyAnyone  *bool   `json:"notify_anyone"`
	StrangersOK   *bool   `json:"strangers_ok"`
	Ranking       *string `json:"ranking"`
}

// TablePatch is what the host changes. Nil is left as it is.
type TablePatch struct {
	Game    *string         `json:"game"`
	Access  *Access         `json:"access"`
	Options json.RawMessage `json:"options"`
	// Seats is everyone at the table, in the order they are to sit.
	Seats []uuid.UUID `json:"seats"`
}

type Home struct {
	Games    []GameInfo `json:"games"`
	Tables   []Card     `json:"tables"`
	Settings Settings   `json:"settings"`
	// Founders is who of the founders plays here, each a program with their name.
	Founders []string `json:"founders,omitempty"`
	// Current is the table this person is at, if any.
	Current *uuid.UUID `json:"current,omitempty"`
	// currentWeb: its game runs in a page.
	currentWeb bool
}

// JoinResult is a seat, or "the host has been asked".
type JoinResult struct {
	Requested bool       `json:"requested"`
	Table     *TableView `json:"table,omitempty"`
}

// MatchResult is where a search stands.
type MatchResult struct {
	TableID *uuid.UUID `json:"table_id,omitempty"`
	// Waiting is how many others are looking for the same game.
	Waiting int `json:"waiting"`
}

// MediaGrant lets someone into the table's voice and video.
type MediaGrant struct {
	URL     string `json:"url"`
	Token   string `json:"token"`
	Publish bool   `json:"publish"`
}

// Reactions are what can be thrown at the table. A closed list: it is the
// only thing two strangers can say to each other before they agree to talk.
var Reactions = []string{
	"😂", "🔥", "👏", "😱", "😭", "❤️",
	"hi", "nice", "oops", "hurry", "gg", "again",
}

var reportReasons = []string{"nudity", "abuse", "minor", "cheating", "spam", "other"}
