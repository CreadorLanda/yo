package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

// What a connected app tells the person (#337): they choose the events, the
// provider watches the account and sends each one here, and it becomes an entry
// in the activity tab and a push. Only a line of it is kept.

// Event is something that can happen at a service.
type Event struct {
	// Key names it for our apps, which have the words for it. Two services may
	// share one.
	Key string
	// Trigger is the provider's name for it, and Config what it needs.
	Trigger string
	Config  map[string]any
	// Default is on as soon as the account is connected.
	Default bool
	// Targeted is about one of the toolkit's targets, chosen by the person.
	Targeted bool
	// Alone is told on its own: a meeting is not one of "3 meetings".
	Alone bool
	// Read makes the line to show. False is nothing to tell: a kind of change
	// nobody asked about, or something the person did themselves.
	Read reader
	// Words for a push: one of them, and many.
	EN, PT [2]string
}

type reader = func(d data, me person) (Notice, bool)

// person is who the account belongs to, as the service knows them.
type person struct{ label, id string }

// is says whether any of what a service calls someone is this person.
func (p person) is(names ...string) bool {
	return slices.ContainsFunc(names, func(n string) bool {
		return n != "" && (strings.EqualFold(n, p.label) || n == p.id)
	})
}

// Notice is an event, told in a line. Text may be empty, when the service only
// says that it happened.
type Notice struct {
	Text string
	URL  string
	// Where it happened, when the person did not choose one place to hear from.
	Where string
}

// TargetList is how to ask a service for what its events can be about.
type TargetList struct {
	// Kind is "repo", "board" or "page".
	Kind   string
	Action string
	Args   map[string]any
	// ID and Name are the fields that hold them.
	ID, Name string
	// Config is the event's configuration for one of them. False when id cannot
	// be one.
	Config func(id string) (map[string]any, bool)
}

const (
	// maxTargets is how many repositories, or boards, one event can follow.
	maxTargets = 20
	// maxListed is how many are offered to choose from.
	maxListed = 200
	// maxTargetText bounds what the app sends as a target.
	maxTargetText = 200
	// deliveryMemory is how long a delivery is remembered. The provider gives
	// up on one long before.
	deliveryMemory = 48 * time.Hour
)

// Once remembers what was already done, across every server.
type Once interface {
	// Claim is true the first time for a key.
	Claim(ctx context.Context, key string, ttl time.Duration) (bool, error)
	// Release forgets a key, so it can be tried again.
	Release(ctx context.Context, key string) error
}

// WithEvents lets connected apps tell people of things. once may be nil in
// tests that send nothing twice.
func (s *Service) WithEvents(activity activityfeed.Recorder, once Once) *Service {
	s.activity, s.once = activity, once
	return s
}

// available: it can be linked, and there is something to link it for.
func (s *Service) available(t Toolkit) bool {
	return s.provider.Configured(t.Slug) && (t.social() || len(t.Actions) > 0 || len(s.offered(t)) > 0)
}

func (s *Service) offered(t Toolkit) []Event {
	var out []Event
	for _, e := range t.Events {
		if s.provider.Offers(t.Slug, e.Trigger) {
			out = append(out, e)
		}
	}
	return out
}

func (s *Service) eventViews(t Toolkit, on []eventRow) []EventView {
	out := []EventView{}
	for _, e := range s.offered(t) {
		v := EventView{Key: e.Key}
		if e.Targeted {
			v.Target = t.Targets.Kind
		}
		for _, r := range on {
			if r.Event != e.Key {
				continue
			}
			v.On = true
			if e.Targeted {
				v.Targets = append(v.Targets, Target{ID: r.Target, Name: r.TargetName})
			}
		}
		out = append(out, v)
	}
	return out
}

// Targets lists the repositories, or the boards, that events can be about.
func (s *Service) Targets(ctx context.Context, userID uuid.UUID, slug string) ([]Target, error) {
	t, err := toolkit(slug)
	if err != nil {
		return nil, err
	}
	if t.Targets == nil {
		return nil, ErrUnknownEvent
	}
	cur, err := s.active(ctx, userID, slug)
	if err != nil {
		return nil, err
	}
	return s.targets(ctx, userID, t, cur.ProviderAccountID)
}

func (s *Service) targets(ctx context.Context, userID uuid.UUID, t Toolkit, accountID string) ([]Target, error) {
	raw, err := s.provider.Execute(ctx, userRef(userID), accountID, t.Targets.Action, t.Targets.Args)
	if err != nil {
		return nil, fmt.Errorf("list targets of %s: %w", t.Slug, err)
	}
	return readTargets(raw, t.Targets), nil
}

// readTargets collects every object that has both an id and a name, wherever
// the provider put the list.
func readTargets(raw json.RawMessage, l *TargetList) []Target {
	out := []Target{}
	seen := map[string]bool{}
	var walk func(any)
	walk = func(v any) {
		switch x := v.(type) {
		case map[string]any:
			d := data(x)
			if id, name := d.text(l.ID), d.text(l.Name); id != "" && name != "" {
				if _, ok := l.Config(id); ok && !seen[id] && len(out) < maxListed {
					seen[id] = true
					out = append(out, Target{ID: id, Name: name})
				}
				return
			}
			for _, k := range slices.Sorted(maps.Keys(x)) {
				walk(x[k])
			}
		case []any:
			for _, child := range x {
				walk(child)
			}
		}
	}
	walk(decode(raw))
	return out
}

func (s *Service) active(ctx context.Context, userID uuid.UUID, slug string) (connectionRow, error) {
	cur, err := s.repo.Get(ctx, userID, slug)
	if err == nil && cur.Status != statusActive {
		err = ErrNotConnected
	}
	return cur, err
}

// SetEvent turns an event on or off for someone.
func (s *Service) SetEvent(ctx context.Context, userID uuid.UUID, slug, key string, req EventRequest) (ToolkitView, error) {
	t, err := toolkit(slug)
	if err != nil {
		return ToolkitView{}, err
	}
	ev, ok := t.event(key)
	if !ok {
		return ToolkitView{}, ErrUnknownEvent
	}
	var target Target
	if ev.Targeted {
		if req.Target == nil || req.Target.ID == "" {
			return ToolkitView{}, ErrTargetNeeded
		}
		target = *req.Target
	}
	if !*req.On {
		if err := s.dropEvent(ctx, userID, slug, key, target.ID); err != nil {
			return ToolkitView{}, err
		}
		return s.one(ctx, userID, slug)
	}

	if !s.provider.Offers(slug, ev.Trigger) {
		return ToolkitView{}, ErrUnavailable
	}
	cur, err := s.active(ctx, userID, slug)
	if err != nil {
		return ToolkitView{}, err
	}
	if ev.Targeted {
		on, err := s.repo.Events(ctx, userID)
		if err != nil {
			return ToolkitView{}, err
		}
		n := 0
		for _, r := range on[slug] {
			if r.Event == key && r.Target != target.ID {
				n++
			}
		}
		if n >= maxTargets {
			return ToolkitView{}, ErrTooManyTargets
		}
	}
	if err := s.subscribe(ctx, userID, t, ev, cur.ProviderAccountID, target); err != nil {
		return ToolkitView{}, err
	}
	return s.one(ctx, userID, slug)
}

func (s *Service) subscribe(ctx context.Context, userID uuid.UUID, t Toolkit, ev Event, accountID string, target Target) error {
	config := map[string]any{}
	if ev.Targeted {
		c, ok := t.Targets.Config(target.ID)
		if !ok || len(target.ID) > maxTargetText {
			return ErrTargetNeeded
		}
		if target.Name = strings.TrimSpace(target.Name); target.Name == "" || len(target.Name) > maxTargetText {
			target.Name = target.ID
		}
		for k, v := range c {
			config[k] = v
		}
	}
	for k, v := range ev.Config {
		config[k] = v
	}
	id, err := s.provider.Subscribe(ctx, userRef(userID), accountID, ev.Trigger, config)
	if err != nil {
		return fmt.Errorf("subscribe to %s of %s: %w", ev.Key, t.Slug, err)
	}
	return s.repo.SaveEvent(ctx, eventRow{UserID: userID, Toolkit: t.Slug, Event: ev.Key, Target: target.ID, TargetName: target.Name, SubscriptionID: id})
}

// dropEvent forgets it here first: once the person said no, nothing more is
// told, even when the provider cannot be reached to say so.
func (s *Service) dropEvent(ctx context.Context, userID uuid.UUID, slug, key, target string) error {
	id, last, err := s.repo.DeleteEvent(ctx, userID, slug, key, target)
	if err != nil || !last {
		return err
	}
	s.unsubscribe(ctx, id)
	return nil
}

func (s *Service) unsubscribe(ctx context.Context, id string) {
	if err := s.provider.Unsubscribe(ctx, id); err != nil {
		log.Warn().Err(err).Msg("subscription not ended at the provider")
	}
}

// startEvents turns on what a connection comes with: the defaults the first
// time, and what the person had when they link again. A failure leaves an event
// off, where the screen shows it.
func (s *Service) startEvents(ctx context.Context, userID uuid.UUID, t Toolkit, before connectionRow) {
	if before.ConnectedAt == nil {
		for _, ev := range s.offered(t) {
			if !ev.Default || ev.Targeted {
				continue
			}
			if err := s.subscribe(ctx, userID, t, ev, before.ProviderAccountID, Target{}); err != nil {
				log.Warn().Err(err).Str("toolkit", t.Slug).Msg("event not turned on")
			}
		}
		return
	}
	all, err := s.repo.Events(ctx, userID)
	if err != nil {
		log.Warn().Err(err).Str("toolkit", t.Slug).Msg("events not turned on again")
		return
	}
	for _, r := range all[t.Slug] {
		ev, ok := t.event(r.Event)
		if ok {
			err = s.subscribe(ctx, userID, t, ev, before.ProviderAccountID, Target{ID: r.Target, Name: r.TargetName})
		}
		if !ok || err != nil {
			log.Warn().Err(err).Str("toolkit", t.Slug).Msg("event not turned on again")
			_, _, _ = s.repo.DeleteEvent(ctx, userID, t.Slug, r.Event, r.Target)
		}
	}
}

// stopEvents ends every subscription of a connection about to go. The rows go
// with it.
func (s *Service) stopEvents(ctx context.Context, userID uuid.UUID, slug string) {
	all, err := s.repo.Events(ctx, userID)
	if err != nil {
		log.Warn().Err(err).Str("toolkit", slug).Msg("events not ended")
		return
	}
	done := map[string]bool{}
	for _, r := range all[slug] {
		if !done[r.SubscriptionID] {
			done[r.SubscriptionID] = true
			s.unsubscribe(ctx, r.SubscriptionID)
		}
	}
}

// Receive is the provider's webhook. An error asks it to try again, unless it
// is about who sent the delivery or what is in it.
func (s *Service) Receive(ctx context.Context, header http.Header, body []byte) error {
	d, err := s.provider.Receive(header, body)
	if err != nil {
		return err
	}
	key := "integrations:delivery:" + d.ID
	if s.once != nil {
		first, err := s.once.Claim(ctx, key, deliveryMemory)
		if err != nil {
			return fmt.Errorf("claim delivery: %w", err)
		}
		if !first {
			return nil
		}
	}
	if err := s.deliver(ctx, d); err != nil {
		if s.once != nil {
			_ = s.once.Release(context.WithoutCancel(ctx), key)
		}
		return err
	}
	return nil
}

func (s *Service) deliver(ctx context.Context, d connectors.Delivery) error {
	switch d.Kind {
	case connectors.DeliveryEvent:
		return s.tell(ctx, d)
	case connectors.DeliveryExpired:
		return s.expire(ctx, d.AccountID)
	case connectors.DeliveryStopped:
		return s.stopped(ctx, d)
	}
	return nil
}

func (s *Service) tell(ctx context.Context, d connectors.Delivery) error {
	subs, err := s.repo.Subscribers(ctx, d.SubscriptionID)
	if err != nil {
		return err
	}
	if len(subs) == 0 {
		// Turned off here while the provider could not be told.
		if known, err := s.repo.HasAccount(ctx, d.AccountID); err == nil && known {
			s.unsubscribe(ctx, d.SubscriptionID)
		}
		return nil
	}
	for _, sub := range subs {
		if sub.AccountID != d.AccountID || (d.User != "" && d.User != userRef(sub.UserID)) {
			log.Warn().Str("toolkit", sub.Toolkit).Msg("delivery for another account")
			continue
		}
		t, err := toolkit(sub.Toolkit)
		if err != nil {
			continue
		}
		ev, ok := t.event(sub.Event)
		if !ok || ev.Trigger != d.Event {
			continue
		}
		n, ok := ev.Read(data(d.Data), person{label: sub.AccountLabel, id: sub.AccountRef})
		if !ok {
			continue
		}
		s.record(ctx, sub, t, ev, n)
	}
	return nil
}

func (s *Service) record(ctx context.Context, sub subscriberRow, t Toolkit, ev Event, n Notice) {
	if s.activity == nil {
		return
	}
	place, where := sub.Target, sub.TargetName
	if n.Where != "" && len(n.Where) <= maxTargetText {
		place, where = n.Where, n.Where
	}
	topic := &activityfeed.Topic{Text: func(count int, preview, locale string) (string, string) {
		return eventPush(t, ev, where, count, preview, locale)
	}}
	if !ev.Alone {
		topic.Key = t.Slug + ":" + ev.Key + ":" + place
	}
	s.activity.Record(ctx, activityfeed.Item{
		UserID: sub.UserID, Kind: activityfeed.AppEvent, Preview: n.Text, Topic: topic,
		Detail: detailOf(activityfeed.AppDetail{App: t.Slug, Name: t.Name, Event: ev.Key, Where: where, URL: t.link(n.URL)}),
	})
}

func eventPush(t Toolkit, ev Event, where string, count int, preview, locale string) (title, body string) {
	title = t.Name
	if where != "" {
		title += " · " + where
	}
	words := ev.EN
	if isPT(locale) {
		words = ev.PT
	}
	if body = words[0]; count > 1 {
		body = fmt.Sprintf(words[1], count)
	}
	if preview != "" {
		body += ": " + preview
	}
	return title, body
}

// expire marks an account that has to be linked again, and tells its owner
// once.
func (s *Service) expire(ctx context.Context, accountID string) error {
	userID, slug, ok, err := s.repo.Expire(ctx, accountID)
	if err != nil || !ok {
		return err
	}
	s.tellEnded(ctx, userID, slug, "", "")
	return nil
}

// stopped is a subscription the provider gave up on: with the whole account
// when its access ended, or by itself.
func (s *Service) stopped(ctx context.Context, d connectors.Delivery) error {
	subs, err := s.repo.Subscribers(ctx, d.SubscriptionID)
	if err != nil {
		return err
	}
	for _, sub := range subs {
		acc, err := s.provider.Account(ctx, userRef(sub.UserID), sub.AccountID)
		if err != nil && !errors.Is(err, connectors.ErrNotFound) {
			return fmt.Errorf("look at the account of a stopped event: %w", err)
		}
		if err != nil || acc.Status != connectors.StatusActive {
			return s.expire(ctx, sub.AccountID)
		}
		if _, _, err := s.repo.DeleteEvent(ctx, sub.UserID, sub.Toolkit, sub.Event, sub.Target); err != nil {
			return err
		}
		s.tellEnded(ctx, sub.UserID, sub.Toolkit, sub.Event, sub.TargetName)
	}
	return nil
}

func (s *Service) tellEnded(ctx context.Context, userID uuid.UUID, slug, event, where string) {
	t, err := toolkit(slug)
	if err != nil || s.activity == nil {
		return
	}
	s.activity.Record(ctx, activityfeed.Item{
		UserID: userID, Kind: activityfeed.AppExpired,
		Detail: detailOf(activityfeed.AppDetail{App: t.Slug, Name: t.Name, Event: event, Where: where}),
		Topic: &activityfeed.Topic{Text: func(_ int, _, locale string) (string, string) {
			switch {
			case event == "" && isPT(locale):
				return t.Name, "A ligação terminou. Volte a ligar a conta para continuar a receber avisos"
			case event == "":
				return t.Name, "The connection ended. Connect it again to keep hearing from it"
			case isPT(locale):
				return t.Name, "Um dos avisos parou. Volte a ligá-lo em Apps ligadas"
			}
			return t.Name, "One of its notifications stopped. Turn it on again in Connected apps"
		}},
	})
}

// link keeps an address only when it is one of the service's own.
func (t Toolkit) link(raw string) string {
	u, err := url.Parse(raw)
	if raw == "" || err != nil || u.Scheme != "https" || u.User != nil {
		return ""
	}
	host := strings.ToLower(u.Hostname())
	for _, h := range t.Hosts {
		if host == h || strings.HasSuffix(host, "."+h) {
			return u.String()
		}
	}
	return ""
}

func detailOf(d activityfeed.AppDetail) string {
	b, err := json.Marshal(d)
	if err != nil {
		return "{}"
	}
	return string(b)
}

func isPT(locale string) bool {
	return strings.HasPrefix(strings.ToLower(strings.TrimSpace(locale)), "pt")
}
