package terms

import "github.com/gin-gonic/gin"

// Register wires /terms. The group must already require a session.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.POST("/terms/accept", c.Accept)
}
