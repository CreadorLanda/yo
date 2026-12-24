package activity

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

type Controller struct {
	svc *Service
}

func NewController(svc *Service) *Controller {
	return &Controller{svc: svc}
}

// Register mounts the activity routes on a JWT-protected group.
func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/activity")
	g.GET("", c.GetList)
	g.GET("/unread", c.GetUnread)
	g.POST("/read", c.PostRead)
}

// GetList: GET /activity?before=<id>&limit=<n>.
func (c *Controller) GetList(ctx *gin.Context) {
	before, _ := strconv.ParseInt(ctx.Query("before"), 10, 64)
	limit, _ := strconv.Atoi(ctx.Query("limit"))
	page, err := c.svc.List(ctx.Request.Context(), middleware.UserIDFrom(ctx), before, limit)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.JSON(http.StatusOK, page)
}

func (c *Controller) GetUnread(ctx *gin.Context) {
	n, err := c.svc.Unread(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"unread": n})
}

// PostRead: POST /activity/read {ids}, {all: true} or {kind, chat_id?}.
func (c *Controller) PostRead(ctx *gin.Context) {
	var req ReadRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	if err := c.svc.MarkRead(ctx.Request.Context(), middleware.UserIDFrom(ctx), req); err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.Status(http.StatusNoContent)
}
