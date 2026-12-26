package middleware

import (
	"cmp"
	"fmt"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

const ctxLogPath = "log.path"

// Logger writes one line for each request, as gin's own does. Of what is under one
// of the paths in unnamed it writes the route and not the address: the line has who
// asked beside it, and the two together would be a list of who uses what.
func Logger(unnamed ...string) gin.HandlerFunc {
	write := gin.LoggerWithConfig(gin.LoggerConfig{Formatter: func(p gin.LogFormatterParams) string {
		path := p.Path
		if route, ok := p.Keys[ctxLogPath].(string); ok {
			path = route
		}
		if p.Latency > time.Minute {
			p.Latency = p.Latency.Truncate(time.Second)
		}
		return fmt.Sprintf("[GIN] %v | %3d | %13v | %15s | %-7s %#v\n%s", p.TimeStamp.Format("2006/01/02 - 15:04:05"), p.StatusCode, p.Latency, p.ClientIP, p.Method, path, p.ErrorMessage)
	}})
	return func(c *gin.Context) {
		for _, of := range unnamed {
			if strings.HasPrefix(c.Request.URL.Path+"/", of+"/") {
				c.Set(ctxLogPath, cmp.Or(c.FullPath(), of))
			}
		}
		write(c)
	}
}
