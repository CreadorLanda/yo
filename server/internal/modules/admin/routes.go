package admin

import "github.com/gin-gonic/gin"

// Register mounts the admin panel's API under /admin, for team members only.
func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/admin", c.RequireStaff)
	g.GET("/me", c.GetMe)
	g.GET("/stats", c.GetStats)
	g.GET("/users", c.GetUsers)
	g.GET("/channels", c.GetChannels)
	g.GET("/bots", c.GetBots)
	g.GET("/audit", c.GetAudit)
	g.PATCH("/users/:id/verification", c.setVerification(TargetUser))
	g.PATCH("/channels/:id/verification", c.setVerification(TargetChannel))
	g.PATCH("/bots/:id/verification", c.setVerification(TargetBot))
	g.PATCH("/users/:id/staff-role", c.PatchStaffRole)
}
