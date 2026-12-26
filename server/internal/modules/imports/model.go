// Package imports keeps the conversations a person brought from another app
// (#771), so that they are not lost with the phone.
//
// The phone reads the file the other app exported and seals it with a key that
// never comes here (it travels only inside the PIN key backup, itself sealed).
// This package stores the sealed parts and the list of sealed files, and
// answers nobody but their owner. It cannot say who a conversation is with,
// which chat it went to or what is in it, only how much room it takes.
package imports

import (
	"time"

	"github.com/google/uuid"
)

// Import is one conversation as its owner's phones see it.
type Import struct {
	ID uuid.UUID `json:"id"`
	// Meta is sealed by the phone, base64url.
	Meta string `json:"meta"`
	// Parts is how many parts are stored: a phone asks for 0 to Parts-1.
	Parts    int   `json:"parts"`
	Files    int   `json:"files"`
	Bytes    int64 `json:"bytes"`
	Complete bool  `json:"complete"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// List is what GET /imports answers.
type List struct {
	Imports   []Import `json:"imports"`
	UsedBytes int64    `json:"used_bytes"`
	MaxBytes  int64    `json:"max_bytes"`
}

// PutRequest creates an import, or changes what it says about itself.
type PutRequest struct {
	Meta     string `json:"meta" binding:"required"`
	Complete bool   `json:"complete"`
}

// Part is one sealed piece of a conversation, base64url.
type Part struct {
	Data string `json:"data" binding:"required"`
}

// FilesRequest names uploads of the caller that belong to an import.
type FilesRequest struct {
	MediaIDs []uuid.UUID `json:"media_ids" binding:"required"`
}

// Row is an import as stored.
type Row struct {
	ID        uuid.UUID
	Meta      []byte
	Parts     int
	Files     int
	Bytes     int64
	Complete  bool
	CreatedAt time.Time
	UpdatedAt time.Time
}
