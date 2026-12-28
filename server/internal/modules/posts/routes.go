package posts

import "github.com/gin-gonic/gin"

func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/posts")
	g.POST("", c.PostCreate)
	g.GET("", c.GetList)
	g.GET("/feed", c.GetFeed)
	g.GET("/sent/:client", c.GetSent)
	g.GET("/:id", c.GetOne)
	g.DELETE("/:id", c.Delete)
	g.PATCH("/:id/settings", c.PatchSettings)
	g.PUT("/:id/reactions", c.PutReactions)
	g.GET("/:id/reactions", c.GetReactors)
	g.GET("/:id/comments", c.GetComments)
	g.POST("/:id/comments", c.PostComment)

	rg.DELETE("/post-comments/:cid", c.DeleteComment)
	rg.PUT("/post-comments/:cid/reactions", c.PutCommentReactions)
}
