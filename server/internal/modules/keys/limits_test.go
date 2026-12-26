package keys

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"

	"github.com/google/uuid"
)

func (h *keysHTTP) group(t *testing.T, people ...keyedUser) {
	t.Helper()
	ctx := context.Background()
	var chat uuid.UUID
	if err := h.pool.QueryRow(ctx, `
		INSERT INTO chats (type, created_by, status) VALUES ('group', $1, 'active') RETURNING id
	`, people[0].id).Scan(&chat); err != nil {
		t.Fatalf("create group: %v", err)
	}
	for _, p := range people {
		if _, err := h.pool.Exec(ctx,
			`INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chat, p.id); err != nil {
			t.Fatalf("add member: %v", err)
		}
	}
}

func keysPath(u keyedUser) string { return "/users/by-username/" + u.username + "/keys" }

// Someone asking again and again, even someone the target has blocked, must
// not use up what everybody else needs to write to that person.
func TestOneCallerCannotShutTheTargetOff(t *testing.T) {
	for _, blocked := range []bool{false, true} {
		h := newKeysHTTP(t, true)
		pest, friend, target := h.user(t, true, 0), h.user(t, true, 0), h.user(t, true, 20)
		if blocked {
			h.block(t, target.id, pest.id)
		}
		for range 60 {
			h.get(t, pest.id, pest.device, keysPath(target))
		}
		if w := h.get(t, friend.id, friend.device, keysPath(target)); w.Code != http.StatusOK {
			t.Errorf("blocked %v: after one account's burst a friend gets %d %s", blocked, w.Code, w.Body.String())
		}
	}
}

// Many people writing to the same one at once, a new member of a big group or
// a bot, is what happens on a good day. Past the ceiling the one-time keys are
// left alone, and the bundle goes without one, as when there are none left.
func TestABusyTargetKeepsItsOneTimeKeysAndStillAnswers(t *testing.T) {
	h := newKeysHTTP(t, true)
	const stock = 60
	target := h.user(t, true, stock)
	for i := range 50 {
		caller := h.user(t, true, 0)
		w := h.get(t, caller.id, caller.device, keysPath(target))
		if w.Code != http.StatusOK {
			t.Fatalf("caller %d: %d %s", i+1, w.Code, w.Body.String())
		}
		var b Bundle
		if err := json.Unmarshal(w.Body.Bytes(), &b); err != nil {
			t.Fatalf("decode: %v", err)
		}
		if got, want := b.OneTimePreKey != nil, i < 40; got != want {
			t.Fatalf("caller %d: a one-time key %v, want %v", i+1, got, want)
		}
	}
	if n := h.otkCount(t, target); n != stock-40 {
		t.Fatalf("%d one-time keys left, want %d", n, stock-40)
	}
}

// The first message in a group seals its key to every member, so the app asks
// for the keys of all of them, one after the other.
func TestFirstMessageInABigGroupReachesEveryone(t *testing.T) {
	h := newKeysHTTP(t, true)
	people := []keyedUser{h.user(t, true, 0)}
	for range 59 {
		people = append(people, h.user(t, false, 1))
	}
	h.group(t, people...)
	refused := 0
	for _, m := range people[1:] {
		if w := h.get(t, people[0].id, people[0].device, keysPath(m)); w.Code != http.StatusOK {
			refused++
		}
	}
	if refused > 0 {
		t.Fatalf("%d of %d members would not get the group's key", refused, len(people)-1)
	}
	// Strangers are still counted by the tighter ceiling.
	limited := 0
	for range 40 {
		if h.get(t, people[0].id, people[0].device, keysPath(h.user(t, true, 0))).Code == http.StatusTooManyRequests {
			limited++
		}
	}
	if limited != 10 {
		t.Fatalf("%d of 40 lookups of strangers refused, want 10", limited)
	}
}
