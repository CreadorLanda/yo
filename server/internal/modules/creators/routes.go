package creators

import "github.com/gin-gonic/gin"

// RegisterPublic wires what anybody may ask. A computer that signs in has nothing
// to show yet, so those two are limited by address: ask for the first, poll for
// the second.
func RegisterPublic(rg *gin.RouterGroup, c *Controller, ask, poll, read gin.HandlerFunc) {
	rg.POST("/creators/login", ask, c.OnlyWhenOn, c.PostLogin)
	rg.POST("/creators/login/poll", poll, c.OnlyWhenOn, c.PostPoll)
	rg.GET("/creations/revoked", read, c.GetRevoked)
	rg.GET("/creations/keys", read, c.GetKeys)
}

// RegisterCreators wires what a creator does with what is theirs, from the app or
// from a computer that is signed in. It is all that the token of a computer opens:
// what is not here answers it with 401. person is how people sign in.
func RegisterCreators(rg *gin.RouterGroup, c *Controller, person gin.HandlerFunc) {
	g := rg.Group("/creators", c.WithToken(person), c.OnlyCreators)

	g.GET("/computers/this", c.GetThis)
	g.DELETE("/computers/this", c.DeleteThis)

	g.POST("/uploads", c.PostUpload)
	g.PUT("/uploads/:id/files/:sha256", c.PutFile)
	g.POST("/uploads/:id/complete", c.PostComplete)

	g.GET("/creations", c.GetMine)
	g.GET("/creations/:id", c.GetOneOfMine)
	g.POST("/creations/:id/listed", c.PostListed)
	g.POST("/versions/:build/withdraw", c.PostWithdraw)
	g.POST("/versions/:build/publish", c.PostPublish)

	g.GET("/creations/:id/testers", c.GetTesters)
	g.POST("/creations/:id/testers", c.PostTester)
	g.DELETE("/creations/:id/testers/:user_id", c.DeleteTester)
	g.GET("/creations/:id/invites", c.GetLinks)
	g.POST("/creations/:id/invites", c.PostLink)
	g.DELETE("/creations/:id/invites/:code", c.DeleteLink)
	g.GET("/creations/:id/errors", c.GetErrors)
	g.GET("/creations/:id/feedback", c.GetFeedback)
	g.GET("/creations/:id/feedback/:comment/picture", c.GetPicture)
	g.GET("/creations/:id/stats", c.GetStats)

	g.POST("/dev", c.PostSession)
	g.GET("/dev", c.GetSessions)
	g.GET("/dev/:session/events", c.GetEvents)
	g.DELETE("/dev/:session", c.DeleteSession)
}

// Register wires what a person does in the app. The caller's group must already
// require auth.
func Register(rg *gin.RouterGroup, c *Controller) {
	me := rg.Group("/creators", c.OnlyWhenOn)
	me.GET("/me", c.GetMe)
	me.POST("/me", c.PostMe)
	me.PATCH("/me", c.PatchMe)
	me.GET("/by/:handle", c.GetByHandle)
	me.PUT("/by/:handle/block", c.PutCreatorBlock)
	me.DELETE("/by/:handle/block", c.DeleteCreatorBlock)
	// Here and not beside what else is a creator's: a closed account has this left, and
	// the token of a computer does not open it.
	me.GET("/answers", c.GetSaid)
	me.POST("/answers", c.PostSaid)
	me.GET("/login/:code", c.GetAsking)
	me.POST("/login/:code", c.PostAnswer)
	me.GET("/computers", c.OnlyCreators, c.GetComputers)
	me.DELETE("/computers/:id", c.OnlyCreators, c.DeleteComputer)
	me.GET("/dev/:session", c.GetSession)
	me.POST("/dev/:session/log", c.PostLog)

	// The games of the team are here too, so this side goes on without a key.
	g := rg.Group("/creations")
	g.GET("", c.GetGallery)
	g.GET("/home", c.GetHome)
	g.GET("/favorites", c.GetFavorites)
	g.GET("/blocked", c.GetBlocked)
	g.GET("/:id", c.GetCreation)
	g.POST("/:id/installs", c.PostInstall)
	g.PUT("/:id/favorite", c.PutFavorite)
	g.DELETE("/:id/favorite", c.DeleteFavorite)
	g.PUT("/:id/block", c.PutBlock)
	g.DELETE("/:id/block", c.DeleteBlock)
	g.POST("/:id/reports", c.PostReport)
	g.POST("/:id/errors", c.PostError)
	g.GET("/:id/save", c.GetSave)
	g.PUT("/:id/save", c.PutSave)
	g.GET("/:id/scores", c.GetScores)
	g.POST("/:id/scores", c.PostScore)

	// Leaving a test works everywhere, whatever a store says.
	rg.DELETE("/testing/:id", c.DeleteTest)
	t := rg.Group("/testing", c.OnlyWhenOn, c.OnlyWhereTested)
	t.GET("", c.GetTests)
	t.GET("/:id", c.GetTest)
	t.POST("/:id/accept", c.PostAccept)
	t.POST("/:id/feedback", c.PostFeedback)
	t.POST("/:id/reports", c.PostRun)
	t.GET("/invites/:code", c.GetInvite)
	t.POST("/invites/:code", c.PostInvite)
}

// RegisterReview wires the panel of the team. staff lets nobody else in.
func RegisterReview(rg *gin.RouterGroup, c *Controller, staff gin.HandlerFunc) {
	g := rg.Group("/admin", staff)
	g.GET("/creations/queue", c.GetQueue)
	g.GET("/creations/versions/:build", c.GetReview)
	g.POST("/creations/versions/:build/decision", c.PostDecision)
	g.POST("/creations/:id/off", c.PostOff)
	g.POST("/creations/:id/on", c.PostOn)
	g.POST("/creations/:id/featured", c.PostFeatured)
	g.GET("/creations/reports", c.GetReports)
	g.POST("/creations/reports/:id/close", c.PostCloseReport)
	g.GET("/creations/answers", c.GetSaidBack)
	g.POST("/creations/answers/:id/close", c.PostAnswerSaid)
	g.GET("/creators", c.GetCreators)
	g.POST("/creators/:id/strike", c.PostStrike)
	g.POST("/creators/:id/close", c.PostCloseCreator)
	g.POST("/creators/:id/open", c.PostOpenCreator)
	g.GET("/creators/guests", c.GetGuests)
	g.POST("/creators/guests", c.PostGuest)
	g.DELETE("/creators/guests/:id", c.DeleteGuest)
}

// RegisterFiles wires the files of mods, themes and filters, at the root of the
// host and for anybody. The ones of games go out from webgames, with the rules of
// their page.
func RegisterFiles(r gin.IRoutes, limit gin.HandlerFunc, c *Controller) {
	r.GET("/m/:id/:hash/*path", limit, c.File)
}
