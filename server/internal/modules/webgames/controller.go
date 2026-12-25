package webgames

import (
	"bytes"
	"fmt"
	"net/http"
	"regexp"
	"time"

	"github.com/gin-gonic/gin"
)

// Config comes from the deployment.
type Config struct {
	// Origin is the host that hands out the files of the games, when it is not
	// the one of the API: "https://games.example". Empty is this server.
	Origin string
	// Apps are the origins that may show a game inside their own page: the web app.
	Apps []string
}

type Controller struct {
	lib    *Library
	origin string
	apps   []string
}

var (
	originShape = regexp.MustCompile(`^https?://[A-Za-z0-9.-]+(:\d{1,5})?$`)
	hostShape   = regexp.MustCompile(`^[A-Za-z0-9.-]+(:\d{1,5})?$`)
)

// NewController leaves out of cfg.Apps whatever is not an origin: it goes into a
// policy, where one space too many would mean something else. An Origin that is
// not one is an error, or the games would go back to this host in silence.
func NewController(lib *Library, cfg Config) (*Controller, error) {
	c := &Controller{origin: cfg.Origin}
	if cfg.Origin != "" && !originShape.MatchString(cfg.Origin) {
		return nil, fmt.Errorf("the origin of the games is %q, and not like https://games.example", cfg.Origin)
	}
	for _, app := range cfg.Apps {
		if originShape.MatchString(app) {
			c.apps = append(c.apps, app)
		}
	}
	c.lib = lib.shownIn(c.apps)
	return c, nil
}

// List: GET /webgames
func (c *Controller) List(g *gin.Context) {
	games := c.lib.Games()
	for i := range games {
		games[i].URL = c.origin + games[i].Path
	}
	g.Header("Cache-Control", "private, no-cache")
	g.JSON(http.StatusOK, gin.H{"games": games})
}

// File: GET /g/:id/:hash/:file
//
// The address has the hash of the content in it, so an answer is good for ever,
// and an address that is not of what is here now is not answered.
func (c *Controller) File(g *gin.Context) {
	p, f, ok := c.lib.find(g.Param("id"), g.Param("hash"), g.Param("file"))
	if !ok {
		g.Header("Cache-Control", "no-store")
		g.Status(http.StatusNotFound)
		return
	}
	at := c.origin
	if at == "" {
		at = g.Request.Host
		if !hostShape.MatchString(at) {
			g.Status(http.StatusBadRequest)
			return
		}
	}
	h := g.Writer.Header()
	// Says who may frame a page, but only "nobody" or "itself": frame-ancestors, below, says it right.
	h.Del("X-Frame-Options")
	h.Set("Content-Security-Policy", policy(at+p.game.Path, c.apps))
	h.Set("Permissions-Policy", features)
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("X-DNS-Prefetch-Control", "off")
	// The page of a game has no origin, so to a browser even its own files are somebody else's.
	h.Set("Access-Control-Allow-Origin", "*")
	h.Set("Cross-Origin-Resource-Policy", "cross-origin")
	h.Set("Cache-Control", "public, max-age=31536000, immutable")
	h.Set("Content-Type", f.kind)
	http.ServeContent(g.Writer, g.Request, "", time.Time{}, bytes.NewReader(f.data))
}
