package rooms

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

type openRequest struct {
	ChatID uuid.UUID `json:"chat_id" binding:"required"`
}

// PostOpen — POST /rooms: drop into the chat's room, opening it if needed.
func (c *Controller) PostOpen(ctx *gin.Context) {
	var req openRequest
	if err := ctx.ShouldBindJSON(&req); err != nil || req.ChatID == uuid.Nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	grant, err := c.svc.Open(ctx.Request.Context(), req.ChatID, middleware.UserIDFrom(ctx))
	writeResult(ctx, grant, err)
}

// GetOpen — GET /rooms: the rooms I may drop into, with who is in each.
func (c *Controller) GetOpen(ctx *gin.Context) {
	list, err := c.svc.OpenRooms(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	writeResult(ctx, list, err)
}

// PostJoin — POST /rooms/:id/join
func (c *Controller) PostJoin(ctx *gin.Context) {
	id, ok := roomID(ctx)
	if !ok {
		return
	}
	grant, err := c.svc.Join(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	writeResult(ctx, grant, err)
}

// PostLeave — POST /rooms/:id/leave
func (c *Controller) PostLeave(ctx *gin.Context) {
	id, ok := roomID(ctx)
	if !ok {
		return
	}
	writeEmpty(ctx, c.svc.Leave(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)))
}

// PostHeartbeat — POST /rooms/:id/heartbeat, while the room is on screen.
func (c *Controller) PostHeartbeat(ctx *gin.Context) {
	id, ok := roomID(ctx)
	if !ok {
		return
	}
	writeEmpty(ctx, c.svc.Heartbeat(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)))
}

// PostLock — POST /rooms/:id/lock
func (c *Controller) PostLock(ctx *gin.Context) { c.setLocked(ctx, true) }

// PostUnlock — POST /rooms/:id/unlock
func (c *Controller) PostUnlock(ctx *gin.Context) { c.setLocked(ctx, false) }

func (c *Controller) setLocked(ctx *gin.Context, locked bool) {
	id, ok := roomID(ctx)
	if !ok {
		return
	}
	room, err := c.svc.SetLocked(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), locked)
	writeResult(ctx, room, err)
}

// DeleteMember — DELETE /rooms/:id/members/:uid: remove someone from the room.
func (c *Controller) DeleteMember(ctx *gin.Context) {
	id, ok := roomID(ctx)
	if !ok {
		return
	}
	target, err := uuid.Parse(ctx.Param("uid"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	writeEmpty(ctx, c.svc.Kick(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), target))
}

func roomID(ctx *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return uuid.Nil, false
	}
	return id, true
}

func writeResult(ctx *gin.Context, body any, err error) {
	if err != nil {
		writeError(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, body)
}

func writeEmpty(ctx *gin.Context, err error) {
	if err != nil {
		writeError(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func writeError(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrDisabled):
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": ErrDisabled.Error()})
	case IsNotFound(err):
		// One answer for "no such room" and "not yours to enter": the second
		// would confirm the first.
		ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNoRoom.Error()})
	case errors.Is(err, ErrLocked):
		ctx.JSON(http.StatusConflict, gin.H{"error": ErrLocked.Error()})
	case errors.Is(err, ErrFull):
		ctx.JSON(http.StatusConflict, gin.H{"error": ErrFull.Error()})
	case errors.Is(err, ErrKicked):
		ctx.JSON(http.StatusForbidden, gin.H{"error": ErrKicked.Error()})
	case errors.Is(err, ErrForbidden):
		ctx.JSON(http.StatusForbidden, gin.H{"error": ErrForbidden.Error()})
	case errors.Is(err, ErrNotInRoom):
		ctx.JSON(http.StatusConflict, gin.H{"error": ErrNotInRoom.Error()})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
	}
}
