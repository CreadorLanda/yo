// Package keybackup keeps a person's end-to-end keys, sealed on their phone,
// so a new phone can open old messages with a PIN.
//
// The phone stretches the PIN into two halves: one it sends to prove the PIN
// (auth_key), one it keeps. The key that seals the backup needs the kept half
// and a share this server computes from KEY_BACKUP_SECRET, handed out only
// after a right PIN. The secret is not in the database, so a copy of the
// database is no use for guessing PINs; the guesses have to come here, where
// they are counted, each wait gets longer, and the last one deletes the backup.
package keybackup

import "time"

// Status is what GET /keybackup answers. Salt and KDF let a new phone stretch
// the PIN the same way before it tries it.
type Status struct {
	Exists       bool       `json:"exists"`
	HasBlob      bool       `json:"has_blob"`
	Salt         string     `json:"salt,omitempty"`
	KDF          string     `json:"kdf,omitempty"`
	AttemptsLeft int        `json:"attempts_left"`
	LockedUntil  *time.Time `json:"locked_until,omitempty"`
	UpdatedAt    *time.Time `json:"updated_at,omitempty"`
}

// SetupRequest makes a new backup, replacing any old one. All base64url.
type SetupRequest struct {
	Salt       string `json:"salt" binding:"required"`
	KDF        string `json:"kdf" binding:"required"`
	AuthKey    string `json:"auth_key" binding:"required"`
	WriteToken string `json:"write_token" binding:"required"`
}

// SetupResponse carries the server's share of the sealing key.
type SetupResponse struct {
	ServerKey string `json:"server_key"`
}

// BlobRequest stores the sealed keys. The write token, kept inside the
// sealed keys themselves, stops any other signed-in phone from overwriting it.
type BlobRequest struct {
	WriteToken string `json:"write_token" binding:"required"`
	Blob       string `json:"blob" binding:"required"`
}

// UnlockRequest tries a PIN.
type UnlockRequest struct {
	AuthKey string `json:"auth_key" binding:"required"`
}

// UnlockResponse is the share and the sealed keys, after a right PIN.
type UnlockResponse struct {
	ServerKey string `json:"server_key"`
	Blob      string `json:"blob"`
}

// Row is the stored backup.
type Row struct {
	Salt        []byte
	KDF         string
	AuthHash    []byte
	ServerNonce []byte
	WriteHash   []byte
	Blob        []byte
	Failures    int
	LockedUntil *time.Time
	UpdatedAt   time.Time
}

// AttemptError says why a PIN was refused and when the next try is allowed.
type AttemptError struct {
	// Locked is true when no PIN was checked because a wait is running.
	Locked       bool
	AttemptsLeft int
	LockedUntil  *time.Time
}

func (e *AttemptError) Error() string {
	if e.Locked {
		return "keybackup: locked"
	}
	return "keybackup: wrong pin"
}
