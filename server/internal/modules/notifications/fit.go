package notifications

import (
	"encoding/json"
	"maps"
	"strings"
	"unicode/utf8"
)

// FCM, APNs and Expo all refuse a push over 4 KB. An end-to-end encrypted
// message travels in the push as ciphertext so the device can show it
// without a round trip, and a long message (or a big group envelope) pushed
// the request past the limit: FCM answered "Message is too large" and the
// recipient got no notification at all (#480).
const pushSizeLimit = 4096

// longestToken stands in for the device token when measuring: FCM tokens run
// to about 160 characters and Expo's to about 40, so a job that fits with
// this fits for every real device.
var longestToken = strings.Repeat("x", 256)

// ContentOmittedKey marks a push whose ciphertext was dropped to fit. The
// device fetches the message by its id and decrypts it before notifying.
const ContentOmittedKey = "content_omitted"

// pushJobFits reports whether every request built from the job stays within
// the limit, measured on the serialized request itself.
func pushJobFits(job PushJob) bool {
	fcm, err := json.Marshal(fcmRequest(job, longestToken))
	if err != nil || len(fcm) > pushSizeLimit {
		return false
	}
	expo, err := json.Marshal(expoMessageFor(job, longestToken))
	return err == nil && len(expo) <= pushSizeLimit
}

// fitPushJob returns the job, trimmed if needed until it fits. Trimming goes
// from what the device can recover to what it cannot: the ciphertext first
// (refetched by id), then the avatar URL, then the visible text.
func fitPushJob(job PushJob) PushJob {
	if pushJobFits(job) {
		return job
	}
	data := make(map[string]string, len(job.Data)+1)
	maps.Copy(data, job.Data)
	job.Data = data

	if _, ok := data["content"]; ok {
		delete(data, "content")
		data[ContentOmittedKey] = "1"
		if pushJobFits(job) {
			return job
		}
	}
	if _, ok := data["sender_avatar"]; ok {
		delete(data, "sender_avatar")
		if pushJobFits(job) {
			return job
		}
	}
	job.Title = truncateRunes(job.Title, 80)
	job.Body = truncateRunes(job.Body, 160)
	for k, v := range data {
		data[k] = truncateRunes(v, 200)
	}
	return job
}

// truncateRunes cuts s to at most n runes, ending in "…" when it cut, and
// never splits a multi-byte character.
func truncateRunes(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	r := []rune(s)
	return string(r[:n-1]) + "…"
}
