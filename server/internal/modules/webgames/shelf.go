package webgames

import (
	"context"
	"os"
	"regexp"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/webgames/closed"
)

// Shelf is where the games of creators are. This module only hands out their
// files: which ones there are, and which may still be opened, is not known here.
type Shelf interface {
	// Folder is a package by its id and the hash of its tree. It is false for one
	// that is not there, or that may not be opened any more.
	Folder(ctx context.Context, id, tree string) (Folder, bool, error)
	// Open opens a file by its hash, and its smaller copy (gzip) if that is asked
	// for and there is one.
	Open(sha256 string, squeezed bool) (f *os.File, isSqueezed bool, err error)
}

// Folder is a package as it may be handed out now.
type Folder struct {
	// Files are the hashes, by path.
	Files map[string]string
	// Hosts are the sites it may talk to.
	Hosts []string
	// Public is for a version that anybody may open, and Tested for one that is
	// being tried, whose pages also have the probe. The same files can be both.
	Public, Tested bool
}

// An address of a creator's game has the hash of its files, which the app
// compares with the one of the seal, and says under which rules they go out.
var folderShape = regexp.MustCompile(`^([0-9a-f]{64})-([0-9a-f]{16})$`)

// WithShelf adds the games of creators.
func (c *Controller) WithShelf(s Shelf) *Controller {
	c.shelf = s
	return c
}

// Address is where a version of a creator's game is. hosts are the sites it may
// talk to: none, for whoever does not let it.
func (c *Controller) Address(id, tree string, hosts []string, probe bool) string {
	return c.origin + "/g/" + id + "/" + tree + "-" + c.rules(hosts, probe).ID() + "/"
}

func (c *Controller) rules(hosts []string, probe bool) closed.Rules {
	return closed.Rules{Apps: c.apps, Hosts: hosts, Inside: true, Probe: probe}
}

// under finds which rules an address speaks of, among the ones that a package
// may have now. An address with rules that are no longer in force is no address.
func (c *Controller) under(f Folder, id string) (closed.Rules, bool) {
	for _, hosts := range [][]string{f.Hosts, nil} {
		for _, probe := range []bool{false, true} {
			if probe && !f.Tested || !probe && !f.Public {
				continue
			}
			if r := c.rules(hosts, probe); r.ID() == id {
				return r, true
			}
		}
	}
	return closed.Rules{}, false
}
