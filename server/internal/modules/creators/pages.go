package creators

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/linkpage"
)

// ── the public pages ────────────────────────────────────────────────────────
//
// What a link to something of the gallery opens where the app is not, and a list
// of all of it with those links, which Apple asks for (4.7.4). It only has what
// the gallery shows to anybody. The pages of codes and of what is in the making
// look nothing up: they open the app, which asks as whoever is signed in there.

// PagesConfig are the stores, for whoever does not have the app.
type PagesConfig struct{ PlayStoreURL, AppStoreURL string }

type Site struct {
	svc *Service
	cfg PagesConfig
}

func NewSite(svc *Service, cfg PagesConfig) *Site { return &Site{svc: svc, cfg: cfg} }

// open says whether anybody may see what creators made.
func (s *Service) open() bool { return s.cfg.Open && s.On() }

// publicList is one page of all that anybody may open, the newest first. Ours
// are few, and come before everything on the first page.
func (s *Service) publicList(ctx context.Context, after string, creator *uuid.UUID) ([]Item, string, error) {
	at, err := readPlace(after)
	if err != nil {
		return nil, "", err
	}
	items := []Item{}
	if at == nil && creator == nil {
		if _, items, _, err = s.houseProfile(ctx, nil); err != nil {
			return nil, "", err
		}
	}
	if !s.open() {
		return items, "", nil
	}
	p, err := s.browse(ctx, nil, Query{New: true, Creator: creator, After: at, Limit: pageLong})
	if err != nil {
		return nil, "", err
	}
	next := ""
	if p.Next != nil {
		next = *p.Next
	}
	return append(items, p.Items...), next, nil
}

// publicOne is one of them, with what it may do.
func (s *Service) publicOne(ctx context.Context, id string) (Creation, error) {
	if !creations.ValidID(id) && !creations.HouseID(id) {
		return Creation{}, ErrNotFound
	}
	l, err := s.repo.Shown(ctx, id)
	if err != nil {
		return Creation{}, err
	}
	out := Creation{Item: s.item(l.creation, l.by.maker())}
	if l.CreatorID == nil {
		g, ok := s.houseGame(id)
		if !ok {
			return Creation{}, ErrNotFound
		}
		out.Permissions = g.Permissions
		return out, nil
	}
	if !s.open() || !l.Listed {
		return Creation{}, ErrNotFound
	}
	v, err := s.repo.Version(ctx, *l.Build)
	if err == nil {
		s.fill(&out, v, false)
	}
	return out, err
}

// picture is the one that stands for something, for the page of its link.
func (s *Service) picture(ctx context.Context, id string) (b []byte, f *os.File, name string, err error) {
	if g, ok := s.houseGame(id); ok && len(g.Picture) > 0 {
		return g.Picture, nil, "cover.webp", nil
	}
	if !creations.ValidID(id) || !s.open() {
		return nil, nil, "", ErrNotFound
	}
	l, err := s.repo.Shown(ctx, id)
	if err == nil && !l.Listed {
		err = ErrNotFound // as its page
	}
	if err != nil {
		return nil, nil, "", err
	}
	folder, ok, err := s.Folder(ctx, id, l.Card.Hash)
	if err != nil || !ok || !folder.Public {
		return nil, nil, "", errors.Join(err, ErrNotFound)
	}
	f, err = s.file(folder.Files[l.Card.Icon])
	if errors.Is(err, os.ErrNotExist) {
		err = ErrNotFound
	}
	return nil, f, l.Card.Icon, err
}

func (p *Site) page(c *gin.Context) linkpage.Page {
	lang := linkpage.Lang(c.Request)
	return linkpage.Page{Lang: lang, Origin: linkpage.Origin(c.Request), Stores: linkpage.Stores(lang, p.cfg.PlayStoreURL, p.cfg.AppStoreURL)}
}

func show(c *gin.Context, status int, page linkpage.Page) {
	c.Header("Content-Type", "text/html; charset=utf-8")
	c.Status(status)
	if err := linkpage.Render(c.Writer, page); err != nil {
		log.Warn().Err(err).Msg("creators: a public page was cut")
	}
}

// inApp is the button that opens the same thing in the app. path is of our own making.
func inApp(lang, path string) *linkpage.Button {
	return &linkpage.Button{Label: linkpage.T(lang, "open"), Href: template.URL("zwosocial://z/" + path)}
}

func (p *Site) fail(c *gin.Context, err error, path string) {
	linkpage.Headers(c)
	page := p.page(c)
	if !errors.Is(err, ErrNotFound) && !errors.Is(err, ErrInvalid) {
		log.Error().Err(err).Msg("creators: a public page was not made")
		c.Status(http.StatusInternalServerError)
		return
	}
	page.NotFound, page.Title, page.Heading, page.Text = true, linkpage.T(page.Lang, "z.nf.title"), linkpage.T(page.Lang, "z.nf.title"), linkpage.T(page.Lang, "z.nf.text")
	if path != "" {
		page.Open = inApp(page.Lang, path)
	}
	show(c, http.StatusNotFound, page)
}

// entry is something in a list. by is who made it, where the list is not theirs.
func entry(lang string, it Item, by ...string) linkpage.Entry {
	facts := append(append([]string{linkpage.T(lang, "z."+string(it.Kind))}, by...), it.AgeRating)
	return linkpage.Entry{Href: "/z/" + it.ID, Picture: "/z/" + it.ID + "/picture", Name: it.Name, Text: it.About.In(lang), Facts: facts}
}

// Index: GET /z
func (p *Site) Index(c *gin.Context) {
	items, next, err := p.svc.publicList(c.Request.Context(), c.Query("after"), nil)
	if err != nil {
		p.fail(c, err, "")
		return
	}
	linkpage.FoundHeaders(c)
	page := p.page(c)
	page.Found = true
	page.Title, page.Heading, page.Text = linkpage.T(page.Lang, "z.title"), linkpage.T(page.Lang, "z.title"), linkpage.T(page.Lang, "z.text")
	for _, it := range items {
		page.List = append(page.List, entry(page.Lang, it, it.Creator.Name))
	}
	if next != "" {
		page.More = &linkpage.Button{Label: linkpage.T(page.Lang, "z.more"), Href: template.URL("/z?after=" + url.QueryEscape(next))}
	}
	page.Open = inApp(page.Lang, "")
	show(c, http.StatusOK, page)
}

// indexed is something in the list for machines.
type indexed struct {
	ID        string         `json:"id"`
	Kind      creations.Kind `json:"kind"`
	Name      string         `json:"name"`
	About     Words          `json:"about"`
	Creator   Maker          `json:"creator"`
	AgeRating string         `json:"age_rating"`
	Link      string         `json:"link"`
	UpdatedAt time.Time      `json:"updated_at"`
}

// IndexJSON: GET /z/index.json
func (p *Site) IndexJSON(c *gin.Context) {
	items, next, err := p.svc.publicList(c.Request.Context(), c.Query("after"), nil)
	if err != nil {
		writeErr(c, err)
		return
	}
	out := Page[indexed]{Items: make([]indexed, len(items))}
	for i, it := range items {
		it.Creator.Avatar = ""
		out.Items[i] = indexed{ID: it.ID, Kind: it.Kind, Name: it.Name, About: it.About, Creator: it.Creator, AgeRating: it.AgeRating, Link: p.svc.cfg.Links + "/z/" + it.ID, UpdatedAt: it.UpdatedAt}
	}
	if next != "" {
		out.Next = &next
	}
	c.Header("Cache-Control", "public, max-age=300")
	c.JSON(http.StatusOK, out)
}

// One: GET /z/:id, and GET /z/@:handle
func (p *Site) One(c *gin.Context) {
	id := strings.ToLower(c.Param("id"))
	if handle, ok := strings.CutPrefix(id, "@"); ok {
		p.creator(c, handle)
		return
	}
	it, err := p.svc.publicOne(c.Request.Context(), id)
	if err != nil {
		path := ""
		if creations.ValidID(id) || creations.HouseID(id) {
			path = id
		}
		p.fail(c, err, path)
		return
	}
	linkpage.FoundHeaders(c)
	page := p.page(c)
	lang := page.Lang
	page.Found = true
	page.Title, page.Text, page.Eyebrow = fmt.Sprintf(linkpage.T(lang, "z.on"), it.Name), it.About.In(lang), linkpage.T(lang, "z."+string(it.Kind))
	thing := &linkpage.Thing{Name: it.Name, Picture: "/z/" + it.ID + "/picture", By: it.Creator.Name, ByHref: "/z/@" + it.Creator.Handle, Facts: []string{it.AgeRating, weight(lang, it.Size), it.Release}}
	for _, name := range it.Permissions {
		if name != creations.Network {
			thing.Can = append(thing.Can, creations.Means(name).In(lang))
		}
	}
	for _, host := range it.Network {
		thing.Can = append(thing.Can, fmt.Sprintf(linkpage.T(lang, "z.talks"), host))
	}
	page.Thing, page.Open = thing, inApp(lang, it.ID)
	show(c, http.StatusOK, page)
}

// weight is a size as people read it.
func weight(lang string, bytes int64) string {
	mb := fmt.Sprintf("%.1f MB", float64(bytes)/(1<<20))
	if bytes < 1<<20 {
		return fmt.Sprintf("%d KB", max(bytes>>10, 1))
	}
	if lang == "pt" {
		return strings.Replace(mb, ".", ",", 1)
	}
	return mb
}

func (p *Site) creator(c *gin.Context, handle string) {
	ctx := c.Request.Context()
	who, items, next, err := p.svc.publicCreator(ctx, handle, c.Query("after"))
	if err != nil {
		path := ""
		if handleShape.MatchString(handle) {
			path = "@" + handle
		}
		p.fail(c, err, path)
		return
	}
	linkpage.FoundHeaders(c)
	page := p.page(c)
	lang := page.Lang
	page.Found = true
	page.Title, page.Heading, page.Eyebrow, page.Text = fmt.Sprintf(linkpage.T(lang, "z.on"), who.Name), who.Name, linkpage.T(lang, "z.creator"), who.About
	if page.Text == "" {
		page.Text = "@" + who.Handle
	}
	if site := linkpage.SafeHTTPS(who.Site); site != "" {
		page.Link = &linkpage.Button{Label: strings.TrimSuffix(strings.TrimPrefix(who.Site, "https://"), "/"), Href: site}
	}
	for _, it := range items {
		page.List = append(page.List, entry(lang, it))
	}
	if next != "" {
		page.More = &linkpage.Button{Label: linkpage.T(lang, "z.more"), Href: template.URL("/z/@" + who.Handle + "?after=" + url.QueryEscape(next))}
	}
	page.Open = inApp(lang, "@"+who.Handle)
	show(c, http.StatusOK, page)
}

// publicCreator is a creator with something in the gallery. One with nothing
// there is nobody yet.
func (s *Service) publicCreator(ctx context.Context, handle, after string) (Profile, []Item, string, error) {
	if handle == house.Handle {
		p, items, _, err := s.houseProfile(ctx, nil)
		return p, items, "", err
	}
	if !s.open() || !handleShape.MatchString(handle) {
		return Profile{}, nil, "", ErrNotFound
	}
	c, err := s.ByHandle(ctx, handle)
	if err != nil {
		return Profile{}, nil, "", err
	}
	items, next, err := s.publicList(ctx, after, &c.ID)
	if err == nil && len(items) == 0 {
		err = ErrNotFound
	}
	return c.profile(), items, next, err
}

// Picture: GET /z/:id/picture
//
// From here and not from the folder of its files, so that the domain of the links
// has only this one place to pass on.
func (p *Site) Picture(c *gin.Context) {
	b, f, name, err := p.svc.picture(c.Request.Context(), c.Param("id"))
	if err != nil {
		if !errors.Is(err, ErrNotFound) {
			log.Error().Err(err).Msg("creators: a picture was not found")
		}
		c.Header("Cache-Control", "no-store")
		c.Status(http.StatusNotFound)
		return
	}
	kind, _ := closed.Type(name)
	h := c.Writer.Header()
	h.Set("Content-Type", kind)
	h.Set("Content-Security-Policy", closed.Alone())
	h.Set("Cache-Control", "public, max-age=3600")
	if f == nil {
		http.ServeContent(c.Writer, c.Request, "", time.Time{}, bytes.NewReader(b))
		return
	}
	defer f.Close() //nolint:errcheck
	http.ServeContent(c.Writer, c.Request, "", time.Time{}, f)
}

// code is a page that only opens the app: at what, only the app can tell.
func (p *Site) code(what string, valid func(string) bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		code := c.Param("code")
		if !valid(code) {
			p.fail(c, ErrNotFound, "")
			return
		}
		linkpage.Headers(c)
		page := p.page(c)
		say := func(key string) string { return linkpage.T(page.Lang, "z."+what+"."+key) }
		page.Title, page.Heading, page.Text, page.Eyebrow = say("heading"), say("heading"), say("text"), say("eyebrow")
		page.Open = inApp(page.Lang, what+"/"+url.PathEscape(code))
		show(c, http.StatusOK, page)
	}
}

// RegisterPages wires them at the root of the host, for anybody, with the
// caller's limit for each address.
func RegisterPages(r gin.IRoutes, limit gin.HandlerFunc, p *Site) {
	r.GET("/z", limit, p.Index)
	r.GET("/z/index.json", limit, p.IndexJSON)
	r.GET("/z/:id", limit, p.One)
	r.GET("/z/:id/picture", limit, p.Picture)
	r.GET("/z/login/:code", limit, p.code("login", func(code string) bool { _, _, ok := readCode(code); return ok }))
	r.GET("/z/dev/:code", limit, p.code("dev", func(code string) bool { return uuid.Validate(code) == nil && len(code) == 36 }))
	r.GET("/z/test/:code", limit, p.code("test", inviteShape.MatchString))
}
