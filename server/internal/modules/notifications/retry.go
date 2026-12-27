package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"hash/fnv"
	"net/http"
	"time"

	"github.com/rs/zerolog/log"
)

// A push that failed because the push service was busy or out of reach used to
// be logged and dropped: the message was there, and nobody was told. It is
// tried again, only on the devices that missed it.

// retryDelays is the wait before each new try. After the last one it is over:
// a notification that late says little, and the message is in the app anyway.
var retryDelays = []time.Duration{2 * time.Second, 10 * time.Second, 45 * time.Second}

// undelivered is a failure worth another try, with the tokens it is about.
type undelivered struct {
	tokens []string
	err    error
}

func (e *undelivered) Error() string { return e.err.Error() }
func (e *undelivered) Unwrap() error { return e.err }

// worthRetrying says whether a push service's answer may change by itself: too
// many requests, or a fault on its side.
func worthRetrying(status int) bool {
	return status == http.StatusTooManyRequests || status >= http.StatusInternalServerError
}

// missedTokens is who a failed delivery is still owed to.
func missedTokens(err error) []string {
	var u *undelivered
	if errors.As(err, &u) {
		return u.tokens
	}
	return nil
}

// nextTry is the job for the devices that missed it, and how long to wait.
// False when there is nobody left or it has been tried enough.
func nextTry(job PushJob, missed []string) (PushJob, time.Duration, bool) {
	if len(missed) == 0 || job.Attempt >= len(retryDelays) {
		return PushJob{}, 0, false
	}
	wait := retryDelays[job.Attempt]
	// A ring is worth nothing once the caller has given up.
	if isIncomingCall(job) && wait > 10*time.Second {
		return PushJob{}, 0, false
	}
	job.Tokens = missed
	job.Attempt++
	return job, wait, true
}

// onlyTokens keeps the tokens a retry is for. A token that has gone from the
// account meanwhile is dropped with the rest.
func onlyTokens(tokens, wanted []string) []string {
	if len(wanted) == 0 {
		return tokens
	}
	want := make(map[string]bool, len(wanted))
	for _, t := range wanted {
		want[t] = true
	}
	out := make([]string, 0, len(wanted))
	for _, t := range tokens {
		if want[t] {
			out = append(out, t)
		}
	}
	return out
}

// retry puts the job back in the queue after its wait.
func (w *Worker) retry(ctx context.Context, job PushJob, missed []string) {
	next, wait, ok := nextTry(job, missed)
	if !ok {
		if len(missed) > 0 {
			log.Warn().Str("user", job.UserID).Str("category", job.Category).Int("devices", len(missed)).
				Msg("push given up")
		}
		return
	}
	raw, err := json.Marshal(next)
	if err != nil {
		return
	}
	// Stopping: put it back now, for whoever starts next.
	if ctx.Err() != nil {
		w.putBack(string(raw))
		return
	}
	time.AfterFunc(wait, func() { w.putBack(string(raw)) })
}

// putBack returns a job to the end of the queue the worker reads from. Its own
// context: it also runs while the worker is stopping.
func (w *Worker) putBack(raw string) {
	if w.rdb == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := w.rdb.RPush(ctx, pushQueueKey, raw).Err(); err != nil {
		log.Warn().Err(err).Msg("push requeue failed")
	}
}

// pushLanes is how many people are pushed at the same time. One at a time, a
// message to a group of a hundred reached the last phone many seconds late,
// and one slow answer held everybody up.
const pushLanes = 8

// laneOf picks a person's lane. Always the same one, so their pushes keep the
// order they were sent in: a call's end never overtakes its ring.
func laneOf(raw string) int {
	var who struct {
		UserID string `json:"user_id"`
	}
	_ = json.Unmarshal([]byte(raw), &who)
	h := fnv.New32a()
	_, _ = h.Write([]byte(who.UserID))
	return int(h.Sum32() % pushLanes)
}

// startLanes starts the goroutines that deliver, and returns where to hand
// each one its jobs.
func (w *Worker) startLanes(ctx context.Context) []chan string {
	lanes := make([]chan string, pushLanes)
	for i := range lanes {
		lane := make(chan string, 4)
		lanes[i] = lane
		go func() {
			for {
				select {
				case <-ctx.Done():
					// What was taken from the queue and not sent goes back.
					for {
						select {
						case raw := <-lane:
							w.putBack(raw)
						default:
							return
						}
					}
				case raw := <-lane:
					w.handle(ctx, raw)
				}
			}
		}()
	}
	return lanes
}
