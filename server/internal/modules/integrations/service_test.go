package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/postgres"
)

func testDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_POSTGRES_URL")
	if url == "" {
		t.Skip("TEST_POSTGRES_URL not set — skipping integration test (see make docker-up-local)")
	}
	pool, err := postgres.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func createUser(t *testing.T, pool *pgxpool.Pool, username string) uuid.UUID {
	t.Helper()
	var id uuid.UUID
	if err := pool.QueryRow(context.Background(), `
		INSERT INTO users (phone_hash, username, display_name)
		VALUES (gen_random_bytes(32), $1, $1) RETURNING id
	`, username).Scan(&id); err != nil {
		t.Fatalf("create user %q: %v", username, err)
	}
	t.Cleanup(func() { pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// createBot makes a bot owned by owner, verified or not.
func createBot(t *testing.T, pool *pgxpool.Pool, owner uuid.UUID, username string, verified bool) uuid.UUID {
	t.Helper()
	ctx := context.Background()
	var id, dev uuid.UUID
	if err := pool.QueryRow(ctx, `INSERT INTO users (username, display_name, kind, username_public) VALUES ($1, $1, 'bot', TRUE) RETURNING id`, username).Scan(&id); err != nil {
		t.Fatalf("bot user: %v", err)
	}
	t.Cleanup(func() { pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })
	if err := pool.QueryRow(ctx, `INSERT INTO devices (user_id, name, platform, signal_identity) VALUES ($1, 'bot', 'bot', ''::bytea) RETURNING id`, id).Scan(&dev); err != nil {
		t.Fatalf("bot device: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO bots (user_id, owner_id, device_id, verified) VALUES ($1, $2, $3, $4)`, id, owner, dev, verified); err != nil {
		t.Fatalf("bot: %v", err)
	}
	return id
}

// Connect, name the account, let a verified bot in, act as the person through
// it, and disconnect — with every refusal on the way (#337).
func TestConnectGrantAndExecute(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	fake := connectors.NewFake()
	fake.Results["GITHUB_GET_THE_AUTHENTICATED_USER"] = json.RawMessage(`{"data":{"login":"octo-me"}}`)
	svc := NewService(NewRepository(pool), fake, "zwosocial://connections/callback")

	me := createUser(t, pool, "int_me_"+uuid.NewString()[:8])
	other := createUser(t, pool, "int_other_"+uuid.NewString()[:8])
	official := createBot(t, pool, other, "int_gh_"+uuid.NewString()[:6]+"_bot", true)
	thirdParty := createBot(t, pool, other, "int_x_"+uuid.NewString()[:6]+"_bot", false)

	if _, err := svc.Link(ctx, me, "myspace", ""); !errors.Is(err, ErrUnknownToolkit) {
		t.Fatalf("unknown toolkit: %v", err)
	}
	link, err := svc.Link(ctx, me, "github", "https://evil.example/cb")
	if err != nil || !strings.HasSuffix(link.URL, "cb=zwosocial://connections/callback") {
		t.Fatalf("Link: %+v %v (a foreign callback must fall back to the app's)", link, err)
	}
	// Back from the consent screen before finishing it.
	if _, err := svc.Confirm(ctx, me, "github"); !errors.Is(err, ErrStillPending) {
		t.Fatalf("confirm while pending: %v", err)
	}
	fake.Finish("ca_1")
	v, err := svc.Confirm(ctx, me, "github")
	if err != nil || v.Connection == nil || v.Connection.Account != "octo-me" || v.Connection.Status != "active" {
		t.Fatalf("Confirm: %+v %v", v, err)
	}
	if _, err := svc.Link(ctx, me, "github", ""); !errors.Is(err, ErrAlreadyConnected) {
		t.Fatalf("second link: %v", err)
	}
	// Someone else has nothing connected.
	list, _ := svc.List(ctx, other)
	for _, v := range list {
		if v.Connection != nil {
			t.Fatalf("other sees %+v", v.Connection)
		}
	}

	req := ExecuteRequest{UserID: me, Action: "GITHUB_GET_THE_AUTHENTICATED_USER"}
	if _, err := svc.Execute(ctx, official, "github", req); !errors.Is(err, ErrNotGranted) {
		t.Fatalf("execute before grant: %v", err)
	}
	if st, _ := svc.BotStatus(ctx, official, me, "github"); !st.Connected || st.Granted || st.Account != "" {
		t.Fatalf("status before grant: %+v", st)
	}
	if _, err := svc.SetGrant(ctx, me, "github", thirdParty.String(), true); !errors.Is(err, ErrBotNotVerified) {
		t.Fatalf("grant to an unverified bot: %v", err)
	}
	v, err = svc.SetGrant(ctx, me, "github", official.String(), true)
	if err != nil || len(v.Connection.Bots) != 1 || v.Connection.Bots[0].ID != official {
		t.Fatalf("SetGrant: %+v %v", v, err)
	}
	if _, err := svc.Execute(ctx, official, "github", ExecuteRequest{UserID: me, Action: "GITHUB_DELETE_A_REPOSITORY"}); !errors.Is(err, ErrActionNotAllowed) {
		t.Fatalf("action outside the allowlist: %v", err)
	}
	if _, err := svc.Execute(ctx, thirdParty, "github", req); !errors.Is(err, ErrBotNotVerified) {
		t.Fatalf("unverified bot executes: %v", err)
	}
	data, err := svc.Execute(ctx, official, "github", req)
	if err != nil || find(data, "login") != "octo-me" {
		t.Fatalf("Execute: %s %v", data, err)
	}
	if st, _ := svc.BotStatus(ctx, official, me, "github"); !st.Granted || st.Account != "octo-me" {
		t.Fatalf("status after grant: %+v", st)
	}

	if err := svc.Disconnect(ctx, me, "github"); err != nil {
		t.Fatalf("Disconnect: %v", err)
	}
	if _, err := fake.Account(ctx, me.String(), "ca_1"); !errors.Is(err, connectors.ErrNotFound) {
		t.Fatal("the account is still at the provider")
	}
	if _, err := svc.Execute(ctx, official, "github", req); !errors.Is(err, ErrNotConnected) {
		t.Fatalf("execute after disconnect: %v", err)
	}
	if ok, _ := NewRepository(pool).Granted(ctx, me, "github", official); ok {
		t.Fatal("the grant outlived the connection")
	}
}

// A consent screen the person abandoned or refused leaves nothing behind.
func TestFailedLinkIsForgotten(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	fake := connectors.NewFake()
	svc := NewService(NewRepository(pool), fake, "cb")
	me := createUser(t, pool, "int_fail_"+uuid.NewString()[:8])
	if _, err := svc.Link(ctx, me, "github", "zwosocial://connections/callback"); err != nil {
		t.Fatal(err)
	}
	_ = fake.Unlink(ctx, "ca_1") // the provider dropped it
	if _, err := svc.Confirm(ctx, me, "github"); !errors.Is(err, ErrLinkFailed) {
		t.Fatalf("confirm a dropped link: %v", err)
	}
	if _, err := NewRepository(pool).Get(ctx, me, "github"); !errors.Is(err, ErrNotConnected) {
		t.Fatalf("pending row kept: %v", err)
	}
}

// What the GitHub bot (#340) may do as someone, and what no bot may.
func TestGitHubAllowlist(t *testing.T) {
	gh := catalog["github"].Actions
	for _, a := range []string{"GITHUB_CREATE_AN_ISSUE", "GITHUB_UPDATE_AN_ISSUE", "GITHUB_CREATE_A_PULL_REQUEST", "GITHUB_MERGE_A_PULL_REQUEST"} {
		if !gh[a] {
			t.Errorf("%s is not allowed", a)
		}
	}
	for a := range gh {
		for _, word := range []string{"DELETE", "SECRET", "TRANSFER", "COLLABORATOR", "WEBHOOK", "FILE", "KEY"} {
			if strings.Contains(a, word) {
				t.Errorf("%s must not be open to bots", a)
			}
		}
	}
}

// An account that is gone at the provider is forgotten here too, so linking
// it again is possible.
func TestExecuteForgetsALostAccount(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	fake := connectors.NewFake()
	svc := NewService(NewRepository(pool), fake, "zwosocial://connections/callback")
	me := createUser(t, pool, "int_lost_"+uuid.NewString()[:8])
	bot := createBot(t, pool, me, "int_l_"+uuid.NewString()[:6]+"_bot", true)
	if _, err := svc.Link(ctx, me, "github", ""); err != nil {
		t.Fatal(err)
	}
	fake.Finish("ca_1")
	if _, err := svc.Confirm(ctx, me, "github"); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.SetGrant(ctx, me, "github", bot.String(), true); err != nil {
		t.Fatal(err)
	}
	_ = fake.Unlink(ctx, "ca_1")
	req := ExecuteRequest{UserID: me, Action: "GITHUB_GET_A_REPOSITORY"}
	if _, err := svc.Execute(ctx, bot, "github", req); !errors.Is(err, ErrNotConnected) {
		t.Fatalf("execute on a lost account: %v", err)
	}
	if _, err := svc.Link(ctx, me, "github", ""); err != nil {
		t.Fatalf("link again: %v", err)
	}
}
