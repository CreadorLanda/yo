package webgames

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/slowly"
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
	shelf  Shelf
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

// Games are ours, with the address of each.
func (c *Controller) Games() []Game {
	return c.addressed(c.lib.Games())
}

func (c *Controller) addressed(games []Game) []Game {
	for i := range games {
		games[i].URL = c.origin + games[i].Path
	}
	return games
}

// Picture is the cover of one of ours, for where there is one picture and no
// theme: the page of a link.
func (c *Controller) Picture(id string) []byte {
	p := c.lib.byID[id]
	if p == nil {
		return nil
	}
	return p.files[creations.CoverIn(p.game.Cover, creations.Hues[0], creations.Schemes[0])]
}

// List: GET /webgames
func (c *Controller) List(g *gin.Context) {
	g.Header("Cache-Control", "private, no-cache")
	g.JSON(http.StatusOK, gin.H{"games": c.Games(), "pages": c.addressed(c.lib.Pages())})
}

// File: GET /g/:id/:hash/*file
//
// The address has the hash of the content in it, so an answer is good for ever,
// and an address that is not of what is here now is not answered.
func (c *Controller) File(g *gin.Context) {
	id, folder, name := g.Param("id"), g.Param("hash"), strings.TrimPrefix(g.Param("file"), "/")
	// The page of a game has no origin, and reads an answer without this as no
	// answer at all: it could not tell a file that is not there from a lost network.
	g.Header("Access-Control-Allow-Origin", "*")
	missing := func() {
		g.Header("Cache-Control", "no-store")
		g.Status(http.StatusNotFound)
	}
	at := c.origin
	if at == "" {
		// Whatever the client wrote as the host goes into the policy.
		if at = g.Request.Host; !hostShape.MatchString(at) {
			g.Status(http.StatusBadRequest)
			return
		}
		// The rules have to say https too. A page of a game has no origin, and without the word WebKit
		// (every iPhone) has nothing to compare with: it brought nothing that a game asked for with fetch.
		if g.Request.TLS != nil || g.GetHeader("X-Forwarded-Proto") == "https" {
			at = "https://" + at
		} else {
			// Over https this one allows https as well.
			at = "http://" + at
		}
	}
	dir := at + "/g/" + id + "/" + folder + "/"
	if data, ok := c.lib.find(id, folder, name); ok {
		if g.GetHeader("Range") == "" && strings.Contains(g.GetHeader("Accept-Encoding"), "gzip") {
			if small := c.lib.findSmall(id, folder, name); small != nil {
				g.Header("Vary", "Accept-Encoding")
				c.send(g, closed.Rules{Apps: c.apps}, dir, name, "gzip", bytes.NewReader(small), int64(len(small)))
				return
			}
		}
		c.send(g, closed.Rules{Apps: c.apps}, dir, name, "", bytes.NewReader(data), int64(len(data)))
		return
	}
	m := folderShape.FindStringSubmatch(folder)
	if c.shelf == nil || m == nil {
		missing()
		return
	}
	found, ok, err := c.shelf.Folder(g.Request.Context(), id, m[1])
	if err != nil {
		log.Error().Err(err).Str("id", id).Msg("web games: a folder was not looked up")
		g.Header("Cache-Control", "no-store")
		g.Status(http.StatusInternalServerError)
		return
	}
	hash := found.Files[name]
	rules, known := c.under(found, m[2])
	if !ok || !known || hash == "" {
		missing()
		return
	}
	// A piece of a file is a piece of the file itself, and never of the smaller
	// copy. A page is changed on its way out, and what an engine compressed is
	// small already.
	_, encoding := closed.Type(name)
	squeezed := encoding == "" && !closed.IsPage(name) && g.GetHeader("Range") == "" && strings.Contains(g.GetHeader("Accept-Encoding"), "gzip")
	f, small, err := c.shelf.Open(hash, squeezed)
	if err != nil {
		if !os.IsNotExist(err) {
			log.Error().Err(err).Str("id", id).Msg("web games: a file was not opened")
		}
		missing()
		return
	}
	defer f.Close() //nolint:errcheck
	st, err := f.Stat()
	if err != nil {
		missing()
		return
	}
	tag := `"` + hash[:32] + `"`
	if small {
		encoding, tag = "gzip", `"`+hash[:32]+`-gzip"`
	}
	if !closed.IsPage(name) {
		g.Header("ETag", tag)
	}
	g.Header("Vary", "Accept-Encoding")
	c.send(g, rules, dir, name, encoding, f, st.Size())
}

// send hands out one file with the rules that it goes under.
func (c *Controller) send(g *gin.Context, rules closed.Rules, dir, name, encoding string, body io.ReadSeeker, size int64) {
	kind, own := closed.Type(name)
	policy := rules.Policy(dir, name)
	if closed.IsPage(name) {
		html, err := io.ReadAll(body)
		if err != nil {
			g.Status(http.StatusInternalServerError)
			return
		}
		html, policy = rules.Page(dir, html)
		body, size = bytes.NewReader(html), int64(len(html))
	}
	h := g.Writer.Header()
	// Says who may frame a page, but only "nobody" or "itself": frame-ancestors, in the policy, says it right.
	h.Del("X-Frame-Options")
	for k, v := range closed.Always() {
		h.Set(k, v)
	}
	h.Set("Content-Security-Policy", policy)
	h.Set("Cache-Control", "public, max-age=31536000, immutable")
	h.Set("Content-Type", kind)
	if encoding == "" {
		encoding = own
	}
	if encoding != "" {
		h.Set("Content-Encoding", encoding)
		h.Set("Content-Length", strconv.FormatInt(size, 10))
	}
	slowly.Sending(g.Writer, size)
	http.ServeContent(g.Writer, g.Request, "", time.Time{}, body)
}
