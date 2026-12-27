package creators

import (
	"errors"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

func (c *Controller) GetHome(ctx *gin.Context) {
	h, err := c.svc.Home(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	reply(ctx, http.StatusOK, h, err)
}

// GetGallery: ?kind=&category=&q=&sort=used|new&before=&limit=
func (c *Controller) GetGallery(ctx *gin.Context) {
	q := Query{Kind: creations.Kind(ctx.Query("kind")), Category: ctx.Query("category"), Words: words(ctx.Query("q")), New: ctx.Query("sort") == "new", Limit: number(ctx, "limit")}
	var err error
	if q.After, err = readPlace(ctx.Query("before")); err != nil || q.Kind != "" && !q.Kind.Valid() || len(ctx.Query("q")) > 200 || len(q.Category) > 40 {
		writeErr(ctx, ErrInvalid)
		return
	}
	p, err := c.svc.Browse(ctx.Request.Context(), middleware.UserIDFrom(ctx), q)
	reply(ctx, http.StatusOK, p, err)
}

// GetCreation: ?build= is for a version that a table began with.
func (c *Controller) GetCreation(ctx *gin.Context) {
	var build *uuid.UUID
	if raw := ctx.Query("build"); raw != "" {
		b, err := uuid.Parse(raw)
		if err != nil {
			writeErr(ctx, ErrInvalid)
			return
		}
		build = &b
	}
	it, err := c.svc.Get(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), build)
	reply(ctx, http.StatusOK, it, err)
}

func (c *Controller) PostInstall(ctx *gin.Context) {
	done(ctx, c.svc.Installed(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id")))
}

func (c *Controller) PutFavorite(ctx *gin.Context) {
	done(ctx, c.svc.Favorite(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), true))
}

func (c *Controller) DeleteFavorite(ctx *gin.Context) {
	done(ctx, c.svc.Favorite(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), false))
}

func (c *Controller) GetFavorites(ctx *gin.Context) {
	list, err := c.svc.Favorites(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) PutBlock(ctx *gin.Context) {
	done(ctx, c.svc.Block(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), true))
}

func (c *Controller) DeleteBlock(ctx *gin.Context) {
	done(ctx, c.svc.Block(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), false))
}

func (c *Controller) GetBlocked(ctx *gin.Context) {
	items, makers, err := c.svc.BlockedByMe(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	reply(ctx, http.StatusOK, gin.H{"items": items, "creators": makers}, err)
}

func (c *Controller) PostReport(ctx *gin.Context) {
	var req struct {
		Reason string `json:"reason"`
		Note   string `json:"note"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	done(ctx, c.svc.Report(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), req.Reason, req.Note))
}

// GetRevoked is the same for everybody, and says nothing of who asks.
func (c *Controller) GetRevoked(ctx *gin.Context) {
	list, signature, key, err := c.svc.Revoked(ctx.Request.Context())
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Header("Cache-Control", "no-cache")
	ctx.JSON(http.StatusOK, gin.H{"list": list, "signature": signature, "key": key})
}

func (c *Controller) GetKeys(ctx *gin.Context) {
	ctx.JSON(http.StatusOK, gin.H{"keys": c.svc.Keys()})
}

// ── files ───────────────────────────────────────────────────────────────────

// File: GET /m/:id/:hash/*path
//
// A file of a mod, a theme or a filter. The address has the hash of all of them in
// it, so an answer holds for ever. It is data for the app, which looks at it before
// anything is done with it: opened in a browser, no file of these is a page.
func (c *Controller) File(ctx *gin.Context) {
	h := ctx.Writer.Header()
	// The web version of the app is on another host.
	h.Set("Access-Control-Allow-Origin", "*")
	h.Set("Cross-Origin-Resource-Policy", "cross-origin")
	missing := func(status int) {
		h.Set("Cache-Control", "no-store")
		ctx.Status(status)
	}
	folder, ok, err := c.svc.Folder(ctx.Request.Context(), ctx.Param("id"), ctx.Param("hash"))
	if err != nil {
		log.Error().Err(err).Msg("creators: a package was not looked up")
		missing(http.StatusInternalServerError)
		return
	}
	name := strings.TrimPrefix(ctx.Param("path"), "/")
	hash := folder.Files[name]
	if !ok || folder.Kind == creations.Game || hash == "" {
		missing(http.StatusNotFound)
		return
	}
	// A piece of a file is a piece of the file itself, and never of the smaller copy.
	squeeze := ctx.GetHeader("Range") == "" && strings.Contains(ctx.GetHeader("Accept-Encoding"), "gzip")
	f, small, err := c.svc.Open(hash, squeeze)
	if err != nil {
		if !errors.Is(err, os.ErrNotExist) {
			log.Error().Err(err).Msg("creators: a file was not opened")
		}
		missing(http.StatusNotFound)
		return
	}
	defer f.Close() //nolint:errcheck
	st, err := f.Stat()
	if err != nil {
		missing(http.StatusNotFound)
		return
	}
	kind, _ := closed.Type(name)
	if strings.HasPrefix(kind, "text/") {
		kind = "text/plain; charset=utf-8"
	}
	h.Set("Content-Type", kind)
	h.Set("Content-Security-Policy", closed.Alone())
	h.Set("Cache-Control", "public, max-age=31536000, immutable")
	h.Set("Vary", "Accept-Encoding")
	h.Set("ETag", `"`+hash[:32]+`"`)
	if small {
		h.Set("ETag", `"`+hash[:32]+`-gzip"`)
		h.Set("Content-Encoding", "gzip")
		h.Set("Content-Length", strconv.FormatInt(st.Size(), 10))
	}
	http.ServeContent(ctx.Writer, ctx.Request, "", time.Time{}, f)
}
