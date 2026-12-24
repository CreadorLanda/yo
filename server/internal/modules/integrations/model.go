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
	// its answer that holds the name (e.g. a GitHub login).
	WhoAmI string
	Label  string
	// Actions is every action a bot may run. Anything else is refused, even
	// for a bot the person granted.
	Actions map[string]bool
}

// BotRef is a bot allowed to use a connection.
type BotRef struct {
	ID          uuid.UUID `json:"id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
}

// Connection is a person's linked account, as the app shows it.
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
	Available  bool        `json:"available"`
	Connection *Connection `json:"connection,omitempty"`
}

type connectionRow struct {
	UserID            uuid.UUID
	Toolkit           string
	Provider          string
	ProviderAccountID string
	Status            string
	AccountLabel      string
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
