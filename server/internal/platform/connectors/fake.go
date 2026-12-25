package connectors

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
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
	// Answer, when set, is asked before Results. False leaves it to them.
	Answer func(action string, args map[string]any) (json.RawMessage, error, bool)
	// Calls records every action run, as "account:action".
	Calls []string
	// Deaf is a server that events cannot reach.
	Deaf bool
	// Hidden events are not on offer, and Refused ones fail to subscribe.
	Hidden, Refused map[string]bool
	// Subscriptions is every live one, by id. As at Composio, asking for the
	// same thing twice answers with the same one.
	Subscriptions map[string]FakeSubscription
}

type FakeSubscription struct {
	AccountID string
	Event     string
	Config    map[string]any
}

func NewFake() *Fake {
	return &Fake{accounts: map[string]Account{}, Results: map[string]json.RawMessage{}, Subscriptions: map[string]FakeSubscription{}}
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

func (f *Fake) Listening() bool { return !f.Deaf }

func (f *Fake) Offers(_, event string) bool { return !f.Deaf && !f.Hidden[event] }

func (f *Fake) Subscribe(_ context.Context, user, accountID, event string, config map[string]any) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if a, ok := f.accounts[accountID]; !ok || a.User != user {
		return "", ErrNotFound
	}
	if f.Refused[event] {
		return "", ErrAction
	}
	id := fmt.Sprintf("ti_%s_%s_%v", accountID, event, config)
	f.Subscriptions[id] = FakeSubscription{AccountID: accountID, Event: event, Config: config}
	return id, nil
}

func (f *Fake) Unsubscribe(_ context.Context, subscriptionID string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.Subscriptions, subscriptionID)
	return nil
}

// Receive takes the delivery itself as the body, and "signed" for a signature.
func (f *Fake) Receive(header http.Header, body []byte) (Delivery, error) {
	if header.Get("signature") != "signed" {
		return Delivery{}, ErrSignature
	}
	var d Delivery
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.UseNumber()
	if err := dec.Decode(&d); err != nil {
		return Delivery{}, ErrPayload
	}
	return d, nil
}

// End is the account losing its access at the service.
func (f *Fake) End(accountID string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a := f.accounts[accountID]
	a.Status = StatusFailed
	f.accounts[accountID] = a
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

func (f *Fake) Execute(_ context.Context, user, accountID, action string, args map[string]any) (json.RawMessage, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a, ok := f.accounts[accountID]
	if !ok || a.User != user || a.Status != StatusActive {
		return nil, ErrNotFound
	}
	f.Calls = append(f.Calls, accountID+":"+action)
	if f.Answer != nil {
		if r, err, ok := f.Answer(action, args); ok {
			return r, err
		}
	}
	if r, ok := f.Results[action]; ok {
		return r, nil
	}
	return json.RawMessage(`{}`), nil
}
