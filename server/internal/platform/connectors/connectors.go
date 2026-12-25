// Package connectors is our side of third-party accounts (#337): linking one,
// and acting on it. Everything above this package talks to Provider, never to
// a vendor, so the vendor can change without touching the features that use
// it. Composio is the first provider; Fake is the one tests use.
package connectors

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"
)

// Link is where to send someone to connect an account, and the account the
// provider will create once they finish.
type Link struct {
	URL       string
	AccountID string
	ExpiresAt time.Time
}

// Status of a linked account at the provider.
type Status string

const (
	StatusActive  Status = "active"
	StatusPending Status = "pending"
	StatusFailed  Status = "failed"
)

// Account is a linked account as the provider sees it.
type Account struct {
	ID      string
	User    string
	Toolkit string
	Status  Status
}

var (
	// ErrNotFound is an account the provider does not have, or not for this user.
	ErrNotFound = errors.New("connectors: account not found")
	// ErrNotConfigured is a toolkit the provider has no auth config for.
	ErrNotConfigured = errors.New("connectors: toolkit not configured")
	// ErrAction is an action the provider ran and that failed at the service.
	ErrAction = errors.New("connectors: action failed")
	// ErrLater is an action the provider did not run, because there have been
	// too many. Nothing happened, and it can be asked again.
	ErrLater = errors.New("connectors: too many requests")
	// ErrSignature is a delivery that the provider did not sign, or signed too
	// long ago.
	ErrSignature = errors.New("connectors: bad signature")
	// ErrPayload is a signed delivery that cannot be read.
	ErrPayload = errors.New("connectors: unreadable delivery")
)

// DeliveryKind is what the provider is telling us.
type DeliveryKind string

const (
	// DeliveryEvent is something that happened at the service.
	DeliveryEvent DeliveryKind = "event"
	// DeliveryExpired is an account whose access ended: it has to be linked again.
	DeliveryExpired DeliveryKind = "expired"
	// DeliveryStopped is a subscription that the provider gave up on.
	DeliveryStopped DeliveryKind = "stopped"
	// DeliveryOther is signed, and nothing to us.
	DeliveryOther DeliveryKind = "other"
)

// Delivery is one message from the provider, with its signature checked.
type Delivery struct {
	// ID is the same when the provider sends the same delivery again.
	ID   string
	Kind DeliveryKind
	// User is our reference for the person, empty when the provider has none.
	User           string
	AccountID      string
	SubscriptionID string
	// Event is the provider's name for what happened.
	Event string
	// Data is the event as the service told it. Numbers are json.Number.
	Data map[string]any
}

// Provider connects accounts and acts on them. user is our opaque reference
// for a person; it is what the provider files their accounts under.
type Provider interface {
	Name() string
	// Configured reports whether toolkit can be linked at all.
	Configured(toolkit string) bool
	Link(ctx context.Context, user, toolkit, callbackURL string) (Link, error)
	// Account returns the account only if it belongs to user.
	Account(ctx context.Context, user, accountID string) (Account, error)
	// Unlink revokes the account at the provider and at the service.
	Unlink(ctx context.Context, accountID string) error
	// Execute runs one action as the account and returns its result.
	Execute(ctx context.Context, user, accountID, action string, args map[string]any) (json.RawMessage, error)

	// Listening reports whether events can reach this server at all.
	Listening() bool
	// Offers reports whether event can be subscribed to without anything more
	// to set up.
	Offers(toolkit, event string) bool
	// Subscribe asks to be told of an event of the account, and returns the
	// subscription's id.
	Subscribe(ctx context.Context, user, accountID, event string, config map[string]any) (string, error)
	// Unsubscribe ends it. One that is already gone is not an error.
	Unsubscribe(ctx context.Context, subscriptionID string) error
	// Receive checks who sent a delivery and reads it.
	Receive(header http.Header, body []byte) (Delivery, error)
}
