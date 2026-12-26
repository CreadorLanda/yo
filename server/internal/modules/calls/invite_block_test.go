package calls

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestOneToOneInviteHonoursBlocksAgainstEveryParticipant(t *testing.T) {
	pool := historyDB(t)
	ctx := context.Background()

	alice, bob, carol := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	chat := mkChat(t, pool, alice, bob)

	svc := NewService(
		Config{URL: "wss://calls.example", APIKey: testKey, APISecret: testSecret},
		fakeChats{members: map[uuid.UUID]bool{alice: true, bob: true}},
		fakeUsers{name: "Alice"},
		&fakeRinger{},
		NewHistoryRepo(pool),
		nil,
	).WithBlocks(testBlocks{pool: pool, peers: map[uuid.UUID][2]uuid.UUID{chat: {alice, bob}}})

	if _, err := svc.TokenFor(ctx, chat, alice, true, "voice"); err != nil {
		t.Fatalf("start call: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, bob, carol); err != nil {
		t.Fatalf("block: %v", err)
	}

	if _, _, err := svc.Invite(ctx, chat, alice, []uuid.UUID{carol}); !errors.Is(err, ErrNotAllowed) {
		t.Fatalf("Invite(carol) = %v, want ErrNotAllowed", err)
	}

	callID, running, err := NewHistoryRepo(pool).Running(ctx, chat)
	if err != nil || !running {
		t.Fatalf("call missing: %v running=%v", err, running)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO call_participants (call_id, user_id) VALUES ($1, $2)`, callID, carol); err != nil {
		t.Fatalf("force guest list: %v", err)
	}
	if _, err := svc.TokenFor(ctx, chat, carol, false, "voice"); !errors.Is(err, ErrNotAllowed) {
		t.Fatalf("TokenFor(blocked invitee) = %v, want ErrNotAllowed", err)
	}
}

func TestOneToOneInviteHonoursCooldownAgainstTheOtherParticipant(t *testing.T) {
	pool := historyDB(t)
	ctx := context.Background()

	alice, bob, carol := mkUser(t, pool), mkUser(t, pool), mkUser(t, pool)
	chat := mkChat(t, pool, alice, bob)

	svc := NewService(
		Config{URL: "wss://calls.example", APIKey: testKey, APISecret: testSecret},
		fakeChats{members: map[uuid.UUID]bool{alice: true, bob: true}},
		fakeUsers{name: "Alice"},
		&fakeRinger{},
		NewHistoryRepo(pool),
		nil,
	).WithBlocks(cooldownBlocks{testBlocks: testBlocks{pool: pool, peers: map[uuid.UUID][2]uuid.UUID{chat: {alice, bob}}}})

	if _, err := svc.TokenFor(ctx, chat, alice, true, "voice"); err != nil {
		t.Fatalf("start call: %v", err)
	}
	low, high := bob, carol
	if high.String() < low.String() {
		low, high = high, low
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO contact_cooldowns (user_low, user_high, until) VALUES ($1, $2, NOW() + interval '1 hour')
	`, low, high); err != nil {
		t.Fatalf("cooldown: %v", err)
	}
	if _, _, err := svc.Invite(ctx, chat, alice, []uuid.UUID{carol}); !errors.Is(err, ErrNotAllowed) {
		t.Fatalf("Invite during cooldown = %v, want ErrNotAllowed", err)
	}
}

type cooldownBlocks struct{ testBlocks }

func (b cooldownBlocks) EitherWay(ctx context.Context, x, y uuid.UUID) (bool, error) {
	blocked, err := b.testBlocks.EitherWay(ctx, x, y)
	if err != nil || blocked {
		return blocked, err
	}
	low, high := x, y
	if high.String() < low.String() {
		low, high = high, low
	}
	var cooling bool
	err = b.pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM contact_cooldowns
			WHERE user_low = $1 AND user_high = $2 AND until > NOW()
		)
	`, low, high).Scan(&cooling)
	return cooling, err
}
