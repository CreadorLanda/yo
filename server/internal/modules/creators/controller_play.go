package creators

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

// ── progress and boards ─────────────────────────────────────────────────────

func (c *Controller) GetSave(ctx *gin.Context) {
	save, err := c.svc.Load(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"))
	ctx.Header("Cache-Control", "no-store")
	reply(ctx, http.StatusOK, save, err)
}

func (c *Controller) PutSave(ctx *gin.Context) {
	var req Save
	if !bind(ctx, maxSave+little, &req) {
		return
	}
	done(ctx, c.svc.Keep(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), req))
}

func (c *Controller) PostScore(ctx *gin.Context) {
	var req struct {
		Result
		// Without one it is not a result of zero.
		Score *float64 `json:"score"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	if req.Score == nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	req.Result.Score = *req.Score
	kept, err := c.svc.AddScore(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), req.Result)
	reply(ctx, http.StatusOK, kept, err)
}

// GetScores: ?board=&scope=chat|friends|all&chat_id=
func (c *Controller) GetScores(ctx *gin.Context) {
	var chat *uuid.UUID
	if raw := ctx.Query("chat_id"); raw != "" {
		id, err := uuid.Parse(raw)
		if err != nil {
			writeErr(ctx, ErrInvalid)
			return
		}
		chat = &id
	}
	t, err := c.svc.Scores(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), ctx.Query("board"), ctx.DefaultQuery("scope", "friends"), chat)
	reply(ctx, http.StatusOK, t, err)
}
