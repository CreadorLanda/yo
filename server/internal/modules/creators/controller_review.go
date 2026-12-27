package creators

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// slice is which part of a list is asked for: ?limit= with ?offset= or, as in the
// app, with ?before= and what the last answer said was next.
func slice(ctx *gin.Context) (Slice, bool) {
	after, err := readMoment(ctx.Query("before"), isUUID)
	if err != nil {
		writeErr(ctx, err)
		return Slice{}, false
	}
	return Slice{Limit: number(ctx, "limit"), Offset: number(ctx, "offset"), After: after}, true
}

// GetQueue: ?state=review|sample
func (c *Controller) GetQueue(ctx *gin.Context) {
	if part, ok := slice(ctx); ok {
		p, err := c.svc.Queue(ctx.Request.Context(), ctx.DefaultQuery("state", "review"), part)
		reply(ctx, http.StatusOK, p, err)
	}
}

func (c *Controller) GetReview(ctx *gin.Context) {
	if build, ok := id(ctx, "build"); ok {
		r, err := c.svc.Review(ctx.Request.Context(), build)
		reply(ctx, http.StatusOK, r, err)
	}
}

func (c *Controller) PostDecision(ctx *gin.Context) {
	build, ok := id(ctx, "build")
	if !ok {
		return
	}
	var req struct {
		Decision
		// Without it nobody said yes, and nobody said no.
		Approve *bool `json:"approve"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	if req.Approve == nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	req.Decision.Approve = *req.Approve
	done(ctx, c.svc.Decide(ctx.Request.Context(), c.member(ctx), build, req.Decision))
}

type which struct {
	Build  *uuid.UUID `json:"build"`
	Reason string     `json:"reason"`
}

func (c *Controller) PostOff(ctx *gin.Context) {
	var req which
	if bind(ctx, little, &req) {
		done(ctx, c.svc.SwitchOff(ctx.Request.Context(), c.member(ctx), ctx.Param("id"), req.Build, req.Reason))
	}
}

func (c *Controller) PostOn(ctx *gin.Context) {
	var req which
	if bind(ctx, little, &req) {
		done(ctx, c.svc.SwitchOn(ctx.Request.Context(), c.member(ctx), ctx.Param("id"), req.Build))
	}
}

func (c *Controller) PostFeatured(ctx *gin.Context) {
	var req struct {
		Featured *bool `json:"featured"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	if req.Featured == nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	done(ctx, c.svc.Feature(ctx.Request.Context(), c.member(ctx), ctx.Param("id"), *req.Featured))
}

// GetReports: ?state=open|closed
func (c *Controller) GetReports(ctx *gin.Context) {
	if part, ok := slice(ctx); ok {
		p, err := c.svc.Reports(ctx.Request.Context(), c.member(ctx), ctx.Query("state") != "closed", part)
		reply(ctx, http.StatusOK, p, err)
	}
}

func (c *Controller) PostCloseReport(ctx *gin.Context) {
	report, ok := id(ctx, "id")
	if !ok {
		return
	}
	var req struct {
		Outcome string `json:"outcome"`
		Note    string `json:"note"`
	}
	if bind(ctx, little, &req) {
		done(ctx, c.svc.CloseReport(ctx.Request.Context(), c.member(ctx), report, req.Outcome, req.Note))
	}
}

// GetCreators: ?q=&limit=&offset=
func (c *Controller) GetCreators(ctx *gin.Context) {
	p, err := c.svc.Creators(ctx.Request.Context(), ctx.Query("q"), Slice{Limit: number(ctx, "limit"), Offset: number(ctx, "offset")})
	reply(ctx, http.StatusOK, p, err)
}

func (c *Controller) PostStrike(ctx *gin.Context) {
	who, ok := id(ctx, "id")
	var req which
	if ok && bind(ctx, little, &req) {
		done(ctx, c.svc.Strike(ctx.Request.Context(), c.member(ctx), who, req.Reason))
	}
}

func (c *Controller) PostCloseCreator(ctx *gin.Context) {
	who, ok := id(ctx, "id")
	var req which
	if ok && bind(ctx, little, &req) {
		done(ctx, c.svc.CloseCreator(ctx.Request.Context(), c.member(ctx), who, req.Reason))
	}
}

func (c *Controller) PostOpenCreator(ctx *gin.Context) {
	if who, ok := id(ctx, "id"); ok {
		done(ctx, c.svc.OpenCreator(ctx.Request.Context(), c.member(ctx), who))
	}
}

// GetGuests are the people who may become creators before everybody may.
func (c *Controller) GetGuests(ctx *gin.Context) {
	p, err := c.svc.Guests(ctx.Request.Context(), Slice{Limit: number(ctx, "limit"), Offset: number(ctx, "offset")})
	reply(ctx, http.StatusOK, p, err)
}

func (c *Controller) PostGuest(ctx *gin.Context) {
	var req struct {
		Username string `json:"username"`
	}
	if bind(ctx, little, &req) {
		done(ctx, c.svc.AddGuest(ctx.Request.Context(), c.member(ctx), req.Username))
	}
}

func (c *Controller) DeleteGuest(ctx *gin.Context) {
	if user, ok := id(ctx, "id"); ok {
		done(ctx, c.svc.DropGuest(ctx.Request.Context(), c.member(ctx), user))
	}
}

// GetSaidBack: ?state=open|closed
func (c *Controller) GetSaidBack(ctx *gin.Context) {
	if part, ok := slice(ctx); ok {
		p, err := c.svc.SaidBack(ctx.Request.Context(), ctx.Query("state") != "closed", part)
		reply(ctx, http.StatusOK, p, err)
	}
}

func (c *Controller) PostAnswerSaid(ctx *gin.Context) {
	said, ok := id(ctx, "id")
	if !ok {
		return
	}
	var req struct {
		Note string `json:"note"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	done(ctx, c.svc.AnswerSaid(ctx.Request.Context(), c.member(ctx), said, req.Note))
}
