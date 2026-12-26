package activity

import (
	"context"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
)

// Broadcaster reaches someone's open apps.
type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
}

// Notifier sends a push. The notifications service, behind an interface.
type Notifier interface {
	NotifyUser(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
	NotifyUserNative(ctx context.Context, userID uuid.UUID, category, title, body string, data map[string]string) error
	// Wants says whether a push with this data would reach them, given who and
	// what they chose to hear from.
	Wants(ctx context.Context, userID uuid.UUID, category string, data map[string]string) bool
}

// Locales says which language someone's app is in ("pt", "en"), so a push
// reads in it. Empty when unknown: English.
type Locales interface {
	UserLocale(ctx context.Context, userID uuid.UUID) string
}

type Service struct {
	repo        *Repository
	broadcaster Broadcaster
	push        Notifier
	locales     Locales

	// When each person was last pushed about new parts of each collab. A
	// story many people add to would otherwise buzz once per part (#654).
	collabMu     sync.Mutex
	collabPushed map[collabKey]collabPush
	now          func() time.Time

	groups groupPushes
}

type collabKey struct{ user, collab uuid.UUID }

// collabPush is the last push about a collab's new parts: when, and the
// entry it was for, so the next one can count who added since.
type collabPush struct {
	at     time.Time
	itemID int64
}

// CollabPushWindow is how long after one push about new parts of a collab
// the next ones stay quiet. They still reach the activity tab.
const CollabPushWindow = 3 * time.Minute

func NewService(repo *Repository) *Service {
	return &Service{repo: repo, collabPushed: map[collabKey]collabPush{}, now: time.Now}
}

// WithLocales lets pushes read in each person's language.
func (s *Service) WithLocales(l Locales) *Service {
	s.locales = l
	return s
}

func (s *Service) WithBroadcaster(b Broadcaster) *Service {
	s.broadcaster = b
	return s
}

func (s *Service) WithNotifier(n Notifier) *Service {
	s.push = n
	return s
}

const pageMax = 50

// List is a page the way released apps ask for it, from an entry's id.
func (s *Service) List(ctx context.Context, userID uuid.UUID, before int64, limit int) (Page, error) {
	return s.ListPage(ctx, userID, PageRequest{Before: before, Limit: limit})
}

func (s *Service) ListPage(ctx context.Context, userID uuid.UUID, req PageRequest) (Page, error) {
	if req.Limit <= 0 || req.Limit > pageMax {
		req.Limit = 30
	}
	items, err := s.repo.List(ctx, userID, req)
	if err != nil {
		return Page{}, err
	}
	var next int64
	if len(items) > 0 {
		next = items[len(items)-1].Seq
	}
	unread, err := s.repo.Unread(ctx, userID)
	if err != nil {
		return Page{}, err
	}
	return Page{Items: items, Unread: unread, Next: next}, nil
}

func (s *Service) Unread(ctx context.Context, userID uuid.UUID) (int, error) {
	return s.repo.Unread(ctx, userID)
}

func (s *Service) MarkRead(ctx context.Context, userID uuid.UUID, req ReadRequest) error {
	if len(req.IDs) > 500 {
		req.IDs = req.IDs[:500]
	}
	if req.Kind != "" && !req.All {
		if err := s.repo.MarkKindRead(ctx, userID, req); err != nil {
			return err
		}
	}
	return s.repo.MarkRead(ctx, userID, req.IDs, req.All)
}

// Record stores each item, shows it live and pushes it. Nobody is told about
// what they did themselves. Failures are logged, never returned: activity
// must not fail the comment or post that caused it. What each person chose not
// to be told ([Level]) is left out here, whoever caused it.
func (s *Service) Record(ctx context.Context, items ...activityfeed.Item) {
	for _, it := range s.chosen(ctx, items) {
		if it.ActorID != nil && *it.ActorID == it.UserID {
			continue
		}
		it.Preview = activityfeed.Trim(it.Preview)
		if it.Member != nil {
			s.recordShared(ctx, it)
			continue
		}
		if it.Topic != nil {
			s.recordTopic(ctx, it)
			continue
		}
		id, err := s.repo.Insert(ctx, it)
		if err != nil {
			log.Warn().Err(err).Str("kind", string(it.Kind)).Msg("activity not recorded")
			// A missed call or a new sign-in must reach the phone even so.
			s.pushOwn(ctx, it, 0)
			continue
		}
		if it.Read {
			continue
		}
		full, err := s.repo.One(ctx, id)
		if err != nil {
			s.pushOwn(ctx, it, id)
			continue
		}
		s.publish(it.UserID, "activity.new", full)
		if it.Push != nil {
			s.pushOwn(ctx, it, id)
		} else if s.push != nil && !it.Silent {
			s.pushItem(ctx, it, full)
		}
	}
}

// publish shows an entry in the person's open apps.
func (s *Service) publish(userID uuid.UUID, typ string, full Item) {
	if s.broadcaster != nil {
		s.broadcaster.PublishJSON([]uuid.UUID{userID}, typ, "", map[string]any{"type": typ, "item": full})
	}
}

// pushOwn sends the push an entry brought with it, naming the entry when there
// is one. Nothing for an entry without a push of its own, or a silent one.
func (s *Service) pushOwn(ctx context.Context, it activityfeed.Item, id int64) {
	if s.push == nil || it.Push == nil || it.Silent {
		return
	}
	// Copied: whoever records one thing for many people shares the map.
	data := make(map[string]string, len(it.Push.Data)+1)
	for k, v := range it.Push.Data {
		data[k] = v
	}
	if id > 0 {
		data["activity_id"] = itoa(id)
	}
	data = pushfrom.Mark(data, comesFrom(it)...)
	send := s.push.NotifyUser
	if it.Push.NativeOnly {
		send = s.push.NotifyUserNative
	}
	if err := send(ctx, it.UserID, it.Push.Category, it.Push.Title, it.Push.Body, data); err != nil {
		log.Warn().Err(err).Str("kind", string(it.Kind)).Msg("activity push not sent")
	}
}

func (s *Service) pushItem(ctx context.Context, it activityfeed.Item, full Item) {
	locale := ""
	if s.locales != nil {
		locale = s.locales.UserLocale(ctx, it.UserID)
	}
	title, body := pushText(full, locale)
	if it.Topic != nil {
		title, body = it.Topic.Text(full.People, full.Preview, locale)
	}
	if it.Kind == activityfeed.StoryCollabContribution && it.CollabID != nil {
		if !s.heard(ctx, it) {
			return
		}
		var ok bool
		if title, body, ok = s.groupedContribution(ctx, it, full, locale); !ok {
			return
		}
	}
	_ = s.push.NotifyUser(ctx, it.UserID, pushCategory(it.Kind), title, body, pushfrom.Mark(pushData(full), comesFrom(it)...))
}

// heard says whether the person is notified of whoever caused this. Asked before
// an entry takes its turn among many: someone who was not chosen would keep
// quiet the ones who were.
func (s *Service) heard(ctx context.Context, it activityfeed.Item) bool {
	return s.push.Wants(ctx, it.UserID, pushCategory(it.Kind), pushfrom.Mark(nil, comesFrom(it)...))
}

// comesFrom is who or what an entry can be chosen by, for someone who is only
// notified of some. An anonymous one has no person to say.
func comesFrom(it activityfeed.Item) []string {
	if it.Kind == activityfeed.ChatNoContact {
		return []string{pushfrom.Everyone}
	}
	from := []string{
		pushfrom.ID(pushfrom.Person, it.ActorID),
		pushfrom.ID(pushfrom.Group, it.ChatID),
		pushfrom.ID(pushfrom.Channel, it.ChannelID),
	}
	if strings.HasPrefix(string(it.Kind), "game_") && it.Detail != "" {
		from = append(from, pushfrom.Of(pushfrom.Game, it.Detail))
	}
	return from
}

// groupedContribution decides whether a new part of a collab is pushed, and
// with what words: once per window, naming how many people added since the
// last push when it is more than one.
func (s *Service) groupedContribution(ctx context.Context, it activityfeed.Item, full Item, locale string) (string, string, bool) {
	key := collabKey{it.UserID, *it.CollabID}
	now := s.now()
	s.collabMu.Lock()
	last, seen := s.collabPushed[key]
	if seen && now.Sub(last.at) < CollabPushWindow {
		s.collabMu.Unlock()
		return "", "", false
	}
	s.collabPushed[key] = collabPush{at: now, itemID: full.ID}
	// Forget windows long gone, so the map does not grow without end.
	for k, p := range s.collabPushed {
		if now.Sub(p.at) > time.Hour {
			delete(s.collabPushed, k)
		}
	}
	s.collabMu.Unlock()

	title, body := pushText(full, locale)
	if !seen || now.Sub(last.at) > time.Hour {
		return title, body, true
	}
	if n, err := s.repo.CollabActorsAfter(ctx, it.UserID, *it.CollabID, last.itemID); err == nil && n > 1 {
		title, body = collabTitle(full.Preview, locale), manyAdded(n, locale)
	}
	return title, body, true
}

// pushCategory keeps each kind under the switch people already have.
func pushCategory(k activityfeed.Kind) string {
	switch k {
	case activityfeed.AppEvent, activityfeed.AppExpired:
		return "apps"
	case activityfeed.ChannelLive:
		return "lives"
	case activityfeed.ChannelPost,
		activityfeed.ChannelCommentReply, activityfeed.ChannelCommentMention:
		return "channels"
	case activityfeed.BotVerified, activityfeed.BotRejected:
		return "bots"
	default:
		return "stories"
	}
}

func pushData(it Item) map[string]string {
	d := map[string]string{
		"type":        "activity",
		"activity_id": itoa(it.ID),
		"kind":        it.Kind,
	}
	set := func(k string, v *uuid.UUID) {
		if v != nil {
			d[k] = v.String()
		}
	}
	set("story_id", it.StoryID)
	set("channel_id", it.ChannelID)
	set("post_id", it.PostID)
	set("channel_comment_id", it.ChannelCommentID)
	set("live_id", it.LiveID)
	set("collab_id", it.CollabID)
	if it.Kind == string(activityfeed.BotVerified) || it.Kind == string(activityfeed.BotRejected) {
		// Which bot, for the page a tap opens.
		d["detail"] = it.Detail
	}
	if it.StoryCommentID != nil {
		d["story_comment_id"] = itoa(*it.StoryCommentID)
	}
	if it.PostCommentID != nil {
		d["post_comment_id"] = itoa(*it.PostCommentID)
	}
	if it.Kind == string(activityfeed.AppEvent) || it.Kind == string(activityfeed.AppExpired) {
		// Which app, and what a tap opens.
		d["detail"] = it.Detail
		if it.topic != "" {
			// Hashed: the phones take 64 bytes, and a repository can be longer.
			d[collapseKey] = "app:" + uuid.NewSHA1(uuid.Nil, []byte(it.topic)).String()
		}
	}
	if about := it.about(); it.grouped && about != nil {
		// The newer count takes the place of the older one on the phone.
		d[collapseKey] = it.Kind + ":" + about.String()
	}
	return d
}

func itoa(n int64) string { return strconv.FormatInt(n, 10) }
