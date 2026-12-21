package keybackup

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

type Controller struct {
	svc *Service
}

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

func bind(ctx *gin.Context, v any) bool {
	// The sealed keys, base64 encoded, plus a little JSON.
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, MaxBlobBytes*4/3+4096)
	if err := ctx.ShouldBindJSON(v); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return false
	}
	return true
}

func (c *Controller) Get(ctx *gin.Context) {
	st, err := c.svc.Status(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}

func (c *Controller) Setup(ctx *gin.Context) {
	var req SetupRequest
	if !bind(ctx, &req) {
		return
	}
	res, err := c.svc.Setup(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, res)
}

func (c *Controller) PutBlob(ctx *gin.Context) {
	var req BlobRequest
	if !bind(ctx, &req) {
		return
	}
	if err := c.svc.PutBlob(ctx.Request.Context(), middleware.UserIDFrom(ctx), req); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) Unlock(ctx *gin.Context) {
	var req UnlockRequest
	if !bind(ctx, &req) {
		return
	}
	res, err := c.svc.Unlock(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, res)
}

func (c *Controller) Delete(ctx *gin.Context) {
	if err := c.svc.Delete(ctx.Request.Context(), middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func writeErr(ctx *gin.Context, err error) {
	var attempt *AttemptError
	switch {
	case errors.As(err, &attempt):
		status, code := http.StatusForbidden, "wrong_pin"
		if attempt.Locked {
			status, code = http.StatusTooManyRequests, "locked"
		}
		body := gin.H{"error": code, "attempts_left": attempt.AttemptsLeft}
		if attempt.LockedUntil != nil {
			body["locked_until"] = attempt.LockedUntil.UTC()
		}
		ctx.JSON(status, body)
	case errors.Is(err, ErrNotConfigured):
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": "backup_unavailable"})
	case errors.Is(err, ErrNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": "no_backup"})
	case errors.Is(err, ErrWiped):
		ctx.JSON(http.StatusGone, gin.H{"error": "backup_wiped"})
	case errors.Is(err, ErrBadToken):
		ctx.JSON(http.StatusForbidden, gin.H{"error": "bad_token"})
	case errors.Is(err, ErrInvalid):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}
