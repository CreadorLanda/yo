// Package applinks makes ZwoSocial's own links open the app from outside it
// (#349): the two files that let Android and iOS hand a link on our domain to
// the app, and the small page a link opens when the app is not installed.
//
// It looks nothing up. A link to a group, a channel or a live shows the same
// page whatever it points at, so the page cannot be used to learn whether a
// code exists or what is behind it; the app does that, signed in, after it
// opens.
package applinks

import (
	"html/template"
	"net/http"
	"net/url"
	"regexp"
	"strings"

	"github.com/gin-gonic/gin"
)

// Config comes from the deployment. Whatever is empty is left out: no
// signing fingerprint means no assetlinks.json, no iOS app id means no
// apple-app-site-association, and the store buttons appear only when their
// link is set.
type Config struct {
	AndroidPackage    string
	AndroidCertSHA256 []string
	IOSAppID          string // <team id>.<bundle id>
	PlayStoreURL      string
	AppStoreURL       string
}

// The same prefixes the app parses (mobile/data/link-policy.ts).
var kinds = map[string]string{
	"i": "group invite",
	"c": "channel",
	"u": "profile",
	"b": "bot",
	"l": "live",
	"p": "post",
	"s": "story",
}

var idShape = regexp.MustCompile(`^[A-Za-z0-9_-]{2,64}$`)

type pageData struct {
	Kind         string
	AppURL       template.URL
	PlayStoreURL template.URL
	AppStoreURL  template.URL
}

var page = template.Must(template.New("link").Parse(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Open in ZwoSocial</title>
<style>body{font-family:system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#f5f5f7;color:#111}
main{max-width:360px;padding:32px 24px;text-align:center}h1{margin:0 0 8px;font-size:22px}p{margin:8px 0;color:#555}
a.b{display:block;margin:12px 0;padding:14px;border-radius:12px;background:#111;color:#fff;text-decoration:none;font-weight:600}
a.s{background:#e4e4e8;color:#111}</style></head>
<body><main>
<h1>Open this {{.Kind}} in ZwoSocial</h1>
<p>You need the app to see it.</p>
<a class="b" href="{{.AppURL}}">Open in the app</a>
{{if .PlayStoreURL}}<a class="b s" href="{{.PlayStoreURL}}">Get it on Google Play</a>{{end}}
{{if .AppStoreURL}}<a class="b s" href="{{.AppStoreURL}}">Download on the App Store</a>{{end}}
</main></body></html>`))

func safeStoreURL(raw string) template.URL {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host == "" {
		return ""
	}
	return template.URL(u.String())
}

// Register mounts the two well-known files and one landing page per link
// type, at the root of the host (not under /api). The landing pages are
// unauthenticated, so they take the caller's per-IP limit.
func Register(r gin.IRoutes, limit gin.HandlerFunc, cfg Config) {
	if cfg.AndroidPackage != "" && len(cfg.AndroidCertSHA256) > 0 {
		doc := []map[string]any{{
			"relation": []string{"delegate_permission/common.handle_all_urls"},
			"target": map[string]any{
				"namespace":                "android_app",
				"package_name":             cfg.AndroidPackage,
				"sha256_cert_fingerprints": cfg.AndroidCertSHA256,
			},
		}}
		r.GET("/.well-known/assetlinks.json", func(c *gin.Context) {
			c.Header("Cache-Control", "public, max-age=3600")
			c.JSON(http.StatusOK, doc)
		})
	}
	if cfg.IOSAppID != "" {
		components := make([]map[string]string, 0, len(kinds))
		for prefix := range kinds {
			components = append(components, map[string]string{"/": "/" + prefix + "/*"})
		}
		doc := map[string]any{"applinks": map[string]any{
			"details": []map[string]any{{"appIDs": []string{cfg.IOSAppID}, "components": components}},
		}}
		r.GET("/.well-known/apple-app-site-association", func(c *gin.Context) {
			c.Header("Cache-Control", "public, max-age=3600")
			c.JSON(http.StatusOK, doc)
		})
	}

	play, store := safeStoreURL(cfg.PlayStoreURL), safeStoreURL(cfg.AppStoreURL)
	for prefix, kind := range kinds {
		// /u/:username is served by the users module, which can say more.
		if prefix == "u" {
			continue
		}
		prefix, kind := prefix, kind
		r.GET("/"+prefix+"/:id", limit, func(c *gin.Context) {
			id := c.Param("id")
			c.Header("X-Robots-Tag", "noindex")
			c.Header("Cache-Control", "no-store")
			c.Header("X-Content-Type-Options", "nosniff")
			c.Header("Referrer-Policy", "no-referrer")
			if !idShape.MatchString(id) {
				c.Status(http.StatusNotFound)
				return
			}
			c.Header("Content-Type", "text/html; charset=utf-8")
			c.Status(http.StatusOK)
			_ = page.Execute(c.Writer, pageData{
				Kind:         kind,
				AppURL:       template.URL("zwosocial://" + prefix + "/" + url.PathEscape(id)),
				PlayStoreURL: play,
				AppStoreURL:  store,
			})
		})
	}
}

// SplitList turns "a, b ,c" into its non-empty parts.
func SplitList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}
