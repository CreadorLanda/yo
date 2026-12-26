package creators

import (
	"context"
	"strings"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// ── what people are told ────────────────────────────────────────────────────

type notice string

const (
	noticeApproved notice = "creation.approved"
	noticeWaiting  notice = "creation.waiting" // approved, and its creator publishes it
	noticeRefused  notice = "creation.refused"
	noticeOff      notice = "creation.off"
	noticeInvite   notice = "testing.invite"
	noticeFeedback notice = "creation.feedback"
	noticeError    notice = "creation.error"
	noticeStrike   notice = "creator.strike"
	noticeClosed   notice = "creator.closed"
	noticeOpened   notice = "creator.opened"
	noticeAnswered notice = "creator.answered"
)

var noticeKinds = map[notice]activityfeed.Kind{
	noticeApproved: activityfeed.CreationApproved, noticeWaiting: activityfeed.CreationApproved, noticeRefused: activityfeed.CreationRefused,
	noticeOff: activityfeed.CreationOff, noticeInvite: activityfeed.CreationTestInvite, noticeFeedback: activityfeed.CreationFeedback,
	noticeError: activityfeed.CreationError, noticeStrike: activityfeed.CreatorStrike, noticeClosed: activityfeed.CreatorClosed, noticeOpened: activityfeed.CreatorOpened,
	noticeAnswered: activityfeed.CreatorAnswered,
}

// The words of each. {name} is the creation, {by} its creator and {text} what was
// said: the reason, the comment, the error.
var noticeWords = map[notice]struct{ title, body Words }{
	noticeApproved: {Words{PT: "{name} foi aprovado", EN: "{name} was approved"}, Words{PT: "Já está na galeria.", EN: "It is in the gallery now."}},
	noticeWaiting:  {Words{PT: "{name} foi aprovado", EN: "{name} was approved"}, Words{PT: "Pode publicá-lo quando quiser.", EN: "Publish it when you want to."}},
	noticeRefused:  {Words{PT: "{name} precisa de mudanças", EN: "{name} needs changes"}, Words{PT: "{text}", EN: "{text}"}},
	noticeOff:      {Words{PT: "{name} foi desligado", EN: "{name} was switched off"}, Words{PT: "{text}", EN: "{text}"}},
	noticeInvite:   {Words{PT: "Convite de {by} para testar {name}", EN: "{by} invites you to test {name}"}, Words{PT: "Antes de aceitar, veja o que vai ficar a saber.", EN: "Before you accept, see what they will know."}},
	noticeFeedback: {Words{PT: "Novo comentário sobre {name}", EN: "Somebody commented on {name}"}, Words{PT: "{text}", EN: "{text}"}},
	noticeError:    {Words{PT: "{name} deu um erro", EN: "{name} had an error"}, Words{PT: "{text}", EN: "{text}"}},
	noticeStrike:   {Words{PT: "Uma falta na sua conta de criador", EN: "A strike on your creator account"}, Words{PT: "{text} À terceira, a conta fecha.", EN: "{text} With the third, the account closes."}},
	noticeClosed:   {Words{PT: "A sua conta de criador foi fechada", EN: "Your creator account was closed"}, Words{PT: "{text}", EN: "{text}"}},
	noticeOpened:   {Words{PT: "A sua conta de criador está aberta outra vez", EN: "Your creator account is open again"}, Words{PT: "As suas criações voltaram ao que eram.", EN: "What you made is back as it was."}},
	noticeAnswered: {Words{PT: "A equipa do Zwo respondeu", EN: "The Zwo team answered you"}, Words{PT: "{text}", EN: "{text}"}},
}

func noticeText(kind notice, locale, name, by, text string) (title, body string) {
	lang := "en"
	if strings.HasPrefix(strings.ToLower(locale), "pt") {
		lang = "pt"
	}
	// A reason is a sentence, and what comes after it is another one.
	if text != "" && kind == noticeStrike && !strings.ContainsAny(text[len(text)-1:], ".?!") {
		text += "."
	}
	r := strings.NewReplacer("{name}", name, "{by}", by, "{text}", text)
	w := noticeWords[kind]
	return r.Replace(w.title.In(lang)), r.Replace(w.body.In(lang))
}

// notify tells a creator what happened to something of theirs. text is the reason
// or what was said, and id is empty when it is about the account.
func (s *Service) notify(ctx context.Context, c Creator, kind notice, id, text string) {
	s.send(ctx, c.UserID, c.Name, kind, id, text)
}

// invited tells somebody that they were asked to test something. They are told by
// the name that the creator goes by, and not whose account it is.
func (s *Service) invited(ctx context.Context, c Creator, user uuid.UUID, id string) {
	s.send(ctx, user, c.Name, noticeInvite, id, "")
}

func (s *Service) send(ctx context.Context, to uuid.UUID, by string, kind notice, id, text string) {
	if s.activity == nil {
		return
	}
	name := id
	if id != "" {
		n, err := s.repo.NameOf(ctx, id)
		if err != nil {
			log.Warn().Err(err).Str("kind", string(kind)).Msg("creators: a notice without a name")
		} else if n != "" {
			name = n
		}
	}
	locale := ""
	if s.locales != nil {
		locale = s.locales.UserLocale(ctx, to)
	}
	title, body := noticeText(kind, locale, name, by, activityfeed.Trim(text))
	preview := text
	if preview == "" {
		preview = name
	}
	data := map[string]string{"type": string(kind)}
	if id != "" {
		data["creation_id"] = id
	}
	s.activity.Record(ctx, activityfeed.Item{
		UserID: to, Kind: noticeKinds[kind], Detail: id, Preview: preview,
		Push: &activityfeed.Push{Category: "creators", Title: title, Body: body, Data: data, NativeOnly: s.live != nil && s.live.Online(to)},
	})
}

func (r *Repository) NameOf(ctx context.Context, id string) (name string, err error) {
	err = r.db.QueryRow(ctx, `SELECT name FROM creations WHERE id = $1`, id).Scan(&name)
	return name, missing(err, "name of a creation")
}
