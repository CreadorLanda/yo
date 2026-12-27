// Package pushfrom says what a push comes from: a person, a group, a channel, a
// game. Someone can ask to be notified only of the ones they chose, and the
// notifications module cannot tell that from the words of a push.
//
// It travels in the push's data up to that module, which takes it out before the
// push is queued: neither Google nor Apple ever sees it.
package pushfrom

import (
	"strings"

	"github.com/google/uuid"
)

const (
	Person  = "person"
	Group   = "group"
	Channel = "channel"
	Game    = "game"
)

// Everyone marks a notice that no choice holds back, because it is about the
// account and says so without naming anybody.
const Everyone = "*"

const field = "push_from"

// Of is one source, as it is kept and compared: "person:<id>".
func Of(kind, id string) string { return kind + ":" + id }

// ID is Of for something that may not apply: nil is no source.
func ID(kind string, id *uuid.UUID) string {
	if id == nil || *id == uuid.Nil {
		return ""
	}
	return Of(kind, id.String())
}

// Mark returns a copy of the data that also says what it comes from, next to
// what it already said. The data is copied because one map often goes to many.
func Mark(data map[string]string, from ...string) map[string]string {
	out := make(map[string]string, len(data)+1)
	for k, v := range data {
		out[k] = v
	}
	all := strings.Fields(out[field])
	for _, f := range from {
		if f != "" {
			all = append(all, f)
		}
	}
	if len(all) > 0 {
		out[field] = strings.Join(all, " ")
	}
	return out
}

// Take splits a marked push in what it comes from and what may be sent.
func Take(data map[string]string) (from []string, rest map[string]string) {
	marked, ok := data[field]
	if !ok {
		return nil, data
	}
	rest = make(map[string]string, len(data))
	for k, v := range data {
		if k != field {
			rest[k] = v
		}
	}
	return strings.Fields(marked), rest
}
