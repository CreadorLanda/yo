package notifications

import (
	"encoding/json"
	"strings"
	"testing"
)

// A push built from an encrypted message of several KB, as notifyOffline
// sends it (#480).
func bigMessageJob(contentLen int) PushJob {
	return PushJob{
		UserID:   "6b1f0e0a-0000-4000-8000-000000000001",
		Title:    "Bia",
		Category: "groups",
		Data: map[string]string{
			"type":          "message.new",
			"chat_id":       "d60df61a-d2d3-447c-8dd7-a5f695f895e8",
			"message_id":    "1210",
			"sender_id":     "5e8c0861-63f8-436b-bdbd-17651535afb7",
			"sender_name":   "Bia Poll",
			"sender_avatar": "/api/media/" + strings.Repeat("a", 64),
			"content":       "soc1g." + strings.Repeat("Q", contentLen),
			"encrypted":     "1",
			"created_at":    "2026-12-12T01:02:03.456Z",
		},
	}
}

func requestSizes(t *testing.T, job PushJob) (int, int) {
	t.Helper()
	fcm, err := json.Marshal(fcmRequest(job, longestToken))
	if err != nil {
		t.Fatal(err)
	}
	expo, err := json.Marshal(expoMessageFor(job, longestToken))
	if err != nil {
		t.Fatal(err)
	}
	return len(fcm), len(expo)
}

func TestLargeEncryptedMessageFitsByDroppingContent(t *testing.T) {
	job := bigMessageJob(6000)
	if pushJobFits(job) {
		t.Fatal("test job should start over the limit")
	}
	fit := fitPushJob(job)
	fcm, expo := requestSizes(t, fit)
	if fcm > pushSizeLimit || expo > pushSizeLimit {
		t.Fatalf("request over 4096 bytes: fcm=%d expo=%d", fcm, expo)
	}
	if _, ok := fit.Data["content"]; ok {
		t.Fatal("ciphertext should have been dropped")
	}
	if fit.Data[ContentOmittedKey] != "1" {
		t.Fatal("device must be told to fetch the message")
	}
	// What the device needs to fetch and attribute it survives.
	for _, k := range []string{"chat_id", "message_id", "sender_id", "sender_name", "encrypted", "sender_avatar"} {
		if fit.Data[k] == "" {
			t.Fatalf("%s lost", k)
		}
	}
	// The caller's map is untouched.
	if job.Data["content"] == "" {
		t.Fatal("fitPushJob mutated its input")
	}
}

func TestSmallMessageKeepsItsContent(t *testing.T) {
	job := bigMessageJob(800)
	fit := fitPushJob(job)
	if fit.Data["content"] != job.Data["content"] || fit.Data[ContentOmittedKey] != "" {
		t.Fatal("a push that fits must go out unchanged")
	}
}

func TestEverythingOversizedStillFits(t *testing.T) {
	job := bigMessageJob(9000)
	job.Title = strings.Repeat("ç", 3000)
	job.Body = strings.Repeat("é", 3000)
	job.Data["sender_name"] = strings.Repeat("ñ", 3000)
	fit := fitPushJob(job)
	fcm, expo := requestSizes(t, fit)
	if fcm > pushSizeLimit || expo > pushSizeLimit {
		t.Fatalf("request over 4096 bytes: fcm=%d expo=%d", fcm, expo)
	}
	if !strings.HasSuffix(fit.Title, "…") {
		t.Fatal("title should be cut with an ellipsis")
	}
}
