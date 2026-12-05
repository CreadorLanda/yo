package rooms

import "github.com/gin-gonic/gin"

// Register mounts the room routes on a JWT-protected group.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.POST("/rooms", c.PostOpen)
	rg.GET("/rooms", c.GetOpen)
	rg.POST("/rooms/:id/join", c.PostJoin)
	rg.POST("/rooms/:id/leave", c.PostLeave)
	rg.POST("/rooms/:id/heartbeat", c.PostHeartbeat)
	rg.POST("/rooms/:id/lock", c.PostLock)
	rg.POST("/rooms/:id/unlock", c.PostUnlock)
	rg.DELETE("/rooms/:id/members/:uid", c.DeleteMember)
}
