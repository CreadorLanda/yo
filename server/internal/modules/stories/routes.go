package stories

import "github.com/gin-gonic/gin"

func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/stories")
	g.POST("", c.PostCreate)
	g.GET("", c.GetFeed)
	// Before /:id so the literal path wins over the parameter.
	g.GET("/reactions", c.GetReactionCatalogue)
	// Stories kept on a profile, of any age.
	g.GET("/moments", c.GetMoments)
	// The caller's close-friends list: who is on it, and its ring colour,
	// name and emoji.
	g.GET("/close-friends", c.GetCloseFriends)
	g.PUT("/close-friends", c.PutCloseFriends)
	g.PATCH("/close-friends", c.PatchCloseFriends)
	g.GET("/sent/:client", c.GetSent)
	g.GET("/:id", c.GetOne)
	g.POST("/:id/view", c.PostView)
	// Author only — who watched is as private as what they watched.
	g.GET("/:id/viewers", c.GetViewers)
	g.POST("/:id/react", c.PostReact)
	g.POST("/:id/vote", c.PostVote)
	// Answers to a question sticker; the list is for the author only.
	g.POST("/:id/answers", c.PostAnswer)
	g.GET("/:id/answers", c.GetAnswers)
	g.DELETE("/:id", c.Delete)
	g.PUT("/:id/moment", c.PutMoment)
	// Author only: block or reopen comments, or make them private.
	g.PATCH("/:id/comment-settings", c.PatchCommentSettings)

	// Blind channel — private replies that never name either party.
	g.POST("/:id/anon", c.PostAnonWrite)

	// Public comments, with one level of replies.
	g.GET("/:id/comments", c.GetComments)
	g.POST("/:id/comments", c.PostComment)
	rg.DELETE("/story-comments/:cid", c.DeleteComment)
	rg.POST("/story-comments/:cid/react", c.PostCommentReact)
	rg.DELETE("/story-comments/:cid/react", c.DeleteCommentReact)

	// Collaborative stories: one story several contacts add to. Each
	// contribution is posted with POST /stories and its collab_id.
	cb := rg.Group("/story-collabs")
	cb.POST("", c.PostCollab)
	cb.GET("", c.GetMyCollabs)
	cb.GET("/:id", c.GetCollab)
	cb.DELETE("/:id", c.DeleteCollab)
	cb.POST("/:id/members", c.PostCollabMembers)
	cb.POST("/:id/accept", c.PostCollabAccept)
	cb.DELETE("/:id/members/:uid", c.DeleteCollabMember)

	// Threads live outside /stories/:id: a thread outlives the story it
	// started from, and both parties reach it by thread id alone.
	th := rg.Group("/anon-threads")
	th.GET("", c.GetAnonInbox)
	th.GET("/:tid/messages", c.GetAnonMessages)
	th.POST("/:tid/messages", c.PostAnonReply)
	th.POST("/:tid/block", c.PostAnonBlock)
	th.POST("/:tid/reveal", c.PostAnonReveal)
}
