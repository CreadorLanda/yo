package events

import (
	"strings"

	"github.com/gin-gonic/gin"
)

// FeedPath is where calendar links live. What follows it is a secret.
const FeedPath = "/api/calendar/feed/"

// IsFeedRequest says a request is for a calendar link, whose address must stay
// out of the logs: whoever has it can read the calendar.
func IsFeedRequest(ctx *gin.Context) bool {
	return strings.HasPrefix(ctx.Request.URL.Path, FeedPath)
}

// Register wires a person's own link. The caller's group must require auth.
func Register(rg *gin.RouterGroup, c *Controller) {
	rg.GET("/calendar/feed", c.GetFeed)
	rg.POST("/calendar/feed", c.PostFeed)
	rg.DELETE("/calendar/feed", c.DeleteFeed)
}

// RegisterPublic wires what calendar apps read, which cannot sign in.
func RegisterPublic(rg *gin.RouterGroup, limit gin.HandlerFunc, c *Controller) {
	rg.GET("/calendar/feed/:file", limit, c.GetCalendar)
}
