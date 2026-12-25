package integrations

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// Toolkit is a service people can connect, and what bots may do with it.
type Toolkit struct {
	Slug string
	Name string
	// WhoAmI is the action that names the account, and Label the field in
	// its answer that holds the name (e.g. a GitHub login), or the ones to try.
	WhoAmI string
	Label  []string
	// Ref is the field with the id the service gives the person in its events,
	// when that is not the name.
	Ref string
	// WhoAmIArgs is what WhoAmI needs to be told.
	WhoAmIArgs map[string]any
	// Group is where the screen files it: "calendar", "mail", "code", "tasks",
	// "files" or "chat".
	Group string
	// Actions is every action a bot may run. Anything else is refused, even
	// for a bot the person granted.
	Actions map[string]bool
	// Events is what the person can be told of.
	Events []Event
	// Targets lists what an event can be about, for the ones about one thing.
	Targets *TargetList
	// Hosts are the ones an entry may open. Whatever else a delivery points at
	// is not followed.
	Hosts []string
}

func (t Toolkit) event(key string) (Event, bool) {
	for _, e := range t.Events {
		if e.Key == key {
			return e, true
		}
	}
	return Event{}, false
}

// BotRef is a bot allowed to use a connection.
type BotRef struct {
	ID          uuid.UUID `json:"id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
}

// EventView is something the person can be told of, and whether they are.
type EventView struct {
	Key string `json:"key"`
	On  bool   `json:"on"`
	// Target is "repo" or "board" for an event about one of them, and Targets
	// the ones chosen.
	Target  string   `json:"target,omitempty"`
	Targets []Target `json:"targets,omitempty"`
}

// Target is one repository, or one board.
type Target struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// EventRequest turns an event on or off, for one target when it has them.
type EventRequest struct {
	On     *bool   `json:"on" binding:"required"`
	Target *Target `json:"target"`
}

// Connection is a person's linked account, as the app shows it. Status is
// "active", or "expired" when it has to be linked again.
type Connection struct {
	Status      string     `json:"status"`
	Account     string     `json:"account"`
	ConnectedAt *time.Time `json:"connected_at,omitempty"`
	LastUsedAt  *time.Time `json:"last_used_at,omitempty"`
	Bots        []BotRef   `json:"bots"`
}

// ToolkitView is one entry of the connected-apps screen.
type ToolkitView struct {
	Slug       string      `json:"slug"`
	Name       string      `json:"name"`
	Group      string      `json:"group"`
	Available  bool        `json:"available"`
	Events     []EventView `json:"events"`
	Connection *Connection `json:"connection,omitempty"`
}

type connectionRow struct {
	UserID            uuid.UUID
	Toolkit           string
	Provider          string
	ProviderAccountID string
	Status            string
	AccountLabel      string
	AccountRef        string
	ConnectedAt       *time.Time
	LastUsedAt        *time.Time
}

// LinkResponse is where the app sends the person to connect.
type LinkResponse struct {
	URL string `json:"url"`
}

type GrantRequest struct {
	Allowed *bool `json:"allowed" binding:"required"`
}

// BotStatus is what a bot learns about a person's connection.
type BotStatus struct {
	Connected bool   `json:"connected"`
	Granted   bool   `json:"granted"`
	Account   string `json:"account,omitempty"`
}

type ExecuteRequest struct {
	UserID    uuid.UUID      `json:"user_id" binding:"required"`
	Action    string         `json:"action" binding:"required"`
	Arguments map[string]any `json:"arguments"`
}

type ExecuteResponse struct {
	Data json.RawMessage `json:"data"`
}
