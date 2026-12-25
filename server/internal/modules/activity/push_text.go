package activity

import (
	"strconv"
	"strings"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// isPT is whether a push should read in Portuguese. The app sends its
// language with the push token ("pt", "pt-BR", "en"); anything else, or
// nothing, is English.
func isPT(locale string) bool {
	return strings.HasPrefix(strings.ToLower(strings.TrimSpace(locale)), "pt")
}

// pushText is an entry's push, in the person's language (#654).
func pushText(it Item, locale string) (title, body string) {
	pt := isPT(locale)
	pick := func(en, ptText string) string {
		if pt {
			return ptText
		}
		return en
	}
	who := pick("Someone", "Alguém")
	if it.Actor != nil {
		who = it.Actor.Name
		if who == "" {
			who = "@" + it.Actor.Username
		}
	}
	quote := func(base string) string {
		if it.Preview == "" {
			return base
		}
		return base + ": " + it.Preview
	}
	// A collab's name, quoted, or the words for an unnamed one.
	named := func(en, ptText, enUnnamed, ptUnnamed string) string {
		if it.Preview == "" {
			return pick(enUnnamed, ptUnnamed)
		}
		return pick(en, ptText) + " “" + it.Preview + "”"
	}
	switch activityfeed.Kind(it.Kind) {
	case activityfeed.StoryMention:
		return who, pick("Mentioned you in their story", "Mencionou-te numa story")
	case activityfeed.StoryReshared:
		return who, pick("Added your story to their status", "Adicionou a tua story ao estado")
	case activityfeed.StoryCommentReply, activityfeed.ChannelCommentReply:
		return who, quote(pick("Replied to your comment", "Respondeu ao teu comentário"))
	case activityfeed.StoryCommentMention, activityfeed.ChannelCommentMention:
		return who, quote(pick("Mentioned you in a comment", "Mencionou-te num comentário"))
	case activityfeed.ChannelPost:
		if it.Preview == "" {
			return it.ChannelTitle, pick("New post", "Nova publicação")
		}
		return it.ChannelTitle, it.Preview
	case activityfeed.ChannelLive:
		return it.ChannelTitle, pick("Is live now", "Está em direto")
	case activityfeed.StoryCollabInvite:
		return who, named("Invited you to add to the story", "Convidou-te para acrescentar à story",
			"Invited you to add to a collaborative story", "Convidou-te para acrescentar a uma story colaborativa")
	case activityfeed.StoryCollabAccepted:
		return who, named("Accepted your invite to", "Aceitou o convite para",
			"Accepted your invite to your collaborative story", "Aceitou o convite para a tua story colaborativa")
	case activityfeed.StoryCollabDeclined:
		return who, named("Declined your invite to", "Recusou o convite para",
			"Declined your invite to your collaborative story", "Recusou o convite para a tua story colaborativa")
	case activityfeed.StoryCollabContribution:
		return who, named("Added to", "Acrescentou a",
			"Added to the collaborative story", "Acrescentou à story colaborativa")
	case activityfeed.StoryCollabLeft:
		return who, named("Left", "Saiu de",
			"Left your collaborative story", "Saiu da tua story colaborativa")
	case activityfeed.StoryCollabRemoved:
		return who, named("Removed you from", "Removeu-te de",
			"Removed you from a collaborative story", "Removeu-te de uma story colaborativa")
	case activityfeed.StoryCollabEnded:
		return who, named("Ended", "Terminou",
			"Ended the collaborative story", "Terminou a story colaborativa")
	case activityfeed.BotVerified:
		return it.Preview, pick("Your bot is verified and in the directory", "O teu bot está verificado e no diretório")
	case activityfeed.BotRejected:
		return it.Preview, pick("Your verification request was not approved. See why", "O teu pedido de verificação não foi aprovado. Vê porquê")
	}
	return "ZwoSocial", pick("New activity", "Nova atividade")
}

// collabTitle heads a grouped push: the collab's name, or what it is.
func collabTitle(name, locale string) string {
	if name != "" {
		return name
	}
	if isPT(locale) {
		return "Story colaborativa"
	}
	return "Collaborative story"
}

// manyAdded is the body of a grouped push: "3 people added".
func manyAdded(n int, locale string) string {
	if isPT(locale) {
		return strconv.Itoa(n) + " pessoas acrescentaram à story"
	}
	return strconv.Itoa(n) + " people added to the story"
}
