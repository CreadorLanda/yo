package stories

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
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
	st, err := c.svc.Create(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, st)
}

func (c *Controller) GetFeed(ctx *gin.Context) {
	list, err := c.svc.Feed(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	if list == nil {
		list = []Story{}
	}
	ctx.JSON(http.StatusOK, list)
}

// GetMoments is one page of an author's moments: ?author=<id or "me">,
// optional ?before=<RFC 3339> and ?limit=.
func (c *Controller) GetMoments(ctx *gin.Context) {
	me := middleware.UserIDFrom(ctx)
	author := me
	if a := ctx.Query("author"); a != "" && a != "me" {
		id, err := uuid.Parse(a)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_author"})
			return
		}
		author = id
	}
	var before time.Time
	if b := ctx.Query("before"); b != "" {
		t, err := time.Parse(time.RFC3339Nano, b)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_before"})
			return
		}
		before = t
	}
	limit := 0
	if l := ctx.Query("limit"); l != "" {
		n, err := strconv.Atoi(l)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_limit"})
			return
		}
		limit = n
	}
	list, err := c.svc.Moments(ctx.Request.Context(), me, author, before, limit)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, list)
}

// PutMoment keeps a story on the profile, changes its audience there, or
// takes it off with {"visibility": ""}. Author only.
func (c *Controller) PutMoment(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req MomentRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	st, err := c.svc.SetMoment(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req.Visibility)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}

func (c *Controller) GetOne(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	st, err := c.svc.Get(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}

func (c *Controller) PostView(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	st, err := c.svc.View(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}

func (c *Controller) Delete(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	if err := c.svc.Delete(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PostReact(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req ReactRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	st, err := c.svc.React(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	// The story, not 204: the caller wants the new counts, and it just
	// changed them.
	ctx.JSON(http.StatusOK, st)
}

// GetReactionCatalogue lists the emoji a reaction may be.
func (c *Controller) GetReactionCatalogue(ctx *gin.Context) {
	ctx.JSON(http.StatusOK, c.svc.ReactionCatalogue())
}

// PostVote picks an option on a poll story and answers with the story, so
// the client draws the server's counts rather than its own guess.
func (c *Controller) PostVote(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req VoteRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	st, err := c.svc.Vote(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}

// PostAnswer answers a question sticker on a story.
func (c *Controller) PostAnswer(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req AnswerRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	if err := c.svc.AnswerQuestion(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// GetAnswers lists the answers to a story's questions, for its author.
func (c *Controller) GetAnswers(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	list, err := c.svc.Answers(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"answers": list})
}

// GetCloseFriends is the caller's own close-friends list and its look.
func (c *Controller) GetCloseFriends(ctx *gin.Context) {
	list, err := c.svc.CloseFriends(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, list)
}

// PutCloseFriends replaces who is on the list.
func (c *Controller) PutCloseFriends(ctx *gin.Context) {
	var req PutCloseFriendsRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	list, err := c.svc.SetCloseFriends(ctx.Request.Context(), middleware.UserIDFrom(ctx), req.FriendIDs)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, list)
}

// PatchCloseFriends changes the list's colour, name or emoji.
func (c *Controller) PatchCloseFriends(ctx *gin.Context) {
	var req CloseFriendsLookRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	list, err := c.svc.SetCloseFriendsLook(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, list)
}

// GetSent — GET /stories/sent/:client. Whether what a phone published arrived.
func (c *Controller) GetSent(ctx *gin.Context) {
	st, err := c.svc.Sent(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("client"))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrOver):
		ctx.JSON(http.StatusGone, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNotFound), errors.Is(err, ErrThreadNotFound),
		errors.Is(err, ErrCommentNotFound):
		// A thread the caller is not part of is reported as missing, not as
		// forbidden: "you may not read this" confirms it exists.
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrCollabNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNotAuthor), errors.Is(err, ErrNotCollabOwner),
		errors.Is(err, ErrReshareNotAllowed):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrRateLimited):
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case errors.Is(err, ErrInvalidKind), errors.Is(err, ErrInvalidVis),
		errors.Is(err, ErrNeedMedia), errors.Is(err, ErrEmptyCaption),
		errors.Is(err, ErrEmptyBody), errors.Is(err, ErrOwnStory),
		errors.Is(err, ErrInvalidPoll), errors.Is(err, ErrInvalidMoment), errors.Is(err, ErrAnonMoment), errors.Is(err, ErrInvalidMusic),
		errors.Is(err, ErrNotPoll), errors.Is(err, ErrInvalidOption), errors.Is(err, ErrInvalidAudience),
		errors.Is(err, ErrInvalidEmoji), errors.Is(err, ErrTooManyReactions),
		errors.Is(err, ErrCommentsDisabled), errors.Is(err, ErrAnonNotAllowed),
		errors.Is(err, ErrNotQuestion), errors.Is(err, ErrAnswerTooLong),
		errors.Is(err, ErrInvalidCloseFriends), errors.Is(err, ErrInvalidCollab),
		errors.Is(err, ErrNoCommentChange):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}

func (c *Controller) GetViewers(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	viewers, err := c.svc.Viewers(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, viewers)
}

// ── blind channel ───────────────────────────────────────────────────────────

type anonBodyRequest struct {
	Body string `json:"body"`
}

func (c *Controller) PostAnonWrite(ctx *gin.Context) {
	storyID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req anonBodyRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	if err := c.svc.WriteAnon(ctx.Request.Context(), storyID,
		middleware.UserIDFrom(ctx), req.Body); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) GetAnonInbox(ctx *gin.Context) {
	threads, err := c.svc.AnonInbox(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, threads)
}

func (c *Controller) GetAnonMessages(ctx *gin.Context) {
	threadID, err := uuid.Parse(ctx.Param("tid"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	msgs, err := c.svc.AnonMessages(ctx.Request.Context(), threadID, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, msgs)
}

func (c *Controller) PostAnonReply(ctx *gin.Context) {
	threadID, err := uuid.Parse(ctx.Param("tid"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req anonBodyRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	msg, err := c.svc.ReplyAnon(ctx.Request.Context(), threadID,
		middleware.UserIDFrom(ctx), req.Body)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, msg)
}

func (c *Controller) PostAnonBlock(ctx *gin.Context) {
	threadID, err := uuid.Parse(ctx.Param("tid"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	if err := c.svc.BlockAnon(ctx.Request.Context(), threadID, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PostAnonReveal(ctx *gin.Context) {
	threadID, err := uuid.Parse(ctx.Param("tid"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	chatID, err := c.svc.RevealAnon(ctx.Request.Context(), threadID, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	// A chat id means both sides agreed and the thread is gone; the client
	// uses it to move the person into the real conversation.
	if chatID != uuid.Nil {
		ctx.JSON(http.StatusOK, gin.H{"chat_id": chatID.String()})
		return
	}
	ctx.Status(http.StatusNoContent)
}

// ── comments ────────────────────────────────────────────────────────────────

type addCommentRequest struct {
	Body        string `json:"body"`
	ParentID    *int64 `json:"parent_id"`
	IsAnonymous bool   `json:"is_anonymous"`
}

func (c *Controller) GetComments(ctx *gin.Context) {
	storyID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	list, err := c.svc.Comments(ctx.Request.Context(), storyID, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, list)
}

func (c *Controller) PostComment(ctx *gin.Context) {
	storyID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req addCommentRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	comment, err := c.svc.AddComment(ctx.Request.Context(), storyID,
		middleware.UserIDFrom(ctx), req.ParentID, req.Body, req.IsAnonymous)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, comment)
}

func (c *Controller) DeleteComment(ctx *gin.Context) {
	var id int64
	if _, err := fmt.Sscanf(ctx.Param("cid"), "%d", &id); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	if err := c.svc.DeleteComment(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PostCommentReact(ctx *gin.Context) {
	var id int64
	if _, err := fmt.Sscanf(ctx.Param("cid"), "%d", &id); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req ReactRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	if req.Reactions == nil {
		req.Reactions = &[]string{req.Emoji}
	}
	if err := c.svc.ReactComment(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), *req.Reactions, false); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) DeleteCommentReact(ctx *gin.Context) {
	var id int64
	if _, err := fmt.Sscanf(ctx.Param("cid"), "%d", &id); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	if err := c.svc.ReactComment(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), nil, true); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PatchCommentSettings(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req CommentSettingsRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	st, err := c.svc.SetCommentSettings(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, st)
}
