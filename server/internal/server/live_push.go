package server

import (
	"context"
	"strings"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/lives"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/messages"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/notifications"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
)

// liveAlerter wakes the phones of people whose app is closed when someone goes
// live, under their "Lives" switch. An open app is told over the websocket too
// and shows its own notice, so the push says nothing there. Each one is also an
// entry in the activity tab, for whoever did not see it in time.
//
// Left out: whoever muted the conversation the live belongs to, and anyone kept
// apart from the host by a block or a report.
type liveAlerter struct {
	push     *notifications.Service
	activity activityfeed.Recorder
	chats    *messages.Repository
	blocks   callBlocks
}

var liveKinds = map[lives.AlertKind]activityfeed.Kind{
	lives.AlertStarted: activityfeed.LiveStarted,
	lives.AlertInvite:  activityfeed.LiveInvite,
	lives.AlertCohost:  activityfeed.LiveCohostInvite,
}

func (a liveAlerter) Alert(ctx context.Context, users []uuid.UUID, kind lives.AlertKind, live lives.Live, actor uuid.UUID, by string) {
	if a.push == nil || len(users) == 0 {
		return
	}
	// Hundreds of contacts are hundreds of lookups, and the host is waiting for
	// their live to open.
	go a.send(context.WithoutCancel(ctx), users, kind, live, actor, by)
}

func (a liveAlerter) send(ctx context.Context, users []uuid.UUID, kind lives.AlertKind, live lives.Live, actor uuid.UUID, by string) {
	group := ""
	var chat *uuid.UUID
	if live.ChatID != nil && !live.Joint {
		if c, err := a.chats.GetChat(ctx, *live.ChatID); err == nil && c != nil && c.Title != nil {
			group, chat = *c.Title, live.ChatID
		}
	}
	data := map[string]string{"type": string(kind), "live_id": live.ID.String(), "host_name": live.HostName}
	// A co-host may be the one who invites: choosing the host counts too.
	data = pushfrom.Mark(data, pushfrom.ID(pushfrom.Person, &live.HostID), pushfrom.ID(pushfrom.Channel, live.ChannelID))
	for _, id := range users {
		if a.quiet(ctx, live, id) {
			continue
		}
		title, body := liveAlertText(a.push.UserLocale(ctx, id), kind, live, group, by)
		a.activity.Record(ctx, activityfeed.Item{
			UserID: id, ActorID: &actor, Kind: liveKinds[kind],
			LiveID: &live.ID, ChatID: chat, Preview: live.Title,
			Push: &activityfeed.Push{Category: "lives", Title: title, Body: body, Data: data},
		})
	}
}

func (a liveAlerter) quiet(ctx context.Context, live lives.Live, id uuid.UUID) bool {
	if apart, err := a.blocks.EitherWay(ctx, live.HostID, id); err != nil || apart {
		return true
	}
	// The live's own conversation, or the one with its host.
	chat := live.ChatID
	if chat == nil {
		c, err := a.chats.FindDirectChat(ctx, live.HostID, id)
		if err != nil || c == nil {
			return false // invited without a conversation: nothing to have muted
		}
		chat = &c.ID
	}
	muted, err := a.chats.IsMuted(ctx, *chat, id)
	return err == nil && muted
}

func liveAlertText(locale string, kind lives.AlertKind, live lives.Live, group, by string) (title, body string) {
	pt := strings.HasPrefix(strings.ToLower(locale), "pt")
	pick := func(en, ptText string) string {
		if pt {
			return ptText
		}
		return en
	}
	title = by
	if title == "" {
		title = pick("Someone", "Alguém")
	}
	switch kind {
	case lives.AlertCohost:
		body = pick("Wants to go live with you", "Quer fazer uma live consigo")
	case lives.AlertInvite:
		body = pick("Invited you to a live", "Enviou-lhe um convite para uma live")
	default:
		body = pick("Is live now", "Está em direto")
		if group != "" {
			title += " · " + group
		}
	}
	if live.Title != "" {
		body += ": " + live.Title
	}
	return title, body
}
