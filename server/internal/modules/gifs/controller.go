// Package gifs tells the app where to look for GIFs (#751).
//
// The search itself is between the phone and the provider: their rules leave
// out going through a server, and so this one never learns what people look
// for. The key is one that is meant to be inside apps. It comes from here so
// that it can be changed without releasing an app, and only to people who are
// signed in.
package gifs

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type provider struct {
	Name string `json:"name"`
	Key  string `json:"key"`
}

type Controller struct{ provider *provider }

// NewController takes the provider's key. Without one there is no search.
func NewController(klipyKey string) *Controller {
	if klipyKey == "" {
		return &Controller{}
	}
	return &Controller{provider: &provider{Name: "klipy", Key: klipyKey}}
}

// GetProvider: GET /gifs/provider
func (c *Controller) GetProvider(g *gin.Context) {
	g.Header("Cache-Control", "private, no-store")
	g.JSON(http.StatusOK, struct {
		Provider *provider `json:"provider"`
	}{c.provider})
}
