package groups

import "github.com/gin-gonic/gin"

// Register mounts group routes on a JWT-protected group.
func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/groups")
	g.POST("", c.PostCreate)
	g.GET("", c.GetList)
	g.GET("/:id", c.GetOne)
	g.PATCH("/:id", c.Patch)
	g.POST("/:id/members", c.PostMembers)
	g.POST("/:id/members/bulk", c.PostBulkMembers)
	g.DELETE("/:id/members/:userId", c.DeleteMember)
	g.PATCH("/:id/members/:userId", c.PatchMemberRole)
	g.POST("/:id/leave", c.PostLeave)
	// Bans (#333): admins see and lift them; bans are made by moderation.
	g.GET("/:id/bans", c.GetBans)
	g.DELETE("/:id/bans/:userId", c.DeleteBan)
	g.GET("/:id/achievements", c.GetAchievements)
	g.POST("/:id/achievements", c.PostAchievement)
	g.POST("/:id/achievements/:achievementId/awards", c.PostAchievementAward)
	// Sender keys: sealed blobs in, sealed blobs out. The server routes
	// them; it cannot read them.
	// Invite links (#565): admins manage them; anyone signed in may open one.
	g.POST("/:id/invites", c.PostInvite)
	g.GET("/:id/invites", c.GetInvites)
	g.DELETE("/:id/invites/:code", c.DeleteInvite)
	rg.GET("/group-invites/:code", c.GetInvitePreview)
	rg.POST("/group-invites/:code/join", c.PostJoinInvite)
	g.POST("/:id/sender-keys", c.PostSenderKeys)
	g.GET("/:id/sender-keys", c.GetSenderKeys)
	g.POST("/:id/sender-keys/request", c.PostKeyRequest)
}
