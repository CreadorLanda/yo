package integrations

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/crypto"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

// The messages people send at Instagram and to a Facebook page (#337). Neither
// tells us of one through the connector, so they are looked for from time to
// time. They stand among the chats of here, and are read and answered like
// them. A conversation is asked for when it is opened, passes through and is not
// kept. The first words of its last message are, for the list, closed so that
// only the person's phones open them.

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
	// sendLife is how long a photo on its way there can be fetched, and
	// photoLife how long the one it was made from is kept.
	sendLife  = 15 * time.Minute
	photoLife = time.Hour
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
			out.Apps = append(out.Apps, InboxApp{App: r.Toolkit, Account: r.me().label, Refused: r.Fails >= refusedAfter, InChats: r.InChats})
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
		if r.Unread > 0 && r.ArchivedAt == nil {
			out.Unread++
		}
	}
	return out, nil
}

func (r threadRow) view(now time.Time) ThreadView {
	v := ThreadView{
		ID: r.ID, App: r.Toolkit, Name: r.PersonName, LastAt: r.LastAt, Mine: r.Mine, Sealed: r.Sealed, Kind: r.LastKind, Unread: r.Unread,
		PinnedAt: r.PinnedAt, Muted: r.Muted, Archived: r.ArchivedAt != nil,
	}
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

// sealer closes the first words of a conversation's last message for the phones
// of its person. Without a phone to open them they are not kept.
func (s *Service) sealer(ctx context.Context, userID uuid.UUID) crypto.Sealer {
	if s.social.Phones == nil {
		return crypto.Sealer{}
	}
	keys, err := s.social.Phones.PhoneKeys(ctx, userID)
	if err == nil {
		var sealer crypto.Sealer
		if sealer, err = crypto.NewSealer(keys); err == nil {
			return sealer
		}
	}
	log.Warn().Err(err).Msg("words of messages not kept")
	return crypto.Sealer{}
}

// save keeps what is known of a conversation.
func (s *Service) save(ctx context.Context, sealer crypto.Sealer, t threadRow) (threadRow, error) {
	said := t.LastText
	if said != "" {
		var err error
		if t.Sealed, err = sealer.Seal(said); err != nil {
			return t, err
		}
	}
	t, err := s.repo.SaveThread(ctx, t)
	t.LastText = said
	return t, err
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
	switch {
	case len(news) > 0:
		s.tellNews(ctx, r, news)
	case err == nil && r.LookedAt == nil:
		// The first look fills the list, without any news in it.
		s.tellInbox(ctx, r.UserID)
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
	var due []chat
	for _, c := range chats {
		old, seen := known[c.ref]
		// They tell the time in seconds: right after a message, another one
		// may be hiding in the same second as the one we saw.
		settled := r.LookedAt == nil || r.LookedAt.Sub(old.UpdatedAt) > settleTime
		if (seen && settled && !c.updated.After(old.UpdatedAt)) || (!seen && now.Sub(c.updated) > threadLife) {
			continue
		}
		due = append(due, c)
	}
	// Whatever the list did not say is asked for, a few at a time.
	failed := make([]error, len(due))
	sealer := s.sealer(ctx, r.UserID)
	for from := 0; from < len(due); from += threadsAtOnce {
		at := make([]int, 0, threadsAtOnce)
		for i := from; i < min(from+threadsAtOnce, len(due)); i++ {
			if !due[i].told {
				at = append(at, i)
			}
		}
		each(at, func(i int) { due[i].says, _, failed[i] = n.messages(run, me, due[i].ref, "", false) })
	}

	var news []threadRow
	for i, c := range due {
		if failed[i] != nil {
			return news, failed[i]
		}
		old, seen := known[c.ref]
		t := old
		if !seen {
			t = threadRow{UserID: r.UserID, Toolkit: r.Toolkit, Ref: c.ref, LastAt: c.updated, ReadAt: c.updated}
			if r.LookedAt != nil {
				// It began since the last look, give or take what their clock
				// is off by. Whatever was there before the first one is not
				// news.
				t.ReadAt = r.LookedAt.Add(-2 * time.Minute)
			}
		}
		t.PersonID, t.PersonName, t.UpdatedAt = c.person.id, c.person.label, c.updated
		t.take(c.says, me)
		if !seen && r.LookedAt == nil {
			t.Unread, t.ReadAt = 0, t.LastAt
		}
		saved, err := s.save(ctx, sealer, t)
		if err != nil {
			return news, err
		}
		if saved.Unread > 0 && saved.LastInAt != nil && (old.LastInAt == nil || saved.LastInAt.After(*old.LastInAt)) {
			news = append(news, saved)
		}
	}
	return news, nil
}

// take reads what was said into a conversation, newest first: what came last and
// from whom, when the other person wrote, and how much of it is new.
func (t *threadRow) take(says []message, me person) {
	if len(says) == 0 {
		t.Unread = 0
		return
	}
	t.LastAt, t.Mine, t.Unread = says[0].at, says[0].by(me), 0
	t.LastText, t.Sealed, t.LastKind = activityfeed.Trim(oneLine(says[0].text)), "", says[0].attachment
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

// tellNews shows it in the open apps, and pushes it like a message of here, with
// the name of the app it came from. The words go closed in it: an Android phone
// opens them and shows them, and an iPhone says that there is a message.
func (s *Service) tellNews(ctx context.Context, r socialRow, news []threadRow) {
	s.tellInbox(ctx, r.UserID)
	loud := slices.DeleteFunc(slices.Clone(news), func(t threadRow) bool { return t.Muted })
	online := s.social.Live != nil && s.social.Live.Online(r.UserID)
	if online {
		now := time.Now()
		for _, t := range loud {
			s.social.Live.PublishJSON([]uuid.UUID{r.UserID}, "inbox.message", "", map[string]any{"type": "inbox.message", "thread": t.view(now)})
		}
	}
	if s.social.Push == nil || len(loud) == 0 {
		return
	}
	locale := ""
	if s.social.Locales != nil {
		locale = s.social.Locales.UserLocale(ctx, r.UserID)
	}
	send := s.social.Push.NotifyUser
	if online {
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
	if len(loud) > maxPushes {
		push(name, inboxWords(locale, "%d conversations with new messages", "%d conversas com mensagens novas", len(loud)), map[string]string{})
		return
	}
	for _, t := range loud {
		title := name
		if t.PersonName != "" {
			title = t.PersonName + " · " + name
		}
		body, data := t.inWords(locale), map[string]string{"thread_id": t.ID.String(), "unread": strconv.Itoa(t.Unread)}
		if t.Sealed != "" {
			// Without a body the phone is the one that writes it.
			body, data["sealed"], data["name"] = "", t.Sealed, t.PersonName
		}
		push(title, body, data)
	}
}

// inWords is what the last message is, for when what it says cannot be told.
func (r threadRow) inWords(locale string) string {
	words := map[string][2]string{
		"photo": {"Photo", "Foto"}, "video": {"Video", "Vídeo"}, "audio": {"Voice message", "Mensagem de voz"},
		"file": {"File", "Ficheiro"}, "sticker": {"Sticker", "Sticker"}, "share": {"Shared a post", "Partilhou uma publicação"},
		"story_mention": {"Mentioned you in their story", "Fez-lhe uma menção numa story"}, "story_reply": {"Replied to your story", "Respondeu à sua story"},
	}[r.LastKind]
	if words[0] == "" {
		words = [2]string{"New message", "Mensagem nova"}
	}
	return inboxWords(locale, words[0], words[1], 0)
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
// person is not told: the app itself does that, when it is opened there. older
// is the cursor of a page before the last one.
func (s *Service) Thread(ctx context.Context, userID, id uuid.UUID, older string) (ThreadPage, error) {
	t, r, err := s.at(ctx, userID, id)
	if err != nil {
		return ThreadPage{}, err
	}
	n, me := catalog[r.Toolkit].Network, r.me()
	says, next, err := n.messages(s.runner(ctx, r), me, t.Ref, older, true)
	if err != nil {
		return ThreadPage{}, s.unread(ctx, r, err)
	}
	if older == "" {
		was := t.Unread
		if len(says) > 0 {
			// By their clock, not ours.
			t.ReadAt = says[0].at
		}
		t.take(says, me)
		if t, err = s.save(ctx, s.sealer(ctx, userID), t); err != nil {
			return ThreadPage{}, err
		}
		if was > 0 {
			s.tellInbox(ctx, userID)
		}
	}
	can := n.can()
	can.Photo = can.Photo && s.canShare()
	out := ThreadPage{Thread: t.view(time.Now()), Messages: make([]MessageView, 0, len(says)), Next: next, Open: n.home(), MaxBytes: n.maxText(), Can: can}
	for _, m := range says {
		out.Messages = append(out.Messages, m.view(me))
	}
	slices.Reverse(out.Messages)
	return out, nil
}

func (m message) view(me person) MessageView {
	v := MessageView{
		ID: m.id, Mine: m.by(me), Text: m.text, At: m.at, Attachment: m.attachment,
		URL: m.file.url, Preview: m.file.preview, Width: m.file.width, Height: m.file.height, ReplyTo: m.quotes,
	}
	for _, r := range m.reactions {
		v.Reactions = append(v.Reactions, ReactionView{Emoji: r.emoji, Mine: r.by.id != "" && me.is(r.by.id, r.by.label)})
	}
	return v
}

// Keep pins, mutes or archives a conversation, here only.
func (s *Service) Keep(ctx context.Context, userID, id uuid.UUID, req ThreadRequest) (ThreadView, error) {
	t, err := s.repo.KeepThread(ctx, userID, id, req)
	if err != nil {
		return ThreadView{}, err
	}
	s.tellInbox(ctx, userID)
	return t.view(time.Now()), nil
}

// unread is an account that did not let its messages be read.
func (s *Service) unread(ctx context.Context, r socialRow, err error) error {
	if s.ended(ctx, r, err) {
		return ErrNotConnected
	}
	return err
}

// answerable is a conversation where the other person can still be answered,
// asking the app when we think that they cannot: they may have written since.
func (s *Service) answerable(ctx context.Context, userID uuid.UUID, t threadRow, r socialRow) (threadRow, error) {
	if t.open(time.Now()) && t.PersonID != "" {
		return t, nil
	}
	says, _, err := catalog[r.Toolkit].Network.messages(s.runner(ctx, r), r.me(), t.Ref, "", false)
	if err != nil {
		return t, s.unread(ctx, r, err)
	}
	t.take(says, r.me())
	if t, err = s.save(ctx, s.sealer(ctx, userID), t); err != nil {
		return t, err
	}
	if !t.open(time.Now()) || t.PersonID == "" {
		return t, ErrWindowClosed
	}
	return t, nil
}

// maxMessageID is longer than any id a message has there.
const maxMessageID = 1024

// Reply answers someone, within the 24 hours that Meta gives for it.
func (s *Service) Reply(ctx context.Context, userID, id uuid.UUID, req ReplyRequest) (MessageView, ThreadView, error) {
	text := strings.TrimSpace(req.Text)
	t, r, err := s.at(ctx, userID, id)
	if err != nil {
		return MessageView{}, ThreadView{}, err
	}
	n, me := catalog[r.Toolkit].Network, r.me()
	photo := req.Media != nil
	if (text == "") != photo || len(text) > n.maxText() || len(req.ReplyTo) > maxMessageID {
		return MessageView{}, ThreadView{}, ErrInvalidText
	}
	if photo && !(n.can().Photo && s.canShare()) {
		return MessageView{}, ThreadView{}, ErrUnavailable
	}
	if !n.can().Quote || photo {
		req.ReplyTo = ""
	}
	// Once it is on its way, someone closing the app does not change that.
	ctx = context.WithoutCancel(ctx)
	if t, err = s.answerable(ctx, userID, t, r); err != nil {
		return MessageView{}, ThreadView{}, err
	}
	run := s.runner(ctx, r)
	var mid string
	if photo {
		address, err := s.photoFor(ctx, userID, *req.Media)
		if err != nil {
			return MessageView{}, ThreadView{}, err
		}
		mid, err = n.sendPhoto(run, me, t.PersonID, address)
		if err = s.notSent(ctx, r, t, err); err != nil {
			return MessageView{}, ThreadView{}, err
		}
		t.LastKind = "photo"
	} else {
		mid, err = n.send(run, me, t.PersonID, text, req.ReplyTo)
		if err = s.notSent(ctx, r, t, err); err != nil {
			return MessageView{}, ThreadView{}, err
		}
		t.LastKind = ""
	}
	// They count in seconds: a message right after ours is not before it.
	now := time.Now().UTC().Truncate(time.Second)
	t.LastAt, t.Mine, t.Unread, t.LastText, t.Sealed = now, true, 0, activityfeed.Trim(oneLine(text)), ""
	if t.LastInAt != nil {
		t.ReadAt = *t.LastInAt
	}
	if t, err = s.save(ctx, s.sealer(ctx, userID), t); err != nil {
		// It is out. Only our list is behind, until the next look.
		log.Warn().Err(err).Msg("reply not in the list")
	}
	_ = s.repo.Touch(ctx, userID, r.Toolkit)
	s.tellInbox(ctx, userID)
	if mid == "" {
		mid = "sent-" + uuid.NewString()
	}
	return MessageView{ID: mid, Mine: true, Text: text, At: now, Attachment: t.LastKind, ReplyTo: req.ReplyTo}, t.view(now), nil
}

// notSent is what an answer that failed means to the person.
func (s *Service) notSent(ctx context.Context, r socialRow, t threadRow, err error) error {
	switch {
	case err == nil:
		return nil
	case errors.Is(err, ErrWindowClosed):
		if err := s.repo.CloseThread(ctx, t.ID); err != nil {
			log.Warn().Err(err).Msg("conversation not closed")
		}
		s.tellInbox(ctx, r.UserID)
		return ErrWindowClosed
	case errors.Is(err, connectors.ErrAction), errors.Is(err, connectors.ErrLater), errors.Is(err, connectors.ErrNotFound):
		return s.unread(ctx, r, err)
	}
	return fmt.Errorf("%w: %w", ErrReplyUnknown, err)
}

// photoFor makes a photo ready and says where the app can fetch it, for a while.
// It is not told to anyone else.
func (s *Service) photoFor(ctx context.Context, userID, media uuid.UUID) (string, error) {
	video, _, err := s.social.Files.Own(ctx, userID, media)
	if err == nil && video {
		err = ErrFileFormat
	}
	if err != nil {
		return "", err
	}
	if err := s.social.Files.DropAt(ctx, userID, media, time.Now().Add(photoLife)); err != nil {
		return "", err
	}
	token, err := randomToken()
	if err != nil {
		return "", err
	}
	id, err := s.repo.AddSend(ctx, userID, token, time.Now().Add(sendLife))
	if err != nil {
		return "", err
	}
	dir := s.shareDir(id)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", fmt.Errorf("photo folder: %w", err)
	}
	const name = "0-0.jpg"
	if err := s.social.Files.Flatten(ctx, userID, FileRequest{Media: &media, Whole: true}, filepath.Join(dir, name)); err != nil {
		_ = os.RemoveAll(dir)
		return "", err
	}
	return s.social.PublicURL + "/integrations/shared/" + token + "/" + name, nil
}

// React leaves an emoji on a message, or takes it back when empty.
func (s *Service) React(ctx context.Context, userID, id uuid.UUID, req ReactRequest) error {
	t, r, err := s.at(ctx, userID, id)
	if err != nil {
		return err
	}
	n := catalog[r.Toolkit].Network
	if !n.can().React {
		return ErrUnavailable
	}
	if len(req.Message) > maxMessageID || len(req.Emoji) > 64 || (req.Emoji != "" && isWord(req.Emoji)) {
		return ErrInvalidText
	}
	ctx = context.WithoutCancel(ctx)
	if t, err = s.answerable(ctx, userID, t, r); err != nil {
		return err
	}
	return s.notSent(ctx, r, t, n.react(s.runner(ctx, r), r.me(), t.PersonID, req.Message, req.Emoji))
}
