package events

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

func answer(ctx *gin.Context, f *Feed, err error) {
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.Header("Cache-Control", "private, no-store")
	ctx.JSON(http.StatusOK, gin.H{"feed": f})
}

// GetFeed: GET /calendar/feed. The caller's link, or null.
func (c *Controller) GetFeed(ctx *gin.Context) {
	f, err := c.svc.Feed(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	answer(ctx, f, err)
}

// PostFeed: POST /calendar/feed. A new link; the old one stops working.
func (c *Controller) PostFeed(ctx *gin.Context) {
	f, err := c.svc.NewFeed(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	answer(ctx, f, err)
}

// DeleteFeed: DELETE /calendar/feed
func (c *Controller) DeleteFeed(ctx *gin.Context) {
	if err := c.svc.EndFeed(ctx.Request.Context(), middleware.UserIDFrom(ctx)); err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.Status(http.StatusNoContent)
}

// GetCalendar: GET /calendar/feed/:file, for a calendar app. The link is the
// only key it has, so a wrong one and an ended one look the same.
func (c *Controller) GetCalendar(ctx *gin.Context) {
	body, err := c.svc.Calendar(ctx.Request.Context(), strings.TrimSuffix(ctx.Param("file"), ".ics"))
	if errors.Is(err, ErrNoFeed) {
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.Header("Cache-Control", "private, max-age=900")
	ctx.Header("Content-Disposition", `inline; filename="zwosocial.ics"`)
	ctx.Data(http.StatusOK, "text/calendar; charset=utf-8", []byte(body))
}
