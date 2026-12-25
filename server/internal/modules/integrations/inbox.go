package integrations

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

// The messages people send at Instagram and to a Facebook page (#337). Neither
// tells us of one through the connector, so they are looked for from time to
// time. What was said is asked for only when the person opens a conversation,
// and is not kept.

const (
	// maxThreads is how many conversations the list shows.
	maxThreads = 100
	// threadLife is how long a conversation nobody writes in is kept.
	threadLife = 30 * 24 * time.Hour
	// settleTime is how long after its last message a conversation is looked at
	// once more, even with nothing newer in the list.
	settleTime = 30 * time.Second
	// lookLease is how long a look may take.
	lookLease = 3 * time.Minute
	// maxPushes is how many conversations one look can buzz about. With more,
	// it is one push for all.
	maxPushes = 3
)

// Inbox is every conversation, the latest first.
func (s *Service) Inbox(ctx context.Context, userID uuid.UUID) (InboxView, error) {
	out := InboxView{Threads: []ThreadView{}, Apps: []InboxApp{}}
	apps, err := s.repo.Social(ctx, userID)
	if err != nil {
		return out, err
	}
	for _, r := range apps {
		if r.Inbox && !r.needsPage() {
			out.Apps = append(out.Apps, InboxApp{App: r.Toolkit, Account: r.me().label, Refused: r.Fails >= refusedAfter})
		}
	}
	if len(out.Apps) == 0 {
		return out, nil
	}
	rows, err := s.repo.Threads(ctx, userID, "", maxThreads)
	if err != nil {
		return out, err
	}
	for _, r := range rows {
		out.Threads = append(out.Threads, r.view(time.Now()))
		if r.Unread > 0 {
			out.Unread++
		}
	}
	return out, nil
}

func (r threadRow) view(now time.Time) ThreadView {
	v := ThreadView{ID: r.ID, App: r.Toolkit, Name: r.PersonName, LastAt: r.LastAt, Mine: r.Mine, Unread: r.Unread}
	if r.open(now) {
		until := r.LastInAt.Add(replyWindow)
		v.ReplyUntil = &until
	}
	return v
}

// open says whether the other person can still be answered.
func (r threadRow) open(now time.Time) bool {
	return r.LastInAt != nil && now.Before(r.LastInAt.Add(replyWindow))
}

// ── Looking ─────────────────────────────────────────────────────────────────

// LookNow looks for messages for someone who is looking at them, unless it was
// done just now.
func (s *Service) LookNow(ctx context.Context, userID uuid.UUID) (InboxView, error) {
	apps, err := s.repo.Social(ctx, userID)
	if err != nil {
		return InboxView{}, err
	}
	var wg sync.WaitGroup
	for _, r := range apps {
		if !r.Inbox || r.needsPage() || (r.LookedAt != nil && time.Since(*r.LookedAt) < 20*time.Second) {
			continue
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			s.look(ctx, r)
		}()
	}
	wg.Wait()
	return s.Inbox(ctx, userID)
}

// look asks one account for what is new, and says when to ask again.
func (s *Service) look(ctx context.Context, r socialRow) {
	key := "integrations:look:" + r.UserID.String() + ":" + r.Toolkit
	if s.once != nil {
		if first, err := s.once.Claim(ctx, key, lookLease); err != nil || !first {
			return
		}
		defer func() { _ = s.once.Release(context.WithoutCancel(ctx), key) }()
	}
	news, err := s.seek(ctx, r)
	if ctx.Err() != nil {
		return
	}
	if err != nil {
		log.Warn().Err(err).Str("toolkit", r.Toolkit).Msg("messages not looked for")
		if s.ended(ctx, r, err) {
			return
		}
	}
	if err := s.repo.Looked(ctx, r.UserID, r.Toolkit, err == nil, len(news) > 0, time.Now().Add(s.rest(r, err, len(news) > 0))); err != nil {
		log.Error().Err(err).Msg("look not saved")
	}
	if len(news) > 0 {
		s.tellNews(ctx, r, news)
	}
}

// forgetThreads drops the conversations nobody has written in for threadLife.
func (s *Service) forgetThreads(ctx context.Context) {
	if err := s.repo.PurgeThreads(ctx, threadLife); err != nil && ctx.Err() == nil {
		log.Warn().Err(err).Msg("old conversations not forgotten")
	}
}

// rest is how long to leave an account alone: less while someone is writing,
// more when nobody has for a day, and much more when it says no.
func (s *Service) rest(r socialRow, err error, news bool) time.Duration {
	every := s.social.Every
	switch {
	case err != nil:
		return min(every<<min(r.Fails+1, 8), 12*time.Hour)
	case news, r.NewsAt != nil && time.Since(*r.NewsAt) < 20*time.Minute:
		return max(every/5, time.Minute)
	case r.LookedAt != nil && (r.NewsAt == nil || time.Since(*r.NewsAt) > 24*time.Hour):
		return 3 * every
	}
	return every
}

// ended says whether a look failed because the account is not connected
// anymore, and does what there is to do about it.
func (s *Service) ended(ctx context.Context, r socialRow, err error) bool {
	if !errors.Is(err, connectors.ErrAction) && !errors.Is(err, connectors.ErrNotFound) {
		return false
	}
	acc, err := s.provider.Account(ctx, userRef(r.UserID), r.AccountID)
	switch {
	case err == nil && acc.Status == connectors.StatusFailed, errors.Is(err, connectors.ErrNotFound):
		if err := s.expire(ctx, r.AccountID); err != nil {
			log.Warn().Err(err).Str("toolkit", r.Toolkit).Msg("ended account not marked")
			return false
		}
		return true
	}
	return false
}

// seek finds the conversations where someone wrote since the last look.
func (s *Service) seek(ctx context.Context, r socialRow) ([]threadRow, error) {
	r, err := s.named(ctx, r)
	if err != nil {
		return nil, err
	}
	n, run, me := catalog[r.Toolkit].Network, s.runner(ctx, r), r.me()
	chats, err := n.chats(run, me)
	if err != nil {
		return nil, err
	}
	rows, err := s.repo.Threads(ctx, r.UserID, r.Toolkit, 1000)
	if err != nil {
		return nil, err
	}
	known := make(map[string]threadRow, len(rows))
	for _, t := range rows {
		known[t.Ref] = t
	}

	now := time.Now()
	var news []threadRow
	for _, c := range chats {
		old, seen := known[c.ref]
		// They tell the time in seconds: right after a message, another one
		// may be hiding in the same second as the one we saw.
		settled := r.LookedAt == nil || r.LookedAt.Sub(old.UpdatedAt) > settleTime
		if (seen && settled && !c.updated.After(old.UpdatedAt)) || (!seen && now.Sub(c.updated) > threadLife) {
			continue
		}
		t := threadRow{
			UserID: r.UserID, Toolkit: r.Toolkit, Ref: c.ref, PersonID: c.person.id, PersonName: c.person.label,
			UpdatedAt: c.updated, LastAt: c.updated, ReadAt: c.updated,
		}
		switch {
		case seen:
			t.ReadAt, t.LastInAt = old.ReadAt, old.LastInAt
		case r.LookedAt != nil:
			// It began since the last look, give or take what their clock is
			// off by. Whatever was there before the first one is not news.
			t.ReadAt = r.LookedAt.Add(-2 * time.Minute)
		}
		says := c.says
		if !c.told && (seen || now.Sub(c.updated) < replyWindow) {
			if says, err = n.messages(run, me, c.ref, false); err != nil {
				return news, err
			}
		}
		t.take(says, me)
		if !seen && r.LookedAt == nil {
			t.Unread, t.ReadAt = 0, t.LastAt
		}
		saved, err := s.repo.SaveThread(ctx, t)
		if err != nil {
			return news, err
		}
		if saved.Unread > 0 && saved.LastInAt != nil && (old.LastInAt == nil || saved.LastInAt.After(*old.LastInAt)) {
			news = append(news, saved)
		}
	}
	return news, nil
}

// take reads what was said into a conversation, newest first: who spoke last,
// when the other person did, and how much of it is new to the person.
func (t *threadRow) take(says []message, me person) {
	if len(says) == 0 {
		t.Unread = 0
		return
	}
	t.LastAt, t.Mine, t.Unread = says[0].at, says[0].by(me), 0
	answered := false
	for _, m := range says {
		if m.by(me) {
			answered = true
			continue
		}
		if t.LastInAt == nil || m.at.After(*t.LastInAt) {
			t.LastInAt = &m.at
		}
		if t.PersonID == "" {
			t.PersonID = m.from.id
		}
		if t.PersonName == "" {
			t.PersonName = m.from.label
		}
		if !answered && m.at.After(t.ReadAt) {
			t.Unread++
		}
	}
}

// tellNews shows it in the open apps, and pushes it. A push names the app and
// who wrote, and not what: we did not ask.
func (s *Service) tellNews(ctx context.Context, r socialRow, news []threadRow) {
	s.tellInbox(ctx, r.UserID)
	if s.social.Push == nil {
		return
	}
	locale := ""
	if s.social.Locales != nil {
		locale = s.social.Locales.UserLocale(ctx, r.UserID)
	}
	send := s.social.Push.NotifyUser
	if s.social.Live != nil && s.social.Live.Online(r.UserID) {
		// The open app shows it by itself. On Android it can be in the
		// background with its connection open, where only a push shows.
		send = s.social.Push.NotifyUserNative
	}
	name := catalog[r.Toolkit].Name
	push := func(title, body string, data map[string]string) {
		data["type"], data["app"] = "inbox.message", r.Toolkit
		if err := send(ctx, r.UserID, "messages", title, body, data); err != nil {
			log.Warn().Err(err).Str("toolkit", r.Toolkit).Msg("message push not sent")
		}
	}
	if len(news) > maxPushes {
		push(name, inboxWords(locale, "%d conversations with new messages", "%d conversas com mensagens novas", len(news)), map[string]string{})
		return
	}
	for _, t := range news {
		title := name
		if t.PersonName != "" {
			title += " · " + t.PersonName
		}
		body := inboxWords(locale, "New message. You have 24 hours to reply", "Mensagem nova. Tens 24 horas para responder", 0)
		if t.Unread > 1 {
			body = inboxWords(locale, "%d new messages. You have 24 hours to reply", "%d mensagens novas. Tens 24 horas para responder", t.Unread)
		}
		push(title, body, map[string]string{"thread_id": t.ID.String(), "unread": strconv.Itoa(t.Unread)})
	}
}

func inboxWords(locale, en, pt string, n int) string {
	words := en
	if isPT(locale) {
		words = pt
	}
	if strings.Contains(words, "%d") {
		return fmt.Sprintf(words, n)
	}
	return words
}

// tellInbox makes the open apps ask for the list again.
func (s *Service) tellInbox(ctx context.Context, userID uuid.UUID) {
	if s.social.Live != nil {
		s.social.Live.PublishJSON([]uuid.UUID{userID}, "inbox.changed", "", map[string]any{"type": "inbox.changed"})
	}
}

// ── One conversation ────────────────────────────────────────────────────────

// at is a conversation with the account it is with.
func (s *Service) at(ctx context.Context, userID, id uuid.UUID) (threadRow, socialRow, error) {
	t, err := s.repo.Thread(ctx, userID, id)
	if err != nil {
		return t, socialRow{}, err
	}
	r, err := s.repo.SocialOf(ctx, userID, t.Toolkit)
	if err != nil {
		return t, r, err
	}
	r, err = s.named(ctx, r)
	return t, r, err
}

// Thread is what was said, asked for now, and reading it reads it. The other
// person is not told: the app itself does that, when it is opened there.
func (s *Service) Thread(ctx context.Context, userID, id uuid.UUID) (ThreadPage, error) {
	t, r, err := s.at(ctx, userID, id)
	if err != nil {
		return ThreadPage{}, err
	}
	n, me := catalog[r.Toolkit].Network, r.me()
	says, err := n.messages(s.runner(ctx, r), me, t.Ref, true)
	if err != nil {
		return ThreadPage{}, s.unread(ctx, r, err)
	}
	was := t.Unread
	if len(says) > 0 {
		// By their clock, not ours.
		t.ReadAt = says[0].at
	}
	t.take(says, me)
	if t, err = s.repo.SaveThread(ctx, t); err != nil {
		return ThreadPage{}, err
	}
	if was > 0 {
		s.tellInbox(ctx, userID)
	}
	out := ThreadPage{Thread: t.view(time.Now()), Messages: make([]MessageView, 0, len(says)), Open: n.home(), MaxBytes: n.maxText()}
	for _, m := range says {
		out.Messages = append(out.Messages, MessageView{ID: m.id, Mine: m.by(me), Text: m.text, At: m.at, Attachment: m.attachment})
	}
	slices.Reverse(out.Messages)
	return out, nil
}

// unread is an account that did not let its messages be read.
func (s *Service) unread(ctx context.Context, r socialRow, err error) error {
	if s.ended(ctx, r, err) {
		return ErrNotConnected
	}
	return err
}

// Reply answers someone, within the 24 hours that Meta gives for it.
func (s *Service) Reply(ctx context.Context, userID, id uuid.UUID, text string) (MessageView, ThreadView, error) {
	text = strings.TrimSpace(text)
	t, r, err := s.at(ctx, userID, id)
	if err != nil {
		return MessageView{}, ThreadView{}, err
	}
	n, me := catalog[r.Toolkit].Network, r.me()
	if text == "" || len(text) > n.maxText() {
		return MessageView{}, ThreadView{}, ErrInvalidText
	}
	// Once it is on its way, someone closing the app does not change that.
	ctx = context.WithoutCancel(ctx)
	run := s.runner(ctx, r)
	if !t.open(time.Now()) || t.PersonID == "" {
		// They may have written since the last look.
		says, err := n.messages(run, me, t.Ref, false)
		if err != nil {
			return MessageView{}, ThreadView{}, s.unread(ctx, r, err)
		}
		t.take(says, me)
		if t, err = s.repo.SaveThread(ctx, t); err != nil {
			return MessageView{}, ThreadView{}, err
		}
		if !t.open(time.Now()) || t.PersonID == "" {
			return MessageView{}, ThreadView{}, ErrWindowClosed
		}
	}
	mid, err := n.send(run, me, t.PersonID, text)
	if errors.Is(err, ErrWindowClosed) {
		if err := s.repo.CloseThread(ctx, t.ID); err != nil {
			log.Warn().Err(err).Msg("conversation not closed")
		}
		s.tellInbox(ctx, userID)
		return MessageView{}, ThreadView{}, ErrWindowClosed
	}
	if err != nil && !errors.Is(err, connectors.ErrAction) && !errors.Is(err, connectors.ErrLater) && !errors.Is(err, connectors.ErrNotFound) {
		return MessageView{}, ThreadView{}, fmt.Errorf("%w: %w", ErrReplyUnknown, err)
	}
	if err != nil {
		return MessageView{}, ThreadView{}, s.unread(ctx, r, err)
	}
	now := time.Now().UTC()
	t.LastAt, t.Mine, t.Unread = now, true, 0
	if t.LastInAt != nil {
		t.ReadAt = *t.LastInAt
	}
	if t, err = s.repo.SaveThread(ctx, t); err != nil {
		// It is out. Only our list is behind, until the next look.
		log.Warn().Err(err).Msg("reply not in the list")
	}
	_ = s.repo.Touch(ctx, userID, r.Toolkit)
	s.tellInbox(ctx, userID)
	if mid == "" {
		mid = "sent-" + uuid.NewString()
	}
	return MessageView{ID: mid, Mine: true, Text: text, At: now}, t.view(now), nil
}
