package bots

import "github.com/gin-gonic/gin"

// Register wires the person-facing endpoints onto the authed (user JWT)
// group: managing your own bots, and adding bots to chats.
//
// The bot-facing API (/api/bot/v1) is mounted in server.go, because it
// reuses other modules' controllers — messages, keys, media — and modules do
// not import each other.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.POST("/bots", c.PostBot)
	rg.GET("/bots", c.GetMine)
	// The directory of verified bots, a bot's profile, and asking for the badge
	// (#327). A username ends in "bot", so none is ever "directory".
	rg.GET("/bots/directory", c.GetDirectory)
	rg.GET("/bots/:id/profile", c.GetProfile)
	rg.GET("/bots/:id/verification-request", c.GetRequest)
	rg.POST("/bots/:id/verification-request", c.PostRequest)
	rg.DELETE("/bots/:id/verification-request", c.DeleteRequest)
	rg.GET("/bots/:id", c.GetBot)
	rg.PATCH("/bots/:id", c.PatchBot)
	rg.DELETE("/bots/:id", c.DeleteBot)
	rg.GET("/bots/:id/tokens", c.GetTokens)
	rg.POST("/bots/:id/tokens", c.PostToken)
	rg.DELETE("/bots/:id/tokens", c.DeleteTokens)
	rg.POST("/bots/:id/dm", c.PostDirect)
	// Event delivery (#323).
	rg.GET("/bots/:id/webhook", c.GetWebhook)
	rg.PUT("/bots/:id/webhook", c.PutWebhook)
	rg.DELETE("/bots/:id/webhook", c.DeleteWebhook)
	rg.POST("/bots/:id/webhook/secret", c.PostWebhookSecret)
	rg.GET("/bots/:id/deliveries", c.GetDeliveries)
	rg.POST("/bots/:id/test-event", c.PostTestEvent)
	// Safety (#343).
	rg.POST("/bots/:id/reactivate", c.PostReactivate)
	rg.POST("/bots/:id/forget-me", c.PostForgetMe)
	rg.GET("/chats/:id/bots/audit", c.GetChatBotAudit)

	rg.GET("/chats/:id/bots", c.GetChatBots)
	rg.POST("/chats/:id/bots", c.PostChatBot)
	rg.PATCH("/chats/:id/bots/:botId", c.PatchChatBot)
	rg.DELETE("/chats/:id/bots/:botId", c.DeleteChatBot)
	// A person's client hands a bot the envelope addressed to it (#322).
	rg.POST("/chats/:id/bots/:botId/updates", c.PostChatBotUpdate)
	// Slash commands (#324).
	rg.GET("/chats/:id/commands", c.GetChatCommands)
	rg.POST("/chats/:id/bots/:botId/autocomplete", c.PostAutocomplete)
}
