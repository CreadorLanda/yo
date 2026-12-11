package anon

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
)

// The whole feature rests on this: an anonymous participant leaves the
// server with no user id, username, name or avatar. Checked on the JSON,
// because a field added later is caught there and not by a field-by-field
// assertion.
func TestParticipantViewNeverNamesAnAlias(t *testing.T) {
	avatar := "https://cdn.example/secret-face.jpg"
	alias := 3
	p := participantRow{
		ID: uuid.New(), UserID: uuid.New(), AliasNo: &alias, Role: RoleAdmin,
		Status: StatusActive, JoinedAt: time.Now(),
		Username: "real_username", DisplayName: "Real Name", AvatarURI: &avatar,
	}
	for _, viewer := range []uuid.UUID{uuid.New(), p.UserID} {
		raw, err := json.Marshal(participantView(p, viewer))
		if err != nil {
			t.Fatal(err)
		}
		for _, leak := range []string{p.UserID.String(), "real_username", "Real Name", "secret-face"} {
			if strings.Contains(string(raw), leak) {
				t.Fatalf("alias view leaks %q: %s", leak, raw)
			}
		}
		if !strings.Contains(string(raw), `"alias_no":3`) || !strings.Contains(string(raw), `"anonymous":true`) {
			t.Fatalf("alias view lost its alias: %s", raw)
		}
	}
}

func TestParticipantViewNamesWhoChoseTo(t *testing.T) {
	alias := 2
	for name, p := range map[string]participantRow{
		"joined by name": {ID: uuid.New(), UserID: uuid.New(), Username: "ana", DisplayName: "Ana"},
		"revealed":       {ID: uuid.New(), UserID: uuid.New(), AliasNo: &alias, Revealed: true, Username: "ana", DisplayName: "Ana"},
	} {
		v := participantView(p, uuid.New())
		if v.Anonymous || v.AliasNo != nil || v.UserID == nil || *v.UserID != p.UserID || v.Username != "ana" {
			t.Fatalf("%s: want a named view, got %+v", name, v)
		}
	}
}

func TestTTLBounds(t *testing.T) {
	cases := map[int]bool{0: true, 300: true, 3600: true, 86400: true, 299: false, 86401: false, -1: false}
	for in, ok := range cases {
		got, err := ttlSeconds(in)
		if (err == nil) != ok {
			t.Fatalf("ttlSeconds(%d) err = %v, want ok=%v", in, err, ok)
		}
		if in == 0 && got != 86400 {
			t.Fatalf("default ttl = %d, want 86400", got)
		}
	}
}

func TestMediaURLNamesOnlyTheMessage(t *testing.T) {
	if got := mediaURL(42); got != "/api/anon/messages/42/media" {
		t.Fatalf("mediaURL = %q", got)
	}
}
