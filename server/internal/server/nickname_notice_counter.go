package server

import (
	"context"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

type redisNicknameNoticeCounter struct {
	client *redis.Client
}

func (c redisNicknameNoticeCounter) IncrementWithExpiry(ctx context.Context, key string, window time.Duration) (int64, error) {
	pipe := c.client.TxPipeline()
	count := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, window)
	if _, err := pipe.Exec(ctx); err != nil {
		return 0, fmt.Errorf("increment nickname notice rate limit: %w", err)
	}
	return count.Val(), nil
}
