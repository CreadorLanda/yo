package groups

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

// PostInvite: POST /groups/:id/invites (admins).
func (c *Controller) PostInvite(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req CreateInviteRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	inv, err := c.svc.CreateInvite(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req.ExpiresInSeconds)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, inv)
}

// GetInvites: GET /groups/:id/invites (admins).
func (c *Controller) GetInvites(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	list, err := c.svc.Invites(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"invites": list})
}

// DeleteInvite: DELETE /groups/:id/invites/:code (admins).
func (c *Controller) DeleteInvite(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	if err := c.svc.RevokeInvite(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), ctx.Param("code")); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// GetInvitePreview: GET /group-invites/:code.
func (c *Controller) GetInvitePreview(ctx *gin.Context) {
	p, err := c.svc.PreviewInvite(ctx.Request.Context(), ctx.Param("code"), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, p)
}

// PostJoinInvite: POST /group-invites/:code/join.
func (c *Controller) PostJoinInvite(ctx *gin.Context) {
	res, err := c.svc.JoinByInvite(ctx.Request.Context(), ctx.Param("code"), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, res)
}
