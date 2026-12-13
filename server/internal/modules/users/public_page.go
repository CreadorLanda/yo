package users

import (
	"context"
	"errors"
	"html/template"
	"net/http"
	"net/url"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// PublicPageConfig carries the store links, set by deployment.
type PublicPageConfig struct {
	PlayStoreURL string
	AppStoreURL  string
}

type profileLookup interface {
	ByUsername(ctx context.Context, callerID uuid.UUID, username string) (*User, error)
}

type pageData struct {
	DisplayName  string
	Username     string
	Bio          string
	AppURL       template.URL
	PlayStoreURL template.URL
	AppStoreURL  template.URL
}

var profilePage = template.Must(template.New("profile").Parse(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>{{.DisplayName}} (@{{.Username}}) on ZwoSocial</title>
<meta property="og:type" content="profile">
<meta property="og:site_name" content="ZwoSocial">
<meta property="og:title" content="{{.DisplayName}} (@{{.Username}}) on ZwoSocial">
{{if .Bio}}<meta property="og:description" content="{{.Bio}}">{{end}}
<style>body{font-family:system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#f5f5f7;color:#111}
main{max-width:360px;padding:32px 24px;text-align:center}h1{margin:0 0 4px}p{margin:8px 0}.u{color:#555}
a.b{display:block;margin:12px 0;padding:14px;border-radius:12px;background:#111;color:#fff;text-decoration:none;font-weight:600}
a.s{background:#e4e4e8;color:#111}</style></head>
<body><main>
<h1>{{.DisplayName}}</h1><p class="u">@{{.Username}}</p>
{{if .Bio}}<p>{{.Bio}}</p>{{end}}
<a class="b" href="{{.AppURL}}">Open in the app and start a chat</a>
{{if .PlayStoreURL}}<a class="b s" href="{{.PlayStoreURL}}">Get it on Google Play</a>{{end}}
{{if .AppStoreURL}}<a class="b s" href="{{.AppStoreURL}}">Download on the App Store</a>{{end}}
</main></body></html>`))

var notFoundPage = template.Must(template.New("nf").Parse(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Profile not found</title></head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:64px 24px"><h1>Profile not found</h1>
<p>This profile does not exist or is not public.</p></body></html>`))

func safeStoreURL(raw string) template.URL {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host == "" {
		return ""
	}
	return template.URL(u.String())
}

// RegisterPublicPage serves GET /u/:username: the page a shared profile link
// opens when the app is not installed. It shows only what the profile
// already exposes to anyone (display name, username, bio) and never a photo,
// because photo visibility is a per-viewer setting and this viewer is nobody.
// A missing, malformed or private-username profile is the same clean 404.
func RegisterPublicPage(r gin.IRoutes, limit gin.HandlerFunc, svc profileLookup, cfg PublicPageConfig) {
	play, store := safeStoreURL(cfg.PlayStoreURL), safeStoreURL(cfg.AppStoreURL)
	r.GET("/u/:username", limit, func(c *gin.Context) {
		c.Header("X-Robots-Tag", "noindex")
		c.Header("Cache-Control", "no-store")
		name := strings.ToLower(c.Param("username"))
		if !usernameRe.MatchString(name) {
			c.Status(http.StatusNotFound)
			_ = notFoundPage.Execute(c.Writer, nil)
			return
		}
		// uuid.Nil: an anonymous viewer, so private usernames resolve as not found.
		u, err := svc.ByUsername(c.Request.Context(), uuid.Nil, name)
		if err != nil || u == nil {
			status := http.StatusNotFound
			if err != nil && !IsNoRows(err) && !errors.Is(err, ErrNotFound) {
				status = http.StatusInternalServerError
			}
			c.Status(status)
			_ = notFoundPage.Execute(c.Writer, nil)
			return
		}
		c.Header("Content-Type", "text/html; charset=utf-8")
		c.Status(http.StatusOK)
		_ = profilePage.Execute(c.Writer, pageData{
			DisplayName: u.DisplayName, Username: u.Username, Bio: u.Bio,
			AppURL: template.URL("zwosocial://u/" + url.PathEscape(u.Username)), PlayStoreURL: play, AppStoreURL: store,
		})
	})
}
