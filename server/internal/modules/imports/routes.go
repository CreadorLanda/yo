package imports

import "github.com/gin-gonic/gin"

// Register wires /imports. rg must already require auth.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.GET("/imports", c.List)
	rg.PUT("/imports/:id", c.Put)
	rg.DELETE("/imports/:id", c.Delete)
	rg.GET("/imports/:id/parts/:seq", c.GetPart)
	rg.PUT("/imports/:id/parts/:seq", c.PutPart)
	rg.POST("/imports/:id/files", c.PostFiles)
}
