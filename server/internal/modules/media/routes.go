package media

import "github.com/gin-gonic/gin"

// Register mounts authenticated media routes (upload / meta / delete).
func Register(rg *gin.RouterGroup, c *Controller) {
	g := rg.Group("/media")
	g.POST("/upload", c.PostUpload)
	// Resumable: a session, blocks at an exact offset, then complete (#535).
	g.POST("/uploads", c.PostUploadStart)
	g.GET("/uploads/:id", c.GetUploadStatus)
	g.PUT("/uploads/:id", c.PutUploadChunk)
	g.POST("/uploads/:id/complete", c.PostUploadComplete)
	g.DELETE("/uploads/:id", c.DeleteUpload)
	// Several files made into one video for a story.
	g.GET("/compose", c.GetComposeInfo)
	g.POST("/compose", c.PostCompose)
	g.GET("/compose/:id", c.GetCompose)
	g.GET("/:id", c.GetMeta)
	g.GET("/:id/file", c.GetFile)
	g.GET("/:id/poster", c.GetPoster)
	g.DELETE("/:id", c.Delete)
}

// RegisterPublic is gone on purpose.
//
// Byte streaming used to be unauthenticated because <Image> cannot attach
// an Authorization header — which meant anyone holding a media UUID could
// read the file. The client now fetches through its own cache layer with
// fetch(), so the endpoint is authenticated like everything else, and the
// bytes are encrypted end-to-end on top of that.
