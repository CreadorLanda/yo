package integrations

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"
)

// Files is what the media module does for a share: it says what a person's file
// is, and writes one that another app can take.
type Files interface {
	CanFlatten() bool
	Own(ctx context.Context, owner, id uuid.UUID) (video bool, length time.Duration, err error)
	// DropAt has the file go by itself at that time.
	DropAt(ctx context.Context, owner, id uuid.UUID, at time.Time) error
	// Flatten writes at out. The errors to tell apart are ErrFileFormat and
	// ErrFileGone.
	Flatten(ctx context.Context, owner uuid.UUID, req FileRequest, out string) error
}

// FileRequest is one file to be written.
type FileRequest struct {
	Media, Overlay *uuid.UUID
	Story          bool
	// Among is a video among other files, which have to have a post's shape.
	Among bool
	// Whole keeps a photo's shape, whatever it is.
	Whole        bool
	From, Length time.Duration
}

// Notifier sends a push.
type Notifier interface {
	NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
	NotifyUserNative(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
}

// Broadcaster reaches a person's open apps.
type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
	Online(userID uuid.UUID) bool
}

// Locales says which language someone's app is in.
type Locales interface {
	UserLocale(ctx context.Context, userID uuid.UUID) string
}

// PhoneKeys are the public keys of someone's phones, the last used first.
type PhoneKeys interface {
	PhoneKeys(ctx context.Context, userID uuid.UUID) ([][]byte, error)
}

// Social is what publishing at social apps, and their messages, need from the
// rest of the server.
type Social struct {
	Files Files
	// Dir is where the files wait until the app has fetched them.
	Dir string
	// PublicURL is this server's /api as the outside sees it. Without it no
	// app can fetch a file, and nothing can be published.
	PublicURL string
	Push      Notifier
	Live      Broadcaster
	Locales   Locales
	// Phones closes what is kept of a message for the phones of its person.
	Phones PhoneKeys
	// Every is how often messages are looked for at each account.
	Every time.Duration
}

// WithSocial lets people publish at Instagram and Facebook, and read their
// messages there.
func (s *Service) WithSocial(d Social) *Service {
	if d.Every <= 0 {
		d.Every = 5 * time.Minute
	}
	d.PublicURL = strings.TrimRight(d.PublicURL, "/")
	s.social = d
	return s
}

// PublicURL is the server's own /api, from the address the provider's webhook
// was given. Empty when it is not one of ours.
func PublicURL(webhook string) string {
	base, ok := strings.CutSuffix(strings.TrimRight(webhook, "/"), WebhookPath)
	if !ok {
		return ""
	}
	return base
}

func (s *Service) canShare() bool {
	return s.social.PublicURL != "" && s.social.Dir != "" && s.social.Files != nil && s.social.Files.CanFlatten()
}

// refusedAfter is how many looks in a row have to be refused before the person
// is told that the app does not let its messages be read.
const refusedAfter = 3

func (s *Service) socialView(r socialRow) *SocialView {
	v := &SocialView{
		NeedsPage: r.needsPage(), AutoStories: r.AutoStories, AutoPosts: r.AutoPosts, AutoChannels: r.AutoChannels,
		Inbox: r.Inbox, InChats: r.InChats, InboxRefused: r.Inbox && r.Fails >= refusedAfter, CanShare: s.canShare(),
	}
	if r.PageID != "" {
		v.Page = &Target{ID: r.PageID, Name: r.PageName}
	}
	return v
}

// needsPage: a Facebook account does nothing by itself, only its pages do.
func (r socialRow) needsPage() bool { return catalog[r.Toolkit].Targets != nil && r.PageID == "" }

// me is who posts and answers there: the page, or the account.
func (r socialRow) me() person {
	if catalog[r.Toolkit].Targets != nil {
		return person{id: r.PageID, label: r.PageName}
	}
	return person{id: r.AccountRef, label: r.AccountLabel}
}

func (s *Service) runner(ctx context.Context, r socialRow) runner {
	return func(action string, args map[string]any) (json.RawMessage, error) {
		return s.provider.Execute(ctx, userRef(r.UserID), r.AccountID, action, args)
	}
}

// named makes sure an account has a name. Without one, what it wrote looks
// like someone else's.
func (s *Service) named(ctx context.Context, r socialRow) (socialRow, error) {
	if r.AccountLabel != "" || r.AccountRef != "" || catalog[r.Toolkit].Targets != nil {
		return r, nil
	}
	r.AccountLabel, r.AccountRef = s.whoAmI(ctx, r.UserID, catalog[r.Toolkit], r.AccountID)
	if r.AccountLabel == "" && r.AccountRef == "" {
		return r, fmt.Errorf("%s: the account has no name", r.Toolkit)
	}
	return r, s.repo.Rename(ctx, r.UserID, r.Toolkit, r.AccountLabel, r.AccountRef)
}

// onlyPage chooses the page by itself when there is just one.
func (s *Service) onlyPage(ctx context.Context, userID uuid.UUID, t Toolkit, accountID string) {
	if t.Targets == nil {
		return
	}
	row, err := s.repo.SocialOf(ctx, userID, t.Slug)
	if err != nil || row.PageID != "" {
		return
	}
	pages, err := s.targets(ctx, userID, t, accountID)
	if err != nil {
		log.Warn().Err(err).Str("toolkit", t.Slug).Msg("pages not listed")
		return
	}
	if len(pages) == 1 {
		if err := s.repo.SetPage(ctx, userID, t.Slug, pages[0]); err != nil {
			log.Warn().Err(err).Str("toolkit", t.Slug).Msg("page not chosen")
		}
	}
}

// SetSocial changes what is published at a social app by itself, whether its
// messages are shown, and the page.
func (s *Service) SetSocial(ctx context.Context, userID uuid.UUID, slug string, req SocialRequest) (ToolkitView, error) {
	t, err := toolkit(slug)
	if err != nil {
		return ToolkitView{}, err
	}
	if !t.social() {
		return ToolkitView{}, ErrUnknownToolkit
	}
	row, err := s.repo.SocialOf(ctx, userID, slug)
	if err != nil {
		return ToolkitView{}, err
	}
	if req.Page != nil {
		if t.Targets == nil {
			return ToolkitView{}, ErrPageNeeded
		}
		if _, ok := t.Targets.Config(req.Page.ID); !ok {
			return ToolkitView{}, ErrPageNeeded
		}
		page := Target{ID: req.Page.ID, Name: oneLine(req.Page.Name)}
		if page.Name == "" || len(page.Name) > maxTargetText {
			page.Name = page.ID
		}
		if err := s.repo.SetPage(ctx, userID, slug, page); err != nil {
			return ToolkitView{}, err
		}
		row.PageID = page.ID
	}
	on := func(b *bool) bool { return b != nil && *b }
	if row.needsPage() && (on(req.AutoStories) || on(req.AutoPosts) || on(req.AutoChannels)) {
		return ToolkitView{}, ErrPageNeeded
	}
	if err := s.repo.SetSocial(ctx, userID, slug, req); err != nil {
		return ToolkitView{}, err
	}
	s.tellInbox(ctx, userID)
	return s.one(ctx, userID, slug)
}
