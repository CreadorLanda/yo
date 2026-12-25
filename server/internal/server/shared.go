package server

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/groups"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/messages"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/shared"
)

// sharedChats says who is in a chat and who may write in it, for what its mods
// share, in the words of that module.
type sharedChats struct {
	svc  *messages.Service
	repo *messages.Repository
}

func (c sharedChats) Members(ctx context.Context, chat uuid.UUID) ([]uuid.UUID, error) {
	return c.repo.ParticipantIDs(ctx, chat)
}

func (c sharedChats) MayWrite(ctx context.Context, chat, sender uuid.UUID, sealed string) error {
	err := c.svc.MayWrite(ctx, chat, sender, sealed)
	var apart messages.NoContactError
	switch {
	case err == nil:
		return nil
	case errors.Is(err, messages.ErrNotParticipant), errors.Is(err, messages.ErrChatNotFound), errors.Is(err, groups.ErrNotMember):
		return shared.ErrNotFound
	case errors.Is(err, messages.ErrUnencryptedMessage), errors.Is(err, messages.ErrInvalidEnvelopeChat):
		return shared.ErrNotSealed
	case errors.Is(err, messages.ErrMessagingRestricted), errors.Is(err, messages.ErrGroupPermission), errors.Is(err, messages.ErrChatBlocked),
		errors.Is(err, messages.ErrPendingChatLimit), errors.Is(err, messages.ErrMessageTypeNotAllowed), errors.As(err, &apart):
		return shared.ErrCannotWrite
	}
	return err
}

// redisMemory is what a module has to remember for a while and no longer.
type redisMemory struct{ rdb *redis.Client }

// First says whether nobody left this mark in the last while.
func (m redisMemory) First(ctx context.Context, mark string, while time.Duration) (bool, error) {
	return m.rdb.SetNX(ctx, "mark:"+mark, 1, while).Result()
}

// Count adds one, and says how many there are since the first of this while.
func (m redisMemory) Count(ctx context.Context, mark string, while time.Duration) (int64, error) {
	key := "count:" + mark
	pipe := m.rdb.TxPipeline()
	// It begins with its end already set: a count that never ended would shut somebody out for good.
	pipe.SetNX(ctx, key, 0, while)
	n := pipe.Incr(ctx, key)
	if _, err := pipe.Exec(ctx); err != nil {
		return 0, err
	}
	return n.Val(), nil
}
