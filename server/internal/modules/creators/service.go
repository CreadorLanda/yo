package creators

import (
	"context"
	"os"
	"runtime"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/packstore"
)

// Config comes from the deployment.
type Config struct {
	// Open says that the gallery is for everybody. While it is not, it answers only
	// to creators, testers and the team.
	Open bool
	// CreatorsOpen says that anybody may become a creator, and not only who was invited.
	CreatorsOpen bool
	// TestingOn are the platforms on which people may test for others
	// ("android", "ios", "web", "desktop"). A store may one day say no.
	TestingOn []string
	// Links is where our links live: "https://zwosocial.com".
	Links string
	// MaxBytes is how much of the disk the files of one creator may take.
	MaxBytes int64
	// Hosts are the names of this server, which no creation talks to.
	Hosts []string
	// Secret is what the keys of this module are made from. With another one, what
	// games keep for people cannot be read any more.
	Secret []byte
}

// Live reaches people's open apps.
type Live interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
	// PublishAll reaches everybody whose app is open.
	PublishAll(typ string, payload any)
	Online(userID uuid.UUID) bool
}

// Locales says which language somebody's app is in, for what they are told.
type Locales interface {
	UserLocale(ctx context.Context, userID uuid.UUID) string
}

// Memory forgets by itself.
type Memory interface {
	// First says whether nobody left this mark in the last while.
	First(ctx context.Context, mark string, while time.Duration) (bool, error)
	// Count adds one to a mark, and says how many there are in this while.
	Count(ctx context.Context, mark string, while time.Duration) (int64, error)
}

// Pages is where the pages of games are (webgames).
type Pages interface {
	Address(id, tree string, hosts []string, probe bool) string
}

// Tables knows which versions somebody is playing with others right now: those
// keep their files, whatever happens to whoever made them.
type Tables interface {
	Playing(ctx context.Context, builds []uuid.UUID) (map[uuid.UUID]bool, error)
}

// HouseGame is one that the server carries.
type HouseGame struct {
	ID, Release, Name string
	About             Words
	Category          string
	AgeRating         string
	URL, Cover        string
	Line              [][2]int
	// Picture is one of its covers, for the page of its link.
	Picture      []byte
	Permissions  []string
	Leaderboards []creations.Board
	Players      creations.Players
	Size         int64
}

type Service struct {
	repo *Repository
	cfg  Config
	// key signs. Without it nothing of creators' runs here, and the games of the
	// team go on.
	key *creations.Key
	// oldKeys are the public halves of the ones before, whose seals still hold.
	oldKeys []string
	files   *packstore.Store
	// shots are the pictures that testers send. Apart from the packages, which
	// anybody can fetch.
	shots    *packstore.Store
	pages    Pages
	live     Live
	locales  Locales
	activity activityfeed.Recorder
	memory   Memory
	tables   Tables
	house    []HouseGame
	secrets  secrets
	sessions *sessions
	folders  *folders
	// looking has a place for each package that is looked through at the same time.
	looking chan struct{}
	now     func() time.Time
}

func NewService(repo *Repository, cfg Config, files, shots *packstore.Store, pages Pages) *Service {
	s := &Service{repo: repo, cfg: cfg, files: files, shots: shots, pages: pages, secrets: secrets{cfg.Secret}, sessions: newSessions(), now: time.Now,
		looking: make(chan struct{}, max(1, runtime.GOMAXPROCS(0)/2))}
	s.folders = newFolders(s.lookUpFolder)
	return s
}

// WithKey turns the side of creators on. old are public halves of keys that were
// used before: what they signed is signed again with this one.
func (s *Service) WithKey(key *creations.Key, old ...string) *Service {
	s.key, s.oldKeys = key, old
	return s
}

func (s *Service) WithLive(l Live) *Service         { s.live = l; return s }
func (s *Service) WithMemory(m Memory) *Service     { s.memory = m; return s }
func (s *Service) WithTables(t Tables) *Service     { s.tables = t; return s }
func (s *Service) WithHouse(g []HouseGame) *Service { s.house = g; return s }

// WithActivity leaves each notice in the person's activity tab, which then sends
// the push.
func (s *Service) WithActivity(a activityfeed.Recorder, l Locales) *Service {
	s.activity, s.locales = a, l
	return s
}

// On says whether this server can sign what creators make.
func (s *Service) On() bool { return s.key != nil }

func (s *Service) tell(user uuid.UUID, event string, body map[string]any) {
	if s.live != nil {
		s.live.PublishJSON([]uuid.UUID{user}, event, "", body)
	}
}

// limited says that something was done more than it may in a while. When nobody
// can count, it goes through: what must hold is held somewhere else as well.
func (s *Service) limited(ctx context.Context, mark string, most int64, while time.Duration) bool {
	if s.memory == nil {
		return false
	}
	n, err := s.memory.Count(ctx, mark, while)
	return err == nil && n > most
}

// file opens a file of a package by its hash.
func (s *Service) file(hash string) (*os.File, error) {
	f, _, err := s.files.Open(hash, false)
	return f, err
}
