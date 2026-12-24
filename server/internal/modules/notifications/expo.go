package notifications

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sync"
	"time"

	"github.com/rs/zerolog/log"
)

const (
	expoPushURL     = "https://exp.host/--/api/v2/push/send"
	expoReceiptsURL = "https://exp.host/--/api/v2/push/getReceipts"

	// receiptDelay is how long to wait before asking for receipts: Expo says
	// they are ready about fifteen minutes after the push and kept for a day.
	receiptDelay = 15 * time.Minute
	receiptKeep  = 24 * time.Hour
	// receiptBatch is the most ids Expo takes in one request.
	receiptBatch = 300
	// maxPendingReceipts bounds memory if receipts are never collected.
	maxPendingReceipts = 20000
)

// ExpoSender delivers Expo push tokens via Expo's push service
// (which routes to FCM/APNs under the hood for Expo apps).
type ExpoSender struct {
	http     *http.Client
	endpoint string
	// receipts is where Expo reports what APNs and FCM did with each push.
	receipts string

	mu      sync.Mutex
	pending []pendingReceipt
}

// pendingReceipt is a push Expo accepted, whose delivery is not known yet.
type pendingReceipt struct {
	id    string
	token string
	user  string
	at    time.Time
}

func NewExpoSender() *ExpoSender {
	return &ExpoSender{
		http:     &http.Client{Timeout: 12 * time.Second},
		endpoint: expoPushURL,
		receipts: expoReceiptsURL,
	}
}

func (s *ExpoSender) Name() string { return "expo" }

type expoMessage struct {
	To       string            `json:"to"`
	Title    string            `json:"title,omitempty"`
	Body     string            `json:"body,omitempty"`
	Data     map[string]string `json:"data,omitempty"`
	Sound    string            `json:"sound,omitempty"`
	Priority string            `json:"priority,omitempty"`
	Channel  string            `json:"channelId,omitempty"`
	// TTL is in seconds. Zero leaves Expo's default, which is four weeks.
	TTL int `json:"ttl,omitempty"`
	// CategoryID attaches the notification actions the app registered (Reply,
	// Mark as read). Without it iOS shows a plain notification (#478).
	CategoryID string `json:"categoryId,omitempty"`
	// MutableContent lets a notification service extension rewrite the
	// notification before it is shown, which is how encrypted text can reach
	// it (#477). Harmless where there is no extension.
	MutableContent bool `json:"mutableContent,omitempty"`
	// CollapseID and Tag replace an older push about the same thing: CollapseID
	// on iOS and in transit, Tag for one already on an Android screen.
	CollapseID string `json:"collapseId,omitempty"`
	Tag        string `json:"tag,omitempty"`
}

type expoTicket struct {
	Status  string `json:"status"`
	ID      string `json:"id,omitempty"`
	Message string `json:"message,omitempty"`
	Details *struct {
		Error string `json:"error,omitempty"`
	} `json:"details,omitempty"`
}

type expoResponse struct {
	Data []expoTicket `json:"data"`
}

// expoMessageFor is one token's message, also what [fitPushJob] measures.
func expoMessageFor(job PushJob, token string) expoMessage {
	data := map[string]string{}
	for k, v := range job.Data {
		data[k] = v
	}
	if job.Category != "" {
		data["category"] = job.Category
	}
	msg := expoMessage{
		To:       token,
		Title:    job.Title,
		Body:     job.Body,
		Data:     data,
		Sound:    "default",
		Priority: "high",
		Channel:  "default",
	}
	msg.CollapseID = collapseID(job)
	msg.Tag = msg.CollapseID
	if job.Category == "messages" || job.Category == "groups" {
		msg.CategoryID = messageCategory
		msg.MutableContent = true
	}
	// A ring that arrives after the caller gave up is worth nothing.
	if isIncomingCall(job) {
		msg.TTL = 45
	}
	return msg
}

func (s *ExpoSender) Deliver(ctx context.Context, job PushJob, tokens []string) ([]string, error) {
	if s == nil || len(tokens) == 0 {
		return nil, nil
	}
	msgs := make([]expoMessage, 0, len(tokens))
	for _, t := range tokens {
		msgs = append(msgs, expoMessageFor(job, t))
	}
	raw, err := json.Marshal(msgs)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.endpoint, bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Accept-Encoding", "gzip, deflate")

	res, err := s.http.Do(req)
	if err != nil {
		return nil, &undelivered{tokens: tokens, err: err}
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	if res.StatusCode >= 300 {
		err := fmt.Errorf("expo push status %d: %s", res.StatusCode, string(body))
		if worthRetrying(res.StatusCode) {
			return nil, &undelivered{tokens: tokens, err: err}
		}
		return nil, err
	}
	var parsed expoResponse
	if err := json.Unmarshal(body, &parsed); err != nil {
		// Expo may return a single ticket object for one message.
		var single expoTicket
		if err2 := json.Unmarshal(body, &single); err2 == nil && single.Status != "" {
			parsed.Data = []expoTicket{single}
		} else {
			return nil, fmt.Errorf("expo push decode: %w", err)
		}
	}
	var invalid, missed []string
	for i, ticket := range parsed.Data {
		if i >= len(tokens) {
			break
		}
		switch ticketOutcome(ticket) {
		case outcomeAccepted:
			if ticket.ID != "" {
				s.track(ticket.ID, tokens[i], job.UserID)
			}
		case outcomeDeviceGone:
			invalid = append(invalid, tokens[i])
			log.Info().Str("user", job.UserID).Msg("expo push: device not registered, token will be removed")
		case outcomeCredentials:
			// Our APNs/FCM credentials on EAS are wrong. The device is fine,
			// so its token is kept: dropping it would unregister every phone
			// over one misconfiguration (#479).
			log.Error().Str("user", job.UserID).Str("message", ticket.Message).
				Msg("expo push: InvalidCredentials - check the push credentials on EAS; token kept")
		default:
			if ticketCode(ticket) == "MessageRateExceeded" {
				missed = append(missed, tokens[i])
			}
			log.Warn().Str("user", job.UserID).Str("code", ticketCode(ticket)).Str("message", ticket.Message).
				Msg("expo push: ticket error")
		}
	}
	if len(missed) > 0 {
		return invalid, &undelivered{tokens: missed, err: errors.New("expo push: rate exceeded")}
	}
	return invalid, nil
}

type ticketResult int

const (
	outcomeAccepted ticketResult = iota
	outcomeDeviceGone
	outcomeCredentials
	outcomeOtherError
)

func ticketCode(t expoTicket) string {
	if t.Details != nil {
		return t.Details.Error
	}
	return ""
}

// ticketOutcome says what to do with one ticket (or receipt): only a device
// that is gone loses its token.
func ticketOutcome(t expoTicket) ticketResult {
	if t.Status != "error" {
		return outcomeAccepted
	}
	switch ticketCode(t) {
	case "DeviceNotRegistered":
		return outcomeDeviceGone
	case "InvalidCredentials":
		return outcomeCredentials
	}
	return outcomeOtherError
}

func (s *ExpoSender) track(id, token, user string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.pending) >= maxPendingReceipts {
		return
	}
	s.pending = append(s.pending, pendingReceipt{id: id, token: token, user: user, at: time.Now()})
}

type expoReceipts struct {
	Data map[string]expoTicket `json:"data"`
}

// CheckReceipts asks Expo what happened to the pushes it accepted a while ago.
// A ticket only says Expo took the message; the receipt says whether Apple or
// Google delivered it, and that is where bad credentials and dead devices show.
// Errors are logged with their code; onGone is called for a device that is
// no longer registered, so its token can go. Receipts not ready yet stay.
func (s *ExpoSender) CheckReceipts(ctx context.Context, now time.Time, onGone func(user, token string)) {
	s.mu.Lock()
	var due, keep []pendingReceipt
	for _, p := range s.pending {
		switch {
		case now.Sub(p.at) > receiptKeep:
			// Expo no longer has it.
		case now.Sub(p.at) >= receiptDelay:
			due = append(due, p)
		default:
			keep = append(keep, p)
		}
	}
	s.pending = keep
	s.mu.Unlock()

	for start := 0; start < len(due); start += receiptBatch {
		end := start + receiptBatch
		if end > len(due) {
			end = len(due)
		}
		batch := due[start:end]
		got, err := s.fetchReceipts(ctx, batch)
		if err != nil {
			log.Warn().Err(err).Msg("expo receipts: fetch failed, will retry")
			s.mu.Lock()
			s.pending = append(s.pending, batch...)
			s.mu.Unlock()
			continue
		}
		for _, p := range batch {
			r, ok := got[p.id]
			if !ok {
				// Not ready yet: ask again next time.
				s.mu.Lock()
				s.pending = append(s.pending, p)
				s.mu.Unlock()
				continue
			}
			switch ticketOutcome(r) {
			case outcomeDeviceGone:
				log.Info().Str("user", p.user).Msg("expo receipt: device not registered, token will be removed")
				if onGone != nil {
					onGone(p.user, p.token)
				}
			case outcomeCredentials:
				log.Error().Str("user", p.user).Str("message", r.Message).
					Msg("expo receipt: InvalidCredentials - check the push credentials on EAS; token kept")
			case outcomeOtherError:
				log.Warn().Str("user", p.user).Str("code", ticketCode(r)).Str("message", r.Message).
					Msg("expo receipt: delivery error")
			}
		}
	}
}

func (s *ExpoSender) fetchReceipts(ctx context.Context, batch []pendingReceipt) (map[string]expoTicket, error) {
	ids := make([]string, 0, len(batch))
	for _, p := range batch {
		ids = append(ids, p.id)
	}
	raw, err := json.Marshal(map[string][]string{"ids": ids})
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.receipts, bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	res, err := s.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return nil, fmt.Errorf("expo receipts status %d: %s", res.StatusCode, string(body))
	}
	var parsed expoReceipts
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil, fmt.Errorf("expo receipts decode: %w", err)
	}
	return parsed.Data, nil
}
