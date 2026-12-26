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
	g.GET("/bot-requests", c.GetBotRequests)
	g.POST("/bot-requests/:id/decision", c.PostBotDecision)
	g.GET("/audit", c.GetAudit)
	g.PATCH("/users/:id/verification", c.setVerification(TargetUser))
	g.PATCH("/channels/:id/verification", c.setVerification(TargetChannel))
	g.PATCH("/bots/:id/verification", c.setVerification(TargetBot))
	g.PATCH("/users/:id/staff-role", c.PatchStaffRole)

	if c.billing == nil {
		return
	}
	g.GET("/billing/prices", c.GetPrices)
	g.PUT("/billing/prices", c.PutPrices)
	g.GET("/billing/revenue", c.GetRevenue)
	g.GET("/billing/payments", c.GetPayments)
	g.GET("/billing/renewals", c.GetRenewals)
	g.POST("/billing/payments/:id/cancel", c.PostCancelPayment)
	for path, t := range map[string]TargetType{"users": TargetUser, "channels": TargetChannel, "bots": TargetBot} {
		g.POST("/"+path+"/:id/payment-reference", c.createReference(t))
		g.POST("/"+path+"/:id/payments", c.recordPayment(t))
	}
}

// RegisterWebhooks mounts ProxyPay's payment callback on a public group.
// Its body is checked against ProxyPay's signature instead of a token.
func RegisterWebhooks(rg *gin.RouterGroup, c *Controller) {
	if c.billing == nil || c.billing.gw == nil {
		return
	}
	rg.POST("/webhooks/proxypay", c.PostProxyPayCallback)
}
