package messages

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
	platformreactions "github.com/CreadorLanda/zwosocial/server/internal/platform/reactions"
)

var (
	ErrChatNotFound          = errors.New("chat_not_found")
	ErrNotParticipant        = errors.New("not_participant")
	ErrChatBlocked           = errors.New("chat_blocked")
	ErrPendingChatLimit      = errors.New("pending_chat_limit")
	ErrCannotAcceptOwn       = errors.New("cannot_accept_own_request")
	ErrChatNotPending        = errors.New("chat_not_pending")
	ErrMessageNotFound       = errors.New("message_not_found")
	ErrInvalidReport         = errors.New("invalid_report")
	ErrNotSender             = errors.New("not_message_sender")
	ErrInvalidReceipt        = errors.New("invalid_receipt_status")
	ErrViewsExhausted        = errors.New("views_exhausted")
	ErrUnencryptedMessage    = errors.New("message_must_be_e2ee_envelope")
	ErrInvalidMessageType    = errors.New("invalid_message_type")
	ErrInvalidEnvelopeChat   = errors.New("invalid_e2ee_envelope_for_chat")
	ErrStaleGroupEpoch       = errors.New("stale_group_epoch")
	ErrInvalidMediaReference = errors.New("invalid_media_reference")
	ErrInvalidClientMsgID    = errors.New("invalid_client_msg_id")
	ErrGroupPermission       = errors.New("group_permission_denied")
	ErrInvalidEmoji          = platformreactions.ErrInvalidEmoji
	ErrTooManyReactions      = platformreactions.ErrTooMany
	ErrPrivacyAdmin          = errors.New("chat_privacy_admin_required")
	ErrInvalidPrivacy        = errors.New("invalid_chat_privacy")
	ErrMessageTypeNotAllowed = errors.New("message_type_not_allowed")
	ErrForwardingDisabled    = errors.New("forwarding_disabled")
	ErrMessagingRestricted   = errors.New("messaging_restricted")
)

// Broadcaster is satisfied by *realtime.Hub. Kept as an interface so the
// messages module does not import the WS stack into unit tests.
type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
	Online(userID uuid.UUID) bool
}

// PushNotifier enqueues offline push jobs (notifications module).
type PushNotifier interface {
	NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
}

// BlockList answers the one question this module asks about blocking.
//
// An interface rather than an import: modules here do not reach into each
// other's storage. Optional — a server wired without it simply enforces no
// blocks, which is what it did before there were any.
type BlockList interface {
	// EitherWay reports whether either person has blocked the other. A
	// one-to-one channel needs both sides willing; who pressed the button does
	// not change who should be spared.
	EitherWay(ctx context.Context, a, b uuid.UUID) (bool, error)
	// Block is for reporting someone and blocking them in the same tap.
	Block(ctx context.Context, blocker, blocked uuid.UUID) error
}

// MediaAccess checks the caller's current right to reference an attachment.
// Kept as an interface so messages do not own media audience policy.
type MediaAccess interface {
	CanRead(ctx context.Context, mediaID, userID uuid.UUID) (bool, error)
}

// MediaRenewer gives files the full time on the server again. The media
// service satisfies it; a server wired without it lets them go when the first
// message they came in would.
type MediaRenewer interface {
	Renew(ctx context.Context, mediaIDs []uuid.UUID) error
}

// GroupPolicy is deliberately expressed in messages terms. It keeps the
// transport from importing group storage while ensuring every message path
// (HTTP and websocket callers share this service) sees the same policy.
type GroupPolicy interface {
	CanSend(ctx context.Context, chatID, userID uuid.UUID, messageType string) (bool, error)
}

type Service struct {
	repo                    *Repository
	users                   *users.Repository
	hub                     Broadcaster
	push                    PushNotifier
	activity                activityfeed.Recorder
	blocks                  BlockList
	media                   MediaAccess
	groupPolicy             GroupPolicy
	nicknameNoticeRateLimit NicknameNoticeRateLimiter
	nudgeRateLimit          NudgeRateLimiter
	winkRateLimit           NudgeRateLimiter
	importRequestRateLimit  NudgeRateLimiter
	locales                 Locales
}

func NewService(repo *Repository, usersRepo *users.Repository, hub Broadcaster, push PushNotifier) *Service {
	return &Service{repo: repo, users: usersRepo, hub: hub, push: push}
}

// WithActivity keeps what is not a message in the activity tab: a request that
// was accepted, a no-contact period. The tab sends their push.
func (s *Service) WithActivity(a activityfeed.Recorder) *Service {
	s.activity = a
	return s
}

// WithBlocks wires block enforcement.
//
// Separate from NewService so the existing call sites and every test that
// builds a Service keep working unchanged — a block list is not something most
// of them have an opinion about.
func (s *Service) WithBlocks(b BlockList) *Service {
	s.blocks = b
	return s
}

// WithMediaAccess validates attachment references before the message and its
// grants are committed together.
func (s *Service) WithMediaAccess(access MediaAccess) *Service {
	s.media = access
	return s
}

func (s *Service) WithGroupPolicy(policy GroupPolicy) *Service {
	s.groupPolicy = policy
	return s
}

func (s *Service) WithNicknameNoticeRateLimiter(limiter NicknameNoticeRateLimiter) *Service {
	s.nicknameNoticeRateLimit = limiter
	return s
}

// WithNudgeRateLimiter wires the cooldown between nudges (#126). Without it
// a nudge is still refused outside a direct conversation, but not throttled.
func (s *Service) WithNudgeRateLimiter(limiter NudgeRateLimiter) *Service {
	s.nudgeRateLimit = limiter
	return s
}

// ── Chats ───────────────────────────────────────────────────────────────────

func (s *Service) CreateDirectChat(ctx context.Context, userID, peerID uuid.UUID) (Chat, error) {
	if userID == peerID {
		return s.CreateSelfChat(ctx, userID)
	}
	existing, err := s.repo.FindDirectChat(ctx, userID, peerID)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return Chat{}, err
	}
	if existing != nil {
		return s.loadChat(ctx, existing.ID, userID)
	}

	// Starting a new conversation is contact too. The existing one stays
	// readable above; this only stops a fresh chat from being the way around.
	if until, err := s.repo.CooldownUntil(ctx, userID, peerID); err == nil && until != nil {
		return Chat{}, NoContactError{Until: *until}
	}

	chatID, err := s.repo.CreateChat(ctx, ChatDirect, userID, []uuid.UUID{userID, peerID}, ChatStatusPending)
	if err != nil {
		return Chat{}, err
	}
	return s.loadChat(ctx, chatID, userID)
}

// CreateSelfChat opens the account's single active saved-messages chat.
func (s *Service) CreateSelfChat(ctx context.Context, userID uuid.UUID) (Chat, error) {
	chatID, err := s.repo.CreateSelfChat(ctx, userID)
	if err != nil {
		return Chat{}, err
	}
	return s.loadChat(ctx, chatID, userID)
}

// AcceptChat lets the recipient (not the creator) promote a pending
// friend-request chat to active.
func (s *Service) AcceptChat(ctx context.Context, chatID, userID uuid.UUID) (Chat, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return Chat{}, err
	}
	chat, err := s.repo.GetChat(ctx, chatID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Chat{}, ErrChatNotFound
		}
		return Chat{}, err
	}
	if chat.Status != ChatStatusPending {
		return Chat{}, ErrChatNotPending
	}
	if chat.CreatedBy == userID {
		return Chat{}, ErrCannotAcceptOwn
	}
	if err := s.repo.UpdateChatStatus(ctx, chatID, ChatStatusActive); err != nil {
		return Chat{}, err
	}
	// Accepted: they are told even if the accepter's connection drops now.
	ctx = context.WithoutCancel(ctx)

	// Tell the person who asked.
	//
	// Being accepted is the one moment in this flow the requester cannot
	// discover on their own: nothing arrives, the chat simply stops being
	// pending. Without this they have to keep reopening it to find out.
	accepter, err := s.users.ByID(ctx, userID)
	name := "Someone"
	if err == nil && accepter != nil && accepter.DisplayName != "" {
		name = accepter.DisplayName
	}
	s.notifyChatAccepted(ctx, chatID, chat.CreatedBy, userID, name)

	// The requester's open screen should stop showing a pending banner
	// without waiting for a refresh.
	s.broadcast(ctx, chatID, "chat.accepted", map[string]any{
		"chat_id":     chatID.String(),
		"accepted_by": userID.String(),
	})

	return s.loadChat(ctx, chatID, userID)
}

// notifyChatAccepted pushes to the requester only. The accepter performed the
// action and needs no telling.
func (s *Service) notifyChatAccepted(ctx context.Context, chatID, requester, accepter uuid.UUID, accepterName string) {
	// Online, the broadcast reaches them: no push, only the entry.
	online := s.hub != nil && s.hub.Online(requester)
	data := map[string]string{"type": "chat.accepted", "chat_id": chatID.String()}
	if s.activity != nil {
		s.activity.Record(ctx, activityfeed.Item{
			UserID: requester, ActorID: &accepter, Kind: activityfeed.ChatAccepted, ChatID: &chatID, Silent: online,
			Push: &activityfeed.Push{Category: "messages", Title: accepterName, Body: "accepted your request", Data: data},
		})
		return
	}
	if s.push == nil || online {
		return
	}
	_ = s.push.NotifyUser(ctx, requester, "messages", accepterName, "accepted your request",
		pushfrom.Mark(data, pushfrom.ID(pushfrom.Person, &accepter)))
}

// BlockChat marks a chat blocked. Any participant may block.
// ListChats returns one page of the caller's chats. The preview, unread
// count and peer are resolved inside the repository query — no per-chat
// round trips.
func (s *Service) ListChats(ctx context.Context, userID uuid.UUID, opts ListChatsOptions) ([]Chat, error) {
	opts.Normalize()
	chats, err := s.repo.ListChats(ctx, userID, opts)
	if err != nil {
		return nil, err
	}
	s.fillPresence(ctx, userID, chats)
	return chats, nil
}

// UpdateChatSettings toggles pin / mute / archive for the caller only.
func (s *Service) UpdateChatSettings(ctx context.Context, chatID, userID uuid.UUID, req ChatSettingsRequest) (Chat, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return Chat{}, err
	}
	if err := s.repo.UpdateChatSettings(ctx, chatID, userID, req); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Chat{}, ErrChatNotFound
		}
		return Chat{}, err
	}
	return s.loadChat(ctx, chatID, userID)
}

// UpdateChatPrivacy changes the shared conversation policy. A direct-chat
// creator or a group administrator owns this setting; arbitrary members must
// not be able to weaken a policy for everyone else.
func (s *Service) UpdateChatPrivacy(ctx context.Context, chatID, userID uuid.UUID, req ChatPrivacySettingsRequest) (Chat, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return Chat{}, err
	}
	chat, err := s.repo.GetChat(ctx, chatID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Chat{}, ErrChatNotFound
		}
		return Chat{}, err
	}
	canManage, err := s.repo.CanManageChatPrivacy(ctx, chatID, userID)
	if err != nil {
		return Chat{}, err
	}
	if !canManage {
		return Chat{}, ErrPrivacyAdmin
	}
	if err := validatePrivacyRequest(chat.Type, req); err != nil {
		return Chat{}, err
	}
	if err := s.repo.UpdateChatPrivacy(ctx, chatID, req); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Chat{}, ErrChatNotFound
		}
		return Chat{}, err
	}
	return s.loadChat(ctx, chatID, userID)
}

func validatePrivacyRequest(chatType ChatType, req ChatPrivacySettingsRequest) error {
	for _, permission := range []*ChatPermission{req.WhoCanMessage, req.WhoCanCall} {
		if permission == nil {
			continue
		}
		if *permission != PermissionEveryone && *permission != PermissionAdmins {
			return ErrInvalidPrivacy
		}
		if chatType == ChatDirect && *permission == PermissionAdmins {
			return ErrInvalidPrivacy
		}
	}
	if req.AllowedMessageTypes != nil {
		if len(*req.AllowedMessageTypes) == 0 {
			return ErrInvalidPrivacy
		}
		seen := make(map[MessageType]struct{}, len(*req.AllowedMessageTypes))
		for _, typ := range *req.AllowedMessageTypes {
			if !userSendableMessageType(typ) {
				return ErrInvalidPrivacy
			}
			if _, ok := seen[typ]; ok {
				return ErrInvalidPrivacy
			}
			seen[typ] = struct{}{}
		}
	}
	return nil
}

// ClearChatHistory hides existing messages from the caller only.
func (s *Service) ClearChatHistory(ctx context.Context, chatID, userID uuid.UUID) error {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return err
	}
	if err := s.repo.ClearHistory(ctx, chatID, userID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrChatNotFound
		}
		return err
	}
	return nil
}

// DeleteChat removes the chat from the caller's list and clears their copy
// of the history. The peer is unaffected, and the chat returns if they write.
func (s *Service) DeleteChat(ctx context.Context, chatID, userID uuid.UUID) error {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return err
	}
	if err := s.repo.HideChat(ctx, chatID, userID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrChatNotFound
		}
		return err
	}
	return nil
}

// MessageInfo returns per-recipient delivery detail. Restricted to the
// sender: who read your message is yours to see, not the whole chat's.
func (s *Service) MessageInfo(ctx context.Context, chatID uuid.UUID, messageID int64, caller uuid.UUID) ([]ReceiptDetail, error) {
	if err := s.requireParticipant(ctx, chatID, caller); err != nil {
		return nil, err
	}
	sender, owningChat, err := s.repo.MessageSender(ctx, messageID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrMessageNotFound
		}
		return nil, err
	}
	if owningChat != chatID {
		return nil, ErrMessageNotFound
	}
	if sender != caller {
		return nil, ErrNotSender
	}
	return s.repo.MessageReceipts(ctx, messageID)
}

// OpenLimitedMessage consumes one view of a limited-view message and
// reports what is left. Returns ErrViewsExhausted once the recipient has
// used them all, so the client can render the burnt state instead of the
// content.
func (s *Service) OpenLimitedMessage(ctx context.Context, chatID uuid.UUID, messageID int64, viewer uuid.UUID) (*int, *int, error) {
	if err := s.requireParticipant(ctx, chatID, viewer); err != nil {
		return nil, nil, err
	}
	limit, left, err := s.repo.RegisterView(ctx, chatID, messageID, viewer)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil, ErrMessageNotFound
		}
		// Includes ErrViewsExhausted, which the repository decides because
		// only it can tell "this was the last view" from "there was none
		// left" without a second query racing the first.
		return limit, left, err
	}
	return limit, left, nil
}

// ── Messages ────────────────────────────────────────────────────────────────

// writable finds a chat for somebody who wants to write in it, and says why not
// when they may not. A chat that nobody accepted yet is for the caller to judge.
func (s *Service) writable(ctx context.Context, chatID, senderID uuid.UUID, msgType MessageType) (*Chat, ChatStatus, error) {
	if err := s.requireParticipant(ctx, chatID, senderID); err != nil {
		return nil, "", err
	}
	status, err := s.repo.ChatStatus(ctx, chatID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, "", ErrChatNotFound
		}
		return nil, "", err
	}
	chat, err := s.repo.GetChat(ctx, chatID)
	if err != nil {
		return nil, "", err
	}
	canMessage, err := s.repo.CanSendMessage(ctx, chatID, senderID)
	if err != nil {
		return nil, "", err
	}
	if !canMessage {
		return nil, "", ErrMessagingRestricted
	}
	if s.groupPolicy != nil && chat.Type == ChatGroup {
		allowed, err := s.groupPolicy.CanSend(ctx, chatID, senderID, string(msgType))
		if err != nil {
			return nil, "", err
		}
		if !allowed {
			return nil, "", ErrGroupPermission
		}
	}
	// A block stops a one-to-one conversation and nothing else.
	//
	// Group moderation is enforced by groupPolicy above; personal blocks still
	// do not remove another member's ability to participate in the room.
	if s.blocks != nil && chat.Type == ChatDirect && !chat.IsSelf {
		peer, err := s.repo.PeerUser(ctx, chatID, senderID)
		if err == nil && peer != nil {
			blocked, err := s.blocks.EitherWay(ctx, senderID, peer.ID)
			if err == nil && blocked {
				return nil, "", ErrChatBlocked
			}
		}
	}
	// A report keeps two people apart for a while, and unblocking does not end
	// that. It is read from its own table, not derived from the block list.
	if chat.Type == ChatDirect && !chat.IsSelf {
		if peer, err := s.repo.PeerUser(ctx, chatID, senderID); err == nil && peer != nil {
			if until, err := s.repo.CooldownUntil(ctx, senderID, peer.ID); err == nil && until != nil {
				return nil, "", NoContactError{Until: *until}
			}
		}
	}

	if status == ChatStatusBlocked {
		// No longer written by anything — kept so conversations blocked before
		// migration 0039, on a server that has not run it yet, still refuse.
		return nil, "", ErrChatBlocked
	}
	return chat, status, nil
}

// MayWrite says whether somebody may write in a chat now, and whether what they
// write is sealed for it: the same as for a message of text, for what the mods of
// a chat share beside its messages.
func (s *Service) MayWrite(ctx context.Context, chatID, senderID uuid.UUID, sealed string) error {
	chat, status, err := s.writable(ctx, chatID, senderID, MsgText)
	if err != nil {
		return err
	}
	if status == ChatStatusPending {
		return ErrPendingChatLimit
	}
	allowed, err := s.repo.IsMessageTypeAllowed(ctx, chatID, MsgText)
	if err != nil {
		return err
	}
	if !allowed {
		return ErrMessageTypeNotAllowed
	}
	if !validateEnvelopeForChat(sealed, senderID, chat.Type) {
		return envelopeError(sealed)
	}
	return nil
}

func (s *Service) SendMessage(ctx context.Context, chatID, senderID uuid.UUID, req SendMessageRequest) (Message, error) {
	if err := s.requireParticipant(ctx, chatID, senderID); err != nil {
		return Message{}, err
	}
	if len(req.ClientMsgID) > 64 {
		return Message{}, ErrInvalidClientMsgID
	}
	// A retry of a message that did land, whose answer was lost. Before any
	// limit: the first message of a request, a nudge and a wink are each
	// allowed once, so the copy already stored would refuse its own retry and
	// the sender would see a message that arrived marked as failed.
	if req.ClientMsgID != "" {
		id, err := s.repo.ClientMessage(ctx, chatID, senderID, req.ClientMsgID)
		if err != nil {
			return Message{}, err
		}
		if id != 0 {
			return s.getMessage(ctx, chatID, id)
		}
	}
	msgType := req.MessageType
	if msgType == "" {
		msgType = MsgText
	}
	chat, status, err := s.writable(ctx, chatID, senderID, msgType)
	if err != nil {
		return Message{}, err
	}
	if status == ChatStatusPending {
		// Only 1 message per user allowed until the recipient accepts.
		count, err := s.repo.MessageCount(ctx, chatID, senderID)
		if err != nil {
			return Message{}, err
		}
		if count >= 1 {
			return Message{}, ErrPendingChatLimit
		}
	}
	if !userSendableMessageType(msgType) {
		return Message{}, ErrInvalidMessageType
	}
	allowed, err := s.repo.IsMessageTypeAllowed(ctx, chatID, filteredAs(msgType))
	if err != nil {
		return Message{}, err
	}
	if !allowed {
		return Message{}, ErrMessageTypeNotAllowed
	}
	if err := checkEvent(req, msgType, chat.Type); err != nil {
		return Message{}, err
	}
	if req.SourceChatID != nil {
		allowed, err := s.repo.ForwardingAllowed(ctx, *req.SourceChatID, senderID, req.SourceMessageID)
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrForwardingDisabled
		}
		if err != nil {
			return Message{}, err
		}
		if !allowed {
			return Message{}, ErrForwardingDisabled
		}
	}
	if !validateEnvelopeForChat(req.Content, senderID, chat.Type) {
		return Message{}, envelopeError(req.Content)
	}
	if len(req.MediaIDs) > 0 {
		if s.media == nil {
			return Message{}, ErrInvalidMediaReference
		}
		seen := make(map[uuid.UUID]struct{}, len(req.MediaIDs))
		for _, mediaID := range req.MediaIDs {
			if _, ok := seen[mediaID]; ok {
				continue
			}
			seen[mediaID] = struct{}{}
			allowed, err := s.media.CanRead(ctx, mediaID, senderID)
			if err != nil {
				return Message{}, err
			}
			if !allowed {
				return Message{}, ErrInvalidMediaReference
			}
		}
	}
	if err := s.checkEffectMedia(ctx, msgType, req.MediaIDs); err != nil {
		return Message{}, err
	}
	// One more hop than the client claims, and never fewer than zero. Taking
	// the number at face value would let a client reset a chain that has been
	// round the block ten times back to "written just for you".
	// The field being present is what marks this as a forward; its value is
	// the count the source carried. Gating on "> 0" instead meant a channel
	// post — which carries zero, being first-hand where it stands — could
	// never reach one hop, and a chat message at one hop jumped to two.
	origin := Origin{}
	if req.ForwardCount != nil {
		origin.ForwardCount = *req.ForwardCount + 1
	}
	origin.ChannelID = req.SourceChannelID
	origin.PostID = req.SourcePostID
	origin.ChatID = req.SourceChatID
	origin.MessageID = req.SourceMessageID

	// Last of the checks, so a nudge refused for any other reason does not
	// spend the sender's allowance.
	if msgType == MsgNudge {
		if err := s.allowNudge(ctx, chat, status, senderID); err != nil {
			return Message{}, err
		}
	}
	if msgType == MsgWink {
		if err := s.allowWink(ctx, chat, senderID); err != nil {
			return Message{}, err
		}
	}
	if msgType == MsgImportRequest {
		if err := s.allowImportRequest(ctx, chat, status, senderID); err != nil {
			return Message{}, err
		}
	}
	// From the insert on, everyone has to hear of it, even if the sender's
	// connection drops now and cancels the request. The retry would find a
	// duplicate and announce nothing, so nobody would ever be told. The insert
	// is included: cancelled around its commit, the row could be stored while
	// the request fails.
	ctx = context.WithoutCancel(ctx)
	id, duplicate, err := s.repo.InsertClientMessage(ctx, chatID, senderID, req.ClientMsgID, req.Content, msgType,
		req.ReplyToID, req.ViewLimit, origin, req.MediaIDs, req.Event)
	if err != nil {
		return Message{}, err
	}
	msg, err := s.getMessage(ctx, chatID, id)
	if err != nil {
		return Message{}, err
	}
	var tally *EventTally
	if req.Event != nil {
		tally = s.eventTally(ctx, id, senderID)
		msg.EventRSVP = tally
	}
	if duplicate {
		// A retry of something already stored and announced: hand it back
		// without a second message.new or push.
		return msg, nil
	}
	if renewer, ok := s.media.(MediaRenewer); ok && len(req.MediaIDs) > 0 {
		if err := renewer.Renew(ctx, req.MediaIDs); err != nil {
			log.Warn().Err(err).Int64("message", id).Msg("messages: renew media")
		}
	}
	if tally != nil {
		// Everyone gets the numbers; nobody else gets the sender's answer.
		msg.EventRSVP = &EventTally{Counts: tally.Counts}
	}
	s.broadcast(ctx, chatID, "message.new", msg)
	s.notifyOffline(ctx, chatID, senderID, msg)
	if tally != nil {
		msg.EventRSVP = tally
		s.tellMine(chatID, senderID, id, *tally)
	}
	return msg, nil
}

func (s *Service) ListMessages(ctx context.Context, chatID, userID uuid.UUID, limit int, before int64) ([]Message, error) {
	return s.listMessages(ctx, chatID, userID, limit, before, 0)
}

// ListMessagesAfter is the catch-up read: what came after `after`, oldest
// page first, for a client that was offline.
func (s *Service) ListMessagesAfter(ctx context.Context, chatID, userID uuid.UUID, limit int, after int64) ([]Message, error) {
	return s.listMessages(ctx, chatID, userID, limit, 0, after)
}

func (s *Service) listMessages(ctx context.Context, chatID, userID uuid.UUID, limit int, before, after int64) ([]Message, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return nil, err
	}
	// The other half of the bargain: with read receipts off you do not see
	// anyone else's either. Enforced on the way out rather than by asking
	// the client to hide them, because a setting the client enforces is a
	// setting the client can decline to enforce.
	hideRead := false
	if u, err := s.users.ByID(ctx, userID); err == nil && (!u.ReadReceipts || u.GhostMode) {
		if chat, err := s.repo.ChatForUser(ctx, chatID, userID); err == nil && chat.Type == ChatDirect {
			hideRead = true
		}
	}

	var msgs []Message
	var err error
	if after > 0 {
		msgs, err = s.repo.ListMessagesAfter(ctx, chatID, userID, limit, after, hideRead)
	} else {
		msgs, err = s.repo.ListMessages(ctx, chatID, userID, limit, before, hideRead)
	}
	if err != nil {
		return nil, err
	}
	s.attachPollTallies(ctx, userID, msgs)
	s.attachEventTallies(ctx, userID, msgs)
	if err := s.attachImportAnswers(ctx, userID, msgs); err != nil {
		return nil, err
	}
	return msgs, nil
}

// EditMessage updates content (sender only) and fans out over WS.
func (s *Service) EditMessage(ctx context.Context, chatID, userID uuid.UUID, msgID int64, content string) (Message, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return Message{}, err
	}
	existing, err := s.repo.GetMessage(ctx, chatID, msgID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrMessageNotFound
		}
		return Message{}, err
	}
	if existing.DeletedAt != nil {
		return Message{}, ErrMessageNotFound
	}
	// Nil sender means the account is gone, and nobody inherits the right to
	// edit what it wrote. The comparison failing is the correct answer.
	if existing.SenderID == nil || *existing.SenderID != userID {
		return Message{}, ErrNotSender
	}
	if existing.MessageType == MsgSystem || existing.MessageType == MsgCall {
		return Message{}, ErrInvalidMessageType
	}
	chat, err := s.repo.GetChat(ctx, chatID)
	if err != nil {
		return Message{}, err
	}
	if !validateEnvelopeForChat(content, userID, chat.Type) {
		return Message{}, envelopeError(content)
	}
	if err := s.repo.EditMessage(ctx, chatID, userID, msgID, content); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrMessageNotFound
		}
		return Message{}, err
	}
	ctx = context.WithoutCancel(ctx) // written: everyone has to hear of it
	msg, err := s.getMessage(ctx, chatID, msgID)
	if err != nil {
		return Message{}, err
	}
	s.broadcast(ctx, chatID, "message.edited", msg)
	return msg, nil
}

// DeleteMessage soft-deletes (sender only).
func (s *Service) DeleteMessage(ctx context.Context, chatID, userID uuid.UUID, msgID int64) (Message, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return Message{}, err
	}
	existing, err := s.repo.GetMessage(ctx, chatID, msgID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrMessageNotFound
		}
		return Message{}, err
	}
	if existing.SenderID == nil || *existing.SenderID != userID {
		return Message{}, ErrNotSender
	}
	// Already gone: a retry of a delete whose answer was lost. It is what they
	// asked for, so it is not an error, and saying it again costs nothing.
	if existing.DeletedAt != nil {
		s.broadcast(ctx, chatID, "message.deleted", existing)
		return *existing, nil
	}
	if err := s.repo.SoftDeleteMessage(ctx, chatID, userID, msgID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrMessageNotFound
		}
		return Message{}, err
	}
	ctx = context.WithoutCancel(ctx)
	msg, err := s.repo.GetMessage(ctx, chatID, msgID)
	if err != nil {
		return Message{}, err
	}
	s.broadcast(ctx, chatID, "message.deleted", msg)
	return *msg, nil
}

// HideMessages is "delete for me": the messages go from the caller's copy of
// the chat, on every device they use, and nobody else's. Any member may hide
// any message, their own or not.
func (s *Service) HideMessages(ctx context.Context, chatID, userID uuid.UUID, ids []int64) error {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return err
	}
	hidden, err := s.repo.HideMessages(ctx, chatID, userID, ids)
	if err != nil {
		return err
	}
	if len(hidden) == 0 {
		return ErrMessageNotFound
	}
	if s.hub != nil {
		// Only to the person who did it: who hides what is nobody else's business.
		s.hub.PublishJSON([]uuid.UUID{userID}, "message.hidden", chatID.String(), map[string]any{
			"message_ids": hidden,
		})
	}
	return nil
}

// SetReceipts marks messages delivered/read for the caller and notifies peers.
func (s *Service) SetReceipts(ctx context.Context, chatID, userID uuid.UUID, req ReceiptRequest) error {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return err
	}
	if req.Status != ReceiptDelivered && req.Status != ReceiptRead {
		return ErrInvalidReceipt
	}

	// Read receipts are reciprocal, and only in one-to-one chats — the same
	// bargain other messengers strike. With them off, a "read" is recorded
	// as no more than delivered: you cannot withhold yours and still send
	// them, or the setting would mean nothing.
	//
	// Groups are exempt because a group read receipt is about a room rather
	// than about you, and hiding one person's would make the rest wrong.
	chat, err := s.repo.ChatForUser(ctx, chatID, userID)
	if err != nil {
		return err
	}
	isDirect := chat.Type == ChatDirect
	// What happened, before the receipt is downgraded for show: hiding that
	// you read a message must not keep it from disappearing.
	actuallyRead := req.Status == ReceiptRead
	if req.Status == ReceiptRead {
		if isDirect {
			u, err := s.users.ByID(ctx, userID)
			if err != nil {
				return err
			}
			if !u.ReadReceipts || u.GhostMode {
				req.Status = ReceiptDelivered
			}
		}
	}
	var receiptRecipients []uuid.UUID
	if s.hub != nil {
		if isDirect {
			// Ghost mode is reciprocal for read receipts too: a ghost participant
			// must not receive the live receipt event emitted by another participant.
			receiptRecipients, err = s.repo.NonGhostParticipantIDs(ctx, chatID)
		} else {
			receiptRecipients, err = s.repo.ParticipantIDs(ctx, chatID)
		}
		if err != nil {
			return err
		}
	}
	ids, err := s.repo.MessageIDsInChat(ctx, chatID, req.MessageIDs)
	if err != nil {
		return err
	}
	// From here on it is written step by step, and stopping halfway would
	// leave the sender's ticks and the reader's own count disagreeing.
	ctx = context.WithoutCancel(ctx)
	// Reading is what starts a disappearing message's clock. Done here
	// rather than in the client so it cannot be skipped by not asking.
	// Everyone in the chat is told the deadlines, so both sides count down
	// and drop the message without reopening the chat.
	if actuallyRead && len(ids) > 0 {
		upTo := slices.Max(ids)
		if stamped, err := s.repo.StartExpiryClock(ctx, chatID, userID, upTo); err == nil && len(stamped) > 0 {
			s.broadcast(ctx, chatID, "message.expiry", map[string]any{
				"chat_id":  chatID.String(),
				"messages": stamped,
			})
		}
	}

	var maxID int64
	for _, id := range ids {
		if err := s.repo.UpsertReceipt(ctx, id, userID, req.Status); err != nil {
			return err
		}
		if id > maxID {
			maxID = id
		}
		if len(receiptRecipients) > 0 {
			ev := Receipt{MessageID: id, UserID: userID, Status: req.Status}
			if !isDirect {
				if d, rd, n, err := s.repo.ReceiptCounts(ctx, id); err == nil {
					ev.DeliveredTo, ev.ReadBy, ev.Recipients = d, rd, n
				}
			}
			s.hub.PublishJSON(receiptRecipients, "receipt", chatID.String(), ev)
		}
	}
	// Reading a message reads what came before it. The app names only the
	// last one, and the sender kept grey ticks on all the others for good.
	if actuallyRead && maxID > 0 {
		s.receiptsBefore(ctx, chatID, userID, maxID, req.Status, isDirect, receiptRecipients)
	}
	// The reader's own unread count follows what they actually read. Keyed on
	// the receipt as shown, someone with read receipts off or in ghost mode
	// never moved their cursor, and every chat stayed unread for them forever.
	if actuallyRead && maxID > 0 {
		_ = s.repo.SetLastRead(ctx, chatID, userID, maxID)
	}
	return nil
}

// receiptsBefore records the read for the messages before upTo and announces
// them together. Best effort: the read that was named is already recorded.
func (s *Service) receiptsBefore(ctx context.Context, chatID, userID uuid.UUID, upTo int64, status ReceiptStatus, isDirect bool, to []uuid.UUID) {
	changed, err := s.repo.ReceiptsUpTo(ctx, chatID, userID, upTo, status)
	if err != nil {
		log.Warn().Err(err).Str("chat", chatID.String()).Msg("earlier receipts not recorded")
		return
	}
	if len(changed) == 0 || len(to) == 0 {
		return
	}
	states := map[int64]ReceiptState{}
	if !isDirect {
		if states, err = s.repo.ReceiptStates(ctx, changed); err != nil {
			return
		}
	}
	newest := states[changed[0]]
	ev := Receipt{
		MessageID: changed[0], UserID: userID, Status: status,
		DeliveredTo: newest.DeliveredTo, ReadBy: newest.ReadBy, Recipients: newest.Recipients,
	}
	for _, id := range changed[1:] {
		st := states[id]
		st.MessageID = id
		ev.Earlier = append(ev.Earlier, st)
	}
	s.hub.PublishJSON(to, "receipt", chatID.String(), ev)
}

// MarkRead is a convenience: mark everything up to messageID as read.
func (s *Service) MarkRead(ctx context.Context, chatID, userID uuid.UUID, messageID int64) error {
	return s.SetReceipts(ctx, chatID, userID, ReceiptRequest{
		MessageIDs: []int64{messageID},
		Status:     ReceiptRead,
	})
}

// SetMessageStar saves or removes a participant's own star for a message.
func (s *Service) SetMessageStar(ctx context.Context, chatID, userID uuid.UUID, messageID int64, starred bool) error {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return err
	}
	if err := s.repo.SetMessageStar(ctx, chatID, userID, messageID, starred); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrMessageNotFound
		}
		return err
	}
	if s.hub != nil {
		// Stars are personal; sync them to this user's other sessions without
		// exposing their choices to the rest of the conversation.
		s.hub.PublishJSON([]uuid.UUID{userID}, "message.starred", chatID.String(), map[string]any{
			"message_id": messageID,
			"user_id":    userID,
			"is_starred": starred,
		})
	}
	return nil
}

// Typing broadcasts a composing indicator (ephemeral — not persisted).
//
// `kind` says what they are doing: composing text, or holding the mic. Anything
// unrecognised is treated as typing, which is what an older client sends.
func (s *Service) Typing(ctx context.Context, chatID, userID uuid.UUID, typing bool, kind string) error {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return err
	}
	if kind != "recording" {
		kind = "typing"
	}
	// Ghost mode covers both halves of this signal. Sending nothing is the
	// point of it; receiving nothing is the price, on the same terms read
	// receipts have been on since 0029.
	if u, err := s.users.ByID(ctx, userID); err == nil && u.GhostMode {
		return nil
	}
	ids, err := s.repo.NonGhostParticipantIDs(ctx, chatID)
	if err != nil || len(ids) == 0 {
		return nil
	}
	if s.hub != nil {
		s.hub.PublishJSON(ids, "typing", chatID.String(), map[string]any{
			"user_id": userID,
			"typing":  typing,
			"kind":    kind,
		})
	}
	return nil
}

// React toggles an emoji reaction on a message.
func (s *Service) React(ctx context.Context, chatID, userID uuid.UUID, msgID int64, emoji string, remove bool) ([]Reaction, error) {
	normalized, err := platformreactions.Normalize(emoji)
	if err != nil {
		return nil, err
	}
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return nil, err
	}
	if _, err := s.repo.GetMessage(ctx, chatID, msgID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrMessageNotFound
		}
		return nil, err
	}
	if remove {
		if err := s.repo.RemoveReaction(ctx, msgID, userID, normalized); err != nil {
			return nil, err
		}
	} else {
		if err := s.repo.AddReaction(ctx, msgID, userID, normalized); err != nil {
			return nil, err
		}
	}
	ctx = context.WithoutCancel(ctx)
	list, err := s.repo.ListReactions(ctx, msgID)
	if err != nil {
		return nil, err
	}
	s.broadcast(ctx, chatID, "message.reaction", map[string]any{
		"message_id": msgID,
		"user_id":    userID,
		"emoji":      normalized,
		"removed":    remove,
		"reactions":  list,
	})
	return list, nil
}

// ── Internal helpers ────────────────────────────────────────────────────────

func (s *Service) requireParticipant(ctx context.Context, chatID, userID uuid.UUID) error {
	ok, err := s.repo.IsParticipant(ctx, chatID, userID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrNotParticipant
	}
	return nil
}

func (s *Service) enrichDirectPeer(ctx context.Context, c *Chat, forUser uuid.UUID) {
	if c.Type != ChatDirect {
		return
	}
	peer, err := s.repo.PeerUser(ctx, c.ID, forUser)
	if err != nil {
		return
	}
	c.Title = &peer.DisplayName
	if peer.AvatarURI != "" {
		c.AvatarURL = &peer.AvatarURI
	}
	id := peer.ID
	c.PeerUserID = &id
	uname := peer.Username
	c.PeerUsername = &uname
}

func (s *Service) loadChat(ctx context.Context, chatID uuid.UUID, forUser uuid.UUID) (Chat, error) {
	c, err := s.repo.ChatForUser(ctx, chatID, forUser)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Chat{}, ErrChatNotFound
		}
		return Chat{}, err
	}
	return *c, nil
}

func (s *Service) getMessage(ctx context.Context, chatID uuid.UUID, msgID int64) (Message, error) {
	m, err := s.repo.GetMessage(ctx, chatID, msgID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrMessageNotFound
		}
		return Message{}, err
	}
	return *m, nil
}

func (s *Service) broadcast(ctx context.Context, chatID uuid.UUID, typ string, payload any) {
	if s.hub == nil {
		return
	}
	// What is announced is already stored, so it goes out even if whoever did
	// it has just lost the connection.
	ids, err := s.repo.ParticipantIDs(context.WithoutCancel(ctx), chatID)
	if err != nil || len(ids) == 0 {
		return
	}
	s.hub.PublishJSON(ids, typ, chatID.String(), payload)
}

func (s *Service) notifyOffline(ctx context.Context, chatID, senderID uuid.UUID, msg Message) {
	if s.push == nil {
		return
	}
	ids, err := s.repo.ParticipantIDs(ctx, chatID)
	if err != nil {
		return
	}
	// The body does not come from here.
	//
	// This used to send msg.Content, under a comment claiming the content was
	// already decrypted. It is not: the server decrypts the at-rest layer and
	// never the end-to-end one, so what reached the phone was the `soc1.`
	// envelope, displayed verbatim.
	//
	// It cannot be fixed by decrypting — the server has no key, and the point
	// is that it never does. So an encrypted message is sent as data only, and
	// the device builds the notification once it has decrypted the text.
	encrypted := isEncryptedEnvelope(msg.Content)
	body := msg.Content
	if len(body) > 120 {
		body = body[:117] + "…"
	}
	if body == "" || encrypted {
		body = ""
	}
	title := msg.SenderName
	if title == "" {
		title = "ZwoSocial"
	}
	// By what the chat is, not by how many are in it: a group of two is still a
	// group, and the app's own banner goes by the same rule.
	group, err := s.repo.IsGroup(ctx, chatID)
	if err != nil {
		group = len(ids) > 2
	}
	category := "messages"
	if group {
		category = "groups"
	}
	data := map[string]string{
		"type":       "message.new",
		"chat_id":    chatID.String(),
		"message_id": fmt.Sprintf("%d", msg.ID),
		// Everything the device needs to render the notification itself: the
		// ciphertext to decrypt, and who it is from. A notification saying only
		// "new message" is barely better than showing the envelope.
		// Guarded: SenderID is a pointer now, and calling String() on a nil one
		// compiles and panics. A push for an unattributed message is unlikely —
		// the sender just sent it — but "unlikely" is how a nil dereference gets
		// into a release.
		"sender_id":     uuidStr(msg.SenderID),
		"sender_name":   msg.SenderName,
		"sender_avatar": msg.SenderAvatar,
		// Only a structurally valid envelope is safe to forward to a device.
		// Invalid or historical rows must never become notification plaintext.
		"content": func() string {
			if encrypted {
				return msg.Content
			}
			return ""
		}(),
		"encrypted": boolStr(encrypted),
		// When it was sent, so the device can tell a mention from this push
		// apart from an older read in the chat list (#385).
		"created_at": msg.CreatedAt.UTC().Format(time.RFC3339Nano),
	}
	data = pushfrom.Mark(data, pushfrom.ID(pushfrom.Person, msg.SenderID), pushfrom.ID(pushfrom.Group, &chatID))
	for _, uid := range ids {
		if uid == senderID {
			continue
		}
		// Sent even to someone holding a websocket.
		//
		// Being connected means the app is running, not that this conversation
		// is on screen — someone reading a different thread misses the message
		// that matters. The client decides whether to show it, because only the
		// client knows which chat is open.
		_ = uid
		// Respect a per-user mute on this chat — except that a mention still
		// notifies, as in WhatsApp (#385). The server cannot tell which
		// messages mention whom, since it cannot read them, so a muted
		// recipient gets a silent data-only push marked "muted", and the
		// device shows it only if the decrypted text mentions them. A message
		// that is not end-to-end encrypted has no mention to find.
		if muted, err := s.repo.IsMuted(ctx, chatID, uid); err == nil && muted {
			if !encrypted {
				continue
			}
			silent := make(map[string]string, len(data)+1)
			for k, v := range data {
				silent[k] = v
			}
			silent["muted"] = "1"
			_ = s.push.NotifyUser(ctx, uid, category, "", "", silent)
			continue
		}
		_ = s.push.NotifyUser(ctx, uid, category, title, body, data)
	}
}

// VotePoll records the caller's selections on a poll message.
//
// A separate endpoint rather than an edit of the message: editing is the
// author's alone, so voting on someone else's poll was rejected outright —
// and the body is end-to-end encrypted, so the server could not have merged
// a tally into it even for the author.
func (s *Service) VotePoll(ctx context.Context, chatID, userID uuid.UUID, msgID int64, optionIDs []string) (*PollTally, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return nil, err
	}
	ids, err := s.repo.MessageIDsInChat(ctx, chatID, []int64{msgID})
	if err != nil {
		return nil, err
	}
	if len(ids) == 0 {
		return nil, ErrMessageNotFound
	}
	if err := s.repo.SetPollVotes(ctx, msgID, userID, optionIDs); err != nil {
		return nil, err
	}
	tallies, err := s.repo.PollTallies(ctx, []int64{msgID}, userID)
	if err != nil {
		return nil, err
	}
	t := tallies[msgID]
	if t == nil {
		t = &PollTally{Counts: map[string]int{}, Mine: []string{}}
	}
	// Only the counts: `mine` is what this one voted, and nobody else's to know.
	s.broadcast(ctx, chatID, "poll.voted", map[string]any{
		"message_id": msgID,
		"counts":     t.Counts,
	})
	return t, nil
}

// attachPollTallies fills PollVotes on every poll message in a page.
//
// Without it a reload showed zero votes on every poll: the counts live in
// their own table now, so nothing in the message body carries them.
func (s *Service) attachPollTallies(ctx context.Context, userID uuid.UUID, msgs []Message) {
	var ids []int64
	for i := range msgs {
		if msgs[i].MessageType == MsgPoll {
			ids = append(ids, msgs[i].ID)
		}
	}
	if len(ids) == 0 {
		return
	}
	tallies, err := s.repo.PollTallies(ctx, ids, userID)
	if err != nil {
		return // tallies are cosmetic; never fail a history load over them
	}
	for i := range msgs {
		if t := tallies[msgs[i].ID]; t != nil {
			msgs[i].PollVotes = t
		}
	}
}

// ReportChat files a moderation report.
//
// In a one-to-one chat it also starts a no-contact period (see NoContactPeriod)
// that holds in both directions and survives an unblock; blocking in the same
// call is optional on top of that. A group report stands on its own: a personal
// block or a cooldown belongs to two people, not to a room.
//
// Message copies are accepted only with the reporter's consent, are checked to
// belong to this chat, and take their sender from the database rather than the
// client. The server cannot verify the text against the encrypted original, so
// the copy is the reporter's account of the conversation and is stored that way.
func (s *Service) ReportChat(ctx context.Context, chatID, userID uuid.UUID, in ReportInput) (ReportResult, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return ReportResult{}, err
	}
	if err := validateReport(in); err != nil {
		return ReportResult{}, err
	}
	chat, err := s.repo.GetChat(ctx, chatID)
	if err != nil {
		return ReportResult{}, err
	}
	if chat.IsSelf {
		return ReportResult{}, ErrInvalidReport
	}

	var peer *PeerUser
	if chat.Type == ChatDirect {
		if p, err := s.repo.PeerUser(ctx, chatID, userID); err == nil {
			peer = p
		}
	}

	var evidence []evidenceRow
	if len(in.Evidence) > 0 {
		ids := make([]int64, len(in.Evidence))
		for i, e := range in.Evidence {
			ids[i] = e.MessageID
		}
		known, err := s.repo.evidenceMessages(ctx, chatID, ids)
		if err != nil {
			return ReportResult{}, err
		}
		for _, e := range in.Evidence {
			row, ok := known[e.MessageID]
			if !ok {
				return ReportResult{}, ErrInvalidReport
			}
			row.body = strings.TrimSpace(e.Body)
			evidence = append(evidence, row)
		}
	}

	var reported *uuid.UUID
	if peer != nil {
		reported = &peer.ID
	}
	until, err := s.repo.FileReport(ctx, chatID, userID, reported, in, evidence)
	if err != nil {
		return ReportResult{}, err
	}

	res := ReportResult{NoContactUntil: until, EvidenceCount: len(evidence)}
	if in.Block && peer != nil && s.blocks != nil {
		// A block that fails must not undo a report that was filed: the period
		// already protects the reporter, and the report is what matters.
		if err := s.blocks.Block(ctx, userID, peer.ID); err == nil {
			res.Blocked = true
		}
	}
	if until != nil && peer != nil {
		s.announceNoContact(ctx, chatID, userID, peer.ID, *until)
	}
	return res, nil
}

// announceNoContact tells both people that a no-contact period applies.
//
// The copy is the same for both and names no one: it says what applies and
// until when, not who reported whom or why.
func (s *Service) announceNoContact(ctx context.Context, chatID, reporter, reported uuid.UUID, until time.Time) {
	payload := map[string]any{"type": "chat.no_contact", "chat_id": chatID.String(), "until": until}
	if s.hub != nil {
		s.hub.PublishJSON([]uuid.UUID{reporter, reported}, "chat.no_contact", chatID.String(), payload)
	}
	const body = "A temporary no-contact period applies to one of your conversations."
	data := map[string]string{"type": "chat.no_contact", "chat_id": chatID.String()}
	if s.activity != nil {
		// No actor: the entry does not say who, any more than the push does.
		s.activity.Record(ctx, activityfeed.Item{
			UserID: reported, Kind: activityfeed.ChatNoContact, ChatID: &chatID,
			Push: &activityfeed.Push{Category: "messages", Title: "ZwoSocial", Body: body, Data: data},
		})
		return
	}
	if s.push != nil {
		_ = s.push.NotifyUser(ctx, reported, "messages", "ZwoSocial", body, pushfrom.Mark(data, pushfrom.Everyone))
	}
}

// NoContact returns the end of the no-contact period that applies to this
// one-to-one chat, or nil when there is none.
func (s *Service) NoContact(ctx context.Context, chatID, userID uuid.UUID) (*time.Time, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return nil, err
	}
	chat, err := s.repo.GetChat(ctx, chatID)
	if err != nil {
		return nil, err
	}
	if chat.Type != ChatDirect || chat.IsSelf {
		return nil, nil
	}
	peer, err := s.repo.PeerUser(ctx, chatID, userID)
	if err != nil || peer == nil {
		return nil, nil
	}
	return s.repo.CooldownUntil(ctx, userID, peer.ID)
}

// isEncryptedEnvelope reports whether the content is an E2EE payload the
// server cannot read. Both prefixes: pairwise messages and group ones.
func isEncryptedEnvelope(content string) bool {
	return validateEnvelope(content)
}

// uuidStr renders an optional id, empty when there is nobody to name.
func uuidStr(id *uuid.UUID) string {
	if id == nil {
		return ""
	}
	return id.String()
}

func boolStr(b bool) string {
	if b {
		return "1"
	}
	return "0"
}

// DeleteAsModerator removes someone else's message for everyone (#333): a
// moderation bot's anti-spam, or an admin acting through it. Groups only,
// never a system notice, never an admin's or moderator's message.
func (s *Service) DeleteAsModerator(ctx context.Context, chatID uuid.UUID, msgID int64) error {
	ok, err := s.repo.ModerateDelete(ctx, chatID, msgID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrMessageNotFound
	}
	msg, err := s.repo.GetMessage(ctx, chatID, msgID)
	if err != nil {
		return err
	}
	s.broadcast(ctx, chatID, "message.deleted", msg)
	return nil
}
