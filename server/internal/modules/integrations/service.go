package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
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
	ErrUnknownEvent     = errors.New("unknown_event")
	ErrTargetNeeded     = errors.New("target_needed")
	ErrTooManyTargets   = errors.New("too_many_targets")
	ErrPageNeeded       = errors.New("page_needed")
	ErrNotFound         = errors.New("not_found")
	ErrInvalidShare     = errors.New("invalid_share")
	ErrTooManyShares    = errors.New("too_many_shares")
	ErrInvalidText      = errors.New("invalid_text")
	// ErrReplyUnknown is an answer that may be out: the app did not say.
	ErrReplyUnknown = errors.New("reply_unknown")
)

const (
	statusActive  = "active"
	statusExpired = "expired"
)

type Service struct {
	repo        *Repository
	provider    connectors.Provider
	callbackURL string

	activity activityfeed.Recorder
	once     Once
	social   Social
	kick     chan struct{}
}

// NewService: callbackURL is where the provider sends the person back, the
// app's deep link.
func NewService(repo *Repository, provider connectors.Provider, callbackURL string) *Service {
	return &Service{repo: repo, provider: provider, callbackURL: callbackURL, kick: make(chan struct{}, 1)}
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
	events, err := s.repo.Events(ctx, userID)
	if err != nil {
		return nil, err
	}
	social, err := s.repo.Social(ctx, userID)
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
		v := ToolkitView{Slug: t.Slug, Name: t.Name, Group: t.Group, Available: s.available(t), Events: s.eventViews(t, events[slug])}
		if r, ok := byToolkit[slug]; ok && (r.Status == statusActive || r.Status == statusExpired) {
			bots := grants[slug]
			if bots == nil {
				bots = []BotRef{}
			}
			v.Connection = &Connection{Status: r.Status, Account: r.AccountLabel, ConnectedAt: r.ConnectedAt, LastUsedAt: r.LastUsedAt, Bots: bots}
		}
		for _, r := range social {
			if r.Toolkit == slug {
				v.Social = s.socialView(r)
			}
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
	t, err := toolkit(slug)
	if err != nil {
		return LinkResponse{}, err
	}
	if !s.available(t) {
		return LinkResponse{}, ErrUnavailable
	}
	cur, err := s.repo.Get(ctx, userID, slug)
	if err != nil && !errors.Is(err, ErrNotConnected) {
		return LinkResponse{}, err
	}
	if cur.Status == statusActive {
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
	if cur.Status == statusExpired {
		// What is left of the account that ended.
		if err := s.provider.Unlink(ctx, cur.ProviderAccountID); err != nil {
			log.Warn().Err(err).Str("toolkit", slug).Msg("expired account not removed")
		}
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
	if cur.Status != statusActive {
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
		if t.social() {
			if err := s.repo.StartSocial(ctx, userID, slug); err != nil {
				return ToolkitView{}, err
			}
		}
		label, ref := s.whoAmI(ctx, userID, t, cur.ProviderAccountID)
		if err := s.repo.Activate(ctx, userID, slug, label, ref); err != nil {
			return ToolkitView{}, err
		}
		s.startEvents(ctx, userID, t, cur)
		if t.social() {
			s.onlyPage(ctx, userID, t, cur.ProviderAccountID)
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

// whoAmI names the account for the screen, and for telling what the person did
// from what others did. A failure leaves it unnamed; it does not undo the
// connection.
func (s *Service) whoAmI(ctx context.Context, userID uuid.UUID, t Toolkit, accountID string) (label, ref string) {
	if t.WhoAmI == "" {
		return "", ""
	}
	raw, err := s.provider.Execute(ctx, userRef(userID), accountID, t.WhoAmI, t.WhoAmIArgs)
	if err != nil {
		log.Warn().Err(err).Str("toolkit", t.Slug).Msg("connected account not named")
		return "", ""
	}
	if len(t.Ref) > 0 {
		ref = find(raw, t.Ref...)
	}
	return find(raw, t.Label...), ref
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
	s.stopEvents(ctx, userID, slug)
	if err := s.repo.StopShares(ctx, userID, slug); err != nil {
		return fmt.Errorf("stop shares: %w", err)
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
		s.stopEvents(ctx, userID, r.Toolkit)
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
	if cur.Status != statusActive {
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
	if errors.Is(err, ErrNotConnected) || (err == nil && cur.Status != statusActive) {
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
	if cur.Status != statusActive {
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
