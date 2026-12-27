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
	"sort"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/linkpage"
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

// The same prefixes the app parses (mobile/data/link-policy.ts, and
// mobile/data/anon-link.ts for a).
var kinds = map[string]string{
	"a": "anonymous group invite",
	"i": "group invite",
	"c": "channel",
	"u": "profile",
	"b": "bot",
	"l": "live",
	"p": "post",
	"s": "story",
	"z": "game, mod, filter or theme",
}

var idShape = regexp.MustCompile(`^[A-Za-z0-9_-]{2,64}$`)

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
		prefixes := make([]string, 0, len(kinds))
		for prefix := range kinds {
			prefixes = append(prefixes, prefix)
		}
		// Sorted, so the file is the same on every start and caches stay valid.
		sort.Strings(prefixes)
		components := make([]map[string]string, 0, len(prefixes))
		for _, prefix := range prefixes {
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

	linkpage.RegisterAssets(r)
	for prefix := range kinds {
		// /u/:username and /z/… are served by the modules that can say more.
		if prefix == "u" || prefix == "z" {
			continue
		}
		prefix := prefix
		r.GET("/"+prefix+"/:id", limit, func(c *gin.Context) {
			id := c.Param("id")
			linkpage.Headers(c)
			if !idShape.MatchString(id) {
				c.Status(http.StatusNotFound)
				return
			}
			lang := linkpage.Lang(c.Request)
			heading := linkpage.T(lang, prefix+".heading")
			c.Header("Content-Type", "text/html; charset=utf-8")
			c.Status(http.StatusOK)
			_ = linkpage.Render(c.Writer, linkpage.Page{
				Lang:    lang,
				Title:   heading,
				Eyebrow: linkpage.T(lang, prefix+".eyebrow"),
				Heading: heading,
				Text:    linkpage.T(lang, prefix+".text"),
				Open: &linkpage.Button{
					Label: linkpage.T(lang, "open"),
					Href:  template.URL("zwosocial://" + prefix + "/" + url.PathEscape(id)),
				},
				Stores: linkpage.Stores(lang, cfg.PlayStoreURL, cfg.AppStoreURL),
				Origin: linkpage.Origin(c.Request),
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
