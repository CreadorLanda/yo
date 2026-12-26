package creations

import (
	"fmt"
	"slices"
	"strings"
	"unicode"
)

// Words that a reviewer looks at when they are in what people read before they
// open something. None of them refuses anything: a game about a bank robbery is
// a game, and "Banco Oficial" is not.
var watched = []struct {
	rule  string
	words []string
	why   Text
	fix   Text
}{
	{"words.official", []string{"zwo", "zwosocial", "oficial", "official", "verificado", "verificada", "verified", "suporte", "support", "equipa zwo", "administrador", "admin", "moderador"},
		Text{"parece dizer que vem do Zwo ou de alguém com autoridade", "seems to say that it comes from Zwo, or from somebody with authority"},
		Text{"Tire a palavra, a não ser que descreva mesmo o que é.", "Take the word out, unless it really describes what it is."}},
	{"words.brand", []string{"whatsapp", "telegram", "messenger", "facebook", "instagram", "tiktok", "youtube", "netflix", "spotify", "google", "apple", "android", "iphone", "samsung", "microsoft",
		"roblox", "minecraft", "fortnite", "free fire", "freefire", "fifa", "gta", "pokemon", "mario", "sonic", "disney", "marvel", "barbie", "lego",
		"unitel", "africell", "movicel", "multicaixa", "emis", "bfa", "bai", "bpc", "sonangol", "taag", "zap", "dstv", "paypal", "visa", "mastercard", "kwik", "unitel money"},
		Text{"é o nome de uma marca", "is the name of a brand"},
		Text{"Se não é sua, dê-lhe um nome seu.", "If it is not yours, give it a name of your own."}},
	{"words.money", []string{"aposta", "apostas", "apostar", "bet", "bets", "betting", "casino", "cassino", "jackpot", "slots", "gambling", "ganha dinheiro", "ganhar dinheiro", "dinheiro facil", "earn money", "make money",
		"free money", "bitcoin", "crypto", "cripto", "investimento", "emprestimo", "loan"},
		Text{"fala de dinheiro ou de apostas, que não existem no Zwo", "speaks of money or betting, which do not exist in Zwo"},
		Text{"Se é só a brincar, diga isso na descrição.", "If it is only play, say so in the description."}},
	{"words.adult", []string{"sexo", "sexy", "sex", "porno", "porn", "xxx", "hentai", "nudes", "nua", "nuas", "nude", "erotico", "erotica", "erotic", "onlyfans", "18+", "+18"},
		Text{"é de um assunto que a galeria não leva", "is about something that the gallery does not take"},
		Text{"A galeria não tem nada acima de 16 anos.", "The gallery has nothing above 16 years."}},
	{"words.hate", []string{"nazi", "hitler", "suicidio", "suicide", "suicida", "estupro", "violacao", "rape", "pedofilo", "pedofilia", "pedo", "terrorista", "terrorist"},
		Text{"é de um assunto que pode magoar", "is about something that can hurt"},
		Text{"Quem revê vai querer perceber o que é.", "Whoever reviews it will want to understand what it is."}},
	{"words.secret", []string{"palavra passe", "palavra-passe", "senha", "password", "codigo pin", "o seu pin", "your pin", "codigo sms", "sms code", "numero do cartao", "card number"},
		Text{"pede ou promete algo secreto", "asks for something secret, or promises it"},
		Text{"Nada no Zwo pede palavras-passe, códigos nem cartões.", "Nothing in Zwo asks for passwords, codes or cards."}},
}

var disguises = strings.NewReplacer("0", "o", "1", "i", "3", "e", "4", "a", "5", "s", "7", "t", "@", "a", "$", "s")

// Fold makes small letters without accents, with one space between words: how
// a text is searched, and how the words above are looked for in it.
func Fold(s string) string {
	var b strings.Builder
	space := false
	for _, r := range strings.ToLower(s) {
		if to, ok := unaccented[r]; ok {
			b.WriteString(to)
			space = false
			continue
		}
		if unicode.Is(unicode.Mn, r) {
			continue
		}
		if unicode.IsSpace(r) || !unicode.IsPrint(r) {
			if !space && b.Len() > 0 {
				b.WriteByte(' ')
			}
			space = true
			continue
		}
		b.WriteRune(r)
		space = false
	}
	return strings.TrimSpace(b.String())
}

var unaccented = func() map[rune]string {
	out := map[rune]string{'ß': "ss", 'æ': "ae", 'œ': "oe", 'ø': "o", 'đ': "d", 'ł': "l", 'ı': "i"}
	for to, all := range map[string]string{"a": "àáâãäåāăą", "c": "çćĉč", "e": "èéêëēėęě", "i": "ìíîïīį", "n": "ñńň", "o": "òóôõöōő", "u": "ùúûüūůű", "y": "ýÿ", "s": "śšş", "z": "źżž", "g": "ğ", "t": "ţť", "r": "řŕ"} {
		for _, r := range all {
			out[r] = to
		}
	}
	return out
}()

func isLetter(r rune) bool { return unicode.IsLetter(r) || unicode.IsDigit(r) }

// hasWord finds a word, and not a piece of another one.
func hasWord(text, word string) bool {
	for from := 0; ; {
		i := strings.Index(text[from:], word)
		if i < 0 {
			return false
		}
		i += from
		before, after := []rune(text[:i]), []rune(text[i+len(word):])
		if (len(before) == 0 || !isLetter(before[len(before)-1])) && (len(after) == 0 || !isLetter(after[0])) {
			return true
		}
		from = i + len(word)
	}
}

// said looks at everything that people read before they open a creation.
func (c *checker) said() {
	m := c.manifest
	file := m.Kind.ManifestPath()
	type words struct{ field, text string }
	all := []words{{"name", m.Name}, {"about", m.About.PT + " \n " + m.About.EN}, {"description", m.Description.PT + " \n " + m.Description.EN}, {"news", m.News.PT + " \n " + m.News.EN}, {"tags", strings.Join(m.Tags, " , ")}}
	for _, w := range watched {
		for _, it := range all {
			plain := Fold(it.text)
			texts := []string{plain, disguises.Replace(plain)}
			i := slices.IndexFunc(w.words, func(word string) bool {
				return slices.ContainsFunc(texts, func(t string) bool { return hasWord(t, word) })
			})
			// A name is often written all together, to look like another one.
			if i < 0 && it.field == "name" {
				i = slices.IndexFunc(w.words, func(word string) bool {
					return len(word) >= 6 && strings.Contains(strings.ReplaceAll(texts[1], " ", ""), strings.ReplaceAll(word, " ", ""))
				})
			}
			if i < 0 {
				continue
			}
			c.add(Warning, w.rule, file, c.lines[it.field],
				Text{fmt.Sprintf("%q, em %q, %s. Quem revê vai olhar para isto.", w.words[i], it.field, w.why.PT), fmt.Sprintf("%q, in %q, %s. Whoever reviews it will look at this.", w.words[i], it.field, w.why.EN)}, w.fix)
		}
	}
	if scripts(m.Name) > 1 {
		c.add(Warning, "words.letters", file, c.lines["name"], Text{"O nome mistura letras de alfabetos diferentes que se parecem.", "The name mixes letters of different alphabets that look alike."},
			Text{"Escreva-o com um só alfabeto.", "Write it in a single alphabet."})
	}
}

// scripts counts the alphabets of a name that look like one another.
func scripts(s string) int {
	n := 0
	for _, t := range []*unicode.RangeTable{unicode.Latin, unicode.Cyrillic, unicode.Greek, unicode.Armenian, unicode.Cherokee} {
		if strings.ContainsFunc(s, func(r rune) bool { return unicode.Is(t, r) }) {
			n++
		}
	}
	return n
}

// Borrowed says whether a name speaks as if it were the team, or somebody with
// authority. A creation called like that waits for a person to look at it; a
// creator cannot be.
func Borrowed(name string) bool {
	plain := Fold(name)
	return slices.ContainsFunc(watched[0].words, func(w string) bool {
		return hasWord(plain, w) || hasWord(disguises.Replace(plain), w)
	}) || strings.Contains(strings.ReplaceAll(disguises.Replace(plain), " ", ""), "zwosocial")
}

// Hidden says whether a text has letters that do not show. lines lets it have
// more than one line.
func Hidden(text string, lines bool) bool { return hidden(text, lines) }
