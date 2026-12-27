// Package terms keeps a record of which version of the Terms of Use each
// account has accepted, and when.
//
// The app asks before registration and before anything else, and asks again
// when the terms change. What is kept here is the proof: a version and a time,
// never anything about the phone or where it was.
//
// The text itself lives in the app (mobile/data/terms) and in
// docs/security/terms-of-use.md. This module only knows which versions exist.
package terms

import (
	"errors"
	"slices"
)

// ErrUnknownVersion — the app named a version that was never published here.
var ErrUnknownVersion = errors.New("unknown_version")

// versions are the published terms, by the date they took effect, oldest first.
// A new one is added here in the same change that gives the app its new text.
var versions = []string{"2026-12-26"}

func published(version string) bool { return slices.Contains(versions, version) }

// AcceptRequest is the body of POST /terms/accept.
type AcceptRequest struct {
	Version string `json:"version" binding:"required"`
}
