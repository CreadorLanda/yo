package anon

import "github.com/gin-gonic/gin"

func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/anon")
	g.GET("/conversations", c.GetList)
	g.POST("/groups", c.PostGroup)
	g.POST("/dms", c.PostDM)
	g.POST("/join", c.PostJoin)
	g.GET("/conversations/:id", c.GetOne)
	g.PATCH("/conversations/:id", c.Patch)
	g.POST("/conversations/:id/invite-link", c.PostRotateInvite)
	g.POST("/conversations/:id/invite", c.PostInvite)
	g.POST("/conversations/:id/accept", c.PostAccept)
	g.POST("/conversations/:id/decline", c.PostDecline)
	g.POST("/conversations/:id/leave", c.PostLeave)
	g.POST("/conversations/:id/reveal", c.PostReveal)
	g.POST("/conversations/:id/block", c.PostBlock)
	g.POST("/conversations/:id/report", c.PostReport)
	g.POST("/conversations/:id/participants/:pid/remove", c.PostRemove)
	g.GET("/conversations/:id/messages", c.GetMessages)
	g.POST("/conversations/:id/messages", c.PostMessage)
	g.POST("/conversations/:id/read", c.PostRead)
	// By message id alone, so the URL names nothing but the message.
	g.GET("/messages/:mid/media", c.GetMedia)
}
