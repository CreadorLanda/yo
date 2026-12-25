package gifs

import "github.com/gin-gonic/gin"

// Register wires /gifs. The caller's group must already require auth.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.GET("/gifs/provider", c.GetProvider)
}
