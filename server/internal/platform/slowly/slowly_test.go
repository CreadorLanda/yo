package slowly

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

// Once, and not in each test: they run at the same time.
func init() { gin.SetMode(gin.TestMode) }

// A server that gives every answer and every request a second, as ours gives
// two minutes, and a phone that needs three.
func serve(t *testing.T, h gin.HandlerFunc) string {
	t.Helper()
	r := gin.New()
	r.Any("/", h)
	s := httptest.NewUnstartedServer(r)
	s.Config.ReadTimeout, s.Config.WriteTimeout = time.Second, time.Second
	s.Start()
	t.Cleanup(s.Close)
	return s.URL
}

// slow is a connection of 4 MB a second.
type slow struct{ from io.Reader }

func (s slow) Read(p []byte) (int, error) {
	n, err := s.from.Read(p)
	time.Sleep(time.Duration(n) * time.Second / (4 << 20))
	return n, err
}

const size = 12 << 20

func TestABigFileReachesASlowPhone(t *testing.T) {
	for _, c := range []struct {
		name  string
		waits bool
	}{{"with time for its size", true}, {"with the time of any answer", false}} {
		t.Run(c.name, func(t *testing.T) {
			t.Parallel()
			at := serve(t, func(ctx *gin.Context) {
				if c.waits {
					Sending(ctx.Writer, size)
				}
				http.ServeContent(ctx.Writer, ctx.Request, "", time.Time{}, bytes.NewReader(make([]byte, size)))
			})
			res, err := http.Get(at)
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			got, err := io.Copy(io.Discard, slow{res.Body})
			if whole := err == nil && got == size; whole != c.waits {
				t.Fatalf("%d of %d bytes came, %v", got, size, err)
			}
		})
	}
}

func TestABigFileComesFromASlowPhone(t *testing.T) {
	for _, c := range []struct {
		name  string
		waits bool
	}{{"with time for its size", true}, {"with the time of any request", false}} {
		t.Run(c.name, func(t *testing.T) {
			t.Parallel()
			at := serve(t, func(ctx *gin.Context) {
				if c.waits {
					ctx.Request.Body = Receiving(ctx.Writer, ctx.Request.Body, ctx.Request.ContentLength)
				}
				got, err := io.Copy(io.Discard, ctx.Request.Body)
				if err != nil || got != size {
					ctx.Status(http.StatusBadRequest)
					return
				}
				ctx.Status(http.StatusCreated)
			})
			req, _ := http.NewRequest(http.MethodPost, at, slow{bytes.NewReader(make([]byte, size))})
			req.ContentLength = size
			res, err := http.DefaultClient.Do(req)
			if err == nil {
				defer res.Body.Close()
			}
			if whole := err == nil && res.StatusCode == http.StatusCreated; whole != c.waits {
				t.Fatalf("answer %v, %v", res, err)
			}
		})
	}
}

// Saying that a big file comes, and sending nothing, holds nothing for long.
func TestAnUploadThatStopsIsLetGo(t *testing.T) {
	was := Idle
	Idle = 300 * time.Millisecond
	t.Cleanup(func() { Idle = was })
	ended := make(chan error, 1)
	at := serve(t, func(ctx *gin.Context) {
		_, err := io.Copy(io.Discard, Receiving(ctx.Writer, ctx.Request.Body, ctx.Request.ContentLength))
		ended <- err
	})
	r, w := io.Pipe()
	defer w.Close()
	go func() { _, _ = w.Write(make([]byte, 1<<20)) }()
	req, _ := http.NewRequest(http.MethodPost, at, r)
	req.ContentLength = 150 << 20
	go func() {
		if res, err := http.DefaultClient.Do(req); err == nil {
			res.Body.Close()
		}
	}()
	select {
	case err := <-ended:
		if err == nil {
			t.Fatal("it was taken for whole")
		}
	case <-time.After(5 * time.Second):
		t.Fatal("still waiting")
	}
}
