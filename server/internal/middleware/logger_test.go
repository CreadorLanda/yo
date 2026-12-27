package middleware

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestTheLogDoesNotSayWhoUsesWhat(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var out bytes.Buffer
	was := gin.DefaultWriter
	gin.DefaultWriter = &out
	defer func() { gin.DefaultWriter = was }()
	r := gin.New()
	r.Use(Logger("/g", "/z"))
	r.GET("/g/:id/*file", func(c *gin.Context) { c.Status(http.StatusNoContent) })
	r.GET("/z", func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) })
	r.GET("/gifs/:id", func(c *gin.Context) { c.Status(http.StatusNoContent) })
	for path, want := range map[string]string{
		"/g/ao.exemplo.corrida/index.html?x=1": `| 204 | GET "/g/:id/*file"`,
		"/z/ao.exemplo.corrida":                `| 404 | GET "/z"`,
		"/z?q=exemplo":                         `| 401 | GET "/z"`,
		"/gifs/12?q=x":                         `| 204 | GET "/gifs/12?q=x"`,
	} {
		out.Reset()
		r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, path, nil))
		line := strings.Join(strings.Fields(out.String()), " ")
		status, rest, _ := strings.Cut(want, " GET ")
		if !strings.Contains(line, status) || !strings.HasSuffix(line, "GET "+rest) {
			t.Errorf("%s is written as %s", path, line)
		}
	}
}
