package server

import (
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/lives"
)

func TestLiveAlertText(t *testing.T) {
	for _, c := range []struct {
		locale, group, by, liveTitle string
		kind                         lives.AlertKind
		title, body                  string
	}{
		{"pt-PT", "", "Ana", "Noite de jogos", lives.AlertStarted, "Ana", "Está em direto: Noite de jogos"},
		{"pt", "Família", "Ana", "", lives.AlertStarted, "Ana · Família", "Está em direto"},
		{"en", "", "Ana", "", lives.AlertCohost, "Ana", "Wants to go live with you"},
		{"", "Family", "", "Quiz", lives.AlertInvite, "Someone", "Invited you to a live: Quiz"},
	} {
		title, body := liveAlertText(c.locale, c.kind, lives.Live{Title: c.liveTitle}, c.group, c.by)
		if title != c.title || body != c.body {
			t.Errorf("%s/%s: %q, %q", c.locale, c.kind, title, body)
		}
	}
}
