package messages

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/realtime"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

type Controller struct {
	svc    *Service
	hub    *realtime.Hub
	secret []byte
	// sessionActive says whether a device still holds a live session. A revoked
	// session is refused here even while its access JWT is unexpired (#590).
	// Nil allows every valid token (tests that do not wire a checker).
	sessionActive func(ctx context.Context, userID, deviceID uuid.UUID) (bool, error)
}

func NewController(svc *Service, hub *realtime.Hub, jwtSecret []byte) *Controller {
	return &Controller{svc: svc, hub: hub, secret: jwtSecret}
}

// WithSessionCheck makes the socket refuse devices whose session was revoked.
func (c *Controller) WithSessionCheck(fn func(ctx context.Context, userID, deviceID uuid.UUID) (bool, error)) *Controller {
	c.sessionActive = fn
	return c
}

// PostChat — POST /chats
func (c *Controller) PostChat(ctx *gin.Context) {
	var req CreateChatRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	chat, err := c.svc.CreateDirectChat(ctx.Request.Context(), middleware.UserIDFrom(ctx), req.PeerUserID)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, CreateChatResponse{ChatID: chat.ID, Chat: chat})
}

// PostSelfChat — POST /chats/self
func (c *Controller) PostSelfChat(ctx *gin.Context) {
	chat, err := c.svc.CreateSelfChat(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, CreateChatResponse{ChatID: chat.ID, Chat: chat})
}

// GetChats — GET /chats?limit=&offset=&archived=
func (c *Controller) GetChats(ctx *gin.Context) {
	limit, _ := strconv.Atoi(ctx.Query("limit"))
	offset, _ := strconv.Atoi(ctx.Query("offset"))
	opts := ListChatsOptions{
		Limit:    limit,
		Offset:   offset,
		Archived: ctx.Query("archived") == "true",
	}
	chats, err := c.svc.ListChats(ctx.Request.Context(), middleware.UserIDFrom(ctx), opts)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	if chats == nil {
		chats = []Chat{}
	}
	ctx.JSON(http.StatusOK, chats)
}

// PostMessage — POST /chats/:id/messages
func (c *Controller) PostMessage(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req SendMessageRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	msg, err := c.svc.SendMessage(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, msg)
}

// PatchMessage — PATCH /chats/:id/messages/:mid
func (c *Controller) PatchMessage(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	var req EditMessageRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	msg, err := c.svc.EditMessage(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, req.Content)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, msg)
}

// PutMessageCard — PUT /chats/:id/messages/:mid/card
//
// The same message, sealed again with its link card. See Service.AddCard.
func (c *Controller) PutMessageCard(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	var req EditMessageRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	msg, err := c.svc.AddCard(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, req.Content)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, msg)
}

// DeleteMessage — DELETE /chats/:id/messages/:mid
func (c *Controller) DeleteMessage(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	msg, err := c.svc.DeleteMessage(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, msg)
}

// PostHideMessages — POST /chats/:id/messages/hide
//
// "Delete for me". An endpoint of its own rather than an option on DELETE: a
// server that did not know the option would delete the message for everyone.
func (c *Controller) PostHideMessages(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req HideRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	if err := c.svc.HideMessages(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req.MessageIDs); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// PostReceipts — POST /chats/:id/receipts
func (c *Controller) PostReceipts(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req ReceiptRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	if err := c.svc.SetReceipts(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// PostRead — POST /chats/:id/read
func (c *Controller) PostRead(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req MarkReadRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	if err := c.svc.MarkRead(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req.MessageID); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// PostTyping — POST /chats/:id/typing
func (c *Controller) PostTyping(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req TypingRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	if err := c.svc.Typing(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req.Typing, req.Kind); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// PostReact — POST /chats/:id/messages/:mid/reactions
func (c *Controller) PostReact(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	var req ReactRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	list, err := c.svc.React(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, req.Emoji, false)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, list)
}

// DeleteReact — DELETE /chats/:id/messages/:mid/reactions?emoji=…
func (c *Controller) DeleteReact(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	emoji := ctx.Query("emoji")
	if emoji == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_emoji"})
		return
	}
	list, err := c.svc.React(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, emoji, true)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, list)
}

// PostStarMessage — POST /chats/:id/messages/:mid/star
func (c *Controller) PostStarMessage(ctx *gin.Context) {
	c.setMessageStar(ctx, true)
}

// DeleteStarMessage — DELETE /chats/:id/messages/:mid/star
func (c *Controller) DeleteStarMessage(ctx *gin.Context) {
	c.setMessageStar(ctx, false)
}

func (c *Controller) setMessageStar(ctx *gin.Context, starred bool) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	if err := c.svc.SetMessageStar(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, starred); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// PostMessageOpen — POST /chats/:id/messages/:mid/open
//
// Consumes one view of a limited-view message. Separate from listing so
// scrolling past a message never burns a view.
func (c *Controller) PostMessageOpen(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	limit, left, err := c.svc.OpenLimitedMessage(ctx.Request.Context(), chatID, msgID, middleware.UserIDFrom(ctx))
	if err != nil {
		if errors.Is(err, ErrViewsExhausted) {
			ctx.JSON(http.StatusGone, gin.H{
				"error":      ErrViewsExhausted.Error(),
				"view_limit": limit,
				"views_left": 0,
			})
			return
		}
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"view_limit": limit, "views_left": left})
}

// GetMessageInfo — GET /chats/:id/messages/:mid/info
func (c *Controller) GetMessageInfo(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	mid, err := strconv.ParseInt(ctx.Param("mid"), 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_message_id"})
		return
	}
	list, err := c.svc.MessageInfo(ctx.Request.Context(), chatID, mid, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	if list == nil {
		list = []ReceiptDetail{}
	}
	ctx.JSON(http.StatusOK, list)
}

// PatchChatSettings — PATCH /chats/:id/settings
func (c *Controller) PatchChatSettings(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req ChatSettingsRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	chat, err := c.svc.UpdateChatSettings(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, chat)
}

// PatchChatPrivacy — PATCH /chats/:id/privacy
func (c *Controller) PatchChatPrivacy(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req ChatPrivacySettingsRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	chat, err := c.svc.UpdateChatPrivacy(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, chat)
}

// PostClearChat — POST /chats/:id/clear
func (c *Controller) PostClearChat(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	if err := c.svc.ClearChatHistory(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// DeleteChat — DELETE /chats/:id
func (c *Controller) DeleteChat(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	if err := c.svc.DeleteChat(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// PostAcceptChat — POST /chats/:id/accept
func (c *Controller) PostAcceptChat(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	chat, err := c.svc.AcceptChat(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, chat)
}

// GetMessages — GET /chats/:id/messages?limit=50&before=<id>|after=<id>
func (c *Controller) GetMessages(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	limit := 50
	before := int64(0)
	if l := ctx.Query("limit"); l != "" {
		if parsed, err := strconv.Atoi(l); err == nil && parsed > 0 {
			limit = parsed
		}
	}
	if b := ctx.Query("before"); b != "" {
		if parsed, err := strconv.ParseInt(b, 10, 64); err == nil {
			before = parsed
		}
	}
	after := int64(0)
	if a := ctx.Query("after"); a != "" {
		if parsed, err := strconv.ParseInt(a, 10, 64); err == nil && parsed > 0 {
			after = parsed
		}
	}
	var msgs []Message
	if after > 0 {
		msgs, err = c.svc.ListMessagesAfter(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), limit, after)
	} else {
		msgs, err = c.svc.ListMessages(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), limit, before)
	}
	if err != nil {
		writeErr(ctx, err)
		return
	}
	if msgs == nil {
		msgs = []Message{}
	}
	ctx.JSON(http.StatusOK, msgs)
}

// GetWS — GET /ws (token via Authorization or the WebSocket subprotocol).
// Upgrades to WebSocket. Auth middleware is not used so we parse the token
// ourselves. Query-string tokens are deliberately rejected: URLs routinely
// reach proxy, access and browser history logs.
func (c *Controller) GetWS(ctx *gin.Context) {
	if c.hub == nil {
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": "realtime_unavailable"})
		return
	}
	raw := ""
	h := ctx.GetHeader("Authorization")
	if len(h) > 7 && (h[:7] == "Bearer " || h[:7] == "bearer ") {
		raw = h[7:]
	}
	if raw == "" {
		for _, protocol := range strings.Split(ctx.GetHeader("Sec-WebSocket-Protocol"), ",") {
			protocol = strings.TrimSpace(protocol)
			if strings.HasPrefix(protocol, "yo-bearer.") {
				raw = strings.TrimPrefix(protocol, "yo-bearer.")
				break
			}
		}
	}
	if raw == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "missing_token"})
		return
	}
	claims, err := tokens.Parse(c.secret, raw)
	if err != nil || claims.Type != tokens.TypeAccess {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_token"})
		return
	}
	if c.sessionActive != nil {
		ok, err := c.sessionActive(ctx.Request.Context(), claims.UserID, claims.DeviceID)
		if err != nil {
			ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": "session_unavailable"})
			return
		}
		if !ok {
			ctx.JSON(http.StatusUnauthorized, gin.H{"error": "session_revoked"})
			return
		}
	}
	c.hub.ServeWS(ctx.Writer, ctx.Request, claims.UserID, claims.DeviceID)
}

func parseChatMsg(ctx *gin.Context) (uuid.UUID, int64, bool) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return uuid.Nil, 0, false
	}
	msgID, err := strconv.ParseInt(ctx.Param("mid"), 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_message_id"})
		return uuid.Nil, 0, false
	}
	return chatID, msgID, true
}

func writeErr(ctx *gin.Context, err error) {
	var noContact NoContactError
	if errors.As(err, &noContact) {
		ctx.JSON(http.StatusForbidden, gin.H{"error": noContact.Error(), "until": noContact.Until})
		return
	}
	switch {
	case errors.Is(err, ErrChatNotFound), errors.Is(err, users.ErrNotFound), errors.Is(err, ErrMessageNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNotParticipant), errors.Is(err, ErrCannotAcceptOwn), errors.Is(err, ErrNotSender),
		errors.Is(err, ErrGroupPermission), errors.Is(err, ErrPrivacyAdmin):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrChatBlocked):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrPendingChatLimit), errors.Is(err, ErrChatNotPending), errors.Is(err, ErrCardNotTaken):
		ctx.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNicknameNoticeRateLimited):
		ctx.Header("Retry-After", "60")
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNudgeRateLimited):
		ctx.Header("Retry-After", strconv.Itoa(int(NudgeCooldown.Seconds())))
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case errors.Is(err, ErrWinkRateLimited):
		ctx.Header("Retry-After", strconv.Itoa(int(WinkCooldown.Seconds())))
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case errors.Is(err, ErrImportRequestRateLimited):
		ctx.Header("Retry-After", strconv.Itoa(int(ImportRequestCooldown.Seconds())))
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case errors.Is(err, ErrImportRequestNotAllowed), errors.Is(err, ErrOwnImportRequest),
		errors.Is(err, ErrImportAnswerAdminsOnly):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrWinkTooLarge):
		ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNudgeNotAllowed):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	case errors.Is(err, ErrInvalidReceipt), errors.Is(err, ErrInvalidReport),
		errors.Is(err, ErrInvalidTTL), errors.Is(err, ErrUnencryptedMessage),
		errors.Is(err, ErrInvalidMessageType), errors.Is(err, ErrInvalidEnvelopeChat),
		errors.Is(err, ErrInvalidMediaReference), errors.Is(err, ErrInvalidClientMsgID), errors.Is(err, ErrInvalidEvent), errors.Is(err, ErrInvalidRSVP), errors.Is(err, ErrStaleGroupEpoch), errors.Is(err, ErrInvalidEmoji),
		errors.Is(err, ErrTooManyReactions), errors.Is(err, ErrInvalidPrivacy),
		errors.Is(err, ErrConsentRequired):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, ErrForwardingDisabled), errors.Is(err, ErrMessagingRestricted),
		errors.Is(err, ErrMessageTypeNotAllowed):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}

type votePollRequest struct {
	OptionIDs []string `json:"option_ids"`
}

func (c *Controller) PostPollVote(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	var req votePollRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	tally, err := c.svc.VotePoll(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, req.OptionIDs)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, tally)
}

type importAnswerRequest struct {
	Ours *bool `json:"ours" binding:"required"`
}

// PutImportAnswer — PUT /chats/:id/messages/:mid/import-answer
func (c *Controller) PutImportAnswer(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	var req importAnswerRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	a, err := c.svc.AnswerImportRequest(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, *req.Ours)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, a)
}

// GetImportRequests — GET /import-requests
func (c *Controller) GetImportRequests(ctx *gin.Context) {
	list, err := c.svc.ImportRequests(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"requests": list})
}

// PostReportChat — POST /chats/:id/report
//
// The body is a ReportInput: reason, note, block, and optionally message
// copies with the reporter's consent. Answers with when the no-contact period
// ends, so the client can tell the reporter.
func (c *Controller) PostReportChat(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req ReportInput
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	res, err := c.svc.ReportChat(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, res)
}

// GetNoContact — GET /chats/:id/no-contact
func (c *Controller) GetNoContact(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	until, err := c.svc.NoContact(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"until": until})
}

type disappearingRequest struct {
	Seconds int `json:"disappear_seconds"`
}

func (c *Controller) PutDisappearing(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	var req disappearingRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	if err := c.svc.SetDisappearing(ctx.Request.Context(), chatID,
		middleware.UserIDFrom(ctx), req.Seconds); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) PostNicknameNotice(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_chat_id"})
		return
	}
	if err := c.svc.NotifyNicknameChanged(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}
