package creators

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

// ── what a tester does ──────────────────────────────────────────────────────

// OnlyWhereTested keeps tests off the platforms where a store does not want them.
func (c *Controller) OnlyWhereTested(ctx *gin.Context) {
	platform, err := c.svc.repo.Platform(ctx.Request.Context(), middleware.DeviceIDFrom(ctx))
	if err != nil && !errors.Is(err, ErrNotFound) {
		writeErr(ctx, err)
		return
	}
	if !slices.Contains(c.svc.cfg.TestingOn, platform) {
		writeErr(ctx, ErrTestingOff)
		return
	}
	ctx.Next()
}

func (c *Controller) GetTests(ctx *gin.Context) {
	list, err := c.svc.Tests(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) GetTest(ctx *gin.Context) {
	t, err := c.svc.Test(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"))
	reply(ctx, http.StatusOK, t, err)
}

func (c *Controller) GetInvite(ctx *gin.Context) {
	i, err := c.svc.Invitation(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("code"))
	reply(ctx, http.StatusOK, i, err)
}

func (c *Controller) PostInvite(ctx *gin.Context) {
	done(ctx, c.svc.JoinByLink(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("code")))
}

func (c *Controller) PostAccept(ctx *gin.Context) {
	done(ctx, c.svc.Accept(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id")))
}

func (c *Controller) DeleteTest(ctx *gin.Context) {
	done(ctx, c.svc.Leave(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id")))
}

func (c *Controller) PostRun(ctx *gin.Context) {
	var req Ran
	if !bind(ctx, long>>2, &req) {
		return
	}
	done(ctx, c.svc.TellRun(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), req))
}

func (c *Controller) PostFeedback(ctx *gin.Context) {
	const most = maxShot + 4*little
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, most)
	if err := ctx.Request.ParseMultipartForm(most); err != nil {
		var tooLong *http.MaxBytesError
		if errors.As(err, &tooLong) {
			err = ErrTooBig
		} else {
			err = ErrInvalid
		}
		writeErr(ctx, err)
		return
	}
	defer ctx.Request.MultipartForm.RemoveAll() //nolint:errcheck
	build, err := uuid.Parse(ctx.Request.FormValue("build"))
	if err != nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	var on Device
	if raw := ctx.Request.FormValue("device"); json.Unmarshal([]byte(raw), &on) != nil {
		on = Device{Model: raw}
	}
	var shot io.Reader
	if f, _, err := ctx.Request.FormFile("picture"); err == nil {
		defer f.Close() //nolint:errcheck
		shot = f
	}
	done(ctx, c.svc.Feedback(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), build, ctx.Request.FormValue("text"), on, shot))
}

// PostError is what broke in a version of the gallery, when somebody chose to say it.
func (c *Controller) PostError(ctx *gin.Context) {
	var req Ran
	if !bind(ctx, long>>2, &req) {
		return
	}
	done(ctx, c.svc.TellError(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("id"), req))
}

// ── what the creator sees of it ─────────────────────────────────────────────

func (c *Controller) GetTesters(ctx *gin.Context) {
	list, err := c.svc.Testers(ctx.Request.Context(), creator(ctx), ctx.Param("id"))
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) PostTester(ctx *gin.Context) {
	var req struct {
		Username string `json:"username"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	done(ctx, c.svc.Invite(ctx.Request.Context(), creator(ctx), ctx.Param("id"), req.Username))
}

func (c *Controller) DeleteTester(ctx *gin.Context) {
	if user, ok := id(ctx, "user_id"); ok {
		done(ctx, c.svc.Remove(ctx.Request.Context(), creator(ctx), ctx.Param("id"), user))
	}
}

func (c *Controller) GetLinks(ctx *gin.Context) {
	list, err := c.svc.Invites(ctx.Request.Context(), creator(ctx), ctx.Param("id"))
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) PostLink(ctx *gin.Context) {
	var req struct {
		Uses int `json:"uses"`
		Days int `json:"days"`
	}
	if ctx.Request.ContentLength != 0 && !bind(ctx, little, &req) {
		return
	}
	l, err := c.svc.NewLink(ctx.Request.Context(), creator(ctx), ctx.Param("id"), req.Uses, req.Days)
	reply(ctx, http.StatusCreated, l, err)
}

func (c *Controller) DeleteLink(ctx *gin.Context) {
	done(ctx, c.svc.DropLink(ctx.Request.Context(), creator(ctx), ctx.Param("id"), ctx.Param("code")))
}

func (c *Controller) GetErrors(ctx *gin.Context) {
	p, err := c.svc.Faults(ctx.Request.Context(), creator(ctx), ctx.Param("id"), ctx.Query("before"))
	reply(ctx, http.StatusOK, p, err)
}

func (c *Controller) GetFeedback(ctx *gin.Context) {
	p, err := c.svc.Comments(ctx.Request.Context(), creator(ctx), ctx.Param("id"), ctx.Query("before"))
	reply(ctx, http.StatusOK, p, err)
}

func (c *Controller) GetPicture(ctx *gin.Context) {
	comment, ok := id(ctx, "comment")
	if !ok {
		return
	}
	f, kind, err := c.svc.Shot(ctx.Request.Context(), creator(ctx), ctx.Param("id"), comment)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	defer f.Close() //nolint:errcheck
	ctx.Header("Content-Type", kind)
	ctx.Header("Cache-Control", "private, no-store")
	http.ServeContent(ctx.Writer, ctx.Request, "", time.Time{}, f)
}

func (c *Controller) GetStats(ctx *gin.Context) {
	st, err := c.svc.Stats(ctx.Request.Context(), creator(ctx), ctx.Param("id"), number(ctx, "days"))
	reply(ctx, http.StatusOK, st, err)
}
