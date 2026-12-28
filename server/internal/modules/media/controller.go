package media

import (
	"context"
	"errors"
	"mime"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/slowly"
)

type Controller struct {
	svc *Service
}

func NewController(svc *Service) *Controller {
	return &Controller{svc: svc}
}

// PostUpload — POST /media/upload  (multipart field "file")
func (c *Controller) PostUpload(ctx *gin.Context) {
	body := slowly.Receiving(ctx.Writer, ctx.Request.Body, min(ctx.Request.ContentLength, c.svc.MaxRequestBytes()))
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, body, c.svc.MaxRequestBytes())
	file, err := ctx.FormFile("file")
	if err != nil {
		if strings.Contains(err.Error(), "request body too large") {
			ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "media_too_large"})
			return
		}
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_file"})
		return
	}

	var width, height, duration *int
	if v := ctx.PostForm("width"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			width = &n
		}
	}
	if v := ctx.PostForm("height"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			height = &n
		}
	}
	if v := ctx.PostForm("duration_ms"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			duration = &n
		}
	}

	src, err := file.Open()
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_file"})
		return
	}
	defer src.Close()

	ct := file.Header.Get("Content-Type")
	obj, err := c.svc.Upload(
		ctx.Request.Context(),
		middleware.UserIDFrom(ctx),
		filepath.Base(file.Filename),
		ct,
		src,
		file.Size,
		width, height, duration,
	)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, obj)
}

// StartUploadRequest opens a resumable upload.
type StartUploadRequest struct {
	Filename    string `json:"filename" binding:"required"`
	ContentType string `json:"content_type"`
	SizeBytes   int64  `json:"size_bytes" binding:"required"`
	Width       *int   `json:"width"`
	Height      *int   `json:"height"`
	DurationMs  *int   `json:"duration_ms"`
}

// PostUploadStart — POST /media/uploads
func (c *Controller) PostUploadStart(ctx *gin.Context) {
	var req StartUploadRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	s, err := c.svc.StartUpload(ctx.Request.Context(), middleware.UserIDFrom(ctx),
		req.Filename, req.ContentType, req.SizeBytes, req.Width, req.Height, req.DurationMs)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, s)
}

// GetUploadStatus — GET /media/uploads/:id: how far it got, to continue from.
func (c *Controller) GetUploadStatus(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	s, err := c.svc.UploadStatus(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, s)
}

// PutUploadChunk — PUT /media/uploads/:id?offset=N, the block as the raw body.
func (c *Controller) PutUploadChunk(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	offset, err := strconv.ParseInt(ctx.Query("offset"), 10, 64)
	if err != nil || offset < 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_offset"})
		return
	}
	body := slowly.Receiving(ctx.Writer, ctx.Request.Body, min(ctx.Request.ContentLength, MaxChunkBytes))
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, body, MaxChunkBytes)
	s, err := c.svc.AppendUpload(ctx.Request.Context(), id, middleware.UserIDFrom(ctx), offset, ctx.Request.Body)
	switch {
	case errors.Is(err, ErrOffsetMismatch):
		// The body carries where to continue.
		ctx.JSON(http.StatusConflict, gin.H{"error": err.Error(), "offset": s.Offset, "size_bytes": s.SizeBytes})
	case err != nil && s.ID != uuid.Nil:
		// Cut short in transit: say how much arrived.
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "chunk_interrupted", "offset": s.Offset})
	case err != nil:
		writeErr(ctx, err)
	default:
		ctx.JSON(http.StatusOK, s)
	}
}

// PostUploadComplete — POST /media/uploads/:id/complete
func (c *Controller) PostUploadComplete(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	obj, err := c.svc.CompleteUpload(ctx.Request.Context(), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, obj)
}

// DeleteUpload — DELETE /media/uploads/:id
func (c *Controller) DeleteUpload(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	if err := c.svc.CancelUpload(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// GetComposeInfo — GET /media/compose: whether this server can make videos,
// draw effects into them, and put takes together. An app newer than the server
// hears nothing about what it cannot do, and does not offer it.
func (c *Controller) GetComposeInfo(ctx *gin.Context) {
	can := c.svc.CanCompose()
	ctx.JSON(http.StatusOK, gin.H{"available": can, "effects": can, "clips": can})
}

// PostCompose — POST /media/compose
func (c *Controller) PostCompose(ctx *gin.Context) {
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, 64<<10)
	var req ComposeRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	job, err := c.svc.StartCompose(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusAccepted, job)
}

// GetCompose — GET /media/compose/:id
func (c *Controller) GetCompose(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	job, err := c.svc.ComposeStatus(id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, job)
}

// GetMeta — GET /media/:id
func (c *Controller) GetMeta(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	obj, err := c.svc.Get(mediaRequestContext(ctx), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, obj)
}

// GetPoster — GET /media/:id/poster: the still of a video, once it exists.
func (c *Controller) GetPoster(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	f, err := c.svc.OpenPoster(mediaRequestContext(ctx), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Header("Content-Type", "image/jpeg")
	ctx.Header("Cache-Control", "private, max-age=86400")
	ctx.Header("X-Content-Type-Options", "nosniff")
	http.ServeContent(ctx.Writer, ctx.Request, "poster.jpg", st.ModTime(), f)
}

// GetFile — GET /media/:id/file  (auth required; streams bytes)
func (c *Controller) GetFile(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	obj, f, err := c.svc.Open(mediaRequestContext(ctx), id, middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	defer f.Close()

	// Record the download so retention can release the blob once everyone
	// who needs it has it.
	if uid := middleware.UserIDFrom(ctx); uid != uuid.Nil {
		if err := c.svc.NoteFetched(ctx.Request.Context(), id, uid); err != nil {
			log.Warn().Err(err).Msg("media: note fetch")
		}
	}

	ct, inline := servedType(obj.MimeType)
	ctx.Header("Content-Type", ct)
	ctx.Header("Cache-Control", "private, max-age=86400")
	ctx.Header("X-Content-Type-Options", "nosniff")
	ctx.Header("Content-Security-Policy", fileCSP(ct))
	disposition := "attachment"
	if inline {
		disposition = "inline"
	}
	params := map[string]string{}
	if obj.OriginalName != "" {
		params["filename"] = obj.OriginalName
	}
	if v := mime.FormatMediaType(disposition, params); v != "" {
		ctx.Header("Content-Disposition", v)
	} else {
		ctx.Header("Content-Disposition", disposition)
	}

	// ServeContent handles Range requests, conditional GETs and the
	// Content-Length/Accept-Ranges headers. Streaming a copy of the whole
	// file instead meant a video had to download fully before it could
	// play, and seeking was impossible.
	name := obj.OriginalName
	if name == "" {
		name = obj.ID.String()
	}
	slowly.Sending(ctx.Writer, obj.SizeBytes)
	http.ServeContent(ctx.Writer, ctx.Request, name, obj.CreatedAt, f)
}

// fileCSP locks a served file down to showing itself: no script, no
// requests, no framing. Everything but a PDF is also sandboxed, which makes
// even a page a browser renders run in an origin of its own; Chrome refuses
// to show a sandboxed PDF, so a PDF keeps the rest without it.
func fileCSP(ct string) string {
	csp := "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'"
	if strings.ToLower(ct) != "application/pdf" {
		csp += "; sandbox"
	}
	return csp
}

// Delete — DELETE /media/:id
func (c *Controller) Delete(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_id"})
		return
	}
	if err := c.svc.Delete(ctx.Request.Context(), id, middleware.UserIDFrom(ctx)); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func mediaRequestContext(ctx *gin.Context) context.Context {
	return ContextWithInvite(ctx.Request.Context(), InviteFromRequest(ctx.Query("invite"), ctx.GetHeader("X-Group-Invite")))
}

func writeErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrTooLarge):
		ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": err.Error()})
	case errors.Is(err, ErrUploadNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrIncomplete):
		ctx.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	case errors.Is(err, ErrTooManyUploads):
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error()})
	case errors.Is(err, ErrUnsupported), errors.Is(err, ErrInvalidFile):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, ErrComposeNotFound):
		ctx.JSON(http.StatusNotFound, gin.H{"error": ErrComposeNotFound.Error()})
	case errors.Is(err, ErrComposeInvalid):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": ErrComposeInvalid.Error()})
	case errors.Is(err, ErrComposeBusy):
		ctx.JSON(http.StatusTooManyRequests, gin.H{"error": ErrComposeBusy.Error()})
	case errors.Is(err, ErrComposeUnavailable):
		ctx.JSON(http.StatusNotImplemented, gin.H{"error": ErrComposeUnavailable.Error()})
	case errors.Is(err, ErrNotOwner):
		ctx.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	default:
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
	}
}
