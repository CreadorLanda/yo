package notifications

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog/log"
)

// Worker drains q:push.send and attempts delivery.
//
// Delivery backends (all that apply run):
//  1. Expo Push API — tokens matching ExponentPushToken[...] / ExpoPushToken[...]
//  2. FCM HTTP v1 — native device tokens when FCM credentials are configured
//  3. PUSH_WEBHOOK_URL — optional HTTP relay of the full job + tokens
//  4. Always logs at info for dogfood visibility
//
// Invalid / unregistered tokens are pruned from push_devices.
type Worker struct {
	repo       *Repository
	rdb        *redis.Client
	webhookURL string
	http       *http.Client
	fcm        *FCMSender
	expo       *ExpoSender
	apns       *APNsSender
	cancel     context.CancelFunc
}

// WorkerOpts configures optional delivery backends.
type WorkerOpts struct {
	WebhookURL string
	FCM        FCMConfig
	APNs       APNsConfig
}

func NewWorker(repo *Repository, rdb *redis.Client, opts WorkerOpts) *Worker {
	w := &Worker{
		repo:       repo,
		rdb:        rdb,
		webhookURL: opts.WebhookURL,
		http:       &http.Client{Timeout: 8 * time.Second},
		expo:       NewExpoSender(),
	}
	if fcm, err := NewFCMSender(opts.FCM); err != nil {
		log.Warn().Err(err).Msg("push worker: fcm disabled (bad credentials)")
	} else if fcm != nil {
		w.fcm = fcm
		log.Info().Str("project", opts.FCM.ProjectID).Msg("push worker: fcm http v1 enabled")
	} else {
		log.Warn().Msg("push worker: FCM_* not set, Android phones get no message and do not ring with the app closed")
	}
	if a, err := NewAPNsSender(opts.APNs); err != nil {
		log.Warn().Err(err).Msg("push worker: apns voip disabled (bad key)")
	} else if a != nil {
		w.apns = a
		log.Info().Str("topic", a.Topic()).Bool("sandbox", opts.APNs.Sandbox).Msg("push worker: apns voip enabled")
	} else {
		log.Warn().Msg("push worker: APNS_* not set, iPhones do not ring with the app closed and only get a banner")
	}
	return w
}

// Voip is whether iPhones can be rung through CallKit from here.
func (w *Worker) Voip() bool { return w.apns != nil }

// Start runs the consumer loop until Stop is called.
func (w *Worker) Start() {
	if w.rdb == nil {
		log.Warn().Msg("push worker: no redis, disabled")
		return
	}
	ctx, cancel := context.WithCancel(context.Background())
	w.cancel = cancel
	go w.loop(ctx)
	go w.receiptLoop(ctx)
	log.Info().
		Str("queue", pushQueueKey).
		Bool("fcm", w.fcm != nil).
		Bool("expo", w.expo != nil).
		Bool("webhook", w.webhookURL != "").
		Msg("push worker started")
}

// Stop cancels the loop.
func (w *Worker) Stop() {
	if w.cancel != nil {
		w.cancel()
	}
}

// receiptLoop collects Expo's delivery receipts, where APNs and FCM failures
// show up, and drops the tokens of devices that are gone (#479).
func (w *Worker) receiptLoop(ctx context.Context) {
	t := time.NewTicker(5 * time.Minute)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-t.C:
			w.expo.CheckReceipts(ctx, now, func(user, token string) {
				uid, err := uuid.Parse(user)
				if err != nil {
					return
				}
				if err := w.repo.DeleteByToken(ctx, uid, token); err != nil {
					log.Warn().Err(err).Msg("prune invalid push token")
				}
			})
		}
	}
}

func (w *Worker) loop(ctx context.Context) {
	lanes := w.startLanes(ctx)
	for {
		select {
		case <-ctx.Done():
			return
		default:
		}
		// BRPOP with short timeout so we can notice cancel.
		res, err := w.rdb.BRPop(ctx, 2*time.Second, pushQueueKey).Result()
		if err != nil {
			if err == redis.Nil || err == context.Canceled || ctx.Err() != nil {
				if ctx.Err() != nil {
					return
				}
				continue
			}
			log.Warn().Err(err).Msg("push worker brpop")
			time.Sleep(time.Second)
			continue
		}
		if len(res) < 2 {
			continue
		}
		select {
		case lanes[laneOf(res[1])] <- res[1]:
		case <-ctx.Done():
			w.putBack(res[1])
			return
		}
	}
}

func (w *Worker) handle(ctx context.Context, raw string) {
	var job PushJob
	if err := json.Unmarshal([]byte(raw), &job); err != nil {
		log.Warn().Err(err).Str("raw", raw).Msg("push job decode")
		return
	}
	uid, err := uuid.Parse(job.UserID)
	if err != nil {
		log.Warn().Str("user_id", job.UserID).Msg("push job bad user")
		return
	}
	// Jobs queued before the size check existed, or by another producer.
	job = fitPushJob(job)
	tokens, err := w.repo.ListTokens(ctx, uid)
	if err != nil {
		log.Warn().Err(err).Msg("list tokens")
		return
	}
	retrying := len(job.Tokens) > 0
	tokens = onlyTokens(tokens, job.Tokens)
	if len(tokens) == 0 {
		log.Debug().Str("user", job.UserID).Msg("push skipped: no devices")
		return
	}

	// An iPhone that rings through CallKit gets the VoIP push, and not also a
	// banner for the same call (#402).
	if !retrying && (job.VoipOnly || isIncomingCall(job)) {
		tokens = w.ringVoip(ctx, uid, job, tokens)
	}
	if job.VoipOnly {
		return
	}

	expoToks, fcmToks, other := routeTokens(job, tokens)

	log.Info().
		Str("user", job.UserID).
		Str("category", job.Category).
		Str("title", job.Title).
		Int("devices", len(tokens)).
		Int("expo", len(expoToks)).
		Int("fcm", len(fcmToks)).
		Int("other", len(other)).
		Msg("push deliver")

	var invalid, missed []string

	if w.expo != nil && len(expoToks) > 0 {
		// An encrypted message reaches the server with no text, and an iPhone
		// has no background task to fill it in, so it would show the sender or
		// nothing at all. iPhones get a generic line instead (#477); Android
		// keeps the empty alert, because there the app writes the real one.
		ios, err := w.repo.ListIOSTokens(ctx, uid)
		if err != nil {
			log.Warn().Err(err).Msg("list ios tokens")
		}
		phone, rest := splitByPlatform(expoToks, ios)
		if len(rest) > 0 {
			inv, err := w.expo.Deliver(ctx, job, rest)
			if err != nil {
				log.Warn().Err(err).Msg("expo push failed")
				missed = append(missed, missedTokens(err)...)
			}
			invalid = append(invalid, inv...)
		}
		if len(phone) > 0 {
			inv, err := w.expo.Deliver(ctx, withGenericBody(job), phone)
			if err != nil {
				log.Warn().Err(err).Msg("expo push (ios) failed")
				missed = append(missed, missedTokens(err)...)
			}
			invalid = append(invalid, inv...)
		}
	}

	if w.fcm != nil && len(fcmToks) > 0 {
		inv, err := w.fcm.Deliver(ctx, job, fcmToks)
		if err != nil {
			log.Warn().Err(err).Msg("fcm push failed")
			missed = append(missed, missedTokens(err)...)
		}
		invalid = append(invalid, inv...)
	} else if len(fcmToks) > 0 {
		log.Debug().Int("n", len(fcmToks)).Msg("fcm tokens present but fcm not configured")
	}

	w.retry(ctx, job, missed)

	if w.webhookURL != "" && !retrying {
		if err := w.postWebhook(ctx, job, tokens); err != nil {
			log.Warn().Err(err).Msg("push webhook failed")
		}
	}

	for _, tok := range invalid {
		if err := w.repo.DeleteByToken(ctx, uid, tok); err != nil {
			log.Warn().Err(err).Msg("prune invalid push token")
		} else {
			log.Info().Str("user", job.UserID).Msg("pruned unregistered push token")
		}
	}
}

type webhookPayload struct {
	UserID   string            `json:"user_id"`
	Title    string            `json:"title"`
	Body     string            `json:"body"`
	Data     map[string]string `json:"data,omitempty"`
	Category string            `json:"category"`
	Tokens   []string          `json:"tokens"`
}

func (w *Worker) postWebhook(ctx context.Context, job PushJob, tokens []string) error {
	body, err := json.Marshal(webhookPayload{
		UserID:   job.UserID,
		Title:    job.Title,
		Body:     job.Body,
		Data:     job.Data,
		Category: job.Category,
		Tokens:   tokens,
	})
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, w.webhookURL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := w.http.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode >= 300 {
		log.Warn().Int("status", res.StatusCode).Msg("push webhook non-2xx")
	}
	return nil
}

// ringVoip sends the VoIP push for a call to every iPhone of the user that has
// a PushKit token, and returns the tokens left for the ordinary push: the
// iPhones that were rung this way are taken out of it. When APNs is not
// configured nothing is sent and nothing is taken out, so the call still
// arrives as a banner.
func (w *Worker) ringVoip(ctx context.Context, uid uuid.UUID, job PushJob, tokens []string) []string {
	if w.apns == nil {
		return tokens
	}
	devs, err := w.repo.ListVoipDevices(ctx, uid)
	if err != nil {
		log.Warn().Err(err).Msg("list voip devices")
		return tokens
	}
	if len(devs) == 0 {
		return tokens
	}
	data := map[string]string{}
	for k, v := range job.Data {
		data[k] = v
	}
	reached := map[string]bool{}
	for _, d := range devs {
		out, err := w.apns.SendVoIP(ctx, d.VoipToken, data)
		if voipWorthRetrying(err) {
			log.Warn().Err(err).Str("user", uid.String()).Msg("voip push failed, trying once more")
			out, err = w.apns.SendVoIP(ctx, d.VoipToken, data)
		}
		if err != nil {
			log.Warn().Err(err).Str("user", uid.String()).Msg("voip push failed, the phone gets a banner instead")
		}
		switch out {
		case VoIPSent:
			reached[d.PushToken] = true
		case VoIPDropToken:
			if err := w.repo.ClearVoipToken(ctx, uid, d.VoipToken); err != nil {
				log.Warn().Err(err).Msg("clear voip token")
			}
		}
	}
	log.Info().Str("user", uid.String()).Str("type", data["type"]).Int("iphones", len(devs)).Int("rung", len(reached)).Msg("voip push")
	return withoutTokens(tokens, reached)
}

// withoutTokens is tokens minus the ones in drop.
func withoutTokens(tokens []string, drop map[string]bool) []string {
	if len(drop) == 0 {
		return tokens
	}
	out := make([]string, 0, len(tokens))
	for _, t := range tokens {
		if !drop[t] {
			out = append(out, t)
		}
	}
	return out
}
