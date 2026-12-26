package activity

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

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
	g.GET("/rules", c.GetRules)
	g.PUT("/rules", c.PutRules)
}

// GetList: GET /activity?cursor=<next>&limit=<n>, narrowed with
// &kinds=<kind>,<kind> and &unread=1.
//
// Released apps page with before=<id> instead, and never see the kinds they
// have no words for.
func (c *Controller) GetList(ctx *gin.Context) {
	before, _ := strconv.ParseInt(ctx.Query("before"), 10, 64)
	limit, _ := strconv.Atoi(ctx.Query("limit"))
	cursor, paged := ctx.GetQuery("cursor")
	if paged {
		before, _ = strconv.ParseInt(cursor, 10, 64)
	}
	page, err := c.svc.ListPage(ctx.Request.Context(), middleware.UserIDFrom(ctx), PageRequest{
		Before: before, IsCursor: paged, Limit: limit,
		Kinds: kindsOf(ctx.Query("kinds")), Unread: ctx.Query("unread") == "1",
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.JSON(http.StatusOK, page)
}

// maxKinds is more than there are.
const maxKinds = 64

func kindsOf(list string) []string {
	if list == "" {
		return nil
	}
	kinds := strings.SplitN(list, ",", maxKinds+1)
	return kinds[:min(len(kinds), maxKinds)]
}

func (c *Controller) GetUnread(ctx *gin.Context) {
	n, err := c.svc.Unread(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"unread": n})
}

// PostRead: POST /activity/read {ids}, {all: true} or {kind, chat_id?, story_id?, post_id?}.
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

// GetRules: GET /activity/rules → {rules: {<kind>: "quiet" | "off"}}. A kind that
// is not there reaches the person in full.
func (c *Controller) GetRules(ctx *gin.Context) {
	rules, err := c.svc.Rules(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"rules": rules})
}

// PutRules: PUT /activity/rules {kinds: [...], level: "all" | "quiet" | "off"}.
func (c *Controller) PutRules(ctx *gin.Context) {
	var req struct {
		Kinds []string `json:"kinds"`
		Level Level    `json:"level"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	rules, err := c.svc.SetRules(ctx.Request.Context(), middleware.UserIDFrom(ctx), req.Kinds, req.Level)
	switch {
	case errors.Is(err, ErrInvalidRule):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case err != nil:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	default:
		ctx.JSON(http.StatusOK, gin.H{"rules": rules})
	}
}
