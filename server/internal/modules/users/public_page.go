package users

import (
	"context"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/linkpage"
)

// PublicPageConfig carries the store links, set by deployment.
type PublicPageConfig struct {
	PlayStoreURL string
	AppStoreURL  string
}

type profileLookup interface {
	ByUsername(ctx context.Context, callerID uuid.UUID, username string) (*User, error)
}

// RegisterPublicPage serves GET /u/:username: the page a shared profile link
// opens when the app is not installed. It shows only what the profile
// already exposes to anyone (display name, username, bio) and never a photo,
// because photo visibility is a per-viewer setting and this viewer is nobody.
// A missing, malformed or private-username profile is the same clean 404.
func RegisterPublicPage(r gin.IRoutes, limit gin.HandlerFunc, svc profileLookup, cfg PublicPageConfig) {
	r.GET("/u/:username", limit, func(c *gin.Context) {
		linkpage.Headers(c)
		lang := linkpage.Lang(c.Request)
		notFound := func(status int) {
			c.Header("Content-Type", "text/html; charset=utf-8")
			c.Status(status)
			_ = linkpage.Render(c.Writer, linkpage.Page{
				Lang: lang, NotFound: true,
				Title:   linkpage.T(lang, "nf.title"),
				Heading: linkpage.T(lang, "nf.title"),
				Text:    linkpage.T(lang, "nf.text"),
			})
		}
		name := strings.ToLower(c.Param("username"))
		if !usernameRe.MatchString(name) {
			notFound(http.StatusNotFound)
			return
		}
		// uuid.Nil: an anonymous viewer, so private usernames resolve as not found.
		u, err := svc.ByUsername(c.Request.Context(), uuid.Nil, name)
		if err != nil || u == nil {
			status := http.StatusNotFound
			if err != nil && !IsNoRows(err) && !errors.Is(err, ErrNotFound) {
				status = http.StatusInternalServerError
			}
			notFound(status)
			return
		}
		c.Header("Content-Type", "text/html; charset=utf-8")
		c.Status(http.StatusOK)
		_ = linkpage.Render(c.Writer, linkpage.Page{
			Lang:    lang,
			Title:   fmt.Sprintf(linkpage.T(lang, "u.title"), u.DisplayName, u.Username),
			Eyebrow: linkpage.T(lang, "u.eyebrow"),
			Person: &linkpage.Person{
				Name: u.DisplayName, Username: u.Username, Bio: u.Bio, Verification: u.Verification,
			},
			Open: &linkpage.Button{
				Label: linkpage.T(lang, "open_chat"),
				Href:  template.URL("zwosocial://u/" + url.PathEscape(u.Username)),
			},
			Stores: linkpage.Stores(lang, cfg.PlayStoreURL, cfg.AppStoreURL),
			Origin: linkpage.Origin(c.Request),
		})
	})
}
