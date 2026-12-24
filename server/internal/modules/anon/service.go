package anon

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

var (
	ErrNotFound     = errors.New("conversation_not_found")
	ErrNotAdmin     = errors.New("not_admin")
	ErrInvalidTTL   = errors.New("invalid_ttl")
	ErrInvalidTitle = errors.New("invalid_title")
	ErrEmpty        = errors.New("empty_message")
	ErrTooLong      = errors.New("body_too_long")
	ErrInvalidMedia = errors.New("invalid_media")
	ErrRateLimited  = errors.New("rate_limited")
	ErrBanned       = errors.New("banned")
	ErrSelf         = errors.New("cannot_message_self")
	ErrNotDM        = errors.New("not_a_direct_conversation")
	ErrNotGroup     = errors.New("not_a_group")
	ErrNotInvited   = errors.New("not_invited")
	ErrInvalidUser  = errors.New("invalid_user")
	ErrCannotRemove = errors.New("cannot_remove_participant")
)

const (
	// Messages one seat may send per window. An anonymous channel is a known
	// harassment vector; the cap is the cheapest part of not building one.
	msgMaxPerWindow = 30
	msgWindow       = time.Minute
	// Direct conversations one person may start per window.
	dmMaxPerWindow = 10
	dmWindow       = time.Hour
	maxInvites     = 50
	pageSize       = 200
)

// Media is the narrow view of the media module this package needs.
type Media interface {
	// OwnedKind returns the kind of a live object owned by owner.
	OwnedKind(ctx context.Context, id, owner uuid.UUID) (string, error)
	ExpireAt(ctx context.Context, id uuid.UUID, at time.Time) error
	// Open returns the bytes with no access check: this package decides.
	Open(ctx context.Context, id uuid.UUID) (mimeType string, modTime time.Time, f *os.File, err error)
}

type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
	Online(userID uuid.UUID) bool
}

type Notifier interface {
	NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
}

// DirectChatOpener finds or creates the one-to-one chat between two people.
type DirectChatOpener interface {
	OpenDirectChat(ctx context.Context, a, b uuid.UUID) (uuid.UUID, error)
}

type Service struct {
	repo  *Repository
	media Media
	bus   Broadcaster
	push  Notifier
	// The activity tab, where an invitation stays. Optional.
	activity activityfeed.Recorder
	chats    DirectChatOpener
}

func NewService(repo *Repository, media Media, chats DirectChatOpener) *Service {
	return &Service{repo: repo, media: media, chats: chats}
}

func (s *Service) WithBroadcaster(b Broadcaster) *Service { s.bus = b; return s }
func (s *Service) WithNotifier(n Notifier) *Service       { s.push = n; return s }

// WithActivity keeps invitations in the activity tab, which sends their push.
func (s *Service) WithActivity(a activityfeed.Recorder) *Service { s.activity = a; return s }

// ttlSeconds validates a requested expiry; zero means the default.
func ttlSeconds(n int) (int, error) {
	if n == 0 {
		return int(DefaultTTL.Seconds()), nil
	}
	if n < int(MinTTL.Seconds()) || n > int(MaxTTL.Seconds()) {
		return 0, ErrInvalidTTL
	}
	return n, nil
}

func cleanTitle(t string) (string, error) {
	t = strings.TrimSpace(t)
	if utf8.RuneCountInString(t) < 1 || utf8.RuneCountInString(t) > maxTitleLen {
		return "", ErrInvalidTitle
	}
	return t, nil
}

func newToken() (string, error) {
	b := make([]byte, 18)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func notFound(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

// ── creating and joining ────────────────────────────────────────────────────

func (s *Service) CreateGroup(ctx context.Context, userID uuid.UUID, req CreateGroupRequest) (Conversation, error) {
	title, err := cleanTitle(req.Title)
	if err != nil {
		return Conversation{}, err
	}
	ttl, err := ttlSeconds(req.TTLSeconds)
	if err != nil {
		return Conversation{}, err
	}
	token, err := newToken()
	if err != nil {
		return Conversation{}, err
	}
	id, err := s.repo.createGroup(ctx, userID, title, ttl, token, req.Anonymous)
	if err != nil {
		return Conversation{}, fmt.Errorf("create anon group: %w", err)
	}
	return s.Get(ctx, id, userID)
}

// StartDM opens a direct conversation, or returns the one the caller already
// started with this person.
//
// Whether the other person has blocked the caller is never answered: the
// conversation is created either way, and on their side it is blocked from
// the start, so nothing arrives.
func (s *Service) StartDM(ctx context.Context, userID uuid.UUID, req StartDMRequest) (Conversation, error) {
	if req.UserID == userID {
		return Conversation{}, ErrSelf
	}
	if ok, err := s.repo.userExists(ctx, req.UserID); err != nil {
		return Conversation{}, err
	} else if !ok {
		return Conversation{}, ErrInvalidUser
	}
	if id, ok, err := s.repo.findDM(ctx, userID, req.UserID); err != nil {
		return Conversation{}, err
	} else if ok {
		return s.Get(ctx, id, userID)
	}
	ttl, err := ttlSeconds(req.TTLSeconds)
	if err != nil {
		return Conversation{}, err
	}
	n, err := s.repo.dmsStartedSince(ctx, userID, time.Now().Add(-dmWindow))
	if err != nil {
		return Conversation{}, err
	}
	if n >= dmMaxPerWindow {
		return Conversation{}, ErrRateLimited
	}
	silenced, err := s.repo.eitherBlocked(ctx, userID, req.UserID)
	if err != nil {
		return Conversation{}, err
	}
	id, err := s.repo.createDM(ctx, userID, req.UserID, ttl, req.Anonymous, silenced)
	if err != nil {
		return Conversation{}, fmt.Errorf("start anon dm: %w", err)
	}
	return s.Get(ctx, id, userID)
}

// Join enters a group through its invite link.
func (s *Service) Join(ctx context.Context, userID uuid.UUID, token string, anonymous bool) (Conversation, error) {
	c, err := s.repo.conversationByToken(ctx, strings.TrimSpace(token))
	if err != nil {
		return Conversation{}, notFound(err)
	}
	seat, err := s.repo.currentSeat(ctx, c.ID, userID)
	switch {
	case err == nil && seat.Status == StatusActive:
		return s.Get(ctx, c.ID, userID)
	case err == nil && seat.Status == StatusInvited:
		// Already invited: the link is just another way to accept.
		return s.Accept(ctx, c.ID, userID, anonymous)
	case !errors.Is(err, pgx.ErrNoRows):
		return Conversation{}, err
	}
	if banned, err := s.repo.isBanned(ctx, c.ID, userID); err != nil {
		return Conversation{}, err
	} else if banned {
		return Conversation{}, ErrBanned
	}
	if err := s.repo.join(ctx, c.ID, userID, anonymous); err != nil {
		return Conversation{}, fmt.Errorf("join anon group: %w", err)
	}
	s.announceRoster(ctx, c.ID)
	return s.Get(ctx, c.ID, userID)
}

// Invite asks contacts into a group. Each chooses name or alias on accepting.
func (s *Service) Invite(ctx context.Context, convID, userID uuid.UUID, userIDs []uuid.UUID) error {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return err
	}
	if c.Kind != KindGroup {
		return ErrNotGroup
	}
	if me.Role != RoleAdmin {
		return ErrNotAdmin
	}
	if len(userIDs) > maxInvites {
		userIDs = userIDs[:maxInvites]
	}
	// Anyone with a block either way is dropped without saying so.
	var allowed []uuid.UUID
	for _, id := range userIDs {
		if id == userID {
			continue
		}
		blocked, err := s.repo.eitherBlocked(ctx, userID, id)
		if err != nil {
			return err
		}
		if !blocked {
			allowed = append(allowed, id)
		}
	}
	if len(allowed) == 0 {
		return nil
	}
	invited, err := s.repo.invite(ctx, convID, allowed)
	if err != nil {
		return fmt.Errorf("invite to anon group: %w", err)
	}
	for _, id := range invited {
		s.publish([]uuid.UUID{id}, "anon.invited", convID, obj{"conversation_id": convID})
		s.notify(ctx, id, c.Title, "invite", convID)
	}
	return nil
}

// Accept takes up an invitation, as name or alias.
func (s *Service) Accept(ctx context.Context, convID, userID uuid.UUID, anonymous bool) (Conversation, error) {
	seat, err := s.repo.currentSeat(ctx, convID, userID)
	if err != nil {
		return Conversation{}, notFound(err)
	}
	if seat.Status != StatusInvited {
		return Conversation{}, ErrNotInvited
	}
	if err := s.repo.accept(ctx, convID, seat.ID, anonymous); err != nil {
		return Conversation{}, fmt.Errorf("accept anon invite: %w", err)
	}
	s.announceRoster(ctx, convID)
	return s.Get(ctx, convID, userID)
}

// Decline drops an invitation.
func (s *Service) Decline(ctx context.Context, convID, userID uuid.UUID) error {
	seat, err := s.repo.currentSeat(ctx, convID, userID)
	if err != nil {
		return notFound(err)
	}
	if seat.Status != StatusInvited {
		return ErrNotInvited
	}
	return s.repo.setStatus(ctx, seat.ID, StatusLeft)
}

// ── reading ─────────────────────────────────────────────────────────────────

// seat loads a conversation and the caller's active seat in it. A caller
// with no seat gets not-found, never forbidden: forbidden would confirm the
// conversation exists.
func (s *Service) seat(ctx context.Context, convID, userID uuid.UUID) (conversationRow, participantRow, error) {
	c, err := s.repo.conversation(ctx, convID)
	if err != nil {
		return conversationRow{}, participantRow{}, notFound(err)
	}
	me, err := s.repo.currentSeat(ctx, convID, userID)
	if err != nil {
		return conversationRow{}, participantRow{}, notFound(err)
	}
	if me.Status != StatusActive {
		return conversationRow{}, participantRow{}, ErrNotFound
	}
	return c, me, nil
}

// Get returns one conversation as the caller sees it, invitations included.
func (s *Service) Get(ctx context.Context, convID, userID uuid.UUID) (Conversation, error) {
	c, err := s.repo.conversation(ctx, convID)
	if err != nil {
		return Conversation{}, notFound(err)
	}
	me, err := s.repo.currentSeat(ctx, convID, userID)
	if err != nil {
		return Conversation{}, notFound(err)
	}
	return s.view(ctx, c, me, true)
}

func (s *Service) view(ctx context.Context, c conversationRow, me participantRow, withRoster bool) (Conversation, error) {
	out := Conversation{
		ID:            c.ID,
		Kind:          c.Kind,
		Title:         c.Title,
		TTLSeconds:    c.TTLSeconds,
		ChatID:        c.ChatID,
		Me:            participantView(me, me.UserID),
		LastMessageAt: c.LastMessageAt,
		CreatedAt:     c.CreatedAt,
	}
	// An invitation shows what it is an invitation to, and nothing of who is
	// inside until it is accepted.
	if me.Status != StatusActive {
		return out, nil
	}
	if c.Kind == KindGroup && me.Role == RoleAdmin && c.InviteToken != nil {
		out.InviteToken = *c.InviteToken
	}
	if withRoster {
		seats, err := s.repo.activeSeats(ctx, c.ID)
		if err != nil {
			return Conversation{}, err
		}
		out.Participants = make([]Participant, 0, len(seats))
		for _, p := range seats {
			out.Participants = append(out.Participants, participantView(p, me.UserID))
		}
	}
	sum, err := s.repo.summary(ctx, me, c.ID)
	if err != nil {
		return Conversation{}, err
	}
	out.Unread = sum.unread
	out.Preview = previewText(sum)
	return out, nil
}

func previewText(s summary) string {
	if s.preview != "" {
		line, _, _ := strings.Cut(s.preview, "\n")
		if utf8.RuneCountInString(line) > 80 {
			line = string([]rune(line)[:80])
		}
		return line
	}
	if s.media != "" {
		return "[" + s.media + "]"
	}
	return ""
}

// List returns the caller's conversations and invitations. Direct ones carry
// their two participants, so the row can say who it is with.
func (s *Service) List(ctx context.Context, userID uuid.UUID) ([]Conversation, error) {
	ids, err := s.repo.seatsOf(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]Conversation, 0, len(ids))
	for _, id := range ids {
		c, err := s.repo.conversation(ctx, id)
		if err != nil {
			return nil, err
		}
		me, err := s.repo.currentSeat(ctx, id, userID)
		if err != nil {
			return nil, err
		}
		v, err := s.view(ctx, c, me, c.Kind == KindDM)
		if err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, nil
}

// Messages returns what the caller may see, oldest first, after a cursor.
func (s *Service) Messages(ctx context.Context, convID, userID uuid.UUID, afterID int64) ([]Message, error) {
	_, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return nil, err
	}
	return s.repo.messages(ctx, me, convID, afterID, pageSize)
}

func (s *Service) MarkRead(ctx context.Context, convID, userID uuid.UUID, messageID int64) error {
	_, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return err
	}
	return s.repo.markRead(ctx, me.ID, messageID)
}

// OpenMedia streams an attachment to a participant who may see the message.
func (s *Service) OpenMedia(ctx context.Context, messageID int64, userID uuid.UUID) (string, time.Time, *os.File, error) {
	convID, err := s.repo.messageConversation(ctx, messageID)
	if err != nil {
		return "", time.Time{}, nil, notFound(err)
	}
	_, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return "", time.Time{}, nil, err
	}
	mediaID, err := s.repo.messageMedia(ctx, me, convID, messageID)
	if err != nil {
		return "", time.Time{}, nil, notFound(err)
	}
	return s.media.Open(ctx, mediaID)
}

// ── writing ─────────────────────────────────────────────────────────────────

// Send posts a message. Its deadline is fixed now, from the conversation's
// current expiry, by the server's clock: a device setting its own clock back
// does not keep anything.
func (s *Service) Send(ctx context.Context, convID, userID uuid.UUID, req SendRequest) (Message, error) {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return Message{}, err
	}
	body := strings.TrimSpace(req.Body)
	if body == "" && req.MediaID == nil {
		return Message{}, ErrEmpty
	}
	if utf8.RuneCountInString(body) > maxBodyLen {
		return Message{}, ErrTooLong
	}
	n, err := s.repo.countSince(ctx, me.ID, time.Now().Add(-msgWindow))
	if err != nil {
		return Message{}, err
	}
	if n >= msgMaxPerWindow {
		return Message{}, ErrRateLimited
	}
	expires := time.Now().Add(time.Duration(c.TTLSeconds) * time.Second)
	if req.MediaID != nil {
		kind, err := s.media.OwnedKind(ctx, *req.MediaID, userID)
		if err != nil || (kind != "image" && kind != "video" && kind != "audio") {
			return Message{}, ErrInvalidMedia
		}
		// The file goes when the message does.
		if err := s.media.ExpireAt(ctx, *req.MediaID, expires); err != nil {
			return Message{}, err
		}
	}
	id, _, err := s.repo.insertMessage(ctx, convID, me.ID, body, req.MediaID, expires)
	if err != nil {
		return Message{}, fmt.Errorf("send anon message: %w", err)
	}
	msgs, err := s.repo.messages(ctx, me, convID, id-1, 1)
	if err != nil || len(msgs) == 0 {
		return Message{}, fmt.Errorf("load sent anon message: %w", err)
	}
	msg := msgs[0]
	s.deliver(ctx, c, me, msg)
	return msg, nil
}

// deliver sends a new message to everyone else who should get it. Someone
// who blocked the conversation is left out: the sender is not told.
func (s *Service) deliver(ctx context.Context, c conversationRow, from participantRow, msg Message) {
	seats, err := s.repo.activeSeats(ctx, c.ID)
	if err != nil {
		log.Warn().Err(err).Msg("anon: load recipients")
		return
	}
	var to []uuid.UUID
	for _, p := range seats {
		if p.ID == from.ID || p.BlockedAt != nil {
			continue
		}
		to = append(to, p.UserID)
	}
	s.publish(append(to, from.UserID), "anon.message", c.ID, msg)
	for _, uid := range to {
		if s.bus != nil && s.bus.Online(uid) {
			continue
		}
		s.notify(ctx, uid, c.Title, "message", c.ID)
	}
}

// notify sends a push that says nothing about who: no name, no alias, no
// text. It goes through Google and Apple, and a lock screen is not private.
func (s *Service) notify(ctx context.Context, userID uuid.UUID, groupTitle, what string, convID uuid.UUID) {
	if s.push == nil {
		return
	}
	title := "Anonymous"
	if groupTitle != "" {
		title = groupTitle
	}
	body := "New anonymous message"
	if what == "invite" {
		body = "You were invited to an anonymous group"
	}
	data := map[string]string{
		"type":            "anon." + what,
		"conversation_id": convID.String(),
	}
	// The entry says as little as the push: the group, never who invited.
	if what == "invite" && s.activity != nil {
		s.activity.Record(ctx, activityfeed.Item{
			UserID: userID, Kind: activityfeed.AnonInvite, ConversationID: &convID, Preview: groupTitle,
			Push: &activityfeed.Push{Category: "messages", Title: title, Body: body, Data: data},
		})
		return
	}
	if err := s.push.NotifyUser(ctx, userID, "messages", title, body, data); err != nil {
		log.Warn().Err(err).Msg("anon: push")
	}
}

type obj = map[string]any

func (s *Service) publish(userIDs []uuid.UUID, typ string, convID uuid.UUID, payload any) {
	if s.bus == nil || len(userIDs) == 0 {
		return
	}
	s.bus.PublishJSON(userIDs, typ, convID.String(), payload)
}

// announceRoster tells everyone in the conversation to reload who is there.
// It carries no names: the reload goes through participantView.
func (s *Service) announceRoster(ctx context.Context, convID uuid.UUID) {
	seats, err := s.repo.activeSeats(ctx, convID)
	if err != nil {
		return
	}
	ids := make([]uuid.UUID, 0, len(seats))
	for _, p := range seats {
		ids = append(ids, p.UserID)
	}
	s.publish(ids, "anon.roster", convID, obj{"conversation_id": convID})
}

// ── managing ────────────────────────────────────────────────────────────────

// Update changes a group's title (admins) or the expiry of new messages
// (admins in a group, either side in a DM).
func (s *Service) Update(ctx context.Context, convID, userID uuid.UUID, req UpdateRequest) (Conversation, error) {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return Conversation{}, err
	}
	if c.Kind == KindGroup && me.Role != RoleAdmin {
		return Conversation{}, ErrNotAdmin
	}
	var title *string
	if req.Title != nil {
		if c.Kind != KindGroup {
			return Conversation{}, ErrNotGroup
		}
		t, err := cleanTitle(*req.Title)
		if err != nil {
			return Conversation{}, err
		}
		title = &t
	}
	var ttl *int
	if req.TTLSeconds != nil {
		n, err := ttlSeconds(*req.TTLSeconds)
		if err != nil {
			return Conversation{}, err
		}
		ttl = &n
	}
	if err := s.repo.update(ctx, convID, title, ttl); err != nil {
		return Conversation{}, err
	}
	s.announceRoster(ctx, convID)
	return s.Get(ctx, convID, userID)
}

// RotateInvite replaces the group link; the old one stops working.
func (s *Service) RotateInvite(ctx context.Context, convID, userID uuid.UUID) (Conversation, error) {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return Conversation{}, err
	}
	if c.Kind != KindGroup {
		return Conversation{}, ErrNotGroup
	}
	if me.Role != RoleAdmin {
		return Conversation{}, ErrNotAdmin
	}
	token, err := newToken()
	if err != nil {
		return Conversation{}, err
	}
	if err := s.repo.setInviteToken(ctx, convID, token); err != nil {
		return Conversation{}, err
	}
	return s.Get(ctx, convID, userID)
}

func (s *Service) Leave(ctx context.Context, convID, userID uuid.UUID) error {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return err
	}
	if err := s.repo.setStatus(ctx, me.ID, StatusLeft); err != nil {
		return err
	}
	if c.Kind == KindGroup {
		if err := s.repo.ensureAdmin(ctx, convID); err != nil {
			return err
		}
	}
	s.announceRoster(ctx, convID)
	return nil
}

// Remove takes a participant out of a group, by participant id: an admin can
// moderate an alias without ever learning who it is. Ban also stops them
// coming back through the link.
func (s *Service) Remove(ctx context.Context, convID, userID, participantID uuid.UUID, ban bool) error {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return err
	}
	if c.Kind != KindGroup {
		return ErrNotGroup
	}
	if me.Role != RoleAdmin {
		return ErrNotAdmin
	}
	target, err := s.repo.seatByID(ctx, convID, participantID)
	if err != nil {
		return notFound(err)
	}
	if target.ID == me.ID || target.Role == RoleAdmin || target.Status != StatusActive {
		return ErrCannotRemove
	}
	status := StatusRemoved
	if ban {
		status = StatusBanned
	}
	if err := s.repo.setStatus(ctx, target.ID, status); err != nil {
		return err
	}
	s.publish([]uuid.UUID{target.UserID}, "anon.removed", convID, obj{"conversation_id": convID})
	s.announceRoster(ctx, convID)
	return nil
}

// Reveal makes the caller known, for good. In a DM, once both sides have
// revealed, it becomes a normal chat and its id is returned.
func (s *Service) Reveal(ctx context.Context, convID, userID uuid.UUID) (*uuid.UUID, error) {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return nil, err
	}
	if !me.Revealed {
		if err := s.repo.reveal(ctx, me.ID); err != nil {
			return nil, err
		}
	}
	s.announceRoster(ctx, convID)
	if c.Kind != KindDM {
		return nil, nil
	}
	if c.ChatID != nil {
		return c.ChatID, nil
	}
	seats, err := s.repo.activeSeats(ctx, convID)
	if err != nil {
		return nil, err
	}
	if len(seats) != 2 {
		return nil, nil
	}
	for _, p := range seats {
		// A blocked side has not agreed to anything; nor can it, unseen.
		if p.ID != me.ID && (!p.Revealed || p.BlockedAt != nil) {
			return nil, nil
		}
	}
	if s.chats == nil {
		return nil, nil
	}
	chatID, err := s.chats.OpenDirectChat(ctx, seats[0].UserID, seats[1].UserID)
	if err != nil {
		return nil, fmt.Errorf("graduate anon dm: %w", err)
	}
	if err := s.repo.setGraduated(ctx, convID, chatID); err != nil {
		return nil, err
	}
	s.publish([]uuid.UUID{seats[0].UserID, seats[1].UserID}, "anon.graduated", convID,
		obj{"conversation_id": convID, "chat_id": chatID})
	return &chatID, nil
}

// Block silences a direct conversation on the caller's side. Nothing tells
// the other person: their messages just stop arriving.
func (s *Service) Block(ctx context.Context, convID, userID uuid.UUID) error {
	c, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return err
	}
	if c.Kind != KindDM {
		return ErrNotDM
	}
	return s.repo.block(ctx, me.ID)
}

// Report files a report for moderation, with a copy of the messages named
// and who really sent them: the originals expire within a day.
func (s *Service) Report(ctx context.Context, convID, userID uuid.UUID, req ReportRequest) error {
	_, me, err := s.seat(ctx, convID, userID)
	if err != nil {
		return err
	}
	var reported *uuid.UUID
	if req.ParticipantID != nil {
		p, err := s.repo.seatByID(ctx, convID, *req.ParticipantID)
		if err != nil {
			return notFound(err)
		}
		reported = &p.UserID
	}
	ids := req.MessageIDs
	if len(ids) > 50 {
		ids = ids[:50]
	}
	reason := strings.TrimSpace(req.Reason)
	if utf8.RuneCountInString(reason) > 500 {
		reason = string([]rune(reason)[:500])
	}
	return s.repo.insertReport(ctx, me, convID, userID, reported, reason, ids)
}

// PurgeExpired deletes messages past their deadline.
func (s *Service) PurgeExpired(ctx context.Context) (int64, error) {
	return s.repo.deleteExpired(ctx)
}
