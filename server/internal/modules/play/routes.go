package play

import "github.com/gin-gonic/gin"

// Register mounts the game tables on a JWT-protected group.
func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/play")
	g.GET("/home", c.GetHome)
	g.GET("/games", c.GetGames)
	g.PATCH("/settings", c.PatchSettings)
	g.PUT("/favorites/:game", c.PutFavorite)
	g.DELETE("/favorites/:game", c.DeleteFavorite)

	g.GET("/ranking/:game", c.GetRanking)

	// A game of chess against one of the founders. The phone keeps it.
	g.POST("/founders/:name", c.PostFounder)

	// Looking for someone. Sent again every few seconds while waiting.
	g.POST("/match", c.PostMatch)
	g.DELETE("/match", c.DeleteMatch)

	// The game inside a call (by its chat) or a live.
	g.GET("/places/:kind/:id", c.GetPlace)
	g.POST("/places/:kind/:id", c.PostPlace)
	// The game cards of a chat.
	g.GET("/chats/:id", c.GetChat)
	g.POST("/chats/:id", c.PostChat)
	// The voice of a game that is played in the messages of a chat.
	g.GET("/chats/:id/voice", c.GetChatVoice)

	t := g.Group("/tables")
	t.POST("", c.PostTable)
	t.GET("/:id", c.GetTable)
	t.PATCH("/:id", c.PatchTable)
	t.DELETE("/:id", c.DeleteTable)
	// The outside of a table: a story, a link.
	t.GET("/:id/card", c.GetCard)
	t.POST("/:id/join", c.PostJoin)
	t.POST("/:id/leave", c.PostLeave)
	t.POST("/:id/heartbeat", c.PostHeartbeat)
	t.POST("/:id/invite", c.PostInvite)
	t.POST("/:id/start", c.PostStart)
	t.POST("/:id/move", c.PostMove)
	t.POST("/:id/react", c.PostReact)
	t.GET("/:id/media", c.GetMedia)
	// A game that runs in a page: who plays, and where the moves go.
	t.PUT("/:id/seat", c.PutSeat)
	t.PUT("/:id/players", c.PutPlayers)
	t.GET("/:id/wire", c.GetWire)
	t.POST("/:id/report", c.PostReport)
	// The host's answer to someone who asked to come in.
	t.POST("/:id/requests/:uid", c.PostAnswer)
	t.PUT("/:id/people/:uid/media", c.PutPersonMedia)
	t.DELETE("/:id/people/:uid", c.DeletePerson)
}
