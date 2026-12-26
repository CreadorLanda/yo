package server

import (
	"context"
	"fmt"
	"log/slog"
	"net/url"
	"os"
	"path/filepath"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/admin"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/creators"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/packstore"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/realtime"
)

// filesPerMinute is for one address. A game may have two thousand files, a phone
// fetches each of them once, and one address of a mobile network can be many
// people: it only stops somebody who fetches them for the sake of it.
const filesPerMinute = 6000

type creatorsDeps struct {
	pg       *pgxpool.Pool
	rdb      *redis.Client
	hub      *realtime.Hub
	users    *users.Service
	admin    *admin.Controller
	activity activityfeed.Recorder
	locales  creators.Locales
	games    *webgames.Controller
	// Whether a phone is still signed in, asked each time as everywhere else.
	session middleware.SessionChecker
}

// mountCreators puts together the side of creators: what they send and what comes
// of it, the gallery, the review, the files and the public pages.
func mountCreators(ctx context.Context, r *gin.Engine, api, authed *gin.RouterGroup, cfg config.Config, d creatorsDeps) (*creators.Service, error) {
	files, err := packstore.Open(filepath.Join(cfg.Creations.Dir, "creations"), cfg.Creations.MinFree)
	if err != nil {
		return nil, err
	}
	shots, err := packstore.Open(filepath.Join(cfg.Creations.Dir, "feedback"), cfg.Creations.MinFree)
	if err != nil {
		return nil, err
	}
	// The key of the messages is the one secret here that never changes, and what
	// games keep for people has to open for as long.
	secret := cfg.Crypto.MessageKey
	if secret == "" {
		secret = cfg.JWT.Secret
	}
	svc := creators.NewService(creators.NewRepository(d.pg), creators.Config{
		Open: cfg.Creations.Open, CreatorsOpen: cfg.Creations.CreatorsOpen, TestingOn: cfg.Creations.TestingOn,
		Links: cfg.Creations.Links, MaxBytes: cfg.Creations.MaxBytes, Hosts: ownHosts(cfg), Secret: []byte(secret),
	}, files, shots, d.games).
		WithLive(d.hub).WithMemory(redisMemory{d.rdb}).WithActivity(d.activity, d.locales).WithHouse(houseGames(d.games))
	key, err := signingKey(cfg)
	if err != nil {
		return nil, err
	}
	if key != nil {
		svc.WithKey(key, cfg.Creations.OldKeys...)
	}
	if err := svc.SyncHouse(ctx); err != nil {
		// Ours are in the list of games all the same, and here with the next start.
		slog.Error("the games of the team are not in the gallery", "err", err)
	}
	d.games.WithShelf(gameShelf{svc})
	d.users.WithBeforeDelete(func(ctx context.Context, user uuid.UUID) error {
		err := svc.Erase(ctx, user)
		if err != nil {
			// The sweep takes away what is left.
			slog.Warn("what an account made was not all taken away with it", "err", err)
		}
		return err
	})

	ctl := creators.NewController(svc, func(ctx *gin.Context) creators.Member {
		me := admin.MemberFrom(ctx)
		return creators.Member{ID: me.ID, Username: me.Username, Decides: me.Role.AtLeast(admin.RoleAdmin), Owner: me.Role.AtLeast(admin.RoleOwner)}
	})
	creators.RegisterPublic(api, ctl, middleware.IPRateLimit(20, 10*time.Minute), middleware.IPRateLimit(240, time.Minute), middleware.IPRateLimit(300, time.Minute))
	creators.RegisterCreators(api, ctl, middleware.AuthWithSession([]byte(cfg.JWT.Secret), d.session))
	creators.Register(authed, ctl)
	creators.RegisterReview(authed, ctl, d.admin.RequireStaff)
	creators.RegisterFiles(r, middleware.IPRateLimit(filesPerMinute, time.Minute), ctl)
	creators.RegisterPages(r, middleware.IPRateLimit(240, time.Minute), creators.NewSite(svc, creators.PagesConfig{
		PlayStoreURL: cfg.HTTP.PlayStoreURL, AppStoreURL: cfg.HTTP.AppStoreURL,
	}))
	return svc, nil
}

// signingKey is nil when nothing of creators' may run here.
func signingKey(cfg config.Config) (*creations.Key, error) {
	switch {
	case cfg.Creations.SigningKey != "":
		key, err := creations.ParseKey(cfg.Creations.SigningKey)
		if err != nil {
			return nil, fmt.Errorf("CREATIONS_SIGNING_KEY: %w", err)
		}
		return key, nil
	case cfg.Env == "dev":
		return creations.KeyFrom(cfg.JWT.Secret), nil
	}
	slog.Warn("CREATIONS_SIGNING_KEY is empty: nothing that creators make runs on this server")
	return nil, nil
}

// ownHosts are the names of this server that the deployment tells of. No creation
// talks to them.
func ownHosts(cfg config.Config) []string {
	var out []string
	for _, raw := range append([]string{cfg.Creations.Links, cfg.GamesOrigin, cfg.LiveKit.URL}, cfg.HTTP.CORSOrigins...) {
		if u, err := url.Parse(raw); err == nil && u.Hostname() != "" {
			out = append(out, u.Hostname())
		}
	}
	return out
}

// gameShelf is where webgames finds the files of creators' games.
type gameShelf struct{ svc *creators.Service }

func (g gameShelf) Folder(ctx context.Context, id, tree string) (webgames.Folder, bool, error) {
	f, ok, err := g.svc.Folder(ctx, id, tree)
	if err != nil || !ok || f.Kind != creations.Game {
		return webgames.Folder{}, false, err
	}
	return webgames.Folder{Files: f.Files, Hosts: f.Hosts, Public: f.Public, Tested: f.Tested}, true, nil
}

func (g gameShelf) Open(hash string, squeezed bool) (*os.File, bool, error) {
	return g.svc.Open(hash, squeezed)
}

func houseGames(games *webgames.Controller) []creators.HouseGame {
	var out []creators.HouseGame
	for _, g := range games.Games() {
		out = append(out, creators.HouseGame{
			ID: g.ID, Release: g.Release, Name: g.Name, About: creators.Words{PT: g.About["pt"], EN: g.About["en"]}, Category: g.Category, AgeRating: g.AgeRating,
			URL: g.URL, Cover: g.Cover, Line: g.Line, Picture: games.Picture(g.ID), Permissions: g.Permissions, Leaderboards: g.Leaderboards,
			Players: creations.Players{Min: g.Players.Min, Max: g.Players.Max}, Size: int64(g.Size),
		})
	}
	return out
}
