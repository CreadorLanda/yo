package shared

import "github.com/gin-gonic/gin"

// Register wires the shared entries of a chat. The caller's group must already
// require auth.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.POST("/chats/:id/shared", c.Post)
	rg.GET("/chats/:id/shared", c.Get)
}
