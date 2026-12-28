package auth

import (
	"time"

	"github.com/google/uuid"
)

// User is the persisted view of an account. Phone is stored only as a hash.
type User struct {
	ID              uuid.UUID  `json:"id"`
	Username        string     `json:"username"`
	DisplayName     string     `json:"display_name"`
	CreatedAt       time.Time  `json:"created_at"`
	Email           *string    `json:"email,omitempty"`
	EmailVerifiedAt *time.Time `json:"email_verified_at,omitempty"`
	PendingEmail    *string    `json:"-"`
	// UsernamePending: the name was made here, and they still have to choose one.
	UsernamePending bool `json:"username_pending,omitempty"`
}

// Device represents one signed-in client (phone, web, desktop).
type Device struct {
	ID         uuid.UUID `json:"id"`
	UserID     uuid.UUID `json:"user_id"`
	Name       string    `json:"name"`
	Platform   string    `json:"platform"`
	LastSeenAt time.Time `json:"last_seen_at"`
}

// Tokens are returned after a successful verify.
type Tokens struct {
	AccessToken  string    `json:"access_token"`
	RefreshToken string    `json:"refresh_token"`
	ExpiresAt    time.Time `json:"expires_at"`
}

// StartRequest begins phone verification.
type StartRequest struct {
	Phone string `json:"phone" binding:"required,e164"`
}

// VerifyRequest exchanges a phone + OTP for tokens.
type VerifyRequest struct {
	Phone    string `json:"phone" binding:"required,e164"`
	Code     string `json:"code"  binding:"required,len=6"`
	Device   string `json:"device" binding:"required"`
	Platform string `json:"platform" binding:"required,oneof=ios android web desktop"`
	Email    string `json:"email" binding:"omitempty,email,max=254"`
	// DeviceKey is generated once per installation and kept by the client, so
	// signing in again reuses that device row instead of creating another.
	// Optional: an older client that does not send one still gets a new row.
	DeviceKey string `json:"device_key" binding:"omitempty,max=64"`
}

type EmailVerificationRequest struct {
	Email      string `json:"email" binding:"required,email,max=254"`
	ReauthCode string `json:"reauth_code" binding:"omitempty,len=6"`
}

type CodeRequest struct {
	Code string `json:"code" binding:"required,len=6"`
}

type ReauthStartRequest struct {
	Phone string `json:"phone" binding:"required,e164"`
}

type PhoneChangeStartRequest struct {
	Phone      string `json:"phone" binding:"required,e164"`
	ReauthCode string `json:"reauth_code" binding:"required,len=6"`
}

type VerificationResponse struct {
	Sent    bool   `json:"sent"`
	DevCode string `json:"dev_code,omitempty"`
}

// RefreshRequest exchanges a refresh token for a new access token.
type RefreshRequest struct {
	RefreshToken string `json:"refresh_token" binding:"required"`
}

// --- Account PIN (#585) ----------------------------------------------------
// The account PIN is a second factor checked server-side after the SMS OTP
// on a new device. The User type deliberately has no PIN fields: the hash
// must never leave the server.

// PinSetRequest sets the account PIN for the first time. Creating a PIN
// requires a fresh SMS re-authentication code (see POST /auth/reauth/start).
type PinSetRequest struct {
	PIN        string `json:"pin" binding:"required,min=6,max=12"`
	ReauthCode string `json:"reauth_code" binding:"omitempty,len=6"`
}

// PinChangeRequest replaces the account PIN after proving the current one.
type PinChangeRequest struct {
	CurrentPIN string `json:"current_pin" binding:"required,min=6,max=12"`
	NewPIN     string `json:"new_pin" binding:"required,min=6,max=12"`
}

// PinRemoveRequest removes the account PIN. Requires both the current PIN
// and a fresh SMS re-authentication code.
type PinRemoveRequest struct {
	CurrentPIN string `json:"current_pin" binding:"required,min=6,max=12"`
	ReauthCode string `json:"reauth_code" binding:"required,len=6"`
}

// PinVerifyRequest completes a login that /auth/verify left at the PIN step.
type PinVerifyRequest struct {
	PinPendingToken string `json:"pin_pending_token" binding:"required"`
	PIN             string `json:"pin" binding:"required,min=6,max=12"`
}

// PinStatusResponse reports only whether a PIN exists and since when --
// never any verifier material.
type PinStatusResponse struct {
	PinSet   bool       `json:"pin_set"`
	PinSetAt *time.Time `json:"pin_set_at,omitempty"`
}

// RecoverRequestEmailRequest asks for a PIN-reset code at a verified email.
type RecoverRequestEmailRequest struct {
	Email string `json:"email" binding:"required,email,max=254"`
}

// ResetPinRequest completes an email-based PIN reset.
type ResetPinRequest struct {
	Email string `json:"email" binding:"required,email,max=254"`
	Code  string `json:"code" binding:"required,len=6"`
	PIN   string `json:"pin" binding:"required,min=6,max=12"`
}

// NotMeRequest reports a sign-in the account owner did not make (#585 §2):
// revoke the named new session (or every other session) and block fresh
// logins for 24 hours.
type NotMeRequest struct {
	SessionID    *uuid.UUID `json:"session_id"`
	RevokeOthers bool       `json:"revoke_others"`
}

// SessionView is one live refresh-token family of the caller, as shown in
// the "active sessions" list. Token hashes are never exposed.
type SessionView struct {
	ID         uuid.UUID `json:"id"`
	DeviceID   uuid.UUID `json:"device_id"`
	DeviceName string    `json:"device_name"`
	Platform   string    `json:"platform"`
	CreatedAt  time.Time `json:"created_at"`
	LastUsedAt time.Time `json:"last_used_at"`
	ExpiresAt  time.Time `json:"expires_at"`
	Current    bool      `json:"current"`
}
