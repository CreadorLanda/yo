package shared

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

var statuses = map[error]int{
	ErrNotFound: http.StatusNotFound, ErrCannotWrite: http.StatusForbidden, ErrNotSealed: http.StatusBadRequest,
	ErrTooBig: http.StatusRequestEntityTooLarge, ErrLimited: http.StatusTooManyRequests,
}

func writeErr(ctx *gin.Context, err error) {
	for known, status := range statuses {
		if errors.Is(err, known) {
			ctx.AbortWithStatusJSON(status, gin.H{"error": known.Error()})
			return
		}
	}
	if ctx.Request.Context().Err() == nil {
		log.Error().Err(err).Str("path", ctx.FullPath()).Msg("shared: request failed")
	}
	ctx.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
}

func chatID(ctx *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		writeErr(ctx, ErrNotFound)
	}
	return id, err == nil
}

// Post: POST /chats/:id/shared
func (c *Controller) Post(ctx *gin.Context) {
	chat, ok := chatID(ctx)
	if !ok {
		return
	}
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, maxBody+4<<10)
	var req struct {
		Body string `json:"body"`
	}
	if err := json.NewDecoder(ctx.Request.Body).Decode(&req); err != nil {
		var tooLong *http.MaxBytesError
		if errors.As(err, &tooLong) {
			writeErr(ctx, ErrTooBig)
			return
		}
		ctx.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	e, err := c.svc.Add(ctx.Request.Context(), chat, middleware.UserIDFrom(ctx), req.Body)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, gin.H{"seq": e.Seq, "created_at": e.CreatedAt})
}

// Get: GET /chats/:id/shared?after=&limit=
func (c *Controller) Get(ctx *gin.Context) {
	chat, ok := chatID(ctx)
	if !ok {
		return
	}
	after, _ := strconv.ParseInt(ctx.Query("after"), 10, 64)
	limit, _ := strconv.Atoi(ctx.Query("limit"))
	part, err := c.svc.After(ctx.Request.Context(), chat, middleware.UserIDFrom(ctx), after, limit)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, part)
}
