package keys

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

type Controller struct {
	svc           *Service
	keysLimit     *middleware.KeysFetchLimiter
	identityLimit *middleware.KeysFetchLimiter
}

func NewController(svc *Service) *Controller {
	// Memory ceilings apply even if Redis is never wired: a missed
	// WithFetchLimiter must not leave GET /keys unlimited.
	return &Controller{
		svc:           svc,
		keysLimit:     middleware.NewKeysFetchLimiter(nil),
		identityLimit: middleware.NewIdentityLookupLimiter(nil),
	}
}

// WithFetchLimiter attaches the dedicated GET /keys limiter. Both the
// person routes and the bot routes call GetBundle, so wiring it here
// covers both mounts. Production passes a Redis-backed limiter; tests
// that need a clean slate can replace the default memory one.
func (c *Controller) WithFetchLimiter(l *middleware.KeysFetchLimiter) *Controller {
	c.keysLimit = l
	return c
}

// WithIdentityLimiter attaches a cheaper abuse bound on GET /identity,
// which does not consume one-time keys.
func (c *Controller) WithIdentityLimiter(l *middleware.KeysFetchLimiter) *Controller {
	c.identityLimit = l
	return c
}

// PutKeys handles PUT /users/me/keys.
func (c *Controller) PutKeys(ctx *gin.Context) {
	var req UploadRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	res, err := c.svc.Upload(
		ctx.Request.Context(),
		middleware.UserIDFrom(ctx),
		middleware.DeviceIDFrom(ctx),
		req,
	)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, res)
}

// GetMyCount handles GET /users/me/keys/count.
func (c *Controller) GetMyCount(ctx *gin.Context) {
	res, err := c.svc.Count(
		ctx.Request.Context(),
		middleware.UserIDFrom(ctx),
		middleware.DeviceIDFrom(ctx),
	)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, res)
}

// GetBundle handles GET /users/by-username/:username/keys.
// Consumes one OTK as part of the response. The rate limit runs first so
// a burst cannot drain the target's one-time keys.
func (c *Controller) GetBundle(ctx *gin.Context) {
	if !c.enforceLookupLimit(ctx, c.keysLimit) {
		return
	}
	spare := func(username string) bool { return c.keysLimit.SpareOneTimeKeys(ctx.Request.Context(), username) }
	b, err := c.svc.BundleByUsername(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("username"), spare)
	if err != nil {
		writeLookupErr(ctx, err)
		return
	}
	b.IdentityKey = identityFor(ctx, b.IdentityKey)
	ctx.JSON(http.StatusOK, b)
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrUserNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": "user_not_found"})
	case errors.Is(err, ErrNoBundle):
		ctx.JSON(http.StatusNotFound, gin.H{"error": "bundle_unavailable"})
	case errors.Is(err, ErrTooManyPhones):
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": ErrTooManyPhones.Error()})
	case errors.Is(err, ErrInvalidPayload):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}

// writeLookupErr maps every username-lookup miss to the same 404. Unknown
// handles, private usernames, blocks, and a missing bundle must be
// indistinguishable: a different error string would be an existence oracle.
func writeLookupErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrUserNotFound), errors.Is(err, ErrNoBundle):
		ctx.JSON(http.StatusNotFound, gin.H{"error": "not_found"})
	default:
		writeErr(ctx, err)
	}
}

func (c *Controller) GetIdentity(ctx *gin.Context) {
	if !c.enforceLookupLimit(ctx, c.identityLimit) {
		return
	}
	id, err := c.svc.IdentityByUsername(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("username"))
	if err != nil {
		writeLookupErr(ctx, err)
		return
	}
	id.IdentityKey = identityFor(ctx, id.IdentityKey)
	ctx.JSON(http.StatusOK, id)
}

// PostIdentities handles POST /users/keys/identities {user_ids}. It counts as one
// lookup, and has a ceiling of its own: that of a pair, with nobody at the other end.
func (c *Controller) PostIdentities(ctx *gin.Context) {
	var req struct {
		UserIDs []uuid.UUID `json:"user_ids" binding:"required"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	caller := middleware.UserIDFrom(ctx)
	if !allowed(ctx, c.identityLimit, caller, "", true) {
		return
	}
	out, err := c.svc.Identities(ctx.Request.Context(), caller, req.UserIDs)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	for i := range out {
		out[i].IdentityKey = identityFor(ctx, out[i].IdentityKey)
	}
	ctx.JSON(http.StatusOK, gin.H{"identities": out})
}

func (c *Controller) enforceLookupLimit(ctx *gin.Context, lim *middleware.KeysFetchLimiter) bool {
	if lim == nil {
		return true
	}
	caller, username := middleware.UserIDFrom(ctx), ctx.Param("username")
	return allowed(ctx, lim, caller, username, c.svc.SharesChatWith(ctx.Request.Context(), caller, username))
}

// allowed counts one lookup, and answers 429 when it is one too many.
func allowed(ctx *gin.Context, lim *middleware.KeysFetchLimiter, caller uuid.UUID, username string, known bool) bool {
	limited, retry := lim.Check(ctx.Request.Context(), caller, username, known)
	if !limited {
		return true
	}
	secs := int(retry.Seconds())
	if secs < 1 {
		secs = 1
	}
	ctx.Header("Retry-After", strconv.Itoa(secs))
	ctx.JSON(http.StatusTooManyRequests, gin.H{"error": "rate_limited"})
	return false
}
