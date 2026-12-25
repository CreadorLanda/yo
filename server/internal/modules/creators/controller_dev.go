package creators

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── trying it on one's own phone ────────────────────────────────────────────

func (c *Controller) PostSession(ctx *gin.Context) {
	var req struct {
		Kind creations.Kind `json:"kind"`
		Name string         `json:"name"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	s, err := c.svc.OpenSession(ctx.Request.Context(), creator(ctx), req.Kind, req.Name)
	reply(ctx, http.StatusCreated, s, err)
}

func (c *Controller) GetSessions(ctx *gin.Context) {
	list, err := c.svc.OpenSessions(ctx.Request.Context(), creator(ctx))
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) GetSession(ctx *gin.Context) {
	if session, ok := id(ctx, "session"); ok {
		t, err := c.svc.Turn(ctx.Request.Context(), middleware.UserIDFrom(ctx), session)
		reply(ctx, http.StatusOK, t, err)
	}
}

func (c *Controller) PostLog(ctx *gin.Context) {
	session, ok := id(ctx, "session")
	if !ok {
		return
	}
	var req struct {
		Lines []json.RawMessage `json:"lines"`
	}
	if !bind(ctx, 64<<10, &req) {
		return
	}
	done(ctx, c.svc.Log(ctx.Request.Context(), middleware.UserIDFrom(ctx), session, req.Lines))
}

func (c *Controller) DeleteSession(ctx *gin.Context) {
	if session, ok := id(ctx, "session"); ok {
		done(ctx, c.svc.CloseSession(ctx.Request.Context(), creator(ctx).UserID, session))
	}
}

// heartbeat keeps what is between the two from taking a quiet line for a dead one.
const heartbeat = 15 * time.Second

// GetEvents is what happens on the phone, as it happens (server-sent events).
// Whoever comes back says the last one they heard, and hears the rest.
func (c *Controller) GetEvents(ctx *gin.Context) {
	session, ok := id(ctx, "session")
	if !ok {
		return
	}
	last := ctx.GetHeader("Last-Event-ID")
	if last == "" {
		last = ctx.Query("after")
	}
	after, _ := strconv.ParseInt(last, 10, 64)
	events, stop, err := c.svc.Follow(ctx.Request.Context(), creator(ctx), session, after)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	defer stop()
	h := ctx.Writer.Header()
	h.Set("Content-Type", "text/event-stream; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("X-Accel-Buffering", "no")
	ctx.Status(http.StatusOK)
	rc := http.NewResponseController(ctx.Writer)
	// The server ends every answer after two minutes. This one is over when it is over.
	say := func(format string, args ...any) bool {
		_ = rc.SetWriteDeadline(time.Now().Add(heartbeat + 30*time.Second))
		_, err := fmt.Fprintf(ctx.Writer, format, args...)
		return err == nil && rc.Flush() == nil
	}
	if !say(": %s\n\n", session) {
		return
	}
	beat := time.NewTicker(heartbeat)
	defer beat.Stop()
	for {
		select {
		case <-ctx.Request.Context().Done():
			return
		case e, open := <-events:
			if !open {
				return
			}
			data, err := json.Marshal(e.Data)
			if err != nil || !say("id: %d\nevent: %s\ndata: %s\n\n", e.ID, e.Name, data) || e.Name == "closed" {
				return
			}
		case <-beat.C:
			// A computer that was signed out in the meantime does not go on listening.
			if !c.svc.MayFollow(ctx.Request.Context(), ctx.GetHeader("Authorization"), creator(ctx), session) || !say(":\n\n") {
				return
			}
		}
	}
}
