package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

var (
	ErrUnknownToolkit   = errors.New("unknown_toolkit")
	ErrUnavailable      = errors.New("integration_unavailable")
	ErrAlreadyConnected = errors.New("already_connected")
	ErrNotConnected     = errors.New("not_connected")
	ErrStillPending     = errors.New("connection_pending")
	ErrLinkFailed       = errors.New("connection_failed")
	ErrBotNotFound      = errors.New("bot_not_found")
	ErrBotNotVerified   = errors.New("bot_not_verified")
	ErrNotGranted       = errors.New("not_granted")
	ErrActionNotAllowed = errors.New("action_not_allowed")
)

type Service struct {
	repo        *Repository
	provider    connectors.Provider
	callbackURL string
}

// NewService: callbackURL is where the provider sends the person back, the
// app's deep link.
func NewService(repo *Repository, provider connectors.Provider, callbackURL string) *Service {
	return &Service{repo: repo, provider: provider, callbackURL: callbackURL}
}

func appScheme(u string) bool {
	for _, p := range []string{"zwosocial://", "exp+yo://"} {
		if strings.HasPrefix(u, p) && len(u) > len(p) {
			return true
		}
	}
	return false
}

// userRef is how the provider files a person's accounts: our user id, which
// says nothing about them outside this server.
func userRef(id uuid.UUID) string { return id.String() }

func toolkit(slug string) (Toolkit, error) {
	t, ok := catalog[slug]
	if !ok {
		return Toolkit{}, ErrUnknownToolkit
	}
	return t, nil
}

// List is the connected-apps screen: every toolkit, and the person's account
// at each one, with the bots allowed to use it.
func (s *Service) List(ctx context.Context, userID uuid.UUID) ([]ToolkitView, error) {
	rows, err := s.repo.ListByUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	grants, err := s.repo.Grants(ctx, userID)
	if err != nil {
		return nil, err
	}
	byToolkit := map[string]connectionRow{}
	for _, r := range rows {
		byToolkit[r.Toolkit] = r
	}
	out := make([]ToolkitView, 0, len(order))
	for _, slug := range order {
		t := catalog[slug]
		v := ToolkitView{Slug: t.Slug, Name: t.Name, Available: s.provider.Configured(slug)}
		if r, ok := byToolkit[slug]; ok && r.Status == "active" {
			bots := grants[slug]
			if bots == nil {
				bots = []BotRef{}
			}
			v.Connection = &Connection{Status: r.Status, Account: r.AccountLabel, ConnectedAt: r.ConnectedAt, LastUsedAt: r.LastUsedAt, Bots: bots}
		}
		out = append(out, v)
	}
	return out, nil
}

// Link starts connecting an account: the URL of the provider's consent screen.
// callback is the deep link the app asks to come back to; anything that is
// not one of the app's own schemes falls back to the configured one, so the
// provider can never be told to redirect somewhere else.
func (s *Service) Link(ctx context.Context, userID uuid.UUID, slug, callback string) (LinkResponse, error) {
	if _, err := toolkit(slug); err != nil {
		return LinkResponse{}, err
	}
	if !s.provider.Configured(slug) {
		return LinkResponse{}, ErrUnavailable
	}
	if cur, err := s.repo.Get(ctx, userID, slug); err == nil && cur.Status == "active" {
		return LinkResponse{}, ErrAlreadyConnected
	}
	if !appScheme(callback) {
		callback = s.callbackURL
	}
	link, err := s.provider.Link(ctx, userRef(userID), slug, callback)
	if err != nil {
		return LinkResponse{}, fmt.Errorf("link %s: %w", slug, err)
	}
	if err := s.repo.SavePending(ctx, userID, slug, s.provider.Name(), link.AccountID); err != nil {
		return LinkResponse{}, err
	}
	return LinkResponse{URL: link.URL}, nil
}

// Confirm is the app coming back from the consent screen. The answer in the
// redirect is only a hint: the provider is asked whether the account it
// created for this person is active.
func (s *Service) Confirm(ctx context.Context, userID uuid.UUID, slug string) (ToolkitView, error) {
	t, err := toolkit(slug)
	if err != nil {
		return ToolkitView{}, err
	}
	cur, err := s.repo.Get(ctx, userID, slug)
	if err != nil {
		return ToolkitView{}, err
	}
	if cur.Status != "active" {
		acc, err := s.provider.Account(ctx, userRef(userID), cur.ProviderAccountID)
		if errors.Is(err, connectors.ErrNotFound) {
			_ = s.repo.Delete(ctx, userID, slug)
			return ToolkitView{}, ErrLinkFailed
		}
		if err != nil {
			return ToolkitView{}, err
		}
		switch acc.Status {
		case connectors.StatusPending:
			return ToolkitView{}, ErrStillPending
		case connectors.StatusFailed:
			_ = s.repo.Delete(ctx, userID, slug)
			return ToolkitView{}, ErrLinkFailed
		}
		label := s.whoAmI(ctx, userID, t, cur.ProviderAccountID)
		if err := s.repo.Activate(ctx, userID, slug, label); err != nil {
			return ToolkitView{}, err
		}
	}
	return s.one(ctx, userID, slug)
}

func (s *Service) one(ctx context.Context, userID uuid.UUID, slug string) (ToolkitView, error) {
	all, err := s.List(ctx, userID)
	if err != nil {
		return ToolkitView{}, err
	}
	for _, v := range all {
		if v.Slug == slug {
			return v, nil
		}
	}
	return ToolkitView{}, ErrUnknownToolkit
}

// whoAmI names the account for the screen. A failure leaves it unnamed; it
// does not undo the connection.
func (s *Service) whoAmI(ctx context.Context, userID uuid.UUID, t Toolkit, accountID string) string {
	if t.WhoAmI == "" {
		return ""
	}
	data, err := s.provider.Execute(ctx, userRef(userID), accountID, t.WhoAmI, nil)
	if err != nil {
		log.Warn().Err(err).Str("toolkit", t.Slug).Msg("connected account not named")
		return ""
	}
	return findString(data, t.Label)
}

// findString is the first string under key anywhere in a JSON value:
// providers wrap answers differently, and only the name is wanted.
func findString(raw json.RawMessage, key string) string {
	var v any
	if json.Unmarshal(raw, &v) != nil {
		return ""
	}
	var walk func(any) string
	walk = func(v any) string {
		switch x := v.(type) {
		case map[string]any:
			if s, ok := x[key].(string); ok && s != "" {
				return s
			}
			for _, child := range x {
				if s := walk(child); s != "" {
					return s
				}
			}
		case []any:
			for _, child := range x {
				if s := walk(child); s != "" {
					return s
				}
			}
		}
		return ""
	}
	return walk(v)
}

// Disconnect revokes the account at the provider and forgets it here, grants
// included.
func (s *Service) Disconnect(ctx context.Context, userID uuid.UUID, slug string) error {
	if _, err := toolkit(slug); err != nil {
		return err
	}
	cur, err := s.repo.Get(ctx, userID, slug)
	if err != nil {
		return err
	}
	if err := s.provider.Unlink(ctx, cur.ProviderAccountID); err != nil {
		return fmt.Errorf("unlink %s: %w", slug, err)
	}
	return s.repo.Delete(ctx, userID, slug)
}

// DisconnectAll runs before an account is deleted: nothing stays connected
// at a provider for a person who is gone.
func (s *Service) DisconnectAll(ctx context.Context, userID uuid.UUID) error {
	rows, err := s.repo.ListByUser(ctx, userID)
	if err != nil {
		return err
	}
	for _, r := range rows {
		if err := s.provider.Unlink(ctx, r.ProviderAccountID); err != nil {
			log.Warn().Err(err).Str("toolkit", r.Toolkit).Msg("connected account not revoked on deletion")
		}
	}
	return nil
}

// SetGrant lets a verified bot act with the person's account, or stops it.
func (s *Service) SetGrant(ctx context.Context, userID uuid.UUID, slug, botRef string, allowed bool) (ToolkitView, error) {
	if _, err := toolkit(slug); err != nil {
		return ToolkitView{}, err
	}
	cur, err := s.repo.Get(ctx, userID, slug)
	if err != nil {
		return ToolkitView{}, err
	}
	if cur.Status != "active" {
		return ToolkitView{}, ErrNotConnected
	}
	botID, verified, err := s.repo.VerifiedBot(ctx, botRef)
	if err != nil {
		return ToolkitView{}, err
	}
	if allowed && !verified {
		return ToolkitView{}, ErrBotNotVerified
	}
	if err := s.repo.SetGrant(ctx, userID, slug, botID, allowed); err != nil {
		return ToolkitView{}, err
	}
	return s.one(ctx, userID, slug)
}

// ── Bots ────────────────────────────────────────────────────────────────────

// BotStatus tells a bot whether a person has connected the service and let
// it in, so it can offer the way to do so.
func (s *Service) BotStatus(ctx context.Context, botID, userID uuid.UUID, slug string) (BotStatus, error) {
	if _, err := toolkit(slug); err != nil {
		return BotStatus{}, err
	}
	cur, err := s.repo.Get(ctx, userID, slug)
	if errors.Is(err, ErrNotConnected) || (err == nil && cur.Status != "active") {
		return BotStatus{}, nil
	}
	if err != nil {
		return BotStatus{}, err
	}
	granted, err := s.repo.Granted(ctx, userID, slug, botID)
	if err != nil {
		return BotStatus{}, err
	}
	st := BotStatus{Connected: true, Granted: granted}
	if granted {
		st.Account = cur.AccountLabel
	}
	return st, nil
}

// Execute runs an action as the person, for a bot they let in. Every check
// is here: the action is one the toolkit allows, the bot is verified and
// granted, and the account is active.
func (s *Service) Execute(ctx context.Context, botID uuid.UUID, slug string, req ExecuteRequest) (json.RawMessage, error) {
	t, err := toolkit(slug)
	if err != nil {
		return nil, err
	}
	if !t.Actions[req.Action] {
		return nil, ErrActionNotAllowed
	}
	_, verified, err := s.repo.VerifiedBot(ctx, botID.String())
	if err != nil {
		return nil, err
	}
	if !verified {
		return nil, ErrBotNotVerified
	}
	cur, err := s.repo.Get(ctx, req.UserID, slug)
	if err != nil {
		return nil, err
	}
	if cur.Status != "active" {
		return nil, ErrNotConnected
	}
	granted, err := s.repo.Granted(ctx, req.UserID, slug, botID)
	if err != nil {
		return nil, err
	}
	if !granted {
		return nil, ErrNotGranted
	}
	data, err := s.provider.Execute(ctx, userRef(req.UserID), cur.ProviderAccountID, req.Action, req.Arguments)
	if errors.Is(err, connectors.ErrNotFound) {
		return nil, s.missing(ctx, req.UserID, slug, cur.ProviderAccountID)
	}
	if err != nil {
		return nil, err
	}
	_ = s.repo.Touch(ctx, req.UserID, slug)
	return data, nil
}

// missing says what the provider did not find: the account, which is then
// forgotten so the person can link it again, or the action.
func (s *Service) missing(ctx context.Context, userID uuid.UUID, slug, accountID string) error {
	_, err := s.provider.Account(ctx, userRef(userID), accountID)
	if !errors.Is(err, connectors.ErrNotFound) {
		return ErrActionNotAllowed
	}
	if err := s.repo.Delete(ctx, userID, slug); err != nil {
		return err
	}
	return ErrNotConnected
}
