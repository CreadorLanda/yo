package webgames

import "github.com/gin-gonic/gin"

// Register wires /webgames. The caller's group must already require auth.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.GET("/webgames", c.List)
}

// RegisterFiles wires the files, at the root of the host and for anyone: a
// page without an origin has nothing to sign in with. They take the caller's
// per-IP limit.
func RegisterFiles(r gin.IRoutes, limit gin.HandlerFunc, c *Controller) {
	r.GET("/g/:id/:hash/:file", limit, c.File)
}
