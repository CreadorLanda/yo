package middleware

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/tokens"
)

// Keys we use to stash the authenticated principal on the gin context.
// Controllers read with UserIDFrom / DeviceIDFrom so the string key never
// leaks.
const (
	ctxUserID   = "auth.user_id"
	ctxDeviceID = "auth.device_id"
)

// SessionChecker reports whether a device still holds a live session.
// Middleware never imports the auth module; the server wires the callback.
type SessionChecker func(ctx context.Context, userID, deviceID uuid.UUID) (bool, error)

// Auth verifies the Bearer access token and attaches the user/device IDs
// to the request context. Apply with `router.Use(middleware.Auth(secret))`
// or on subgroups for routes that need an authenticated principal.
// JWT-only: tests that mint tokens with random device IDs keep using this.
func Auth(secret []byte) gin.HandlerFunc {
	return func(c *gin.Context) {
		claims, ok := parseAccessToken(c, secret)
		if !ok {
			return
		}
		c.Set(ctxUserID, claims.UserID)
		c.Set(ctxDeviceID, claims.DeviceID)
		c.Next()
	}
}

// AuthWithSession is Auth plus a live session lookup. A revoked or logged-out
// device is refused immediately, even while its access JWT is still unexpired.
// A nil checker fails closed: this middleware never skips the session check.
func AuthWithSession(secret []byte, live SessionChecker) gin.HandlerFunc {
	return func(c *gin.Context) {
		claims, ok := parseAccessToken(c, secret)
		if !ok {
			return
		}
		if live == nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "session_revoked"})
			return
		}
		active, err := live(c.Request.Context(), claims.UserID, claims.DeviceID)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusServiceUnavailable, gin.H{"error": "session_unavailable"})
			return
		}
		if !active {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "session_revoked"})
			return
		}
		c.Set(ctxUserID, claims.UserID)
		c.Set(ctxDeviceID, claims.DeviceID)
		c.Next()
	}
}

func parseAccessToken(c *gin.Context, secret []byte) (tokens.Claims, bool) {
	h := c.GetHeader("Authorization")
	if !strings.HasPrefix(h, "Bearer ") {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing_token"})
		return tokens.Claims{}, false
	}
	raw := strings.TrimSpace(strings.TrimPrefix(h, "Bearer "))
	if raw == "" {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing_token"})
		return tokens.Claims{}, false
	}
	claims, err := tokens.Parse(secret, raw)
	switch {
	case errors.Is(err, tokens.ErrExpired):
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "expired_token"})
		return tokens.Claims{}, false
	case err != nil:
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid_token"})
		return tokens.Claims{}, false
	}
	if claims.Type != tokens.TypeAccess {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "wrong_token_type"})
		return tokens.Claims{}, false
	}
	return claims, true
}

// ctxIsBot marks a principal that authenticated with a bot token rather
// than a user session.
const ctxIsBot = "auth.is_bot"

// SetBotPrincipal attaches a bot as the authenticated principal, with the
// same keys Auth uses — so controllers written for people (send a message,
// publish keys, upload media) serve bots unchanged. Bot authentication lives
// in the bots module; this is the one door it needs into this package.
func SetBotPrincipal(c *gin.Context, botUserID, deviceID uuid.UUID) {
	c.Set(ctxUserID, botUserID)
	c.Set(ctxDeviceID, deviceID)
	c.Set(ctxIsBot, true)
}

// IsBot reports whether the request was authenticated with a bot token.
func IsBot(c *gin.Context) bool {
	v, ok := c.Get(ctxIsBot)
	return ok && v == true
}

// UserIDFrom returns the authenticated user's UUID. Panics if Auth wasn't
// applied to the route — that's a programmer error, not a runtime one.
func UserIDFrom(c *gin.Context) uuid.UUID {
	v, ok := c.Get(ctxUserID)
	if !ok {
		panic("middleware: UserIDFrom called without Auth middleware")
	}
	return v.(uuid.UUID)
}

// DeviceIDFrom returns the authenticated device's UUID. Same rule.
func DeviceIDFrom(c *gin.Context) uuid.UUID {
	v, ok := c.Get(ctxDeviceID)
	if !ok {
		panic("middleware: DeviceIDFrom called without Auth middleware")
	}
	return v.(uuid.UUID)
}
