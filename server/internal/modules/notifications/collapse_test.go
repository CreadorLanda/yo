package notifications

import (
	"strings"
	"testing"
)

// A push with a collapse key takes the place of the last one with it, on both
// roads; one APNs would refuse goes without.
func TestCollapse(t *testing.T) {
	job := PushJob{Title: "Ana e mais 30 pessoas", Body: "x", Category: "stories", Data: map[string]string{CollapseKey: "story_reaction:1"}}
	fcm, expo := fcmRequest(job, "t").Message, expoMessageFor(job, "t")
	if fcm.Android.Notification == nil || fcm.Android.Notification.Tag != "story_reaction:1" || fcm.APNS.Headers["apns-collapse-id"] != "story_reaction:1" {
		t.Fatalf("fcm = %+v", fcm.Android)
	}
	if expo.CollapseID != "story_reaction:1" || expo.Tag != "story_reaction:1" {
		t.Fatalf("expo = %+v", expo)
	}
	job.Data = map[string]string{CollapseKey: strings.Repeat("x", 65)}
	if m := expoMessageFor(job, "t"); m.CollapseID != "" {
		t.Fatalf("too long a key was sent: %q", m.CollapseID)
	}
	if m := fcmRequest(PushJob{Body: "x"}, "t").Message; m.Android.Notification != nil {
		t.Fatalf("plain push gained a tag: %+v", m.Android)
	}
}
