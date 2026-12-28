// Package calls hands out join tokens for the self-hosted LiveKit SFU.
//
// The server does exactly one thing here: it decides who may join which room,
// and signs a short-lived token saying so. It never touches audio or video,
// and it never learns the key those streams are encrypted with — that is
// derived on the devices from the chat's existing E2EE session.
//
// A room is a chat. Naming them after the chat id is what makes the
// permission check possible at all: "may this user join room X" reduces to
// "is this user a participant of chat X", which the chat module already
// answers.
package calls

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/livekit/protocol/auth"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

var (
	// ErrCallsDisabled means no SFU is configured. Reported rather than
	// papered over: a token for a room nobody can reach looks like a working
	// call right up until the moment it silently fails to connect.
	ErrCallsDisabled = errors.New("calls_disabled")
	ErrNotAllowed    = errors.New("not_a_participant")
	// ErrNotContacts means a direct contact request has not been accepted yet:
	// you cannot call someone who is not yet a contact.
	ErrNotContacts = errors.New("not_contacts")
)

// TokenTTL is how long a join token stays valid.
//
// Short on purpose. The token is fetched immediately before joining, so it
// never needs to outlive that; a long-lived one is a standing invitation to
// a room, sitting in whatever logs the request passed through.
const TokenTTL = 5 * time.Minute

// Participation is the one question this module asks of the rest of the app.
//
// An interface rather than a repository import: modules here do not reach
// into each other's storage, and "who is in this chat" is already answered
// elsewhere.
type Participation interface {
	IsParticipant(ctx context.Context, chatID, userID uuid.UUID) (bool, error)
	// MemberIDs is everyone the call reaches, so the log can say who was rung
	// and who never answered.
	MemberIDs(ctx context.Context, chatID uuid.UUID) ([]uuid.UUID, error)
}

// Privacy is optional for backwards-compatible service construction. When
// wired, it lets the chat owner/admin policy gate call-token issuance rather
// than relying on the call screen hiding its buttons.
type Privacy interface {
	CanCall(ctx context.Context, chatID, userID uuid.UUID) (bool, error)
}

// Identity resolves the display name shown to the other participants.
type Identity interface {
	DisplayName(ctx context.Context, userID uuid.UUID) (string, error)
}

// BlockList is how a call finds out it should not happen.
//
// The module asked one question — are you a participant — and never looked at
// blocking at all, so someone you had blocked could still make your phone
// ring. Optional: a server wired without it enforces no blocks.
type BlockList interface {
	// EitherWay reports whether either person has blocked the other. Both
	// directions, because a call needs both sides willing and it must not
	// matter who pressed the button.
	EitherWay(ctx context.Context, a, b uuid.UUID) (bool, error)
	// PeerOf is the other side of a one-to-one chat. A group has none, and a
	// group call is deliberately not blocked.
	PeerOf(ctx context.Context, chatID, userID uuid.UUID) (uuid.UUID, error)
}

// Contacts checks contact-level call readiness independently of chat
// membership: in a pending contact request, both sides are in the chat but
// not yet contacts. Optional: a server wired without it enforces no contact
// check.
type Contacts interface {
	// ContactReady reports whether a call may happen in chatID: a pending
	// direct contact request returns false; accepted contacts, groups and
	// channels return true.
	ContactReady(ctx context.Context, chatID uuid.UUID) (bool, error)
}

// Trace writes the row a call leaves in the conversation.
//
// Separate from Ringer because ringing is transient and this is permanent:
// one wakes a phone, the other is what the thread still says tomorrow.
type Trace interface {
	RecordCall(ctx context.Context, chatID, caller uuid.UUID, callID uuid.UUID, mode string)
}

// Ringer is how the other side finds out. Without it a call is silent until
// someone happens to open the app — which is not a call, it is a room that
// exists.
type Ringer interface {
	// Ring reaches everyone in the chat except the caller, live and by push.
	Ring(ctx context.Context, chatID, caller uuid.UUID, callerName, mode string)
	// RingUsers reaches a named few — the people just pulled into a call,
	// who may not be in the chat at all.
	RingUsers(ctx context.Context, chatID, caller uuid.UUID, users []uuid.UUID, callerName, mode string)
	// Stopped tells the phones still ringing that there is nothing left to
	// answer. Without it a caller who gives up leaves the other phone ringing
	// for the full 45 seconds, and answering lands in an empty room.
	Stopped(ctx context.Context, chatID uuid.UUID, users []uuid.UUID)
	// Ended tells the people who declined or left before the end that the call
	// is over. Their conversation still offers to join it.
	Ended(ctx context.Context, chatID uuid.UUID, users []uuid.UUID)
	// Left tells those who go on that somebody hung up, or is taken for gone.
	// The SFU only says that they are not in the room, which is also what a
	// lost connection looks like, and that one is worth waiting for.
	Left(ctx context.Context, chatID, who uuid.UUID, users []uuid.UUID)
	// Declined tells the caller that everyone they rang said no, so their phone
	// does not go on calling for the rest of the 45 seconds.
	Declined(ctx context.Context, chatID, caller uuid.UUID)
	// Missed leaves a notification with the people who were rung by a call that
	// nobody answered. The ring itself leaves nothing behind on the phone.
	Missed(ctx context.Context, chatID uuid.UUID, users []uuid.UUID, caller uuid.UUID, callerName, mode string)
}

type Config struct {
	URL       string
	APIKey    string
	APISecret string
}

func (c Config) enabled() bool {
	return c.URL != "" && c.APIKey != "" && c.APISecret != ""
}

type Service struct {
	cfg      Config
	chats    Participation
	users    Identity
	ring     Ringer
	blocks   BlockList
	contacts Contacts
	// log records what happened. Optional: without it calls still work, they
	// simply leave no trace.
	log     *HistoryRepo
	trace   Trace
	privacy Privacy
	// room and away are for DropGone: see gone.go.
	room RoomControl
	away missing
}

func NewService(cfg Config, chats Participation, users Identity, ring Ringer, log *HistoryRepo, trace Trace) *Service {
	return &Service{cfg: cfg, chats: chats, users: users, ring: ring, log: log, trace: trace}
}

// WithBlocks wires block enforcement. Separate from NewService so existing
// call sites and tests keep working unchanged.
func (s *Service) WithBlocks(b BlockList) *Service {
	s.blocks = b
	return s
}

// WithContacts wires contact readiness (pending contact requests cannot be
// called). Separate from NewService so existing call sites and tests keep
// working unchanged.
func (s *Service) WithContacts(c Contacts) *Service {
	s.contacts = c
	return s
}

func (s *Service) WithPrivacy(p Privacy) *Service {
	s.privacy = p
	return s
}

// ErrBlocked means one of the two has blocked the other.
//
// Reported to the caller as not-found, like every other refusal here: telling
// someone they have been blocked is information the other person did not agree
// to share.
var ErrBlocked = errors.New("blocked")

// blocked reports whether this one-to-one call must not happen.
//
// One-to-one only. A group call is a room with other people in it, and one
// member's decision about another is not a reason to keep them out of it —
// the app shows who in the room they blocked instead.
func (s *Service) blocked(ctx context.Context, chatID, userID uuid.UUID) bool {
	if s.blocks == nil {
		return false
	}
	peer, err := s.blocks.PeerOf(ctx, chatID, userID)
	if err != nil {
		return false // not a one-to-one chat, or no peer to check
	}
	yes, err := s.blocks.EitherWay(ctx, userID, peer)
	return err == nil && yes
}

// blockedByCallPeers reports whether this person must stay out of a
// one-to-one call because they are blocked with, or in a cooldown against,
// anyone already on that call. Group calls stay open: one member's block is
// not a reason to keep someone out of a room.
//
// Fail closed: a lookup error is treated as a block.
func (s *Service) blockedByCallPeers(ctx context.Context, chatID, callID, userID uuid.UUID) bool {
	if s.blocks == nil || s.log == nil {
		return false
	}
	members, err := s.chats.MemberIDs(ctx, chatID)
	if err != nil {
		return true
	}
	if len(members) != 2 {
		return false
	}
	others, err := s.log.Invited(ctx, callID)
	if err != nil {
		return true
	}
	for _, other := range others {
		if other == userID {
			continue
		}
		yes, err := s.blocks.EitherWay(ctx, userID, other)
		if err != nil || yes {
			return true
		}
	}
	return false
}

// Invite pulls people into a running call. On a one-to-one call the invitee
// is checked against every current participant, not only the person inviting.
func (s *Service) Invite(ctx context.Context, chatID, actor uuid.UUID, userIDs []uuid.UUID) ([]uuid.UUID, string, error) {
	if s.log == nil {
		return nil, "", ErrCallsDisabled
	}
	callID, running, _ := s.log.Running(ctx, chatID)
	if !running {
		return nil, "", ErrNotAllowed
	}
	if ok, _ := s.log.MayJoin(ctx, callID, actor); !ok {
		return nil, "", ErrNotAllowed
	}
	for _, invitee := range userIDs {
		if s.blockedByCallPeers(ctx, chatID, callID, invitee) {
			return nil, "", ErrNotAllowed
		}
	}
	added, err := s.log.Invite(ctx, callID, userIDs)
	if err != nil {
		return nil, "", err
	}
	mode := "voice"
	if len(added) > 0 {
		if m, err := s.log.ModeOf(ctx, callID); err == nil && m != "" {
			mode = m
		}
	}
	return added, mode, nil
}

// Grant is what the client needs to join.
type Grant struct {
	// URL of the SFU. Sent per request rather than compiled into the app so
	// moving the SFU does not require shipping a new build.
	URL   string `json:"url"`
	Room  string `json:"room"`
	Token string `json:"token"`
	// Identity is the participant id inside the room. The user's own id, so
	// the client can tell whose track is whose.
	Identity  string    `json:"identity"`
	ExpiresAt time.Time `json:"expires_at"`
	// TellsLeft says that this server announces who hangs up (`call.left`), so
	// that an app that finds itself alone knows it may wait for a connection.
	TellsLeft bool `json:"tells_left"`
}

// TokenFor issues a join token.
//
// Order matters here: the call is created or found first, because the room is
// named after it. Building the token before knowing the call would name a room
// nobody else is in.
func (s *Service) TokenFor(ctx context.Context, chatID, userID uuid.UUID, ring bool, mode string) (Grant, error) {
	if !s.cfg.enabled() {
		return Grant{}, ErrCallsDisabled
	}

	// Two ways in, and they are different questions.
	//
	// Starting a call requires being in the conversation. Joining one requires
	// being on that call's guest list — which is how someone pulled into a
	// one-to-one call can enter a room whose chat they are not part of.
	inChat, err := s.chats.IsParticipant(ctx, chatID, userID)
	if err != nil {
		return Grant{}, err
	}

	var callID uuid.UUID
	var haveCall bool
	if s.log != nil {
		callID, haveCall, _ = s.log.Running(ctx, chatID)
	}

	invited := false
	if haveCall && !inChat {
		invited, _ = s.log.MayJoin(ctx, callID, userID)
	}
	if !inChat && !invited {
		// Reported as not-found rather than forbidden: "you may not join this"
		// also confirms the call exists.
		return Grant{}, ErrNotAllowed
	}
	if s.privacy != nil {
		allowed, err := s.privacy.CanCall(ctx, chatID, userID)
		if err != nil {
			return Grant{}, err
		}
		if !allowed {
			return Grant{}, ErrNotAllowed
		}
	}

	// A pending contact request is not a contact yet: no voice/video calls to
	// someone who has not accepted. Server-side, not just hidden buttons.
	if s.contacts != nil {
		ready, err := s.contacts.ContactReady(ctx, chatID)
		if err != nil {
			return Grant{}, err
		}
		if !ready {
			return Grant{}, ErrNotContacts
		}
	}

	// A blocked one-to-one call does not happen — in either direction, and
	// before anything rings. This module never asked the question, so blocking
	// someone left them able to call you.
	if s.blocked(ctx, chatID, userID) {
		return Grant{}, ErrNotAllowed
	}
	// A guest pulled into a one-to-one call is not in the chat, so PeerOf
	// cannot see them. Check every current participant of that call instead.
	if haveCall && s.blockedByCallPeers(ctx, chatID, callID, userID) {
		return Grant{}, ErrNotAllowed
	}

	name, err := s.users.DisplayName(ctx, userID)
	if err != nil || name == "" {
		name = "…"
	}

	// Create or join the call before naming the room after it.
	if s.log != nil {
		if ring && inChat {
			if haveCall {
				s.closeIfOver(ctx, callID, userID, time.Now())
			}
			members, _ := s.chats.MemberIDs(ctx, chatID)
			id, created, err := s.log.Start(ctx, chatID, userID, mode, members)
			if err == nil {
				callID, haveCall = id, true
				if s.blockedByCallPeers(ctx, chatID, callID, userID) {
					if created {
						_ = s.log.End(ctx, callID)
					}
					return Grant{}, ErrNotAllowed
				}
				if created && s.trace != nil {
					// Only on a genuinely new call. Start joins an existing one
					// when the group is already talking, and a second row would
					// read as a second call.
					s.trace.RecordCall(ctx, chatID, userID, id, mode)
				}
			}
		} else if haveCall {
			_ = s.log.Join(ctx, callID, userID)
		}
	}

	// The room is the call, not the chat.
	//
	// It used to be the chat id, which made the permission check simple and
	// made it impossible to pull anyone into a call without adding them to the
	// conversation. Falling back to the chat id keeps calls working when the
	// log is not configured at all.
	room := chatID.String()
	if haveCall {
		room = callID.String()
		s.away.comes(callID, userID, time.Now())
	}

	at := auth.NewAccessToken(s.cfg.APIKey, s.cfg.APISecret).
		SetIdentity(userID.String()).
		SetName(name).
		SetValidFor(TokenTTL).
		SetVideoGrant(&auth.VideoGrant{
			Room:     room,
			RoomJoin: true,
			// Publishing and subscribing only. No room administration: a
			// participant must not be able to remove others or mint further
			// tokens from inside the call.
			CanPublish:     boolPtr(true),
			CanSubscribe:   boolPtr(true),
			CanPublishData: boolPtr(true),
		})

	token, err := at.ToJWT()
	if err != nil {
		return Grant{}, err
	}

	// Ringing on the first join, not on every token request.
	//
	// Both sides fetch a token — the caller to start, the callee to answer —
	// so ringing unconditionally would make the phone ring in the hand of the
	// person answering it.
	//
	// And only from inside the conversation. A guest pulled into a one-to-one
	// call is not in the chat; ringing on their behalf would ring every member
	// of a conversation they are not part of.
	if ring && inChat && s.ring != nil {
		s.ring.Ring(ctx, chatID, userID, name, mode)
	}

	return Grant{
		URL:       s.cfg.URL,
		Room:      room,
		Token:     token,
		Identity:  userID.String(),
		ExpiresAt: time.Now().Add(TokenTTL),
		TellsLeft: s.ring != nil && s.log != nil,
	}, nil
}

// Hangup ends this user's part in the call, and the call itself if they were
// the last one in it.
//
// The client used to disconnect from the SFU and tell nobody. The server only
// heard about a call starting, never about it finishing, so every call ran
// until the four-hour sweep: the log showed multi-hour durations for calls
// that lasted seconds, offered a "join" button to a room that had been empty
// since the night before, and a second call in the same chat was silently
// folded into the first.
func (s *Service) Hangup(ctx context.Context, chatID, userID uuid.UUID) error {
	if s.log == nil {
		return nil
	}
	callID, running, err := s.log.Running(ctx, chatID)
	if err != nil || !running {
		return err
	}

	// Being on the call's guest list is the permission, not chat membership —
	// a guest pulled into a one-to-one call must be able to hang up too.
	if ok, _ := s.log.MayJoin(ctx, callID, userID); !ok {
		return ErrNotAllowed
	}
	return s.leave(ctx, chatID, callID, userID)
}

// leave takes somebody out of a call, and tells whoever has to know: those who
// go on, or, when they were the last one, those whose phone still rings.
func (s *Service) leave(ctx context.Context, chatID, callID, userID uuid.UUID) error {
	// Read before leaving: once the call ends there is nobody left ringing to
	// find, and these are the phones that need telling.
	ringing, _ := s.log.Ringing(ctx, callID)

	ended, err := s.log.Leave(ctx, callID, userID)
	if err != nil {
		return err
	}
	if s.ring == nil {
		return nil
	}
	if !ended {
		// Empty when the call was over already: the app reports it twice now and then.
		if on, err := s.log.Present(ctx, callID); err == nil && len(on) > 0 {
			s.ring.Left(ctx, chatID, userID, on)
		}
		return nil
	}
	if invited, err := s.log.Invited(ctx, callID); err == nil {
		gone := slices.DeleteFunc(invited, func(id uuid.UUID) bool {
			return id == userID || slices.Contains(ringing, id)
		})
		if len(gone) > 0 {
			s.ring.Ended(ctx, chatID, gone)
		}
	}
	if len(ringing) > 0 {
		s.ring.Stopped(ctx, chatID, ringing)
		// Only for a call nobody took. In a group that talked for an hour, the
		// one who did not join has it in the log; "missed call" an hour later
		// would be about something else.
		if caller, mode, unanswered, err := s.log.Unanswered(ctx, callID); err == nil && unanswered {
			name, err := s.users.DisplayName(ctx, caller)
			if err != nil || name == "" {
				name = "…"
			}
			s.ring.Missed(ctx, chatID, ringing, caller, name, mode)
		}
	}
	return nil
}

// Decline is someone saying no to a call that is ringing. When nobody else is
// still being rung and the caller is alone in the call, the caller is told.
// Reports false when there is no running call this person was invited to.
func (s *Service) Decline(ctx context.Context, chatID, userID uuid.UUID) (bool, error) {
	if s.log == nil {
		return false, nil
	}
	callID, running, err := s.log.Running(ctx, chatID)
	if err != nil || !running {
		return false, err
	}
	// The call's guest list, not the chat's. Someone pulled into a one-to-one
	// call is not in that conversation, and could not say no to a call their
	// phone was ringing for.
	if ok, _ := s.log.MayJoin(ctx, callID, userID); !ok {
		return false, nil
	}
	if err := s.log.Decline(ctx, callID, userID); err != nil {
		return true, err
	}
	if s.ring == nil {
		return true, nil
	}
	ringing, err := s.log.Ringing(ctx, callID)
	if err != nil || len(ringing) > 0 {
		return true, err
	}
	present, err := s.log.Present(ctx, callID)
	if err != nil {
		return true, err
	}
	if len(present) == 1 && present[0] != userID {
		s.ring.Declined(ctx, chatID, present[0])
	}
	return true, nil
}

func boolPtr(b bool) *bool { return &b }

// ── controller ──────────────────────────────────────────────────────────────

type Controller struct{ svc *Service }

func NewController(svc *Service) *Controller { return &Controller{svc: svc} }

// PostToken — POST /chats/:id/call/token
func (c *Controller) PostToken(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	// The caller asks to ring; the person answering does not.
	ring := ctx.Query("ring") == "1"
	mode := ctx.Query("mode")
	if mode != "video" {
		mode = "voice"
	}
	grant, err := c.svc.TokenFor(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), ring, mode)
	switch {
	case errors.Is(err, ErrCallsDisabled):
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": ErrCallsDisabled.Error()})
		return
	case errors.Is(err, ErrNotAllowed):
		// Reported as not-found, not forbidden: "you may not join this" also
		// confirms the room exists.
		ctx.JSON(http.StatusNotFound, gin.H{"error": "chat_not_found"})
		return
	case errors.Is(err, ErrNotContacts):
		ctx.JSON(http.StatusForbidden, gin.H{"error": ErrNotContacts.Error()})
		return
	case err != nil:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
		return
	}
	ctx.JSON(http.StatusOK, grant)
}

// GetHistory — GET /calls
func (c *Controller) GetHistory(ctx *gin.Context) {
	if c.svc.log == nil {
		ctx.JSON(http.StatusOK, []Entry{})
		return
	}
	list, err := c.svc.log.History(ctx.Request.Context(), middleware.UserIDFrom(ctx), 50)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
		return
	}
	ctx.JSON(http.StatusOK, list)
}

// PostDecline — POST /chats/:id/call/decline
//
// Saying no explicitly, which reads differently in the log from never
// answering at all.
func (c *Controller) PostDecline(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	userID := middleware.UserIDFrom(ctx)
	found, err := c.svc.Decline(ctx.Request.Context(), chatID, userID)
	if err != nil {
		log.Warn().Err(err).Msg("call decline failed")
	}
	if found {
		ctx.Status(http.StatusNoContent)
		return
	}
	if ok, err := c.svc.chats.IsParticipant(ctx.Request.Context(), chatID, userID); err != nil || !ok {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "chat_not_found"})
		return
	}
	ctx.Status(http.StatusNoContent)
}

type InviteRequest struct {
	UserIDs []uuid.UUID `json:"user_ids" binding:"required,min=1,max=16"`
}

// PostInvite — POST /chats/:id/call/invite
//
// Pulls people into a call already running, without touching the conversation.
// The chat keeps exactly the participants it had; only the call's guest list
// grows.
func (c *Controller) PostInvite(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	var req InviteRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "detail": err.Error()})
		return
	}
	userID := middleware.UserIDFrom(ctx)

	// Only someone already in the call may widen it. Otherwise an outsider who
	// learned a chat id could add themselves. Blocks and cooldowns against
	// every current participant of a one-to-one call are enforced in Invite.
	added, mode, err := c.svc.Invite(ctx.Request.Context(), chatID, userID, req.UserIDs)
	switch {
	case errors.Is(err, ErrCallsDisabled):
		ctx.JSON(http.StatusServiceUnavailable, gin.H{"error": ErrCallsDisabled.Error()})
		return
	case errors.Is(err, ErrNotAllowed):
		ctx.JSON(http.StatusNotFound, gin.H{"error": "no_call_running"})
		return
	case err != nil:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
		return
	}

	// Ring only the people who were actually added — someone already in the
	// call must not have their phone ring again.
	if len(added) > 0 && c.svc.ring != nil {
		name, _ := c.svc.users.DisplayName(ctx.Request.Context(), userID)
		c.svc.ring.RingUsers(ctx.Request.Context(), chatID, userID, added, name, mode)
	}

	ctx.JSON(http.StatusOK, gin.H{"invited": len(added)})
}

// PostHangup — POST /chats/:id/call/hangup
//
// The end of a call, reported by the person leaving it. Idempotent: hanging up
// twice, or on a call that already ended, is not an error — the client sends
// this on its way out and cannot wait around to find out how it went.
func (c *Controller) PostHangup(ctx *gin.Context) {
	chatID, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	switch err := c.svc.Hangup(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx)); {
	case errors.Is(err, ErrNotAllowed):
		ctx.JSON(http.StatusNotFound, gin.H{"error": "chat_not_found"})
		return
	case err != nil:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
		return
	}
	ctx.Status(http.StatusNoContent)
}

// Register mounts the call routes on a JWT-protected group.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.POST("/chats/:id/call/token", c.PostToken)
	rg.POST("/chats/:id/call/hangup", c.PostHangup)
	rg.POST("/chats/:id/call/decline", c.PostDecline)
	rg.POST("/chats/:id/call/invite", c.PostInvite)
	rg.GET("/calls", c.GetHistory)
}
