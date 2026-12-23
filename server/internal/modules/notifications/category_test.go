package notifications

import "testing"

// TestMessageCategoryMatchesClient guards a contract that spans two codebases.
//
// The client registers its reply action under an identifier; the server names
// that identifier in the payload. They are never checked against each other at
// runtime — if they drift, the notification still arrives, it just silently
// loses its reply box, and nothing anywhere reports it.
func TestMessageCategoryMatchesClient(t *testing.T) {
	// Kept in step with mobile/data/push.ts → MESSAGE_CATEGORY.
	const clientSide = "yo.message"
	if messageCategory != clientSide {
		t.Fatalf("server category %q, client registers %q — the reply box will not appear",
			messageCategory, clientSide)
	}
}

// TestOnlyMessagesGetReplyBox: offering a reply on a story or a call would
// promise something with nowhere to go.
func TestOnlyMessagesGetReplyBox(t *testing.T) {
	for _, tt := range []struct {
		category string
		want     bool
	}{
		{"messages", true},
		{"groups", true},
		{"stories", false},
		{"calls", false},
		{"", false},
	} {
		aps := apsPayload(PushJob{Category: tt.category})
		_, got := aps["category"]
		if got != tt.want {
			t.Fatalf("category %q: reply box = %v, want %v", tt.category, got, tt.want)
		}
	}
}

func TestCategoryEnabledUsesSavedCategorySwitches(t *testing.T) {
	prefs := Prefs{Messages: true, Groups: false, Calls: false, Stories: true}
	for _, tt := range []struct {
		category string
		want     bool
	}{
		{"messages", true},
		{"groups", false},
		{"calls", false},
		{"stories", true},
		{"security", true},
	} {
		t.Run(tt.category, func(t *testing.T) {
			if got := categoryEnabled(prefs, tt.category); got != tt.want {
				t.Fatalf("categoryEnabled(%q) = %v, want %v", tt.category, got, tt.want)
			}
		})
	}
}

func callJob() PushJob {
	return PushJob{
		UserID:   "u1",
		Title:    "Ana",
		Body:     "Incoming call",
		Category: "calls",
		Data:     map[string]string{"type": "call.incoming", "chat_id": "c1", "caller_name": "Ana", "mode": "voice"},
	}
}

func TestIncomingCallIsDataOnlyWithShortTTL(t *testing.T) {
	req := fcmRequest(callJob(), "tok")
	if req.Message.Notification != nil {
		t.Fatalf("a ringing call must not carry a notification block, or Android draws it and the app never rings: %+v", req.Message.Notification)
	}
	a := req.Message.Android
	if a == nil || a.Priority != "HIGH" {
		t.Fatalf("a call must be high priority, got %+v", a)
	}
	if a.TTL != "45s" {
		t.Fatalf("ttl = %q, want 45s (a stale ring sends the person into an empty room)", a.TTL)
	}
	if a.CollapseKey != "call-c1" {
		t.Fatalf("collapse key = %q, want call-c1", a.CollapseKey)
	}
	if req.Message.Data["type"] != "call.incoming" || req.Message.Data["caller_name"] != "Ana" || req.Message.Data["mode"] != "voice" {
		t.Fatalf("the app needs the call fields in data: %+v", req.Message.Data)
	}
	aps := req.Message.APNS.Payload["aps"].(map[string]any)
	if aps["alert"] == nil {
		t.Fatal("an iOS device gets no alert from a data-only call push; the aps alert must carry it")
	}
}

func TestOtherNotificationsKeepTheirBlockAndDefaultTTL(t *testing.T) {
	for _, job := range []PushJob{
		{Category: "stories", Title: "Ana", Body: "posted a story", Data: map[string]string{"type": "story.new"}},
		{Category: "calls", Title: "Ana", Body: "Missed call", Data: map[string]string{"type": "call.missed", "chat_id": "c1"}},
		{Category: "messages", Title: "Ana", Body: "hi", Data: map[string]string{"type": "message.new"}},
	} {
		req := fcmRequest(job, "tok")
		if req.Message.Notification == nil {
			t.Fatalf("%s/%s lost its notification block", job.Category, job.Data["type"])
		}
		if req.Message.Android.TTL != "" || req.Message.Android.CollapseKey != "" {
			t.Fatalf("%s/%s must keep the default ttl and no collapse key: %+v", job.Category, job.Data["type"], req.Message.Android)
		}
	}
}

func TestExpoCallPushExpiresWithTheRing(t *testing.T) {
	if got := expoMessageFor(callJob(), "ExponentPushToken[x]").TTL; got != 45 {
		t.Fatalf("ttl = %d, want 45", got)
	}
	other := PushJob{Category: "messages", Title: "Ana", Body: "hi", Data: map[string]string{"type": "message.new"}}
	if got := expoMessageFor(other, "ExponentPushToken[x]").TTL; got != 0 {
		t.Fatalf("other pushes keep the default ttl, got %d", got)
	}
}

// With the app closed an Android phone went on ringing for 45 seconds after the
// caller had given up.
func TestEndOfCallIsSilentAndReplacesTheRing(t *testing.T) {
	ring := fcmRequest(callJob(), "tok").Message
	end := fcmRequest(PushJob{
		Category:   "calls",
		NativeOnly: true,
		Data:       map[string]string{"type": "call.ended", "chat_id": callJob().Data["chat_id"]},
	}, "tok").Message
	if end.Notification != nil {
		t.Fatal("the end of a call must not draw a notification")
	}
	if end.Android.CollapseKey != ring.Android.CollapseKey || end.Android.TTL != ring.Android.TTL {
		t.Fatalf("end = %+v, ring = %+v; want the same key, so a queued ring is replaced", end.Android, ring.Android)
	}
}
