// Package creators is for the people who make games, mods, themes and filters
// for others (#753, #754), and for what they make: their accounts and computers,
// the versions they send, the review, the gallery, the tests with a few people,
// and the public pages. The contract is docs/tech/creators.md.
//
// What decides whether a stranger's program runs on somebody's phone is in three
// places. What a package may be is in internal/platform/creations. What a page
// may do is in internal/modules/webgames/closed. This module decides who may
// send, who looks, and when something gets the seal that a phone asks for.
//
// It keeps no list of who uses what. A creator sees one number, and the names of
// the people who said yes to testing.
package creators

import (
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

var (
	// ErrOff: this server has no key to sign with, so nothing of creators' runs.
	ErrOff = errors.New("creations_off")

	ErrNotFound  = errors.New("not_found")
	ErrInvalid   = errors.New("invalid_request")
	ErrForbidden = errors.New("forbidden")
	ErrLimited   = errors.New("rate_limited")

	ErrNotCreator  = errors.New("not_creator")
	ErrClosed      = errors.New("creator_closed")
	ErrNotOpen     = errors.New("creators_not_open")
	ErrAlready     = errors.New("already_creator")
	ErrHandle      = errors.New("invalid_handle")
	ErrHandleTaken = errors.New("handle_taken")
	ErrTerms       = errors.New("terms_changed")
	ErrAvatar      = errors.New("invalid_avatar")
	ErrToken       = errors.New("invalid_token")
	ErrDenied      = errors.New("denied")
	ErrExpired     = errors.New("expired")
	ErrTooMany     = errors.New("too_many")
	ErrTaken       = errors.New("id_taken")
	ErrKind        = errors.New("kind_changed")
	ErrRelease     = errors.New("release_too_low")
	ErrRefused     = errors.New("refused")
	ErrIncomplete  = errors.New("incomplete")
	ErrBusy        = errors.New("busy")
	ErrStorage     = errors.New("storage_full")
	ErrState       = errors.New("wrong_state")
	ErrFilesGone   = errors.New("files_gone")
	ErrOffForGood  = errors.New("switched_off")
	ErrTestingOff  = errors.New("testing_off")
	// ErrNotTesting: a version under test, and this person is not in the test.
	ErrNotTesting   = errors.New("test_only")
	ErrNotAsked     = errors.New("not_asked_for")
	ErrImpossible   = errors.New("impossible_score")
	ErrTooBig       = errors.New("too_big")
	ErrReasonNeeded = errors.New("reason_needed")
)

// Terms is the text of the rules that a new creator says yes to.
const Terms = 1

// Limits that are the same everywhere. The ones of a package are in creations.
const (
	maxAbout     = 300
	maxSite      = 200
	maxName      = 40
	maxNote      = 1000
	maxReason    = 500
	maxComputers = 20
	maxOwned     = 100
	maxTesters   = 100
	maxInvites   = 20
	maxSessions  = 3
	maxUploads   = 5
	// versionsPerDay is how many a creator may send to the review or to testers.
	versionsPerDay = 30
	// looksPerHour is how many times what they sent is looked through, passing or
	// not. Each save of somebody who tries it on their phone is one.
	looksPerHour = 600
	// strikesToClose is how many serious faults close an account.
	strikesToClose = 3

	loginLasts   = 10 * time.Minute
	loginTries   = 5
	uploadLasts  = 24 * time.Hour
	sessionLasts = 24 * time.Hour
	betaLasts    = 90 * 24 * time.Hour
	reviewLasts  = 24 * time.Hour
	// keptReleases is how many published versions a creator can go back to.
	keptReleases = 10
)

// State is where a version is on its way.
type State string

const (
	Checking  State = "checking"
	InReview  State = "review"
	Approved  State = "approved"
	Public    State = "public"
	Testing   State = "testing"
	Refused   State = "refused"
	Withdrawn State = "withdrawn"
	Replaced  State = "replaced"
	Off       State = "off"
	Expired   State = "expired"
)

// Words are something said in the two languages of the app.
type Words = creations.Text

// Creator is an account that makes things, as it is kept.
type Creator struct {
	ID           uuid.UUID
	UserID       uuid.UUID
	Handle       string
	Name         string
	About        string
	Site         string
	AvatarID     *uuid.UUID
	Verified     bool
	Strikes      int
	ClosedAt     *time.Time
	ClosedReason string
	CreatedAt    time.Time
	// Staff makes the ids of the team theirs to use.
	Staff bool
}

// Profile is what anybody sees of a creator. Which account it is, is not said.
type Profile struct {
	Handle    string    `json:"handle"`
	Name      string    `json:"name"`
	About     string    `json:"about"`
	Site      string    `json:"site"`
	Avatar    string    `json:"avatar"`
	Verified  bool      `json:"verified"`
	CreatedAt time.Time `json:"created_at"`
}

// OwnProfile is the same as whoever it is about sees it.
type OwnProfile struct {
	Profile
	Strikes int `json:"strikes"`
	// Team is for the command line: the ids of the team are theirs to use.
	Team         bool   `json:"team,omitempty"`
	Closed       bool   `json:"closed"`
	ClosedReason string `json:"closed_reason,omitempty"`
}

func (c Creator) profile() Profile {
	p := Profile{Handle: c.Handle, Name: c.Name, About: c.About, Site: c.Site, Verified: c.Verified, CreatedAt: c.CreatedAt.UTC()}
	if c.AvatarID != nil {
		p.Avatar = "/api/media/" + c.AvatarID.String() + "/file"
	}
	return p
}

func (c Creator) own() OwnProfile {
	return OwnProfile{Profile: c.profile(), Strikes: c.Strikes, Team: c.Staff, Closed: c.ClosedAt != nil, ClosedReason: c.ClosedReason}
}

func (c Creator) maker() Maker {
	p := c.profile()
	return Maker{Handle: p.Handle, Name: p.Name, Verified: p.Verified, Avatar: p.Avatar}
}

// Maker is a creator in a list of what was made.
type Maker struct {
	Handle   string `json:"handle"`
	Name     string `json:"name"`
	Verified bool   `json:"verified"`
	Avatar   string `json:"avatar,omitempty"`
}

// house is who made the games that come with the server.
var house = Maker{Handle: "zwo", Name: "Zwo", Verified: true}

// Item is a creation in a list.
type Item struct {
	ID        string         `json:"id"`
	Kind      creations.Kind `json:"kind"`
	Name      string         `json:"name"`
	About     Words          `json:"about"`
	Category  string         `json:"category"`
	Release   string         `json:"release"`
	AgeRating string         `json:"age_rating"`
	// Icon, Cover and Design are addresses. A cover may have {hue} and {scheme}
	// in it. Design is the file of a theme, for it to show itself.
	Icon   string `json:"icon"`
	Cover  string `json:"cover,omitempty"`
	Design string `json:"design,omitempty"`
	// Line is drawn over the cover, in thousandths across and down.
	Line      [][2]int  `json:"line,omitempty"`
	Creator   Maker     `json:"creator"`
	Users     int64     `json:"users"`
	Size      int64     `json:"size"`
	UpdatedAt time.Time `json:"updated_at"`
	House     bool      `json:"house,omitempty"`
}

// Creation is one of them with everything there is to know before saying yes.
type Creation struct {
	Item
	Description   Words              `json:"description"`
	News          Words              `json:"news"`
	Tags          []string           `json:"tags"`
	Screens       []string           `json:"screens"`
	Permissions   []string           `json:"permissions"`
	Network       []string           `json:"network"`
	Bot           string             `json:"bot,omitempty"`
	Engine        string             `json:"engine,omitempty"`
	Players       *creations.Players `json:"players,omitempty"`
	Leaderboards  []creations.Board  `json:"leaderboards,omitempty"`
	MinAppVersion string             `json:"min_app_version,omitempty"`
	Versions      []Past             `json:"versions"`
	Sealed                           // empty for ours
	URL           string             `json:"url"`
	// URLClosed is the same game with no way out, for whoever does not let it talk
	// to the sites it names.
	URLClosed string `json:"url_closed,omitempty"`
	Favorite  bool   `json:"favorite"`
	Blocked   bool   `json:"blocked"`
}

// Sealed is a seal as it was signed. The text travels, and not what it says.
type Sealed struct {
	Seal      string `json:"seal,omitempty"`
	Signature string `json:"signature,omitempty"`
	Key       string `json:"key,omitempty"`
}

// Past is a version that was in the gallery, or is.
type Past struct {
	Release     string    `json:"release"`
	PublishedAt time.Time `json:"published_at"`
	News        Words     `json:"news"`
}

// Version is one that was sent, as its creator sees it.
type Version struct {
	Build       uuid.UUID           `json:"build"`
	Creation    string              `json:"creation"`
	Kind        creations.Kind      `json:"kind"`
	Channel     creations.Channel   `json:"channel"`
	Release     string              `json:"release"`
	State       State               `json:"state"`
	Hash        string              `json:"hash"`
	Size        int64               `json:"size"`
	Permissions []string            `json:"permissions"`
	Network     []string            `json:"network"`
	AgeRating   string              `json:"age_rating"`
	Notes       string              `json:"notes,omitempty"`
	Reason      string              `json:"reason,omitempty"`
	Findings    []creations.Finding `json:"findings"`
	CreatedAt   time.Time           `json:"created_at"`
	DecidedAt   *time.Time          `json:"decided_at"`
	PublishedAt *time.Time          `json:"published_at"`
	ExpiresAt   *time.Time          `json:"expires_at"`
	// Kept is false when its files are gone: it cannot be published again.
	Kept bool `json:"kept"`
}

// version is one as it is kept.
type version struct {
	Version
	CreatorID *uuid.UUID
	Number    int64
	Manifest  *creations.Manifest
	Sample    string
	Seen      bool
	Sealed    Sealed
	SessionID *uuid.UUID
	Before    State
	Checklist json.RawMessage
}

// Mine is a creation as its creator sees it.
type Mine struct {
	ID        string         `json:"id"`
	Kind      creations.Kind `json:"kind"`
	Name      string         `json:"name"`
	Listed    bool           `json:"listed"`
	Featured  bool           `json:"featured"`
	Off       bool           `json:"off"`
	OffReason string         `json:"off_reason,omitempty"`
	// Item is how the gallery shows it, or null while it is not there.
	Item      *Item     `json:"item"`
	Versions  []Version `json:"versions"`
	Counts    Counts    `json:"counts"`
	CreatedAt time.Time `json:"created_at"`
}

// Counts are all the numbers there are about a creation.
type Counts struct {
	// Users is how many people said yes to it.
	Users    int64 `json:"users"`
	Testers  int   `json:"testers"`
	Invited  int   `json:"invited"`
	Errors   int64 `json:"errors"`
	Feedback int   `json:"feedback"`
}

// Page is part of a list. Next goes back as `before`, and is null at the end.
type Page[T any] struct {
	Items []T     `json:"items"`
	Next  *string `json:"next"`
}

// Counted is a page of the panel's, which goes by number. Next is for whoever goes
// on from the last one they have, as in the other lists.
type Counted[T any] struct {
	Items []T     `json:"items"`
	Total int     `json:"total"`
	Next  *string `json:"next"`
}

// Slice is which part of a list of the panel's is asked for.
type Slice struct {
	Limit, Offset int
	// After is the last one that whoever asks has, in place of an offset.
	After *moment
}

func (s Slice) within() Slice {
	if s.Limit <= 0 {
		s.Limit = 25
	}
	s.Limit, s.Offset = min(s.Limit, 100), max(s.Offset, 0)
	if s.After != nil {
		s.Offset = 0
	}
	return s
}

// goesOn says where the next part of a list begins, when this one is full.
func goesOn[T any](list []T, limit int, at func(T) moment) *string {
	if len(list) < limit {
		return nil
	}
	next := at(list[len(list)-1]).String()
	return &next
}
