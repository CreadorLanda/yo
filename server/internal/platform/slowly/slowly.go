// Package slowly gives big files the time that a slow phone needs.
//
// The server gives every request and every answer two minutes, which is right
// for all of them but files: 25 MB in two minutes takes 1.7 Mb/s all the way,
// and on less than that the download was cut, always at the same place (#812).
package slowly

import (
	"io"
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

// Idle is the most that an upload may go without a byte. What it says of its size
// is only believed while it comes.
var Idle = time.Minute

// Receiving waits for whoever uploads size bytes, and then for the answer: its two
// minutes too are counted from when the request began. The body is read through
// what it gives back.
func Receiving(w http.ResponseWriter, body io.ReadCloser, size int64) io.ReadCloser {
	until := time.Now().Add(needs(size))
	c := http.NewResponseController(w)
	_ = c.SetWriteDeadline(until.Add(time.Minute))
	b := &coming{ReadCloser: body, c: c, until: until}
	b.wait()
	return b
}

type coming struct {
	io.ReadCloser
	c     *http.ResponseController
	until time.Time
}

func (b *coming) wait() {
	next := time.Now().Add(Idle)
	if next.After(b.until) {
		next = b.until
	}
	_ = b.c.SetReadDeadline(next)
}

func (b *coming) Read(p []byte) (int, error) {
	n, err := b.ReadCloser.Read(p)
	if err == io.EOF {
		// All here. The server goes on listening for a phone that leaves, and
		// running out of time there would cancel the work on the file.
		_ = b.c.SetReadDeadline(b.until.Add(time.Minute))
	} else if n > 0 {
		b.wait()
	}
	return n, err
}
