// Package slowly gives big files the time that a slow phone needs.
//
// The server gives every request and every answer two minutes, which is right
// for all of them but files: 25 MB in two minutes takes 1.7 Mb/s all the way,
// and on less than that the download was cut, always at the same place (#812).
package slowly

import (
	"net/http"
	"time"
)

const (
	// Rate is the slowest connection waited for, in bytes a second.
	Rate = 24 << 10
	// Most is the most a single request is waited for, whatever size it says.
	Most = 2 * time.Hour
)

func needs(size int64) time.Duration {
	return min(2*time.Minute+time.Duration(max(size, 0)/Rate)*time.Second, Most)
}

// Sending waits for whoever downloads size bytes. Called before the first of
// them; where the writer has no deadline to move, nothing changes.
func Sending(w http.ResponseWriter, size int64) {
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(needs(size)))
}

// Receiving waits for whoever uploads size bytes, and then for the answer:
// its two minutes too are counted from when the request began.
func Receiving(w http.ResponseWriter, size int64) {
	until := time.Now().Add(needs(size))
	c := http.NewResponseController(w)
	_ = c.SetReadDeadline(until)
	_ = c.SetWriteDeadline(until.Add(time.Minute))
}
