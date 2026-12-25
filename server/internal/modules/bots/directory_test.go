package bots

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func goodRequest() VerificationRequestBody {
	return VerificationRequestBody{Category: "fun", DeveloperName: "Kanda", ContactEmail: "dev@kanda.ao", PrivacyURL: "https://kanda.ao/privacy"}
}

func TestCleanRequest(t *testing.T) {
	got, err := cleanRequest(goodRequest())
	if err != nil || len(got.RequestedScopes) != len(DefaultScopes) {
		t.Fatalf("a good request: %+v, %v", got, err)
	}
	for field, change := range map[string]func(*VerificationRequestBody){
		"category":         func(b *VerificationRequestBody) { b.Category = "games" },
		"developer_name":   func(b *VerificationRequestBody) { b.DeveloperName = " x " },
		"contact_email":    func(b *VerificationRequestBody) { b.ContactEmail = "Kanda <dev@kanda.ao>" },
		"privacy_url":      func(b *VerificationRequestBody) { b.PrivacyURL = "http://kanda.ao/privacy" },
		"website":          func(b *VerificationRequestBody) { b.Website = "javascript:alert(1)" },
		"note":             func(b *VerificationRequestBody) { b.Note = strings.Repeat("a", maxRequestNote+1) },
		"requested_scopes": func(b *VerificationRequestBody) { b.RequestedScopes = []Scope{"root"} },
	} {
		b := goodRequest()
		change(&b)
		if _, err := cleanRequest(b); !errors.Is(err, ErrInvalidRequest) || !strings.HasSuffix(err.Error(), ": "+field) {
			t.Errorf("%s: err = %v", field, err)
		}
	}
	for _, link := range []string{"https://localhost/p", "https://user@kanda.ao", "https://", "kanda.ao", "https://kanda.ao/" + strings.Repeat("a", maxLink)} {
		if publicLink(link) {
			t.Errorf("%.40s passes for a public link", link)
		}
	}
}

func TestOnlyTheOwnerSeesWhoOwnsIt(t *testing.T) {
	owner, other := uuid.New(), uuid.New()
	for viewer, want := range map[uuid.UUID]uuid.UUID{owner: owner, other: uuid.Nil, uuid.Nil: uuid.Nil} {
		e := DirectoryEntry{Bot: Bot{OwnerID: owner}}
		e.hideOwner(viewer)
		if e.OwnerID != want {
			t.Errorf("seen by %s: owner %s, want %s", viewer, e.OwnerID, want)
		}
	}
}

func TestDirectoryAndRequests(t *testing.T) {
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	svc := NewService(NewRepository(db))
	tag := strings.ReplaceAll(uuid.NewString()[:8], "-", "")
	var owner uuid.UUID
	if err := db.QueryRow(ctx, `INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), $1, $1) RETURNING id`, "o"+tag).Scan(&owner); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(ctx, `DELETE FROM users WHERE id = $1`, owner) })
	mk := func(name string) Bot {
		t.Helper()
		b, _, err := svc.Create(ctx, owner, CreateRequest{Username: name + tag + "_bot", DisplayName: "Bot " + name})
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	exec := func(q string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, q, args...); err != nil {
			t.Fatal(err)
		}
	}
	quiet, used, plain, stopped := mk("aa"), mk("bb"), mk("cc"), mk("dd")
	for _, b := range []Bot{quiet, used, stopped} {
		exec(`UPDATE bots SET verification = 'verified', verified = TRUE, category = 'fun', developer_name = 'Kanda' WHERE user_id = $1`, b.ID)
	}
	exec(`UPDATE bots SET suspended_at = NOW() WHERE user_id = $1`, stopped.ID)
	exec(`WITH c AS (INSERT INTO chats (type, created_by) VALUES ('group', $2) RETURNING id)
		INSERT INTO bot_installations (chat_id, bot_id, installed_by) SELECT id, $1, $2 FROM c`, used.ID, owner)
	// A direct chat does not make a bot look more used.
	exec(`WITH c AS (INSERT INTO chats (type, created_by) VALUES ('direct', $2) RETURNING id)
		INSERT INTO bot_installations (chat_id, bot_id, installed_by) SELECT id, $1, $2 FROM c`, quiet.ID, owner)

	names := func(q, category string) (out []string) {
		t.Helper()
		list, err := svc.Directory(ctx, q, category, 0, 0)
		if err != nil {
			t.Fatal(err)
		}
		for _, e := range list {
			out = append(out, e.Username)
		}
		return out
	}
	want := used.Username + "," + quiet.Username
	if got := strings.Join(names(tag, ""), ","); got != want {
		t.Fatalf("directory = %s, want %s (most used first; no unverified, no suspended)", got, want)
	}
	if got := names(tag, "moderation"); len(got) != 0 {
		t.Fatalf("another category lists %v", got)
	}
	if got := names("%", ""); len(got) != 0 {
		t.Fatalf("a %% in the search matched %v", got)
	}
	if _, err := svc.Directory(ctx, "", "games", 0, 0); !errors.Is(err, ErrInvalidCategory) {
		t.Fatalf("unknown category: %v", err)
	}

	p, err := svc.Profile(ctx, "@"+used.Username)
	if err != nil || p.DeveloperName != "Kanda" || p.Groups != 1 {
		t.Fatalf("profile = %+v, %v", p, err)
	}
	exec(`UPDATE bots SET verification = 'none', verified = FALSE WHERE user_id = $1`, used.ID)
	if p, err = svc.Profile(ctx, used.ID.String()); err != nil || p.DeveloperName != "" || p.Category != "" {
		t.Fatalf("a bot that lost the badge still shows %+v, %v", p, err)
	}

	if _, err := svc.Request(ctx, owner, plain.ID); !errors.Is(err, ErrNoRequest) {
		t.Fatalf("no request yet: %v", err)
	}
	if _, err := svc.RequestVerification(ctx, uuid.New(), plain.ID, goodRequest()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's bot: %v", err)
	}
	if _, err := svc.RequestVerification(ctx, owner, stopped.ID, goodRequest()); !errors.Is(err, ErrBotSuspended) {
		t.Fatalf("a suspended bot: %v", err)
	}
	if v, err := svc.RequestVerification(ctx, owner, plain.ID, goodRequest()); err != nil || v.Status != "pending" {
		t.Fatalf("request: %+v, %v", v, err)
	}
	if _, err := svc.RequestVerification(ctx, owner, plain.ID, goodRequest()); !errors.Is(err, ErrRequestPending) {
		t.Fatalf("a second open request: %v", err)
	}
	if err := svc.WithdrawRequest(ctx, owner, plain.ID); err != nil {
		t.Fatal(err)
	}
	if v, err := svc.Request(ctx, owner, plain.ID); err != nil || v.Status != "withdrawn" {
		t.Fatalf("after withdrawing: %+v, %v", v, err)
	}
	if _, err := svc.RequestVerification(ctx, owner, plain.ID, goodRequest()); err != nil {
		t.Fatalf("asking again: %v", err)
	}
}
