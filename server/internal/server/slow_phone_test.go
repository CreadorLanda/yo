package server

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/CreadorLanda/zwosocial/server/internal/config"
)

// at4MB is a connection of four megabytes a second.
type at4MB struct{ from io.Reader }

func (s at4MB) Read(p []byte) (int, error) {
	n, err := s.from.Read(p)
	time.Sleep(time.Duration(n) * time.Second / (4 << 20))
	return n, err
}

// A file of 12 MB, up and down again, with a server that gives everything a
// second where the real one gives two minutes: through all that stands between
// a phone and the file, it takes the three seconds it needs (#812).
func TestAFileGoesUpAndDownOnASlowConnection(t *testing.T) {
	w := whole(t, func(c *config.Config) { c.Media.MaxUploadBytes = 25 << 20 })
	ana := w.person("Ana", "android")
	web := httptest.NewUnstartedServer(w.srv.Handler())
	web.Config.ReadTimeout, web.Config.WriteTimeout = time.Second, time.Second
	web.Start()
	defer web.Close()

	file := bytes.Repeat([]byte("zwo!"), 3<<20)
	var form bytes.Buffer
	m := multipart.NewWriter(&form)
	part, err := m.CreateFormFile("file", "a.bin")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(file)
	_ = m.Close()
	size := int64(form.Len())
	req, _ := http.NewRequest(http.MethodPost, web.URL+"/api/media/upload", at4MB{&form})
	req.ContentLength = size
	req.Header.Set("Content-Type", m.FormDataContentType())
	req.Header.Set("Authorization", ana.auth)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("up: %v", err)
	}
	defer res.Body.Close()
	var sent struct {
		ID string `json:"id"`
	}
	if raw, _ := io.ReadAll(res.Body); res.StatusCode != http.StatusCreated || json.Unmarshal(raw, &sent) != nil {
		t.Fatalf("up: %d %s", res.StatusCode, raw)
	}

	req, _ = http.NewRequest(http.MethodGet, web.URL+"/api/media/"+sent.ID+"/file", nil)
	req.Header.Set("Authorization", ana.auth)
	res, err = http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("down: %v", err)
	}
	defer res.Body.Close()
	if got, err := io.ReadAll(at4MB{res.Body}); err != nil || !bytes.Equal(got, file) {
		t.Fatalf("down: %d of %d bytes, %v", len(got), len(file), err)
	}
}
