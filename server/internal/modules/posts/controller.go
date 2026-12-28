package posts

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	platformreactions "github.com/CreadorLanda/zwosocial/server/internal/platform/reactions"
)

type Controller struct {
	svc *Service
}

func NewController(svc *Service) *Controller {
	return &Controller{svc: svc}
}

func (c *Controller) PostCreate(ctx *gin.Context) {
	var req CreateRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	post, err := c.svc.Create(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, post)
}

// GetSent — GET /posts/sent/:client. Whether what a phone published arrived.
func (c *Controller) GetSent(ctx *gin.Context) {
	post, err := c.svc.Sent(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("client"))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, post)
}

// GetList is one author's grid: GET /posts?author=<id|me>&kind=&before=&limit=.
//
// `author` defaults to the caller. `before` is the created_at of the last
// post already shown, so paging does not shift when something new is posted.
func (c *Controller) GetList(ctx *gin.Context) {
	me := middleware.UserIDFrom(ctx)
	q := ListQuery{Author: me, Kind: Kind(ctx.Query("kind"))}
	if raw := ctx.Query("author"); raw != "" && raw != "me" {
		id, err := uuid.Parse(raw)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_author"})
			return
		}
		q.Author = id
	}
	c.page(ctx, q, c.svc.ListByAuthor)
}

// GetFeed is what the caller and the people they know have published and is
// still among the stories:
// GET /posts/feed?kind=&before=&limit=.
func (c *Controller) GetFeed(ctx *gin.Context) {
	c.page(ctx, ListQuery{Kind: Kind(ctx.Query("kind"))}, c.svc.Feed)
}

func (c *Controller) page(ctx *gin.Context, q ListQuery, list func(context.Context, uuid.UUID, ListQuery) ([]Post, error)) {
	if raw := ctx.Query("before"); raw != "" {
		at, err := time.Parse(time.RFC3339Nano, raw)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_before"})
			return
		}
		q.Before = at
	}
	if raw := ctx.Query("limit"); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil || n < 1 {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_limit"})
			return
		}
		q.Limit = n
	}
	posts, err := list(ctx.Request.Context(), middleware.UserIDFrom(ctx), q)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, posts)
}

func (c *Controller) GetOne(ctx *gin.Context) {
	id, ok := postID(ctx)
	if !ok {
		return
	}
	post, err := c.svc.Get(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	answer(ctx, http.StatusOK, post, err)
}

func (c *Controller) Delete(ctx *gin.Context) {
	id, ok := postID(ctx)
	if !ok {
		return
	}
	done(ctx, c.svc.Delete(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)))
}

// PatchSettings: PATCH /posts/:id/settings {allow_comments?, allow_anonymous_replies?,
// comments_private?, allow_reactions?}.
func (c *Controller) PatchSettings(ctx *gin.Context) {
	id, ok := postID(ctx)
	var req PolicyRequest
	if !ok || !bind(ctx, &req) {
		return
	}
	post, err := c.svc.SetPolicy(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req)
	answer(ctx, http.StatusOK, post, err)
}

// PutReactions: PUT /posts/:id/reactions {reactions: [...]} → the post, as the
// caller wants the counts they just changed.
func (c *Controller) PutReactions(ctx *gin.Context) {
	id, ok := postID(ctx)
	var req ReactRequest
	if !ok || !bind(ctx, &req) {
		return
	}
	post, err := c.svc.React(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), *req.Reactions)
	answer(ctx, http.StatusOK, post, err)
}

// GetReactors is who reacted, for the author of the post.
func (c *Controller) GetReactors(ctx *gin.Context) {
	id, ok := postID(ctx)
	if !ok {
		return
	}
	list, err := c.svc.Reactors(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	answer(ctx, http.StatusOK, list, err)
}

func (c *Controller) GetComments(ctx *gin.Context) {
	id, ok := postID(ctx)
	if !ok {
		return
	}
	list, err := c.svc.Comments(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	answer(ctx, http.StatusOK, list, err)
}

func (c *Controller) PostComment(ctx *gin.Context) {
	id, ok := postID(ctx)
	var req CommentRequest
	if !ok || !bind(ctx, &req) {
		return
	}
	comment, err := c.svc.AddComment(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req)
	answer(ctx, http.StatusCreated, comment, err)
}

func (c *Controller) DeleteComment(ctx *gin.Context) {
	id, ok := commentID(ctx)
	if !ok {
		return
	}
	done(ctx, c.svc.DeleteComment(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)))
}

func (c *Controller) PutCommentReactions(ctx *gin.Context) {
	id, ok := commentID(ctx)
	var req ReactRequest
	if !ok || !bind(ctx, &req) {
		return
	}
	done(ctx, c.svc.ReactComment(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), *req.Reactions))
}

func postID(ctx *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
	}
	return id, err == nil
}

func commentID(ctx *gin.Context) (int64, bool) {
	id, err := strconv.ParseInt(ctx.Param("cid"), 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
	}
	return id, err == nil
}

func bind(ctx *gin.Context, req any) bool {
	err := ctx.ShouldBindJSON(req)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
	}
	return err == nil
}

func answer(ctx *gin.Context, status int, body any, err error) {
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(status, body)
}

func done(ctx *gin.Context, err error) {
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrNotFound), errors.Is(err, ErrCommentNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrMediaNotOwned), errors.Is(err, ErrNotAuthor),
		errors.Is(err, ErrCommentsDisabled), errors.Is(err, ErrReactionsDisabled), errors.Is(err, ErrAnonNotAllowed):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrInvalidKind), errors.Is(err, ErrInvalidVis),
		errors.Is(err, ErrNeedMedia), errors.Is(err, ErrTooManyMedia),
		errors.Is(err, ErrDuplicateMedia), errors.Is(err, ErrUnsupportedType),
		errors.Is(err, ErrReelNeedsVideo), errors.Is(err, ErrCaptionTooLong),
		errors.Is(err, ErrInvalidAudience), errors.Is(err, ErrNoChange),
		errors.Is(err, ErrEmptyComment), errors.Is(err, ErrCommentTooLong),
		errors.Is(err, platformreactions.ErrInvalidEmoji), errors.Is(err, platformreactions.ErrTooMany):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}
