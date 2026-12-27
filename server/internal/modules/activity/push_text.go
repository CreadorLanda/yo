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
	// many, when given, is the Portuguese for more than one person.
	pick := func(en, ptText string, many ...string) string {
		if !pt {
			return en
		}
		if len(many) > 0 && it.People > 1 {
			return many[0]
		}
		return ptText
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
	case activityfeed.StoryReaction:
		return crowd(it, who, pt), pick("Reacted ", "Reagiu ", "Reagiram ") + faces(it) + pick("to your story", "à sua story")
	case activityfeed.StoryComment:
		return crowd(it, who, pt), quote(pick("Commented on your story", "Comentou a sua story", "Comentaram a sua story"))
	case activityfeed.StoryMention:
		return who, pick("Mentioned you in their story", "Fez-lhe uma menção numa story")
	case activityfeed.StoryReshared:
		return who, pick("Added your story to their status", "Adicionou a sua story ao estado")
	case activityfeed.StoryCommentReply, activityfeed.PostCommentReply, activityfeed.ChannelCommentReply:
		return who, quote(pick("Replied to your comment", "Respondeu ao seu comentário"))
	case activityfeed.StoryCommentMention, activityfeed.PostCommentMention, activityfeed.ChannelCommentMention:
		return who, quote(pick("Mentioned you in a comment", "Fez-lhe uma menção num comentário"))
	case activityfeed.ChannelPost:
		if it.Preview == "" {
			return it.ChannelTitle, pick("New post", "Nova publicação")
		}
		return it.ChannelTitle, it.Preview
	case activityfeed.ChannelLive:
		return it.ChannelTitle, pick("Is live now", "Está em direto")
	case activityfeed.StoryCollabInvite:
		return who, named("Invited you to add to the story", "Enviou-lhe um convite para acrescentar à story",
			"Invited you to add to a collaborative story", "Enviou-lhe um convite para acrescentar a uma story colaborativa")
	case activityfeed.StoryCollabAccepted:
		return who, named("Accepted your invite to", "Aceitou o convite para",
			"Accepted your invite to your collaborative story", "Aceitou o convite para a sua story colaborativa")
	case activityfeed.StoryCollabDeclined:
		return who, named("Declined your invite to", "Recusou o convite para",
			"Declined your invite to your collaborative story", "Recusou o convite para a sua story colaborativa")
	case activityfeed.StoryCollabContribution:
		return who, named("Added to", "Acrescentou a",
			"Added to the collaborative story", "Acrescentou à story colaborativa")
	case activityfeed.StoryCollabLeft:
		return who, named("Left", "Saiu de",
			"Left your collaborative story", "Saiu da sua story colaborativa")
	case activityfeed.StoryCollabRemoved:
		return who, named("Removed you from", "Retirou a sua participação de",
			"Removed you from a collaborative story", "Retirou a sua participação de uma story colaborativa")
	case activityfeed.StoryCollabEnded:
		return who, named("Ended", "Terminou",
			"Ended the collaborative story", "Terminou a story colaborativa")
	case activityfeed.BotVerified:
		return it.Preview, pick("Your bot is verified and in the directory", "O seu bot está verificado e no diretório")
	case activityfeed.BotRejected:
		return it.Preview, pick("Your verification request was not approved. See why", "O seu pedido de verificação não foi aprovado. Veja porquê")
	case activityfeed.PostReaction:
		return crowd(it, who, pt), pick("Reacted ", "Reagiu ", "Reagiram ") + faces(it) + pick("to your post", "à sua publicação")
	case activityfeed.PostComment:
		return crowd(it, who, pt), quote(pick("Commented on your post", "Comentou a sua publicação", "Comentaram a sua publicação"))
	}
	return "ZwoSocial", pick("New activity", "Nova atividade")
}

// crowd names the people in a shared entry: "Ana", "Ana and Rui", "Ana and 30
// others". who is the last to join it.
func crowd(it Item, who string, pt bool) string {
	others := it.People - 1
	if others < 1 {
		return who
	}
	if others == 1 && it.Actor != nil && len(it.Actors) == 2 {
		second := it.Actors[1].Name
		if second == "" {
			second = "@" + it.Actors[1].Username
		}
		if pt {
			return who + " e " + second
		}
		return who + " and " + second
	}
	switch {
	case pt && others == 1:
		return who + " e mais 1 pessoa"
	case pt:
		return who + " e mais " + strconv.Itoa(others) + " pessoas"
	case others == 1:
		return who + " and 1 other"
	}
	return who + " and " + strconv.Itoa(others) + " others"
}

// facesShown is how many different emoji a push about reactions shows.
const facesShown = 3

// faces is the emoji people left, the most used first, ready to go before the
// rest of a sentence.
func faces(it Item) string {
	var b strings.Builder
	for i, e := range it.Emojis {
		if i == facesShown {
			break
		}
		b.WriteString(e.Emoji)
	}
	if b.Len() == 0 {
		return ""
	}
	return b.String() + " "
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
