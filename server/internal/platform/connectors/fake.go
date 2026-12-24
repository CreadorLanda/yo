package connectors

import (
	"context"
	"encoding/json"
	"fmt"
	"sync"
	"time"
)

// Fake is an in-memory Provider for tests: a link becomes active when Finish
// is called, and actions answer from Results.
type Fake struct {
	mu       sync.Mutex
	next     int
	accounts map[string]Account
	// Results maps an action to what it returns.
	Results map[string]json.RawMessage
	// Calls records every action run, as "account:action".
	Calls []string
}

func NewFake() *Fake {
	return &Fake{accounts: map[string]Account{}, Results: map[string]json.RawMessage{}}
}

func (f *Fake) Name() string           { return "fake" }
func (f *Fake) Configured(string) bool { return true }

func (f *Fake) Link(_ context.Context, user, toolkit, callbackURL string) (Link, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.next++
	id := fmt.Sprintf("ca_%d", f.next)
	f.accounts[id] = Account{ID: id, User: user, Toolkit: toolkit, Status: StatusPending}
	return Link{URL: "https://connect.example/" + id + "?cb=" + callbackURL, AccountID: id, ExpiresAt: time.Now().Add(10 * time.Minute)}, nil
}

// Finish is the person completing the provider's consent screen.
func (f *Fake) Finish(accountID string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a := f.accounts[accountID]
	a.Status = StatusActive
	f.accounts[accountID] = a
}

func (f *Fake) Account(_ context.Context, user, accountID string) (Account, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a, ok := f.accounts[accountID]
	if !ok || a.User != user {
		return Account{}, ErrNotFound
	}
	return a, nil
}

func (f *Fake) Unlink(_ context.Context, accountID string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.accounts, accountID)
	return nil
}

func (f *Fake) Execute(_ context.Context, user, accountID, action string, _ map[string]any) (json.RawMessage, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a, ok := f.accounts[accountID]
	if !ok || a.User != user || a.Status != StatusActive {
		return nil, ErrNotFound
	}
	f.Calls = append(f.Calls, accountID+":"+action)
	if r, ok := f.Results[action]; ok {
		return r, nil
	}
	return json.RawMessage(`{}`), nil
}
