package users

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

const aLook = "1.s2h7k1f3t8b0o4w5n10.D9553F.F1E7D2"

func TestLookShape(t *testing.T) {
	for in, want := range map[string]bool{
		aLook:                   true,
		"1..D9553F.F1E7D2":      true,
		"1.s2.D9553F":           false,
		"2.s2.D9553F.F1E7D2":    false,
		"1.s2.d9553f.F1E7D2":    false,
		"1.s2000.D9553F.F1E7D2": false,
		"1.s2.D9553F.F1E7D2\n":  false,
		"1.<b>.D9553F.F1E7D2":   false,
		"olá":                   false,
		"1." + strings.Repeat("s2", 17) + ".D9553F.F1E7D2":   false,
		"1." + strings.Repeat("s222", 16) + ".D9553F.F1E7D2": true,
	} {
		if got := validLook(in); got != want {
			t.Errorf("validLook(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestLookIsKeptAndToldToNobodyElse(t *testing.T) {
	pool := ghostTestDB(t)
	id := ghostTestUser(t, pool)
	svc := NewService(NewRepository(pool))
	ctx := context.Background()
	set := func(look string) (*User, error) { return svc.Patch(ctx, id, PatchRequest{Look: &look}) }

	u, err := svc.Me(ctx, id)
	if err != nil || u.Look != "" {
		t.Fatalf("before: %q, %v", u.Look, err)
	}
	if u, err = set(aLook); err != nil || u.Look != aLook {
		t.Fatalf("set: %+v, %v", u, err)
	}
	if _, err := set("1.<script>.D9553F.F1E7D2"); !errors.Is(err, ErrInvalidLook) {
		t.Fatalf("a look that is none: %v", err)
	}
	if u, _ = svc.Me(ctx, id); u.Look != aLook {
		t.Fatalf("after a refusal: %q", u.Look)
	}
	seen, err := json.Marshal(u.PublicViewFor(true))
	if err != nil || strings.Contains(string(seen), "look") {
		t.Fatalf("what others see: %s, %v", seen, err)
	}
	if u, err = set(""); err != nil || u.Look != "" {
		t.Fatalf("taken away: %+v, %v", u, err)
	}
	// The database holds the shape too, whatever came before it.
	if _, err := pool.Exec(ctx, `UPDATE users SET look = 'x' WHERE id = $1`, id); err == nil {
		t.Fatal("the database took a look that is none")
	}
}
