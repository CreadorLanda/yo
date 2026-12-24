package integrations

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

// Register is the person-facing API: the connected-apps screen.
func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/integrations")
	g.GET("", c.GetList)
	g.POST("/:toolkit/link", c.PostLink)
	g.POST("/:toolkit/confirm", c.PostConfirm)
	g.DELETE("/:toolkit", c.Delete)
	g.PUT("/:toolkit/bots/:bot", c.PutGrant)
}

// RegisterBot is the bot-facing part, mounted under /api/bot/v1.
func RegisterBot(rg *gin.RouterGroup, c *Controller) {
	rg.GET("/integrations/:toolkit/users/:userId", c.GetBotStatus)
	rg.POST("/integrations/:toolkit/execute", c.PostExecute)
}

func (c *Controller) GetList(ctx *gin.Context) {
	list, err := c.svc.List(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"toolkits": list})
}

func (c *Controller) PostLink(ctx *gin.Context) {
	var req struct {
		CallbackURL string `json:"callback_url"`
	}
	_ = ctx.ShouldBindJSON(&req) // the body is optional
	res, err := c.svc.Link(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("toolkit"), req.CallbackURL)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, res)
}

func (c *Controller) PostConfirm(ctx *gin.Context) {
	v, err := c.svc.Confirm(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("toolkit"))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func (c *Controller) Delete(ctx *gin.Context) {
	if err := c.svc.Disconnect(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("toolkit")); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PutGrant(ctx *gin.Context) {
	var req GrantRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	v, err := c.svc.SetGrant(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("toolkit"), ctx.Param("bot"), *req.Allowed)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func (c *Controller) GetBotStatus(ctx *gin.Context) {
	userID, err := uuid.Parse(ctx.Param("userId"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_user_id"})
		return
	}
	st, err := c.svc.BotStatus(ctx.Request.Context(), middleware.UserIDFrom(ctx), userID, ctx.Param("toolkit"))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}

func (c *Controller) PostExecute(ctx *gin.Context) {
	var req ExecuteRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	data, err := c.svc.Execute(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("toolkit"), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, ExecuteResponse{Data: data})
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrUnknownToolkit), errors.Is(err, ErrNotConnected), errors.Is(err, ErrBotNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrAlreadyConnected), errors.Is(err, ErrStillPending):
		ctx.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	case errors.Is(err, ErrBotNotVerified), errors.Is(err, ErrNotGranted), errors.Is(err, ErrActionNotAllowed):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrLinkFailed):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, ErrUnavailable), errors.Is(err, connectors.ErrNotConfigured):
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": ErrUnavailable.Error()})
	case errors.Is(err, connectors.ErrAction):
		// The service's own answer, e.g. "Not Found" for a repo: the bot
		// tells the person, so it must see it.
		ctx.JSON(http.StatusUnprocessableEntity, gin.H{"error": "action_failed", "detail": actionDetail(err)})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}

// actionDetail is what the service said, without our own prefix.
func actionDetail(err error) string {
	return strings.TrimPrefix(err.Error(), connectors.ErrAction.Error()+": ")
}
