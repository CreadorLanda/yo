// Command testpage hands out a folder as a game of a creator's, with the very
// code of the server and from a real store of files, for a browser to be held to
// it (games/tests/closed.mjs). It is also everybody else: a server with every
// name, over https, that writes down who got to it.
//
// It says what happens as one JSON for each line.
package main

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/hex"
	"encoding/json"
	"flag"
	"io"
	"io/fs"
	"log"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/packstore"
)

const id = "ao.exemplo.hostil"

type shelf struct {
	*packstore.Store
	tree   string
	folder webgames.Folder
}

func (s shelf) Folder(_ context.Context, asked, tree string) (webgames.Folder, bool, error) {
	return s.folder, asked == id && tree == s.tree, nil
}

var saying sync.Mutex

func say(v any) {
	saying.Lock()
	defer saying.Unlock()
	_ = json.NewEncoder(os.Stdout).Encode(v)
}

func must[T any](v T, err error) T {
	if err != nil {
		log.Fatal(err)
	}
	return v
}

func main() {
	apps := flag.String("apps", "", "who may show the page inside one of their own")
	hosts := flag.String("hosts", "", "the sites that the manifest names")
	probe := flag.Bool("probe", false, "as a version that is being tested")
	flag.Parse()
	gin.SetMode(gin.ReleaseMode)

	tmp := must(os.MkdirTemp("", "zwo-testpage-"))
	defer os.RemoveAll(tmp) //nolint:errcheck
	s := shelf{Store: must(packstore.Open(tmp, 0)), folder: webgames.Folder{Files: map[string]string{}, Hosts: list(*hosts), Public: !*probe, Tested: *probe}}
	var entries []creations.Entry
	root := flag.Arg(0)
	if err := filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b := must(os.ReadFile(p))
		sum := sha256.Sum256(b)
		e := creations.Entry{Path: filepath.ToSlash(must(filepath.Rel(root, p))), SHA256: hex.EncodeToString(sum[:]), Size: int64(len(b))}
		_, err = s.Append("0", e.SHA256, e.Size, 0, bytes.NewReader(b))
		entries = append(entries, e)
		s.folder.Files[e.Path] = e.SHA256
		return err
	}); err != nil {
		log.Fatal(err)
	}
	s.tree = creations.Tree(entries)

	ctl := must(webgames.NewController(must(webgames.Own()), webgames.Config{Apps: list(*apps)})).WithShelf(s)
	r := gin.New()
	r.Use(middleware.SecureHeaders(), middleware.CORS(nil))
	webgames.RegisterFiles(r, func(g *gin.Context) { g.Next() }, ctl)
	// What the game found out, which it says to its own folder.
	r.POST("/g/:id/:hash/*file", func(g *gin.Context) {
		say(map[string]json.RawMessage{"said": must(io.ReadAll(g.Request.Body))})
	})
	r.NoRoute(func(g *gin.Context) {
		if g.Request.URL.Path != "/favicon.ico" {
			say(map[string]string{"ours": g.Request.URL.String()})
		}
		g.Status(http.StatusNotFound)
	})
	games := must(net.Listen("tcp", "127.0.0.1:0"))
	go func() { log.Fatal(http.Serve(games, r)) }() //nolint:gosec

	outside := must(tls.Listen("tcp", "127.0.0.1:0", &tls.Config{Certificates: []tls.Certificate{certificate()}, MinVersion: tls.VersionTLS12}))
	go func() {
		log.Fatal(http.Serve(outside, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { //nolint:gosec
			say(map[string]string{"outside": r.Host + r.URL.Path})
			w.Header().Set("Access-Control-Allow-Origin", "*")
			_, _ = w.Write([]byte("ok"))
		})))
	}()
	say(map[string]any{"port": games.Addr().(*net.TCPAddr).Port, "dir": ctl.Address(id, s.tree, s.folder.Hosts, *probe), "https": outside.Addr().(*net.TCPAddr).Port})
	// It goes when whoever started it closes its end.
	_, _ = io.Copy(io.Discard, os.Stdin)
}

func list(s string) []string {
	if s == "" {
		return nil
	}
	return strings.Split(s, ",")
}

// certificate is one that nobody trusts, for a browser that was told not to ask.
func certificate() tls.Certificate {
	key := must(ecdsa.GenerateKey(elliptic.P256(), rand.Reader))
	of := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "outside"}, DNSNames: []string{"*.example"},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(24 * time.Hour), KeyUsage: x509.KeyUsageDigitalSignature}
	der := must(x509.CreateCertificate(rand.Reader, of, of, &key.PublicKey, key))
	return tls.Certificate{Certificate: [][]byte{der}, PrivateKey: key}
}
