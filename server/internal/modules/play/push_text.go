package play

import (
	"strings"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// pushKind is also the `type` in the push data, which the app routes by.
type pushKind string

const (
	pushInvite       pushKind = "play.invite"
	pushRequest      pushKind = "play.request"
	pushAccepted     pushKind = "play.accepted"
	pushWantedFriend pushKind = "play.wanted"
	pushWantedAnyone pushKind = "play.wanted_anyone"
)

// activityKinds is the entry each push leaves in the activity tab.
var activityKinds = map[pushKind]activityfeed.Kind{
	pushInvite:       activityfeed.GameInvite,
	pushRequest:      activityfeed.GameRequest,
	pushAccepted:     activityfeed.GameAccepted,
	pushWantedFriend: activityfeed.GameWanted,
	pushWantedAnyone: activityfeed.GameWantedAnyone,
}

type words struct{ title, body string }

var pushWords = map[string]map[pushKind]words{
	"en": {
		pushInvite:       {"{from} invites you to the table", "{game}, and there is a seat for you"},
		pushRequest:      {"{from} wants to join your table", "Accept the request to play {game}"},
		pushAccepted:     {"You can join now", "{from} reserved you a seat for {game}"},
		pushWantedFriend: {"{from} wants to play {game}", "One of your favourites. Join now"},
		pushWantedAnyone: {"Someone wants to play {game}", "One of your favourites. Play now"},
	},
	"pt": {
		pushInvite:       {"{from} enviou-lhe um convite para a mesa", "{game}, e há um lugar para si"},
		pushRequest:      {"{from} quer entrar na sua mesa", "Aceite o pedido para jogarem {game}"},
		pushAccepted:     {"Já pode entrar", "{from} reservou-lhe um lugar para {game}"},
		pushWantedFriend: {"{from} quer jogar {game}", "É um dos seus favoritos. Entre agora"},
		pushWantedAnyone: {"Há alguém para jogar {game}", "É um dos seus favoritos. Jogue agora"},
	},
}

var gameNames = map[string]map[string]string{
	"en": {engine.GameMaka: "Maka", engine.GameBurro: "Burro", engine.GameSueca: "Sueca", engine.GameLudo: "Ludo", engine.GameChess: "Chess", engine.GameCheckers: "Checkers", engine.GameConnect4: "4 in a row", engine.GameLife: "Kota", engine.GameIrrites: "Não te irrites"},
	"pt": {engine.GameMaka: "Maka", engine.GameBurro: "Burro", engine.GameSueca: "Sueca", engine.GameLudo: "Ludo", engine.GameChess: "Xadrez", engine.GameCheckers: "Damas", engine.GameConnect4: "4 em linha", engine.GameLife: "Kota", engine.GameIrrites: "Não te irrites"},
}

// pushText is a notification in the reader's language, English when unknown.
func pushText(kind pushKind, from string, t Table, locale string) (title, body string) {
	lang := "en"
	if strings.HasPrefix(strings.ToLower(locale), "pt") {
		lang = "pt"
	}
	if from == "" {
		from = map[string]string{"en": "Someone", "pt": "Alguém"}[lang]
	}
	r := strings.NewReplacer("{from}", from, "{game}", t.called(lang))
	w := pushWords[lang][kind]
	return r.Replace(w.title), r.Replace(w.body)
}
