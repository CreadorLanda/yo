package keys

import (
	"bytes"
	"context"
	"errors"
	"slices"
	"sync"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
)

type heardHub struct {
	told   [][]uuid.UUID
	groups map[string][]uuid.UUID
}

func (h *heardHub) PublishJSON(ids []uuid.UUID, typ, chat string, _ any) {
	switch typ {
	case "keys.changed":
		h.told = append(h.told, ids)
	case "group.members.changed":
		if h.groups == nil {
			h.groups = map[string][]uuid.UUID{}
		}
		h.groups[chat] = ids
	}
}

func chatOf(t *testing.T, pool *pgxpool.Pool, kind string, ids ...uuid.UUID) (chat uuid.UUID) {
	t.Helper()
	ctx := context.Background()
	if err := pool.QueryRow(ctx, `INSERT INTO chats (type, status) VALUES ($1, 'active') RETURNING id`, kind).Scan(&chat); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM chats WHERE id = $1`, chat) })
	for _, id := range ids {
		if _, err := pool.Exec(ctx, `INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2)`, chat, id); err != nil {
			t.Fatal(err)
		}
	}
	return chat
}

func epoch(t *testing.T, pool *pgxpool.Pool, chat uuid.UUID) (n int) {
	t.Helper()
	if err := pool.QueryRow(context.Background(), `SELECT key_epoch FROM chats WHERE id = $1`, chat).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

// Somebody comes back with other keys. Their groups go on to a new epoch, where
// nobody holds an old key of theirs, and the people of their chats are told.
func TestAnotherPhoneBeginsANewEpochInItsGroups(t *testing.T) {
	pool := testDB(t)
	hub := &heardHub{}
	svc := NewService(NewRepository(pool), users.NewRepository(pool)).WithBroadcaster(hub)
	ana, phone := createTestDevice(t, pool)
	bia, _ := createTestDevice(t, pool)
	caio, _ := createTestDevice(t, pool)
	mine, theirs, direct := chatOf(t, pool, "group", ana, bia), chatOf(t, pool, "group", bia, caio), chatOf(t, pool, "direct", ana, caio)
	was := func() [3]int { return [3]int{epoch(t, pool, mine), epoch(t, pool, theirs), epoch(t, pool, direct)} }
	step := func(name string, device uuid.UUID, in UploadRequest, moves bool) {
		t.Helper()
		before, told := was(), len(hub.told)
		mustUpload(t, svc, ana, device, in, len(in.OneTimeKeys))
		want := before
		if moves {
			want[0]++
		}
		if got := was(); got != want {
			t.Fatalf("%s: epochs %v, want %v", name, got, want)
		}
		if (len(hub.told) > told) != moves {
			t.Fatalf("%s: told %v", name, hub.told)
		}
	}
	step("the first keys", phone, testUpload(1, 1, 1), true)
	if got := hub.told[0]; len(got) != 2 || !slices.Contains(got, bia) || !slices.Contains(got, caio) {
		t.Fatalf("told %v, want the people of their chats", got)
	}
	if got := hub.groups; len(got) != 1 || len(got[mine.String()]) != 2 {
		t.Fatalf("groups told %v, want the one of theirs", got)
	}
	step("the app opens again", phone, testUpload(1, 1, 1), false)
	signed := testUpload(1, 2, 1)
	signed.IdentityKey = encode(append(bytes.Repeat([]byte{1}, 32), bytes.Repeat([]byte{9}, 32)...))
	step("the same keys, signed now", phone, signed, false)
	step("installed again on the same phone", phone, testUpload(2, 1, 1), true)
	other := addTestDevice(t, pool, ana)
	step("a new phone", other, testUpload(3, 1, 1), true)
	step("the old phone opens the app", phone, testUpload(2, 1, 1), false)
}

func TestIdentitiesOfManyAtOnce(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), users.NewRepository(pool))
	who := map[string]uuid.UUID{}
	for i, name := range []string{"ana", "bia", "caio", "stranger", "blocked", "blocks", "keyless"} {
		id, device := createTestDevice(t, pool)
		who[name] = id
		if name != "keyless" {
			mustUpload(t, svc, id, device, testUpload(byte(i+1), 1), 0)
		}
	}
	chatOf(t, pool, "group", who["ana"], who["bia"], who["caio"], who["blocked"], who["blocks"], who["keyless"])
	for _, b := range [][2]string{{"ana", "blocked"}, {"blocks", "ana"}} {
		if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, who[b[0]], who[b[1]]); err != nil {
			t.Fatal(err)
		}
	}
	var ids []uuid.UUID
	for _, id := range who {
		ids = append(ids, id)
	}
	got, err := svc.Identities(ctx, who["ana"], ids)
	if err != nil {
		t.Fatal(err)
	}
	keys := map[string]string{}
	for _, g := range got {
		keys[g.UserID] = g.IdentityKey
	}
	want := map[string]string{
		who["ana"].String():  testUpload(1, 1).IdentityKey,
		who["bia"].String():  testUpload(2, 1).IdentityKey,
		who["caio"].String(): testUpload(3, 1).IdentityKey,
	}
	if len(keys) != len(want) {
		t.Fatalf("%d identities, want those of ana, bia and caio: %v", len(keys), keys)
	}
	for id, key := range want {
		if keys[id] != key {
			t.Errorf("%s: %s, want %s", id, keys[id], key)
		}
	}
	for _, n := range []int{0, MostIdentities + 1} {
		if _, err := svc.Identities(ctx, who["ana"], make([]uuid.UUID, n)); err != ErrInvalidPayload {
			t.Errorf("%d people: %v", n, err)
		}
	}
}

// Somebody who goes back and forth between two sets of keys does not keep their
// groups from writing.
func TestNobodyChangesPhonesAllTheTime(t *testing.T) {
	pool := testDB(t)
	svc := NewService(NewRepository(pool), users.NewRepository(pool))
	ana, phone := createTestDevice(t, pool)
	group := chatOf(t, pool, "group", ana)
	refused := 0
	for i := range 40 {
		switch _, err := svc.Upload(context.Background(), ana, phone, testUpload(byte(1+i%2), 1)); {
		case err == nil:
		case errors.Is(err, ErrTooManyPhones):
			refused++
		default:
			t.Fatal(err)
		}
	}
	if n := epoch(t, pool, group); refused < 10 || n > 10 {
		t.Fatalf("refused %d of 40, and the group is in epoch %d", refused, n)
	}
	// The one they have still tops up.
	var last int
	if err := pool.QueryRow(context.Background(), `SELECT get_byte(public_key, 0) FROM identity_keys WHERE user_id = $1`, ana).Scan(&last); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Upload(context.Background(), ana, phone, testUpload(byte(last), 2, 1)); err != nil {
		t.Fatalf("the same phone: %v", err)
	}
}

// Nor many at once, where each could take itself for the phone that was there.
func TestNobodyChangesPhonesAllAtOnce(t *testing.T) {
	pool := testDB(t)
	svc := NewService(NewRepository(pool), users.NewRepository(pool))
	ana, phone := createTestDevice(t, pool)
	group := chatOf(t, pool, "group", ana)
	mustUpload(t, svc, ana, phone, testUpload(1, 1), 0)
	was := epoch(t, pool, group)
	var wg sync.WaitGroup
	for w := range 4 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := range 50 {
				if _, err := svc.Upload(context.Background(), ana, phone, testUpload(byte(1+(w+i)%2), 1)); err != nil && !errors.Is(err, ErrTooManyPhones) {
					t.Error(err)
				}
			}
		}()
	}
	wg.Wait()
	if n := epoch(t, pool, group) - was; n > 8 {
		t.Fatalf("the group moved %d times", n)
	}
}

// A bot in privacy mode holds no key of the group: one that lost its own on a
// restart is no reason for everybody to make theirs again.
func TestABotThatReadsNothingChangesNoEpoch(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), users.NewRepository(pool))
	owner, _ := createTestDevice(t, pool)
	bot, device := createTestDevice(t, pool)
	if _, err := pool.Exec(ctx, `UPDATE users SET kind = 'bot' WHERE id = $1`, bot); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO bots (user_id, owner_id, device_id) VALUES ($1, $2, $3)`, bot, owner, device); err != nil {
		t.Fatal(err)
	}
	private, full := chatOf(t, pool, "group", owner, bot), chatOf(t, pool, "group", owner, bot)
	for chat, scopes := range map[uuid.UUID][]string{private: {"messages.write"}, full: {"messages.read.all"}} {
		if _, err := pool.Exec(ctx, `INSERT INTO bot_installations (bot_id, chat_id, scopes, installed_by) VALUES ($1, $2, $3, $4)`, bot, chat, scopes, owner); err != nil {
			t.Fatal(err)
		}
	}
	was := [2]int{epoch(t, pool, private), epoch(t, pool, full)}
	mustUpload(t, svc, bot, device, testUpload(5, 1), 0)
	if got, want := [2]int{epoch(t, pool, private), epoch(t, pool, full)}, [2]int{was[0], was[1] + 1}; got != want {
		t.Fatalf("epochs %v, want %v", got, want)
	}
}

// One that is started over and over without its keys still starts.
func TestABotThatReadsNothingMayStartAsOftenAsItLikes(t *testing.T) {
	pool := testDB(t)
	svc := NewService(NewRepository(pool), users.NewRepository(pool))
	bot, device := createTestDevice(t, pool)
	if _, err := pool.Exec(context.Background(), `UPDATE users SET kind = 'bot' WHERE id = $1`, bot); err != nil {
		t.Fatal(err)
	}
	chatOf(t, pool, "group", bot)
	for i := range 20 {
		mustUpload(t, svc, bot, device, testUpload(byte(i+1), 1), 0)
	}
}
