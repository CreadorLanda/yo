package auth

import "github.com/gin-gonic/gin"

// Register wires the auth endpoints onto the /api router group.
func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/auth")
	g.POST("/start", c.PostStart)
	g.POST("/verify", c.PostVerify)
	g.POST("/refresh", c.PostRefresh)
	g.POST("/logout", c.PostLogout)
	// Account PIN step of a PIN-gated login, and email PIN recovery (#585).
	g.POST("/pin/verify", c.PostPinVerify)
	g.POST("/pin/reset", c.PostResetPin)
	g.POST("/recover/request-email", c.PostRecoverRequestEmail)
	g.POST("/recover/reset-pin", c.PostResetPin)
}

func RegisterAuthed(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/auth")
	g.POST("/reauth/start", c.PostReauthStart)
	g.POST("/email/request", c.PostEmailRequest)
	g.POST("/email/verify", c.PostEmailVerify)
	g.DELETE("/email", c.DeleteEmail)
	g.POST("/phone/change/start", c.PostPhoneChangeStart)
	g.POST("/phone/change/confirm", c.PostPhoneChangeConfirm)
	// Account PIN management (#585). Set/remove additionally require an SMS
	// re-authentication code from POST /auth/reauth/start.
	g.POST("/pin", c.PostPinSet)
	g.POST("/pin/change", c.PostPinChange)
	g.POST("/pin/remove", c.PostPinRemove)
	g.POST("/pin/reset-sms", c.PostPinResetSms)
	g.GET("/pin/status", c.GetPinStatus)
	// Active sessions (#585): list, terminate one, terminate all others.
	g.GET("/sessions", c.GetSessions)
	g.DELETE("/sessions/:id", c.DeleteSession)
	g.DELETE("/sessions", c.DeleteOtherSessions)
}
