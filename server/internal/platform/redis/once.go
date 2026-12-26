package redis

import (
	"context"
	"time"

	"github.com/redis/go-redis/v9"
)

// Once remembers what was already done, across every server.
type Once struct{ rdb *redis.Client }

func NewOnce(rdb *redis.Client) Once { return Once{rdb: rdb} }

// Claim is true the first time for a key, until ttl passes.
func (o Once) Claim(ctx context.Context, key string, ttl time.Duration) (bool, error) {
	return o.rdb.SetNX(ctx, "once:"+key, 1, ttl).Result()
}

// Release forgets a key, so what it stands for can be tried again.
func (o Once) Release(ctx context.Context, key string) error {
	return o.rdb.Del(ctx, "once:"+key).Err()
}
