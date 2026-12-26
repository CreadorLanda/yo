// Package events tells people about the events they answered to, and serves
// each person's calendar link (#336).
//
// The events themselves are messages, written and answered through the messages
// module. Here there are only times: the server never learns what an event is
// about, so a reminder and a calendar entry say when, and the app the rest.
package events

import (
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/eventtime"
)

// due is an event with something to say now.
type due struct {
	messageID int64
	chatID    uuid.UUID
	chatTitle string
	kind      eventtime.Fire
	// minutes left until it starts, for a reminder.
	minutes int
	people  []uuid.UUID
}

// entry is an event in somebody's calendar.
type entry struct {
	messageID int64
	chatID    uuid.UUID
	maybe     bool
	updatedAt time.Time
	schedule  eventtime.Schedule
}

// Feed is a person's calendar link, as a path on this server. Null when off.
type Feed struct {
	Path      string    `json:"path"`
	CreatedAt time.Time `json:"created_at"`
}
