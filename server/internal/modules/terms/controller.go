package terms

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

// Controller is the HTTP face of the module.
type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

func (c *Controller) Accept(ctx *gin.Context) {
	var req AcceptRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	err := c.svc.Accept(ctx.Request.Context(), middleware.UserIDFrom(ctx), req.Version)
	switch {
	case errors.Is(err, ErrUnknownVersion):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": ErrUnknownVersion.Error()})
	case err != nil:
		_ = ctx.Error(err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
	default:
		ctx.Status(http.StatusNoContent)
	}
}
