package anon

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/slowly"
)

type Controller struct {
	svc *Service
}

func NewController(svc *Service) *Controller {
	return &Controller{svc: svc}
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNotAdmin), errors.Is(err, ErrBanned), errors.Is(err, ErrCannotRemove):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrRateLimited):
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case errors.Is(err, ErrInvalidTTL), errors.Is(err, ErrInvalidTitle), errors.Is(err, ErrEmpty),
		errors.Is(err, ErrTooLong), errors.Is(err, ErrInvalidMedia), errors.Is(err, ErrSelf),
		errors.Is(err, ErrNotDM), errors.Is(err, ErrNotGroup), errors.Is(err, ErrNotInvited),
		errors.Is(err, ErrInvalidUser):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}

func convID(ctx *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return uuid.Nil, false
	}
	return id, true
}

func bind(ctx *gin.Context, v any) bool {
	if err := ctx.ShouldBindJSON(v); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return false
	}
	return true
}

func reply(ctx *gin.Context, v any, err error) {
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, v)
}

func done(ctx *gin.Context, err error) {
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) GetList(ctx *gin.Context) {
	out, err := c.svc.List(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	reply(ctx, out, err)
}

func (c *Controller) PostGroup(ctx *gin.Context) {
	var req CreateGroupRequest
	if !bind(ctx, &req) {
		return
	}
	out, err := c.svc.CreateGroup(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	reply(ctx, out, err)
}

func (c *Controller) PostDM(ctx *gin.Context) {
	var req StartDMRequest
	if !bind(ctx, &req) {
		return
	}
	out, err := c.svc.StartDM(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	reply(ctx, out, err)
}

type choiceRequest struct {
	Token     string `json:"token"`
	Anonymous bool   `json:"anonymous"`
}

func (c *Controller) PostJoin(ctx *gin.Context) {
	var req choiceRequest
	if !bind(ctx, &req) {
		return
	}
	out, err := c.svc.Join(ctx.Request.Context(), middleware.UserIDFrom(ctx), req.Token, req.Anonymous)
	reply(ctx, out, err)
}

func (c *Controller) GetOne(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	out, err := c.svc.Get(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	reply(ctx, out, err)
}

func (c *Controller) Patch(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	var req UpdateRequest
	if !bind(ctx, &req) {
		return
	}
	out, err := c.svc.Update(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req)
	reply(ctx, out, err)
}

func (c *Controller) PostRotateInvite(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	out, err := c.svc.RotateInvite(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	reply(ctx, out, err)
}

func (c *Controller) PostInvite(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	var req struct {
		UserIDs []uuid.UUID `json:"user_ids"`
	}
	if !bind(ctx, &req) {
		return
	}
	done(ctx, c.svc.Invite(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req.UserIDs))
}

func (c *Controller) PostAccept(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	var req choiceRequest
	if !bind(ctx, &req) {
		return
	}
	out, err := c.svc.Accept(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req.Anonymous)
	reply(ctx, out, err)
}

func (c *Controller) PostDecline(ctx *gin.Context) {
	if id, ok := convID(ctx); ok {
		done(ctx, c.svc.Decline(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)))
	}
}

func (c *Controller) PostLeave(ctx *gin.Context) {
	if id, ok := convID(ctx); ok {
		done(ctx, c.svc.Leave(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)))
	}
}

func (c *Controller) PostReveal(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	chatID, err := c.svc.Reveal(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	reply(ctx, gin.H{"chat_id": chatID}, err)
}

func (c *Controller) PostBlock(ctx *gin.Context) {
	if id, ok := convID(ctx); ok {
		done(ctx, c.svc.Block(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)))
	}
}

func (c *Controller) PostReport(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	var req ReportRequest
	if !bind(ctx, &req) {
		return
	}
	done(ctx, c.svc.Report(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req))
}

func (c *Controller) PostRemove(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	pid, err := uuid.Parse(ctx.Param("pid"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req struct {
		Ban bool `json:"ban"`
	}
	// The body is optional: no body means remove without banning.
	_ = ctx.ShouldBindJSON(&req)
	done(ctx, c.svc.Remove(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), pid, req.Ban))
}

func (c *Controller) GetMessages(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	after, _ := strconv.ParseInt(ctx.Query("after"), 10, 64)
	out, err := c.svc.Messages(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), after)
	reply(ctx, out, err)
}

func (c *Controller) PostMessage(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	var req SendRequest
	if !bind(ctx, &req) {
		return
	}
	out, err := c.svc.Send(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req)
	reply(ctx, out, err)
}

func (c *Controller) PostRead(ctx *gin.Context) {
	id, ok := convID(ctx)
	if !ok {
		return
	}
	var req struct {
		MessageID int64 `json:"message_id"`
	}
	if !bind(ctx, &req) {
		return
	}
	done(ctx, c.svc.MarkRead(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req.MessageID))
}

// GetMedia streams an attachment. No file name and no owner: the headers are
// as anonymous as the message.
func (c *Controller) GetMedia(ctx *gin.Context) {
	mid, err := strconv.ParseInt(ctx.Param("mid"), 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	mimeType, modTime, f, err := c.svc.OpenMedia(ctx.Request.Context(), mid, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	defer f.Close()
	ctx.Header("Content-Type", mimeType)
	// Short and private: the message expires, and so should any cached copy.
	ctx.Header("Cache-Control", "private, max-age=3600")
	if st, err := f.Stat(); err == nil {
		slowly.Sending(ctx.Writer, st.Size())
	}
	http.ServeContent(ctx.Writer, ctx.Request, "", modTime, f)
}
