package keybackup

import "github.com/gin-gonic/gin"

// Register wires /keybackup. rg must already require auth. limit guards the
// PIN check per caller on top of the per-backup count.
func Register(rg *gin.RouterGroup, c *Controller, limit gin.HandlerFunc) {
	rg.GET("/keybackup", c.Get)
	rg.POST("/keybackup", c.Setup)
	rg.PUT("/keybackup/blob", c.PutBlob)
	rg.POST("/keybackup/unlock", limit, c.Unlock)
	rg.DELETE("/keybackup", c.Delete)
}
