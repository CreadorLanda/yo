package messages

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Someone who brings a conversation from another app into a chat first asks
// the other side whether it is theirs (#771). The question is an ordinary
// sealed message, with a few lines of the conversation for them to recognise;
// the answer is a yes or a no kept here, beside the message, like a poll vote.
//
// In a group the answer is its admins' to give: a member asks, any admin
// authorises or refuses. An admin has nobody to ask, and their app does not.
//
// The server does not know what was asked about, and does not enforce the
// outcome: what was imported is shown only to who imported it, by their phone,
// which waits for the yes.
const (
	ImportRequestCooldown    = 3 * time.Second
	ImportRequestHourlyLimit = 20
)

var (
	ErrImportRequestRateLimited = errors.New("import_request_rate_limited")
	// Nobody to ask: a chat with oneself, or one not accepted yet.
	ErrImportRequestNotAllowed = errors.New("import_request_not_allowed")
	ErrOwnImportRequest        = errors.New("own_import_request")
	// In a group, only an admin may answer.
	ErrImportAnswerAdminsOnly = errors.New("import_answer_admins_only")
)

// ImportAnswers is what the other people of a chat said of one request.
type ImportAnswers struct {
	Ours    int `json:"ours"`
	NotOurs int `json:"not_ours"`
	// Mine is the caller's own answer, absent until there is one.
	Mine *bool `json:"mine,omitempty"`
}

// ImportRequest is one request of the caller's with its answers.
type ImportRequest struct {
	ChatID    uuid.UUID `json:"chat_id"`
	MessageID int64     `json:"message_id"`
	Ours      int       `json:"ours"`
	NotOurs   int       `json:"not_ours"`
}

func NewImportRequestRateLimiter(counter NudgeCounter) NudgeRateLimiter {
	return effectRateLimiter{
		counter: counter, name: "import_request", cooldown: ImportRequestCooldown,
		hourly: ImportRequestHourlyLimit, limited: ErrImportRequestRateLimited,
	}
}

// WithImportRequestRateLimiter wires the pause between two requests.
func (s *Service) WithImportRequestRateLimiter(limiter NudgeRateLimiter) *Service {
	s.importRequestRateLimit = limiter
	return s
}

// Locales says which language someone's app is in ("pt", "en").
type Locales interface {
	UserLocale(ctx context.Context, userID uuid.UUID) string
}

// WithLocales lets the notice of an answer read in the person's language.
func (s *Service) WithLocales(l Locales) *Service {
	s.locales = l
	return s
}

// filteredAs is the type a chat's list of allowed messages is asked about. An
// import request carries text, so a chat that takes text takes it: a list
// saved before there were any does not name them.
func filteredAs(t MessageType) MessageType {
	if t == MsgImportRequest {
		return MsgText
	}
	return t
}

func (s *Service) allowImportRequest(ctx context.Context, chat *Chat, status ChatStatus, senderID uuid.UUID) error {
	if chat == nil || chat.IsSelf || status != ChatStatusActive {
		return ErrImportRequestNotAllowed
	}
	if s.importRequestRateLimit == nil {
		return nil
	}
	return s.importRequestRateLimit.Allow(ctx, chat.ID, senderID)
}

// AnswerImportRequest records whether the caller recognises the conversation,
// or, in a group, whether an admin authorises it. Answering again replaces the
// answer.
func (s *Service) AnswerImportRequest(ctx context.Context, chatID, userID uuid.UUID, msgID int64, ours bool) (*ImportAnswers, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return nil, err
	}
	asker, err := s.repo.ImportRequestSender(ctx, chatID, msgID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrMessageNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("import request: %w", err)
	}
	if asker == nil {
		return nil, ErrMessageNotFound
	}
	if *asker == userID {
		return nil, ErrOwnImportRequest
	}
	group, admin, err := s.repo.GroupAdmin(ctx, chatID, userID)
	if err != nil {
		return nil, fmt.Errorf("import answer role: %w", err)
	}
	if group && !admin {
		return nil, ErrImportAnswerAdminsOnly
	}
	changed, err := s.repo.SetImportAnswer(ctx, msgID, userID, ours)
	if err != nil {
		return nil, fmt.Errorf("import answer: %w", err)
	}
	all, err := s.repo.ImportAnswersFor(ctx, []int64{msgID}, userID)
	if err != nil {
		return nil, fmt.Errorf("import answers: %w", err)
	}
	a := all[msgID]
	if a == nil {
		a = &ImportAnswers{}
	}
	if changed {
		s.broadcast(ctx, chatID, "import.answered", map[string]any{
			"message_id": msgID,
			"user_id":    userID,
			"is_ours":    ours,
			// Without `mine`: this goes to everyone in the chat.
			"ours":     a.Ours,
			"not_ours": a.NotOurs,
		})
		s.notifyImportAnswer(ctx, chatID, *asker, userID, msgID, ours, group)
	}
	return a, nil
}

// notifyImportAnswer tells who asked. Someone with the app open sees it there.
func (s *Service) notifyImportAnswer(ctx context.Context, chatID, asker, from uuid.UUID, msgID int64, ours, group bool) {
	if s.push == nil || (s.hub != nil && s.hub.Online(asker)) {
		return
	}
	name := "ZwoSocial"
	if u, err := s.users.ByID(ctx, from); err == nil && u != nil && u.DisplayName != "" {
		name = u.DisplayName
	}
	locale := ""
	if s.locales != nil {
		locale = s.locales.UserLocale(ctx, asker)
	}
	_ = s.push.NotifyUser(ctx, asker, "messages", name, importAnswerText(ours, group, locale), map[string]string{
		"type":       "import.answered",
		"chat_id":    chatID.String(),
		"message_id": strconv.FormatInt(msgID, 10),
	})
}

func importAnswerText(ours, group bool, locale string) string {
	pt := strings.HasPrefix(strings.ToLower(strings.TrimSpace(locale)), "pt")
	switch {
	case pt && group && ours:
		return "Autorizou a importação da conversa do WhatsApp"
	case pt && group:
		return "Não autorizou a importação da conversa do WhatsApp"
	case pt && ours:
		return "Confirmou a conversa importada do WhatsApp"
	case pt:
		return "Não reconheceu a conversa importada do WhatsApp"
	case group && ours:
		return "Authorised the import of the WhatsApp conversation"
	case group:
		return "Did not authorise the import of the WhatsApp conversation"
	case ours:
		return "Confirmed the conversation imported from WhatsApp"
	default:
		return "Did not recognise the conversation imported from WhatsApp"
	}
}

// ImportRequests lists what the caller asked, with the answers so far.
func (s *Service) ImportRequests(ctx context.Context, userID uuid.UUID) ([]ImportRequest, error) {
	list, err := s.repo.ImportRequestsBy(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("import requests: %w", err)
	}
	return list, nil
}

// attachImportAnswers fills the answers of every import request in a page.
// Unlike a poll's count they decide something, so a failure is not hidden.
func (s *Service) attachImportAnswers(ctx context.Context, userID uuid.UUID, msgs []Message) error {
	var ids []int64
	for i := range msgs {
		if msgs[i].MessageType == MsgImportRequest {
			ids = append(ids, msgs[i].ID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	all, err := s.repo.ImportAnswersFor(ctx, ids, userID)
	if err != nil {
		return fmt.Errorf("import answers: %w", err)
	}
	for i := range msgs {
		if a := all[msgs[i].ID]; a != nil {
			msgs[i].ImportAnswers = a
		}
	}
	return nil
}
