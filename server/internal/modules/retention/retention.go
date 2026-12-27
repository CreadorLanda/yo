// Package retention deletes data the service no longer needs.
//
// Keeping something "just in case" is a cost under LGPD (art. 6, necessity):
// an email address in a verification row from last year, or a push token from
// a phone that left, is personal data held for no purpose. Each rule below
// names a table, the moment the row stops being useful, and a grace period
// that covers the one thing that could still read it.
//
// What this package does not do is decide how long people's own content lives
// (messages, stories, posts, call history). That is the policy in
// docs/security/privacy-policy.md and the owner's call, not a janitor's.
package retention

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/rs/zerolog/log"
)

// Periods. A rule deletes rows older than its period.
const (
	// A session is read after it ends only by refresh-token reuse detection,
	// which needs the family for as long as a stolen refresh token could still
	// be presented: the refresh TTL (30 days). A month on top is slack.
	SessionGrace = 30 * 24 * time.Hour
	// Verification and reset challenges hold an email address or a phone hash
	// and a code hash. Past a day they can answer nothing.
	ChallengeGrace = 24 * time.Hour
	// The Activity tab shows what happened lately, not a lifetime log.
	ActivityRetention = 90 * 24 * time.Hour
	// The app re-registers its push token on every launch, so a token not
	// refreshed in six months belongs to a phone that is gone.
	PushTokenStale = 180 * 24 * time.Hour
	// What the mods of a chat share is state, and not its history: whoever was away
	// for half a year begins from how things are now.
	SharedRetention = 180 * 24 * time.Hour
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Result counts rows deleted per rule.
type Result map[string]int64

type rule struct {
	name string
	sql  string
	age  time.Duration
}

var rules = []rule{
	{"sessions", `DELETE FROM sessions
		WHERE expires_at < NOW() - $1::interval
		   OR (revoked_at IS NOT NULL AND revoked_at < NOW() - $1::interval)`, SessionGrace},
	{"email_verifications", `DELETE FROM email_verifications
		WHERE expires_at < NOW() - $1::interval
		   OR (consumed_at IS NOT NULL AND consumed_at < NOW() - $1::interval)`, ChallengeGrace},
	{"phone_change_challenges", `DELETE FROM phone_change_challenges
		WHERE expires_at < NOW() - $1::interval
		   OR (consumed_at IS NOT NULL AND consumed_at < NOW() - $1::interval)`, ChallengeGrace},
	{"pin_reset_challenges", `DELETE FROM pin_reset_challenges
		WHERE expires_at < NOW() - $1::interval
		   OR (consumed_at IS NOT NULL AND consumed_at < NOW() - $1::interval)`, ChallengeGrace},
	{"activity_items", `DELETE FROM activity_items WHERE created_at < NOW() - $1::interval`, ActivityRetention},
	{"push_devices", `DELETE FROM push_devices WHERE updated_at < NOW() - $1::interval`, PushTokenStale},
	{"chat_shared", `DELETE FROM chat_shared WHERE created_at < NOW() - $1::interval`, SharedRetention},
}

// Purge runs every rule. One failing rule does not stop the others: the error
// returned is the first, and the counts still say what was done.
func (r *Repository) Purge(ctx context.Context) (Result, error) {
	out := Result{}
	var first error
	for _, ru := range rules {
		tag, err := r.db.Exec(ctx, ru.sql, fmt.Sprintf("%d seconds", int64(ru.age.Seconds())))
		if err != nil {
			if first == nil {
				first = fmt.Errorf("retention %s: %w", ru.name, err)
			}
			continue
		}
		out[ru.name] = tag.RowsAffected()
	}
	return out, first
}

// Sweeper runs Purge on a timer.
type Sweeper struct {
	repo  *Repository
	every time.Duration
	stop  chan struct{}
	once  sync.Once
	wg    sync.WaitGroup
}

func NewSweeper(repo *Repository, every time.Duration) *Sweeper {
	return &Sweeper{repo: repo, every: every, stop: make(chan struct{})}
}

func (s *Sweeper) Start() {
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		// First run a minute after start, so a deploy does not wait a full
		// interval and a crash loop does not purge on every boot.
		timer := time.NewTimer(time.Minute)
		defer timer.Stop()
		for {
			select {
			case <-s.stop:
				return
			case <-timer.C:
				s.runOnce()
				timer.Reset(s.every)
			}
		}
	}()
}

func (s *Sweeper) runOnce() {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	res, err := s.repo.Purge(ctx)
	if err != nil {
		log.Warn().Err(err).Msg("retention sweep failed")
	}
	var total int64
	for _, n := range res {
		total += n
	}
	if total > 0 {
		log.Info().Interface("purged", res).Msg("retention sweep")
	}
}

// Stop is safe to call more than once.
func (s *Sweeper) Stop() {
	s.once.Do(func() { close(s.stop) })
	s.wg.Wait()
}
