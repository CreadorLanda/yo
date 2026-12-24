package notifications

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
)

const fcmScope = "https://www.googleapis.com/auth/firebase.messaging"

// FCMConfig holds Firebase Cloud Messaging HTTP v1 settings.
type FCMConfig struct {
	// ProjectID is the Firebase / GCP project id.
	ProjectID string
	// CredentialsJSON is the service-account JSON body (preferred in K8s secrets).
	CredentialsJSON []byte
	// CredentialsFile is a path to a service-account JSON file.
	CredentialsFile string
}

// FCMSender delivers native FCM registration tokens via HTTP v1.
type FCMSender struct {
	projectID string
	http      *http.Client
	ts        oauth2.TokenSource
	mu        sync.Mutex
}

// NewFCMSender builds a sender when credentials are available.
// Returns nil if project id or credentials are missing (caller treats as disabled).
func NewFCMSender(cfg FCMConfig) (*FCMSender, error) {
	projectID := strings.TrimSpace(cfg.ProjectID)
	if projectID == "" {
		return nil, nil
	}
	raw := cfg.CredentialsJSON
	if len(raw) == 0 && cfg.CredentialsFile != "" {
		b, err := os.ReadFile(cfg.CredentialsFile)
		if err != nil {
			return nil, fmt.Errorf("read fcm credentials: %w", err)
		}
		raw = b
	}
	if len(raw) == 0 {
		// Fall back to GOOGLE_APPLICATION_CREDENTIALS file if set.
		if p := os.Getenv("GOOGLE_APPLICATION_CREDENTIALS"); p != "" {
			b, err := os.ReadFile(p)
			if err != nil {
				return nil, fmt.Errorf("read GOOGLE_APPLICATION_CREDENTIALS: %w", err)
			}
			raw = b
		}
	}
	if len(raw) == 0 {
		return nil, nil
	}

	creds, err := google.CredentialsFromJSON(context.Background(), raw, fcmScope)
	if err != nil {
		return nil, fmt.Errorf("parse fcm credentials: %w", err)
	}
	return &FCMSender{
		projectID: projectID,
		http:      &http.Client{Timeout: 12 * time.Second},
		ts:        creds.TokenSource,
	}, nil
}

func (s *FCMSender) Name() string { return "fcm" }

func (s *FCMSender) Deliver(ctx context.Context, job PushJob, tokens []string) ([]string, error) {
	if s == nil || len(tokens) == 0 {
		return nil, nil
	}
	var invalid, missed []string
	var firstErr error
	for _, tok := range tokens {
		if err := s.sendOne(ctx, job, tok); err != nil {
			if isUnregistered(err) {
				invalid = append(invalid, tok)
				continue
			}
			var answered *fcmError
			if !errors.As(err, &answered) || worthRetrying(answered.Status) {
				missed = append(missed, tok)
			}
			if firstErr == nil {
				firstErr = err
			}
		}
	}
	if len(missed) > 0 {
		firstErr = &undelivered{tokens: missed, err: firstErr}
	}
	return invalid, firstErr
}

type fcmMessageRequest struct {
	Message fcmMessage `json:"message"`
}

type fcmMessage struct {
	Token        string            `json:"token"`
	Notification *fcmNotification  `json:"notification,omitempty"`
	Data         map[string]string `json:"data,omitempty"`
	Android      *fcmAndroidConfig `json:"android,omitempty"`
	APNS         *fcmAPNSConfig    `json:"apns,omitempty"`
}

type fcmNotification struct {
	Title string `json:"title,omitempty"`
	Body  string `json:"body,omitempty"`
}

type fcmAndroidConfig struct {
	Priority string `json:"priority,omitempty"`
	// TTL is how long FCM keeps the message for a phone it cannot reach, as a
	// duration string ("45s"). Without it the default is four weeks.
	TTL string `json:"ttl,omitempty"`
	// CollapseKey makes a newer message replace an older one still waiting.
	CollapseKey  string                  `json:"collapse_key,omitempty"`
	Notification *fcmAndroidNotification `json:"notification,omitempty"`
}

type fcmAndroidNotification struct {
	// Tag makes a notification take the place of one with the same tag that is
	// already on the screen.
	Tag string `json:"tag,omitempty"`
}

// callRingTTL is how long a ringing call is worth delivering. It matches the
// 45 seconds the app rings for: a call push that reaches the phone after that
// is a call nobody can answer, and showing it sends the person into an empty
// room.
const callRingTTL = "45s"

// isIncomingCall reports whether the job is a phone ringing, as opposed to any
// other notification in the "calls" category.
func isIncomingCall(job PushJob) bool {
	return job.Category == "calls" && job.Data["type"] == "call.incoming"
}

type fcmAPNSConfig struct {
	Headers map[string]string `json:"headers,omitempty"`
	Payload map[string]any    `json:"payload,omitempty"`
}

// CollapseKey is the data key naming what a push is about, when a newer one
// about the same thing should replace it: a count that grew.
const CollapseKey = "collapse"

// collapseID is that name, or nothing. APNs refuses one over 64 bytes, and with
// it the whole push.
func collapseID(job PushJob) string {
	if id := job.Data[CollapseKey]; len(id) <= 64 {
		return id
	}
	return ""
}

// messageCategory must match the identifier the client registers its reply
// action under. They are two halves of one contract: change either and the
// reply box quietly stops appearing.
const messageCategory = "yo.message"

// apsPayload builds the iOS half.
//
// iOS reads the category from the aps dictionary, not from the data payload,
// so the same identifier has to be stated in both places.
func apsPayload(job PushJob) map[string]any {
	aps := map[string]any{"sound": "default"}
	// An incoming call carries no notification block (see fcmRequest), so the
	// alert has to be spelled out here or an iOS device would stay silent.
	if isIncomingCall(job) {
		aps["alert"] = map[string]string{"title": job.Title, "body": job.Body}
	}
	if job.Category == "messages" || job.Category == "groups" {
		aps["category"] = messageCategory
	}
	return aps
}

// fcmRequest is the exact request sent for one token. Shared with the size
// check in [fitPushJob], so what is measured is what goes out.
func fcmRequest(job PushJob, token string) fcmMessageRequest {
	data := map[string]string{}
	for k, v := range job.Data {
		data[k] = v
	}
	if job.Category != "" {
		data["category"] = job.Category
	}

	// The notification category, which is what puts a reply box on the
	// notification instead of a plain line of text. The client registers the
	// actions under this identifier at startup; naming it here is what makes
	// them appear.
	//
	// Only on messages: a "reply" button on a story or a call notification
	// would offer something that goes nowhere.
	if job.Category == "messages" || job.Category == "groups" {
		data["categoryId"] = messageCategory
	}
	// No notification block when there is no body.
	//
	// An encrypted message has none: the server cannot read it, so the device
	// builds the notification after decrypting. Including an empty
	// notification block would make the system display a blank one and the
	// app would have no chance to replace it.
	//
	// A ringing call is the same: no notification block, on purpose. With one,
	// Android draws the notification itself and the app never sees the message
	// while it is closed, so it could not ring, take over the lock screen or
	// offer Answer and Decline. As data, the app's own service gets it at once
	// and builds a call notification natively.
	var notif *fcmNotification
	if job.Body != "" && !isIncomingCall(job) {
		notif = &fcmNotification{Title: job.Title, Body: job.Body}
	}
	android := &fcmAndroidConfig{Priority: "HIGH"}
	if isIncomingCall(job) || job.Data["type"] == "call.ended" {
		android.TTL = callRingTTL
		// One ring per conversation: a retry replaces the one still queued, and
		// so does the end of the call, for a phone that was out of reach.
		android.CollapseKey = "call-" + job.Data["chat_id"]
	}
	headers := map[string]string{"apns-priority": "10"}
	if id := collapseID(job); id != "" {
		android.CollapseKey = id
		if notif != nil {
			android.Notification = &fcmAndroidNotification{Tag: id}
		}
		headers["apns-collapse-id"] = id
	}
	return fcmMessageRequest{
		Message: fcmMessage{
			Token:        token,
			Notification: notif,
			Data:         data,
			Android:      android,
			APNS: &fcmAPNSConfig{
				Headers: headers,
				Payload: map[string]any{
					"aps": apsPayload(job),
				},
			},
		},
	}
}

func (s *FCMSender) sendOne(ctx context.Context, job PushJob, token string) error {
	reqBody := fcmRequest(job, token)
	raw, err := json.Marshal(reqBody)
	if err != nil {
		return err
	}
	url := fmt.Sprintf("https://fcm.googleapis.com/v1/projects/%s/messages:send", s.projectID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(raw))
	if err != nil {
		return err
	}
	tok, err := s.ts.Token()
	if err != nil {
		return fmt.Errorf("fcm oauth token: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+tok.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	res, err := s.http.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(res.Body, 8<<10))
	if res.StatusCode >= 200 && res.StatusCode < 300 {
		return nil
	}
	return &fcmError{Status: res.StatusCode, Body: string(body)}
}

type fcmError struct {
	Status int
	Body   string
}

func (e *fcmError) Error() string {
	return fmt.Sprintf("fcm status %d: %s", e.Status, e.Body)
}

func isUnregistered(err error) bool {
	var fe *fcmError
	if err == nil {
		return false
	}
	if e, ok := err.(*fcmError); ok {
		fe = e
	} else {
		msg := strings.ToLower(err.Error())
		return strings.Contains(msg, "unregistered") ||
			strings.Contains(msg, "notfound") ||
			strings.Contains(msg, "registration-token-not-registered")
	}
	msg := strings.ToLower(fe.Body)
	return fe.Status == 404 ||
		strings.Contains(msg, "unregistered") ||
		strings.Contains(msg, "not_found") ||
		strings.Contains(msg, "registration-token-not-registered")
}
