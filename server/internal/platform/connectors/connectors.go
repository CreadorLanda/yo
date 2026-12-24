// Package connectors is our side of third-party accounts (#337): linking one,
// and acting on it. Everything above this package talks to Provider, never to
// a vendor, so the vendor can change without touching the features that use
// it. Composio is the first provider; Fake is the one tests use.
package connectors

import (
	"context"
	"encoding/json"
	"errors"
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
)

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
}
