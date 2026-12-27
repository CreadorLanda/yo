package events

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/eventtime"
)

// ErrNoFeed is a calendar link that was never given, or was ended.
var ErrNoFeed = errors.New("calendar_not_found")

// Locales says which language someone's app is in.
type Locales interface {
	UserLocale(ctx context.Context, userID uuid.UUID) string
}

type Service struct {
	repo     *Repository
	activity activityfeed.Recorder
	locales  Locales
	key      []byte
}

// NewService takes the server's secret, from which the key that signs calendar
// links is derived: a link can never pass for anything else the secret signs.
func NewService(repo *Repository, activity activityfeed.Recorder, locales Locales, secret []byte) *Service {
	return &Service{repo: repo, activity: activity, locales: locales, key: mac(secret, []byte("calendar-feed/v1"))}
}

func mac(key, msg []byte) []byte {
	h := hmac.New(sha256.New, key)
	h.Write(msg)
	return h.Sum(nil)
}

const batch = 100

// Tell reminds whoever is going to an event about to start, and tells them
// when it does. It answers how many events it told people about.
func (s *Service) Tell(ctx context.Context) (int, error) {
	told := 0
	for {
		list, claimed, err := s.repo.ClaimDue(ctx, time.Now(), batch)
		if err != nil {
			return told, err
		}
		for _, d := range list {
			s.activity.Record(ctx, s.items(ctx, d)...)
			told++
		}
		if claimed < batch {
			return told, nil
		}
	}
}

func (s *Service) items(ctx context.Context, d due) []activityfeed.Item {
	kind, typ := activityfeed.EventReminder, "event.reminder"
	if d.kind == eventtime.FireStart {
		kind, typ = activityfeed.EventStarting, "event.starting"
	}
	id := strconv.FormatInt(d.messageID, 10)
	title := d.chatTitle
	if title == "" {
		title = "ZwoSocial"
	}
	out := make([]activityfeed.Item, 0, len(d.people))
	for _, uid := range d.people {
		chat := d.chatID
		out = append(out, activityfeed.Item{
			UserID: uid, Kind: kind, ChatID: &chat, Detail: id,
			Push: &activityfeed.Push{
				Category: "events", Title: title, Body: pushBody(s.locales.UserLocale(ctx, uid), d),
				// Not message_id: that is how the app knows a push is a message.
				Data: map[string]string{"type": typ, "chat_id": chat.String(), "event_id": id},
			},
		})
	}
	return out
}

func isPT(locale string) bool { return strings.HasPrefix(strings.ToLower(locale), "pt") }

func pushBody(locale string, d due) string {
	pt := isPT(locale)
	if d.kind == eventtime.FireStart {
		if pt {
			return "Um evento está a começar agora"
		}
		return "An event is starting now"
	}
	if pt {
		return "Um evento começa daqui a " + span(d.minutes, true)
	}
	return "An event starts in " + span(d.minutes, false)
}

// span reads "30 min", "2 h", "1 dia".
func span(minutes int, pt bool) string {
	n := strconv.Itoa
	switch {
	case minutes >= 1440 && minutes%1440 == 0:
		d := minutes / 1440
		word := "day"
		if pt {
			word = "dia"
		}
		if d > 1 {
			word += "s"
		}
		return n(d) + " " + word
	case minutes < 60:
		return n(minutes) + " min"
	case minutes%60 == 0:
		return n(minutes/60) + " h"
	}
	return n(minutes/60) + " h " + n(minutes%60) + " min"
}

// ── The calendar link ───────────────────────────────────────────────────────

// The link is the feed's id and a signature over it.
const sigLen = 16

func (s *Service) token(id uuid.UUID) string {
	return base64.RawURLEncoding.EncodeToString(append(id[:], mac(s.key, id[:])[:sigLen]...))
}

func (s *Service) readToken(token string) (uuid.UUID, bool) {
	raw, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil || len(raw) != 16+sigLen {
		return uuid.Nil, false
	}
	id := uuid.UUID(raw[:16])
	return id, hmac.Equal(raw[16:], mac(s.key, id[:])[:sigLen])
}

func (s *Service) feed(id uuid.UUID, createdAt time.Time) *Feed {
	return &Feed{Path: FeedPath + s.token(id) + ".ics", CreatedAt: createdAt}
}

// Feed is the person's link, nil when they have none.
func (s *Service) Feed(ctx context.Context, userID uuid.UUID) (*Feed, error) {
	id, at, ok, err := s.repo.Feed(ctx, userID)
	if err != nil || !ok {
		return nil, err
	}
	return s.feed(id, at), nil
}

// NewFeed gives them a link, and any they had stops working.
func (s *Service) NewFeed(ctx context.Context, userID uuid.UUID) (*Feed, error) {
	id, at, err := s.repo.NewFeed(ctx, userID)
	if err != nil {
		return nil, err
	}
	return s.feed(id, at), nil
}

func (s *Service) EndFeed(ctx context.Context, userID uuid.UUID) error {
	return s.repo.DeleteFeed(ctx, userID)
}

// How far a calendar link looks, and how much it holds.
const (
	feedPast    = 30 * 24 * time.Hour
	feedAhead   = 366 * 24 * time.Hour
	feedEvents  = 500
	feedEntries = 5000
)

// Calendar is what a calendar link answers with.
func (s *Service) Calendar(ctx context.Context, token string) (string, error) {
	id, ok := s.readToken(token)
	if !ok {
		return "", ErrNoFeed
	}
	user, err := s.repo.FeedOwner(ctx, id)
	if err != nil {
		return "", err
	}
	now := time.Now()
	list, err := s.repo.Entries(ctx, user, now.Add(-feedPast), feedEvents)
	if err != nil {
		return "", err
	}
	return calendar(list, now, isPT(s.locales.UserLocale(ctx, user))), nil
}
