package integrations

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

func registerSocial(g *gin.RouterGroup, c *Controller) {
	g.PUT("/:toolkit/settings", c.PutSettings)
	g.GET("/shares", c.GetShares)
	g.POST("/shares", c.PostShare)
	g.GET("/inbox", c.GetInbox)
	g.POST("/inbox/look", c.PostLook)
	g.GET("/inbox/:thread", c.GetThread)
	g.PUT("/inbox/:thread", c.PutThread)
	g.POST("/inbox/:thread/messages", c.PostReply)
	g.POST("/inbox/:thread/reactions", c.PostReaction)
}

// RegisterShared is public: the app that something is published at fetches the
// files from here. What lets it in is the token in the address, which nobody
// else is told and which ends with the share.
func RegisterShared(rg *gin.RouterGroup, c *Controller) {
	rg.GET("/integrations/shared/:token/:file", c.GetShared)
	rg.HEAD("/integrations/shared/:token/:file", c.GetShared)
}

func (c *Controller) PutSettings(ctx *gin.Context) {
	var req SocialRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	v, err := c.svc.SetSocial(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("toolkit"), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func (c *Controller) GetShares(ctx *gin.Context) {
	list, err := c.svc.Shares(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"shares": list})
}

func (c *Controller) PostShare(ctx *gin.Context) {
	var req ShareRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	list, err := c.svc.Share(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusAccepted, gin.H{"shares": list})
}

func (c *Controller) GetShared(ctx *gin.Context) {
	path, err := c.svc.SharedFile(ctx.Request.Context(), ctx.Param("token"), ctx.Param("file"))
	if err != nil {
		if !errors.Is(err, ErrNotFound) {
			log.Error().Err(err).Msg("shared file not found")
		}
		ctx.Status(http.StatusNotFound)
		return
	}
	ctx.Header("Cache-Control", "no-store")
	ctx.File(path)
}

func (c *Controller) GetInbox(ctx *gin.Context) {
	v, err := c.svc.Inbox(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func (c *Controller) PostLook(ctx *gin.Context) {
	v, err := c.svc.LookNow(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func threadParam(ctx *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(ctx.Param("thread"))
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
	}
	return id, err == nil
}

func (c *Controller) GetThread(ctx *gin.Context) {
	id, ok := threadParam(ctx)
	if !ok {
		return
	}
	v, err := c.svc.Thread(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, ctx.Query("older"))
	if err != nil {
		writeAppErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func (c *Controller) PutThread(ctx *gin.Context) {
	id, ok := threadParam(ctx)
	if !ok {
		return
	}
	var req ThreadRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	v, err := c.svc.Keep(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func (c *Controller) PostReaction(ctx *gin.Context) {
	id, ok := threadParam(ctx)
	if !ok {
		return
	}
	var req ReactRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	if err := c.svc.React(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, req); err != nil {
		writeAppErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PostReply(ctx *gin.Context) {
	id, ok := threadParam(ctx)
	if !ok {
		return
	}
	var req ReplyRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	m, t, err := c.svc.Reply(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, req)
	if err != nil {
		writeAppErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, gin.H{"message": m, "thread": t})
}
