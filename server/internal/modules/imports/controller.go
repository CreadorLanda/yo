package imports

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

func (c *Controller) List(ctx *gin.Context) {
	out, err := c.svc.List(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, out)
}

func (c *Controller) Put(ctx *gin.Context) {
	id, ok := importID(ctx)
	if !ok {
		return
	}
	var req PutRequest
	if !bind(ctx, &req) {
		return
	}
	if err := c.svc.Put(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, req); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) GetPart(ctx *gin.Context) {
	id, ok := importID(ctx)
	if !ok {
		return
	}
	seq, err := strconv.Atoi(ctx.Param("seq"))
	if err != nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	out, err := c.svc.Part(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, seq)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, out)
}

func (c *Controller) PutPart(ctx *gin.Context) {
	id, ok := importID(ctx)
	if !ok {
		return
	}
	seq, err := strconv.Atoi(ctx.Param("seq"))
	if err != nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	var req Part
	if !bind(ctx, &req) {
		return
	}
	if err := c.svc.PutPart(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, seq, req); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PostFiles(ctx *gin.Context) {
	id, ok := importID(ctx)
	if !ok {
		return
	}
	var req FilesRequest
	if !bind(ctx, &req) {
		return
	}
	if err := c.svc.AddFiles(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, req.MediaIDs); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) Delete(ctx *gin.Context) {
	id, ok := importID(ctx)
	if !ok {
		return
	}
	if err := c.svc.Delete(ctx.Request.Context(), middleware.UserIDFrom(ctx), id); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func importID(ctx *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		writeErr(ctx, ErrInvalid)
		return uuid.Nil, false
	}
	return id, true
}

func bind(ctx *gin.Context, v any) bool {
	if err := ctx.ShouldBindJSON(v); err != nil {
		writeErr(ctx, ErrInvalid)
		return false
	}
	return true
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrInvalid):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
	case errors.Is(err, ErrNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": "import_not_found"})
	case errors.Is(err, ErrTooMany):
		ctx.JSON(http.StatusConflict, gin.H{"error": "too_many_imports"})
	case errors.Is(err, ErrFull):
		ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "imports_full"})
	case errors.Is(err, ErrOff):
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": "imports_unavailable"})
	default:
		_ = ctx.Error(err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}
