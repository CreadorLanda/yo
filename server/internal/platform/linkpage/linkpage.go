// Package linkpage draws the web page a ZwoSocial link opens when the app is
// not installed (#349): a group invite, a profile, a channel and the rest.
//
// One look for all of them, in the app's Liquid theme: the dark background
// with its slow coloured light, a glass card, the logo, and the button that
// opens the app. Portuguese or English, from the browser's language.
//
// The page has no script and loads nothing from elsewhere: the logo is inline
// and the only other file, the preview image that WhatsApp and the like show
// beside a shared link, is served from here too.
package linkpage

import (
	_ "embed"
	"encoding/base64"
	"html/template"
	"io"
	"net/http"
	"net/url"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
)

//go:embed assets/og.png
var ogImage []byte

//go:embed assets/icon.png
var icon []byte

// AssetPrefix is where the page's own files are served. Whatever fronts the
// public link domain must pass it to the server along with the link paths.
const AssetPrefix = "/_zwo"

// SiteURL is the product's home, linked from every page.
const SiteURL = "https://zwosocial.com"

// Badge kinds and their colours, the same as the app's BadgeHues.
var badgeHues = map[string][4]string{
	"verified":    {"#2F7BFF", "#38BDF8", "#9EDCFF", "#FFFFFF"},
	"brand":       {"#F59E0B", "#FCD34D", "#FFF1B8", "#2A1D00"},
	"institution": {"#0FA37F", "#2DD4BF", "#B5F5E3", "#04302A"},
	"official":    {"#7C5CFF", "#A391FF", "#38BDF8", "#FFFFFF"},
}

// Button is a link styled as a button.
type Button struct {
	Label string
	Href  template.URL
}

// Person is the profile shown on a profile link. Only what anyone may see:
// never a photo, because who may see it depends on who is looking, and here
// nobody is.
type Person struct {
	Name     string
	Username string
	Bio      string
	// Verification is the badge kind, or "" / "none".
	Verification string
}

// Thing is something made for the app: a game, a mod, a filter, a theme.
type Thing struct {
	Name string
	// Picture is an address on this host, square or cut to it.
	Picture string
	By      string
	ByHref  string
	Facts   []string
	// Can is what it may do, in words, one for each permission.
	Can []string
}

// Entry is a link in a list of things.
type Entry struct {
	Href    string
	Picture string
	Name    string
	Text    string
	Facts   []string
}

// Page is one link page.
type Page struct {
	Lang    string
	Title   string
	Eyebrow string
	Heading string
	Text    string
	Person  *Person
	Thing   *Thing
	List    []Entry
	// Link is one more address to go to, of somebody else.
	Link *Button
	// More is where the list goes on.
	More   *Button
	Open   *Button
	Stores []Button
	// NotFound pages are not offered as a preview.
	NotFound bool
	// Found says that the page is for search engines too. The page of an invite
	// is not.
	Found bool
	// Origin is "https://host" of this request, for the preview image.
	Origin string
}

// Lang picks Portuguese or English from Accept-Language: the first language
// the browser names that we have, English when it names neither.
func Lang(r *http.Request) string {
	for _, part := range strings.Split(r.Header.Get("Accept-Language"), ",") {
		tag := strings.ToLower(strings.TrimSpace(strings.SplitN(part, ";", 2)[0]))
		switch {
		case strings.HasPrefix(tag, "pt"):
			return "pt"
		case strings.HasPrefix(tag, "en"):
			return "en"
		}
	}
	return "en"
}

// T is the page's text in lang.
func T(lang, key string) string {
	if s, ok := texts[lang][key]; ok {
		return s
	}
	return texts["en"][key]
}

var texts = map[string]map[string]string{
	"en": {
		"open":              "Open in the app",
		"open_chat":         "Open in the app and start a chat",
		"play":              "Get it on Google Play",
		"appstore":          "Download on the App Store",
		"no_app":            "Don't have Zwo yet?",
		"learn":             "Learn more",
		"tagline":           "More than messages.",
		"a.eyebrow":         "Anonymous group invite",
		"a.heading":         "You're invited to an anonymous group",
		"a.text":            "Open the invite in Zwo to join. In the group, you choose how you appear.",
		"i.eyebrow":         "Group invite",
		"i.heading":         "You're invited to a group",
		"i.text":            "Open the invite in Zwo to see the group and join.",
		"c.eyebrow":         "Channel",
		"c.heading":         "A channel on Zwo",
		"c.text":            "Open it in the app to follow along.",
		"b.eyebrow":         "Bot",
		"b.heading":         "A bot on Zwo",
		"b.text":            "Open it in the app to start talking to it.",
		"l.eyebrow":         "Live",
		"l.heading":         "Someone's live on Zwo",
		"l.text":            "Open the app to watch.",
		"p.eyebrow":         "Post",
		"p.heading":         "A post on Zwo",
		"p.text":            "Open it in the app to see it.",
		"s.eyebrow":         "Story",
		"s.heading":         "A story on Zwo",
		"s.text":            "Open it in the app to see it.",
		"u.eyebrow":         "Profile",
		"u.title":           "%s (@%s) on Zwo",
		"nf.title":          "Profile not found",
		"nf.text":           "This profile does not exist or is not public.",
		"z.title":           "Games, mods, filters and themes for Zwo",
		"z.text":            "Made by people all over. Each one says what it may do, and opens in the app.",
		"z.more":            "See more",
		"z.by":              "by",
		"z.can":             "What it may do",
		"z.talks":           "Talk to %s",
		"z.game":            "Game",
		"z.mod":             "Mod",
		"z.filter":          "Filter",
		"z.theme":           "Theme",
		"z.creator":         "Creator",
		"z.on":              "%s on Zwo",
		"z.nf.title":        "This is not here",
		"z.nf.text":         "It may be gone, or not be for everybody yet. Try to open it in the app.",
		"z.login.eyebrow":   "Command line",
		"z.login.heading":   "A computer wants to sign in",
		"z.login.text":      "Open the app to see which one it is. Say yes only if it was you who asked, on that computer, just now.",
		"z.dev.eyebrow":     "In the making",
		"z.dev.heading":     "Something that is being made",
		"z.dev.text":        "It only opens on the phone of whoever is making it.",
		"z.test.eyebrow":    "Invite to test",
		"z.test.heading":    "You're invited to test something",
		"z.test.text":       "Open the invite in Zwo to see what it is, and what its creator will know, before you say yes.",
		"badge.verified":    "Verified",
		"badge.brand":       "Brand",
		"badge.institution": "Institution",
		"badge.official":    "Official Zwo",
	},
	"pt": {
		"open":              "Abrir na app",
		"open_chat":         "Abrir na app e conversar",
		"play":              "Baixar no Google Play",
		"appstore":          "Baixar na App Store",
		"no_app":            "Ainda não tens o Zwo?",
		"learn":             "Saber mais",
		"tagline":           "Mais do que mensagens.",
		"a.eyebrow":         "Convite anónimo",
		"a.heading":         "Recebeste um convite para um grupo anónimo",
		"a.text":            "Abre o convite no Zwo para entrares. No grupo, escolhes como apareces.",
		"i.eyebrow":         "Convite para grupo",
		"i.heading":         "Recebeste um convite para um grupo",
		"i.text":            "Abre o convite no Zwo para veres o grupo e entrares.",
		"c.eyebrow":         "Canal",
		"c.heading":         "Um canal no Zwo",
		"c.text":            "Abre-o na app para o seguires.",
		"b.eyebrow":         "Bot",
		"b.heading":         "Um bot no Zwo",
		"b.text":            "Abre-o na app para começares a conversar.",
		"l.eyebrow":         "Direto",
		"l.heading":         "Há alguém em direto no Zwo",
		"l.text":            "Abre a app para assistires.",
		"p.eyebrow":         "Publicação",
		"p.heading":         "Uma publicação no Zwo",
		"p.text":            "Abre-a na app para a veres.",
		"s.eyebrow":         "Story",
		"s.heading":         "Uma story no Zwo",
		"s.text":            "Abre-a na app para a veres.",
		"u.eyebrow":         "Perfil",
		"u.title":           "%s (@%s) no Zwo",
		"nf.title":          "Perfil não encontrado",
		"nf.text":           "Este perfil não existe ou não é público.",
		"z.title":           "Jogos, mods, filtros e temas para o Zwo",
		"z.text":            "Feitos por pessoas de todo o lado. Cada um diz o que pode fazer, e abre-se na app.",
		"z.more":            "Ver mais",
		"z.by":              "de",
		"z.can":             "O que pode fazer",
		"z.talks":           "Falar com %s",
		"z.game":            "Jogo",
		"z.mod":             "Mod",
		"z.filter":          "Filtro",
		"z.theme":           "Tema",
		"z.creator":         "Criador",
		"z.on":              "%s no Zwo",
		"z.nf.title":        "Isto não está aqui",
		"z.nf.text":         "Pode já não existir, ou ainda não ser para toda a gente. Experimenta abrir na app.",
		"z.login.eyebrow":   "Linha de comandos",
		"z.login.heading":   "Um computador quer entrar",
		"z.login.text":      "Abre a app para veres qual é. Diz que sim só se foste tu que pediste, nesse computador, agora mesmo.",
		"z.dev.eyebrow":     "A ser feito",
		"z.dev.heading":     "Uma coisa que ainda está a ser feita",
		"z.dev.text":        "Só abre no telemóvel de quem a está a fazer.",
		"z.test.eyebrow":    "Convite para testar",
		"z.test.heading":    "Recebeste um convite para testar",
		"z.test.text":       "Abre o convite no Zwo para veres o que é, e o que o criador fica a saber, antes de dizeres que sim.",
		"badge.verified":    "Verificado",
		"badge.brand":       "Marca",
		"badge.institution": "Instituição",
		"badge.official":    "Oficial Zwo",
	},
}

// SafeHTTPS returns raw as a URL for an href when it is https, else "".
func SafeHTTPS(raw string) template.URL {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host == "" {
		return ""
	}
	return template.URL(u.String())
}

// Stores is the store buttons that are set, in lang.
func Stores(lang, play, appStore string) []Button {
	var out []Button
	if u := SafeHTTPS(play); u != "" {
		out = append(out, Button{Label: T(lang, "play"), Href: u})
	}
	if u := SafeHTTPS(appStore); u != "" {
		out = append(out, Button{Label: T(lang, "appstore"), Href: u})
	}
	return out
}

// Origin is the scheme and host the request came in on, as the proxy saw it.
func Origin(r *http.Request) string {
	host := r.Host
	if host == "" || strings.ContainsAny(host, "/\\ \"'<>") {
		return ""
	}
	scheme := "https"
	if r.TLS == nil && r.Header.Get("X-Forwarded-Proto") != "https" {
		scheme = "http"
	}
	return scheme + "://" + host
}

// Headers are set on every link page: not indexed, not cached, not framed,
// and nothing but its own inline style and images may load.
func Headers(c *gin.Context) {
	c.Header("X-Robots-Tag", "noindex")
	c.Header("Cache-Control", "no-store")
	closed(c)
}

// FoundHeaders are for the pages that search engines may show, which are the
// same for everybody.
func FoundHeaders(c *gin.Context) {
	c.Header("Cache-Control", "public, max-age=300")
	closed(c)
}

func closed(c *gin.Context) {
	h := c.Writer.Header()
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("X-Frame-Options", "DENY")
	h.Set("Content-Security-Policy",
		"default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
	h.Set("Vary", "Accept-Language")
}

// RegisterAssets serves the preview image and icon under AssetPrefix.
func RegisterAssets(r gin.IRoutes) {
	serve := func(b []byte) gin.HandlerFunc {
		return func(c *gin.Context) {
			c.Header("Cache-Control", "public, max-age=86400")
			c.Header("X-Content-Type-Options", "nosniff")
			c.Data(http.StatusOK, "image/png", b)
		}
	}
	r.GET(AssetPrefix+"/og.png", serve(ogImage))
	r.GET(AssetPrefix+"/icon.png", serve(icon))
}

// Render writes the page.
func Render(w io.Writer, p Page) error {
	return tmpl.Execute(w, view{Page: p, Logo: logoURI})
}

var logoURI = template.URL("data:image/png;base64," + base64.StdEncoding.EncodeToString(icon))

type view struct {
	Page
	Logo template.URL
}

func (v view) T(key string) string { return T(v.Lang, key) }

// Initial is the first letter of the person's name, for the avatar.
func (v view) Initial() string {
	if v.Person == nil {
		return ""
	}
	for _, s := range []string{v.Person.Name, v.Person.Username} {
		s = strings.TrimSpace(s)
		if r, _ := utf8.DecodeRuneInString(s); r != utf8.RuneError && s != "" {
			return string(unicode.ToUpper(r))
		}
	}
	return "?"
}

type badgeView struct {
	From, To, Rim, Ink, Label string
	Shape                     string // drop | diamond | hex
	Glyph                     string // check | zed
}

// Badge is the person's badge, or nil.
func (v view) Badge() *badgeView {
	if v.Person == nil {
		return nil
	}
	hue, ok := badgeHues[v.Person.Verification]
	if !ok {
		return nil
	}
	b := &badgeView{From: hue[0], To: hue[1], Rim: hue[2], Ink: hue[3],
		Label: T(v.Lang, "badge."+v.Person.Verification), Shape: "drop", Glyph: "check"}
	switch v.Person.Verification {
	case "brand":
		b.Shape = "diamond"
	case "institution":
		b.Shape = "hex"
	case "official":
		b.Glyph = "zed"
	}
	return b
}

var tmpl = template.Must(template.New("page").Parse(`<!doctype html>
<html lang="{{.Lang}}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
{{if not .Found}}<meta name="robots" content="noindex">
{{end}}<meta name="theme-color" content="#0B0914">
<meta name="color-scheme" content="dark">
<title>{{.Title}}</title>
{{if not .NotFound}}<meta property="og:site_name" content="ZwoSocial">
<meta property="og:type" content="{{if .Person}}profile{{else}}website{{end}}">
<meta property="og:title" content="{{.Title}}">
{{if .Person}}{{if .Person.Bio}}<meta property="og:description" content="{{.Person.Bio}}">{{end}}{{else}}<meta property="og:description" content="{{.Text}}">{{end}}
{{if .Origin}}{{if and .Thing .Thing.Picture}}<meta property="og:image" content="{{.Origin}}{{.Thing.Picture}}">
<meta name="twitter:card" content="summary">{{else}}<meta property="og:image" content="{{.Origin}}/_zwo/og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">{{end}}{{end}}{{end}}
{{if .Found}}<meta name="description" content="{{.Text}}">
{{end}}<link rel="icon" href="{{.Logo}}">
<style>
:root{--bg:#0B0914;--primary:#A391FF;--on-primary:#120D24;--text:#F5F3FF;--text2:#BDB8D1;--muted:#ADA7C2;--border:rgba(255,255,255,.14);--divider:rgba(255,255,255,.09)}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%;background:var(--bg);color:var(--text)}
body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",Roboto,system-ui,sans-serif;-webkit-font-smoothing:antialiased;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;min-height:100dvh;padding:28px 18px calc(28px + env(safe-area-inset-bottom));overflow-x:hidden}
.liquid{position:fixed;inset:-20%;z-index:0;pointer-events:none;filter:blur(70px) saturate(1.15);opacity:.72}
.liquid i{position:absolute;border-radius:50%;mix-blend-mode:screen}
.liquid i:nth-child(1){width:58vmax;height:58vmax;left:8%;top:4%;background:radial-gradient(circle,#7C5CFF 0,rgba(124,92,255,0) 68%);animation:a 22s ease-in-out infinite alternate}
.liquid i:nth-child(2){width:50vmax;height:50vmax;right:2%;bottom:0;background:radial-gradient(circle,#38BDF8 0,rgba(56,189,248,0) 66%);opacity:.7;animation:b 26s ease-in-out infinite alternate}
.liquid i:nth-child(3){width:42vmax;height:42vmax;left:38%;top:42%;background:radial-gradient(circle,#A391FF 0,rgba(163,145,255,0) 64%);animation:c 19s ease-in-out infinite alternate}
@keyframes a{to{transform:translate(14vmax,10vmax) scale(1.12)}}
@keyframes b{to{transform:translate(-12vmax,-8vmax) scale(.9)}}
@keyframes c{to{transform:translate(-10vmax,6vmax) scale(1.2)}}
@media (prefers-reduced-motion:reduce){.liquid i{animation:none}}
.veil{position:fixed;inset:0;z-index:0;background:radial-gradient(120% 90% at 50% 0,rgba(11,9,20,0) 0,rgba(11,9,20,.55) 100%)}
.brand,.card,footer{position:relative;z-index:1}
.brand{display:flex;align-items:center;gap:10px;margin-bottom:22px;font-weight:700;font-size:17px;letter-spacing:-.01em}
.brand img{width:34px;height:34px;border-radius:10px}
.card{width:100%;max-width:400px;padding:30px 24px 24px;border-radius:28px;text-align:center;background:rgba(23,20,31,.58);border:1px solid var(--border);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 24px 60px rgba(0,0,0,.45);-webkit-backdrop-filter:blur(28px) saturate(1.4);backdrop-filter:blur(28px) saturate(1.4)}
.logo{width:76px;height:76px;border-radius:22px;display:block;margin:0 auto 18px;box-shadow:0 10px 30px rgba(124,92,255,.45)}
.eyebrow{display:inline-block;margin:0 0 10px;padding:5px 12px;border-radius:999px;font-size:13px;font-weight:600;color:var(--primary);background:rgba(163,145,255,.16);border:1px solid rgba(163,145,255,.3)}
h1{margin:0 0 8px;font-size:26px;line-height:32px;font-weight:700;letter-spacing:-.02em;overflow-wrap:anywhere}
p{margin:0;font-size:16px;line-height:22px;color:var(--text2);overflow-wrap:anywhere}
.handle{color:var(--primary);font-size:16px;margin-top:2px}
.bio{margin-top:12px;color:var(--text)}
.avatar{position:relative;width:96px;height:96px;margin:0 auto 16px}
.avatar .face{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;font-size:40px;font-weight:700;color:#fff;background:linear-gradient(135deg,#7C5CFF,#38BDF8);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 12px 30px rgba(124,92,255,.4)}
.avatar svg{position:absolute;right:-4px;bottom:-2px;filter:drop-shadow(0 3px 8px rgba(0,0,0,.45))}
.name{display:inline-flex;align-items:center;gap:6px;justify-content:center;max-width:100%}
.name svg{flex:none}
.picture{width:104px;height:104px;border-radius:26px;display:block;margin:0 auto 18px;object-fit:cover;background:rgba(255,255,255,.08);box-shadow:0 14px 34px rgba(0,0,0,.45)}
.by{margin-top:4px}
.by a,.site{color:var(--primary);text-decoration:none}
.by a:hover,.site:hover{text-decoration:underline}
.site{display:inline-block;margin-top:10px;font-size:15px;overflow-wrap:anywhere}
.about{margin-top:12px;color:var(--text)}
.facts{margin-top:12px;font-size:14px;color:var(--muted)}
.can{margin-top:20px;padding-top:18px;border-top:1px solid var(--divider);text-align:left}
.can h2{margin:0 0 10px;font-size:15px;line-height:20px;font-weight:600;color:var(--text)}
.can ul{margin:0;padding:0;list-style:none}
.can li{position:relative;padding:4px 0 4px 18px;font-size:15px;line-height:21px;color:var(--text2)}
.can li::before{content:"";position:absolute;left:2px;top:12px;width:6px;height:6px;border-radius:50%;background:var(--primary)}
.wide{max-width:560px}
.list{margin:22px 0 0;padding:0;list-style:none;text-align:left}
.list a{display:flex;align-items:center;gap:14px;padding:12px 4px;border-top:1px solid var(--divider);color:var(--text);text-decoration:none}
.list a:hover b{text-decoration:underline}
.list img,.list .blank{flex:none;width:56px;height:56px;border-radius:14px;object-fit:cover;background:rgba(255,255,255,.08)}
.list .words{min-width:0}
.list b{display:block;font-size:16px;line-height:21px;font-weight:600;overflow-wrap:anywhere}
.list .words span{display:block;font-size:14px;line-height:19px;color:var(--text2);overflow-wrap:anywhere}
.list .words .small{color:var(--muted);font-size:13px}
.actions{display:flex;flex-direction:column;gap:10px;margin-top:24px}
.btn{display:flex;align-items:center;justify-content:center;min-height:52px;padding:0 18px;border-radius:14px;font-size:16px;font-weight:600;text-decoration:none;transition:transform .15s ease,filter .15s ease}
.btn:active{transform:scale(.98)}
.btn.primary{background:var(--primary);color:var(--on-primary);box-shadow:0 10px 26px rgba(163,145,255,.35)}
.btn.primary:hover{filter:brightness(1.06)}
.btn.glass{background:rgba(255,255,255,.08);color:var(--text);border:1px solid var(--border)}
.btn.glass:hover{background:rgba(255,255,255,.12)}
footer{margin-top:22px;font-size:13px;color:var(--muted);text-align:center}
footer a{color:var(--text);text-decoration:none;font-weight:600}
footer a:hover{text-decoration:underline}
</style></head>
<body>
<div class="liquid" aria-hidden="true"><i></i><i></i><i></i></div><div class="veil" aria-hidden="true"></div>
<div class="brand"><img src="{{.Logo}}" alt="">ZwoSocial</div>
<main class="card{{if .List}} wide{{end}}">
{{if .Person}}{{$b := .Badge}}
<div class="avatar"><div class="face" aria-hidden="true">{{.Initial}}</div>{{if $b}}{{template "badge" $b}}{{end}}</div>
<p class="eyebrow">{{.Eyebrow}}</p>
<h1><span class="name">{{.Person.Name}}</span></h1>
<p class="handle">@{{.Person.Username}}{{if $b}} · {{$b.Label}}{{end}}</p>
{{if .Person.Bio}}<p class="bio">{{.Person.Bio}}</p>{{end}}
{{else if .Thing}}
{{if .Thing.Picture}}<img class="picture" src="{{.Thing.Picture}}" alt="">{{else}}<img class="logo" src="{{.Logo}}" alt="">{{end}}
<p class="eyebrow">{{.Eyebrow}}</p>
<h1>{{.Thing.Name}}</h1>
<p class="by">{{.T "z.by"}} {{if .Thing.ByHref}}<a href="{{.Thing.ByHref}}">{{.Thing.By}}</a>{{else}}{{.Thing.By}}{{end}}</p>
{{if .Text}}<p class="about">{{.Text}}</p>{{end}}
{{if .Thing.Facts}}<p class="facts">{{template "facts" .Thing.Facts}}</p>{{end}}
{{if .Thing.Can}}<section class="can"><h2>{{.T "z.can"}}</h2><ul>{{range .Thing.Can}}<li>{{.}}</li>{{end}}</ul></section>{{end}}
{{else}}
<img class="logo" src="{{.Logo}}" alt="">
{{if .Eyebrow}}<p class="eyebrow">{{.Eyebrow}}</p>{{end}}
<h1>{{.Heading}}</h1>
<p>{{.Text}}</p>
{{with .Link}}<a class="site" href="{{.Href}}" rel="nofollow ugc noopener">{{.Label}}</a>{{end}}
{{end}}
{{if .List}}<ul class="list">{{range .List}}<li><a href="{{.Href}}">{{if .Picture}}<img src="{{.Picture}}" alt="" loading="lazy">{{else}}<span class="blank"></span>{{end}}<span class="words"><b>{{.Name}}</b><span>{{.Text}}</span><span class="small">{{template "facts" .Facts}}</span></span></a></li>{{end}}</ul>
{{with .More}}<div class="actions"><a class="btn glass" href="{{.Href}}">{{.Label}}</a></div>{{end}}{{end}}
{{if or .Open .Stores}}<div class="actions">
{{with .Open}}<a class="btn primary" href="{{.Href}}">{{.Label}}</a>{{end}}
{{range .Stores}}<a class="btn glass" href="{{.Href}}">{{.Label}}</a>{{end}}
</div>{{end}}
</main>
<footer>{{.T "no_app"}} <a href="https://zwosocial.com">{{.T "learn"}}</a></footer>
</body></html>
{{define "facts"}}{{range $i, $fact := .}}{{if $i}} · {{end}}{{$fact}}{{end}}{{end}}
{{define "badge"}}<svg width="30" height="30" viewBox="0 0 24 24" role="img" aria-label="{{.Label}}"><defs><linearGradient id="bf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{{.From}}"/><stop offset="1" stop-color="{{.To}}"/></linearGradient><radialGradient id="bs" cx=".32" cy=".24" r=".62"><stop offset="0" stop-color="{{.Rim}}" stop-opacity=".75"/><stop offset="1" stop-color="{{.Rim}}" stop-opacity="0"/></radialGradient></defs>{{if eq .Shape "diamond"}}<rect x="3.36" y="3.36" width="17.28" height="17.28" rx="4.5" fill="url(#bf)" transform="rotate(45 12 12)"/><rect x="3.36" y="3.36" width="17.28" height="17.28" rx="4.5" fill="url(#bs)" transform="rotate(45 12 12)"/>{{else if eq .Shape "hex"}}<polygon points="12,1.6 21,6.8 21,17.2 12,22.4 3,17.2 3,6.8" fill="url(#bf)" stroke="url(#bf)" stroke-width="1.6" stroke-linejoin="round"/><polygon points="12,1.6 21,6.8 21,17.2 12,22.4 3,17.2 3,6.8" fill="url(#bs)"/>{{else}}<g transform="rotate(45 12 12)"><path d="M2.64 2.64H12A9.36 9.36 0 1 1 2.64 12Z" fill="url(#bf)"/><path d="M2.64 2.64H12A9.36 9.36 0 1 1 2.64 12Z" fill="url(#bs)"/></g>{{end}}<path d="{{if eq .Glyph "zed"}}M8.6 8.4h6.8l-6.8 7.4h6.8{{else}}M7.6 12.4l3 3 5.8-6{{end}}" stroke="{{.Ink}}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>{{end}}`))
