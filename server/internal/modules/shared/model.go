// Package shared keeps what the mods of a chat share in it (#753): a vote, a
// list, a game. It is an ordered list of sealed entries for each chat, beside its
// messages: it makes no notification, no unread mark and no line in the list of
// chats. The server sees who wrote, when and how much. What it says, and which
// mod it is of, only the phones of the chat know.
package shared

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

var (
	ErrNotFound    = errors.New("not_found")
	ErrCannotWrite = errors.New("cannot_write")
	ErrNotSealed   = errors.New("not_sealed")
	ErrTooBig      = errors.New("too_big")
	ErrLimited     = errors.New("rate_limited")
)

const (
	maxBody = 64 << 10
	// The app lets a mod do 30 things at once, and then two a second.
	perMinute = 160
	maxPage   = 200

	// What a chat keeps: this many of the last ones, and up to this many bytes of
	// them, so that somebody who fills it costs the others little to fetch.
	keptEntries = 2000
	keptBytes   = 4 << 20
	// Old ones are looked for once in so many new ones.
	pruneEvery = 16
)

// Entry is one thing that somebody wrote.
type Entry struct {
	// Seq goes up by one with each entry of a chat: a gap is something missed.
	Seq       int64     `json:"seq"`
	SenderID  uuid.UUID `json:"sender_id"`
	Body      string    `json:"body"`
	CreatedAt time.Time `json:"created_at"`
}

// Part is some of them, oldest first.
type Part struct {
	Entries []Entry `json:"entries"`
	// First is the lowest number that there still is for whoever asks, or 0. What
	// is before it is gone.
	First int64 `json:"first"`
}
