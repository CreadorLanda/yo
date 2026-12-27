package keybackup

import (
	"context"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

// AccountPIN is the account PIN check used on other sensitive routes.
// Optional only in tests that do not exercise destroy/overwrite; production
// always wires it. A missing checker fails closed on those routes.
type AccountPIN interface {
	RequireWhenSet(ctx context.Context, userID uuid.UUID, pin string) error
}

type Controller struct {
	svc *Service
	pin AccountPIN
}

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

// WithAccountPIN wires the account PIN. Overwriting or deleting an existing
// backup then requires X-Account-Pin when the account has a PIN.
func (c *Controller) WithAccountPIN(p AccountPIN) *Controller {
	c.pin = p
	return c
}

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
	userID := middleware.UserIDFrom(ctx)
	st, err := c.svc.Status(ctx.Request.Context(), userID)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	// First setup is allowed: there is nothing to destroy yet. Replacing an
	// existing backup clears the blob, so it needs the same PIN as DELETE.
	if st.Exists {
		if err := c.requireAccountPIN(ctx, userID); err != nil {
			writePinErr(ctx, err)
			return
		}
	}
	res, err := c.svc.Setup(ctx.Request.Context(), userID, req)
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
	userID := middleware.UserIDFrom(ctx)
	if err := c.requireAccountPIN(ctx, userID); err != nil {
		writePinErr(ctx, err)
		return
	}
	if err := c.svc.Delete(ctx.Request.Context(), userID); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) requireAccountPIN(ctx *gin.Context, userID uuid.UUID) error {
	if c.pin == nil {
		return ErrPinRequired
	}
	return c.pin.RequireWhenSet(ctx.Request.Context(), userID, ctx.GetHeader("X-Account-Pin"))
}

func writePinErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrPinLocked):
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": "pin_locked"})
	case errors.Is(err, ErrPinRequired), errors.Is(err, ErrInvalidPin):
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_pin"})
	default:
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_pin"})
	}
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
