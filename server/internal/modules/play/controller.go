package play

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

// gamesOf is the games the app asking says it can show: `?games=life`.
func gamesOf(ctx *gin.Context) []string { return strings.Split(ctx.Query("games"), ",") }

func (c *Controller) GetHome(ctx *gin.Context) {
	home, err := c.svc.Home(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	games := gamesOf(ctx)
	home.Games = knownTo(games, home.Games, func(g GameInfo) string { return g.ID })
	home.Tables = knownTo(games, home.Tables, func(t Card) string { return t.Game })
	reply(ctx, home, err)
}

func (c *Controller) PatchSettings(ctx *gin.Context) {
	var req SettingsPatch
	if !bind(ctx, &req) {
		return
	}
	s, err := c.svc.PatchSettings(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	reply(ctx, s, err)
}

func (c *Controller) PutFavorite(ctx *gin.Context) {
	done(ctx, c.svc.SetFavorite(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("game"), true))
}

func (c *Controller) DeleteFavorite(ctx *gin.Context) {
	done(ctx, c.svc.SetFavorite(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("game"), false))
}

func (c *Controller) PostMatch(ctx *gin.Context) {
	var req gameRequest
	if !bind(ctx, &req) {
		return
	}
	m, err := c.svc.Match(ctx.Request.Context(), middleware.UserIDFrom(ctx), req.Game)
	reply(ctx, m, err)
}

func (c *Controller) DeleteMatch(ctx *gin.Context) {
	done(ctx, c.svc.StopMatching(ctx.Request.Context(), middleware.UserIDFrom(ctx)))
}

func (c *Controller) PostTable(ctx *gin.Context) {
	var req struct {
		Game   string     `json:"game" binding:"required"`
		Access Access     `json:"access"`
		ChatID *uuid.UUID `json:"chat_id"`
	}
	if !bind(ctx, &req) {
		return
	}
	if req.Access == "" {
		req.Access = AccessFriends
	}
	t, err := c.svc.Open(ctx.Request.Context(), middleware.UserIDFrom(ctx), req.Game, req.Access, req.ChatID)
	reply(ctx, t, err)
}

func (c *Controller) GetTable(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		t, err := c.svc.View(ctx.Request.Context(), id, user)
		reply(ctx, t, err)
	})
}

func (c *Controller) DeleteTable(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) { done(ctx, c.svc.Close(ctx.Request.Context(), id, user)) })
}

func (c *Controller) GetPlace(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		p, err := c.svc.At(ctx.Request.Context(), Origin(ctx.Param("kind")), id, user)
		reply(ctx, p, err)
	})
}

type gameRequest struct {
	Game string `json:"game" binding:"required"`
}

func (c *Controller) PostPlace(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		var req gameRequest
		if bind(ctx, &req) {
			p, err := c.svc.OpenAt(ctx.Request.Context(), Origin(ctx.Param("kind")), id, user, req.Game)
			reply(ctx, p, err)
		}
	})
}

func (c *Controller) GetChat(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		tables, err := c.svc.InChat(ctx.Request.Context(), id, user)
		reply(ctx, gin.H{"tables": knownTo(gamesOf(ctx), tables, func(t Card) string { return t.Game })}, err)
	})
}

func (c *Controller) PostChat(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		var req gameRequest
		if bind(ctx, &req) {
			t, opened, err := c.svc.Meet(ctx.Request.Context(), id, user, req.Game)
			reply(ctx, struct {
				TableView
				Opened bool `json:"opened"`
			}{t, opened}, err)
		}
	})
}

func (c *Controller) GetCard(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		card, err := c.svc.Look(ctx.Request.Context(), id, user)
		reply(ctx, card, err)
	})
}

func (c *Controller) PatchTable(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		var req struct {
			Game   *string `json:"game"`
			Access *Access `json:"access"`
		}
		if bind(ctx, &req) {
			done(ctx, c.svc.Patch(ctx.Request.Context(), id, user, req.Game, req.Access))
		}
	})
}

func (c *Controller) PostJoin(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		r, err := c.svc.Join(ctx.Request.Context(), id, user)
		reply(ctx, r, err)
	})
}

func (c *Controller) PostLeave(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		err := c.svc.Leave(ctx.Request.Context(), id, user)
		// Already out is what they wanted.
		if errors.Is(err, ErrNotAtTable) || errors.Is(err, ErrNoTable) {
			err = nil
		}
		done(ctx, err)
	})
}

func (c *Controller) PostHeartbeat(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		version, err := c.svc.Heartbeat(ctx.Request.Context(), id, user)
		reply(ctx, gin.H{"version": version}, err)
	})
}

func (c *Controller) PostInvite(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		var req struct {
			UserIDs []uuid.UUID `json:"user_ids"`
			ChatID  *uuid.UUID  `json:"chat_id"`
		}
		if !bind(ctx, &req) {
			return
		}
		// Invitations are to people. A chat is told by a message in it.
		if req.ChatID != nil {
			done(ctx, ErrInvalid)
			return
		}
		done(ctx, c.svc.Invite(ctx.Request.Context(), id, user, req.UserIDs))
	})
}

func (c *Controller) PostStart(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) { done(ctx, c.svc.Start(ctx.Request.Context(), id, user)) })
}

func (c *Controller) PostMove(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		var move json.RawMessage
		if bind(ctx, &move) {
			done(ctx, c.svc.Move(ctx.Request.Context(), id, user, move))
		}
	})
}

func (c *Controller) PostReact(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		var req struct {
			Reaction string `json:"reaction" binding:"required"`
		}
		if bind(ctx, &req) {
			done(ctx, c.svc.React(ctx.Request.Context(), id, user, req.Reaction))
		}
	})
}

func (c *Controller) GetMedia(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		g, err := c.svc.Media(ctx.Request.Context(), id, user)
		reply(ctx, g, err)
	})
}

func (c *Controller) PostReport(ctx *gin.Context) {
	withTable(ctx, func(id, user uuid.UUID) {
		var req struct {
			UserID uuid.UUID `json:"user_id" binding:"required"`
			Reason string    `json:"reason" binding:"required"`
			Note   string    `json:"note"`
		}
		if bind(ctx, &req) {
			done(ctx, c.svc.Report(ctx.Request.Context(), id, user, req.UserID, req.Reason, req.Note))
		}
	})
}

func (c *Controller) PostAnswer(ctx *gin.Context) {
	withPerson(ctx, func(id, user, target uuid.UUID) {
		var req struct {
			Accept bool `json:"accept"`
		}
		if bind(ctx, &req) {
			done(ctx, c.svc.Answer(ctx.Request.Context(), id, user, target, req.Accept))
		}
	})
}

func (c *Controller) PutPersonMedia(ctx *gin.Context) {
	withPerson(ctx, func(id, user, target uuid.UUID) {
		var req struct {
			On bool `json:"on"`
		}
		if bind(ctx, &req) {
			done(ctx, c.svc.SetMedia(ctx.Request.Context(), id, user, target, req.On))
		}
	})
}

func (c *Controller) DeletePerson(ctx *gin.Context) {
	withPerson(ctx, func(id, user, target uuid.UUID) { done(ctx, c.svc.Kick(ctx.Request.Context(), id, user, target)) })
}

// ── helpers ─────────────────────────────────────────────────────────────────

func bind(ctx *gin.Context, into any) bool {
	if err := ctx.ShouldBindJSON(into); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": ErrInvalid.Error()})
		return false
	}
	return true
}

func withTable(ctx *gin.Context, do func(id, user uuid.UUID)) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNoTable.Error()})
		return
	}
	do(id, middleware.UserIDFrom(ctx))
}

func withPerson(ctx *gin.Context, do func(id, user, target uuid.UUID)) {
	withTable(ctx, func(id, user uuid.UUID) {
		target, err := uuid.Parse(ctx.Param("uid"))
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": ErrInvalid.Error()})
			return
		}
		do(id, user, target)
	})
}

func reply(ctx *gin.Context, body any, err error) {
	if err != nil {
		fail(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, body)
}

func done(ctx *gin.Context, err error) {
	if err != nil {
		fail(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

var statuses = []struct {
	err  error
	code int
}{
	{ErrNoTable, http.StatusNotFound},
	{ErrNotAtTable, http.StatusNotFound},
	{engine.ErrUnknownGame, http.StatusBadRequest},
	{ErrInvalid, http.StatusBadRequest},
	{ErrForbidden, http.StatusForbidden},
	{ErrFriendsOnly, http.StatusForbidden},
	{ErrDeclined, http.StatusForbidden},
	{ErrConsent, http.StatusForbidden},
	{ErrFull, http.StatusConflict},
	{ErrNotEnough, http.StatusConflict},
	{ErrPlaying, http.StatusConflict},
	{ErrNotPlaying, http.StatusConflict},
	{engine.ErrNotYourTurn, http.StatusConflict},
	{engine.ErrIllegalMove, http.StatusUnprocessableEntity},
	{engine.ErrOver, http.StatusConflict},
	{ErrMediaOff, http.StatusServiceUnavailable},
}

func fail(ctx *gin.Context, err error) {
	for _, s := range statuses {
		if errors.Is(err, s.err) {
			ctx.JSON(s.code, gin.H{"error": s.err.Error()})
			return
		}
	}
	log.Error().Err(err).Str("path", ctx.FullPath()).Msg("play request failed")
	ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
}
