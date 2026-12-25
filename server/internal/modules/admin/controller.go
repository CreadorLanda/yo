package admin

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

const ctxMember = "admin.member"

type Controller struct {
	svc     *Service
	billing *Billing // nil: paid verification is off
}

func NewController(svc *Service) *Controller {
	return &Controller{svc: svc}
}

// RequireStaff lets through only team members. The role is read from the
// database on every request, so taking someone off the team takes effect at
// once, without waiting for their token to expire. Anyone else gets a 404,
// so the panel's routes do not announce themselves.
func (c *Controller) RequireStaff(ctx *gin.Context) {
	if middleware.IsBot(ctx) {
		ctx.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "not_found"})
		return
	}
	me, err := c.svc.Me(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if errors.Is(err, ErrNotStaff) {
		ctx.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "not_found"})
		return
	}
	if err != nil {
		ctx.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
		return
	}
	ctx.Set(ctxMember, me)
	ctx.Next()
}

func member(ctx *gin.Context) Me {
	return ctx.MustGet(ctxMember).(Me)
}

// MemberFrom is who of the team is asking, for the routes that other modules put
// behind RequireStaff.
func MemberFrom(ctx *gin.Context) Me { return member(ctx) }

// GetMe — GET /admin/me
func (c *Controller) GetMe(ctx *gin.Context) {
	ctx.JSON(http.StatusOK, member(ctx))
}

// GetStats — GET /admin/stats
func (c *Controller) GetStats(ctx *gin.Context) {
	s, err := c.svc.Stats(ctx.Request.Context())
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, s)
}

func listQuery(ctx *gin.Context) ListQuery {
	limit, _ := strconv.Atoi(ctx.Query("limit"))
	offset, _ := strconv.Atoi(ctx.Query("offset"))
	return ListQuery{
		Q:            ctx.Query("q"),
		Verification: Verification(ctx.Query("verification")),
		Staff:        ctx.Query("staff") == "1" || ctx.Query("staff") == "true",
		Limit:        limit,
		Offset:       offset,
	}
}

// GetUsers — GET /admin/users?q=&verification=&staff=1&limit=&offset=
func (c *Controller) GetUsers(ctx *gin.Context) {
	page, err := c.svc.Users(ctx.Request.Context(), listQuery(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, page)
}

// GetChannels — GET /admin/channels?q=&verification=&limit=&offset=
func (c *Controller) GetChannels(ctx *gin.Context) {
	page, err := c.svc.Channels(ctx.Request.Context(), listQuery(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, page)
}

// GetBots — GET /admin/bots?q=&verification=&limit=&offset=
func (c *Controller) GetBots(ctx *gin.Context) {
	page, err := c.svc.Bots(ctx.Request.Context(), listQuery(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, page)
}

// GetAudit — GET /admin/audit?limit=&offset=
func (c *Controller) GetAudit(ctx *gin.Context) {
	q := listQuery(ctx)
	page, err := c.svc.Audit(ctx.Request.Context(), q.Limit, q.Offset)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, page)
}

func (c *Controller) setVerification(t TargetType) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		id, err := uuid.Parse(ctx.Param("id"))
		if err != nil {
			ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
			return
		}
		var req SetVerificationRequest
		if err := ctx.ShouldBindJSON(&req); err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
			return
		}
		if err := c.svc.SetVerification(ctx.Request.Context(), member(ctx), t, id, req); err != nil {
			writeErr(ctx, err)
			return
		}
		ctx.Status(http.StatusNoContent)
	}
}

// PatchStaffRole — PATCH /admin/users/:id/staff-role
func (c *Controller) PatchStaffRole(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
		return
	}
	var req SetRoleRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	if err := c.svc.SetStaffRole(ctx.Request.Context(), member(ctx), id, req.Role); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrForbidden):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrInvalidVerification), errors.Is(err, ErrInvalidRole),
		errors.Is(err, ErrInvalidPayment), errors.Is(err, ErrNotSold):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": rootErr(err)})
	case errors.Is(err, ErrPaymentsUnavailable):
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": ErrPaymentsUnavailable.Error()})
	case errors.Is(err, ErrLastOwner), errors.Is(err, ErrOwnRole), errors.Is(err, ErrNotPending):
		ctx.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}

// rootErr is the sentinel's code for a client, without any wrapped detail.
func rootErr(err error) string {
	for _, e := range []error{ErrInvalidVerification, ErrInvalidRole, ErrInvalidPayment, ErrNotSold} {
		if errors.Is(err, e) {
			return e.Error()
		}
	}
	return "invalid_request"
}
