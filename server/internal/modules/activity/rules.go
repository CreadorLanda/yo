package activity

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// Level is how much of one kind of activity reaches someone.
type Level string

const (
	// LevelAll is the activity tab and a push. It is what everyone starts with,
	// and is not stored.
	LevelAll Level = "all"
	// LevelQuiet is the activity tab only.
	LevelQuiet Level = "quiet"
	// LevelOff is nothing at all: it is not even written down.
	LevelOff Level = "off"
)

// ErrInvalidRule is a level or a kind there is no such choice for.
var ErrInvalidRule = errors.New("invalid_rule")

// always are the kinds nobody can turn off: someone in the account, an app that
// stopped answering, a no-contact period, and what happens to a creator account.
var always = map[activityfeed.Kind]bool{
	activityfeed.NewLogin: true, activityfeed.CredentialChanged: true,
	activityfeed.AppExpired: true, activityfeed.ChatNoContact: true,
	activityfeed.CreatorStrike: true, activityfeed.CreatorClosed: true, activityfeed.CreatorOpened: true,
}

// choices are the kinds each person decides about.
var choices = func() map[activityfeed.Kind]bool {
	out := map[activityfeed.Kind]bool{}
	for _, k := range activityfeed.Kinds {
		out[k] = !always[k]
	}
	return out
}()

type ruleKey struct {
	user uuid.UUID
	kind activityfeed.Kind
}

// Rules is what someone chose, by kind.
func (r *Repository) Rules(ctx context.Context, userID uuid.UUID) (map[activityfeed.Kind]Level, error) {
	found, err := r.rulesFor(ctx, []uuid.UUID{userID}, nil)
	if err != nil {
		return nil, err
	}
	out := make(map[activityfeed.Kind]Level, len(found))
	for k, level := range found {
		out[k.kind] = level
	}
	return out, nil
}

// rulesFor is what these people chose about these kinds. Nil kinds: about all.
func (r *Repository) rulesFor(ctx context.Context, users []uuid.UUID, kinds []string) (map[ruleKey]Level, error) {
	ids := make([]string, len(users))
	for i, id := range users {
		ids[i] = id.String()
	}
	rows, err := r.db.Query(ctx, `
		SELECT user_id, kind, level FROM activity_rules
		WHERE user_id = ANY($1::uuid[]) AND ($2::text[] IS NULL OR kind = ANY($2::text[]))
	`, ids, kinds)
	if err != nil {
		return nil, fmt.Errorf("activity rules: %w", err)
	}
	defer rows.Close()
	out := map[ruleKey]Level{}
	for rows.Next() {
		var k ruleKey
		var level Level
		if err := rows.Scan(&k.user, &k.kind, &level); err != nil {
			return nil, fmt.Errorf("activity rules: %w", err)
		}
		out[k] = level
	}
	return out, rows.Err()
}

// SetRules puts these kinds at a level.
func (r *Repository) SetRules(ctx context.Context, userID uuid.UUID, kinds []string, level Level) error {
	var err error
	if level == LevelAll {
		_, err = r.db.Exec(ctx, `DELETE FROM activity_rules WHERE user_id = $1 AND kind = ANY($2::text[])`, userID, kinds)
	} else {
		_, err = r.db.Exec(ctx, `
			INSERT INTO activity_rules (user_id, kind, level) SELECT DISTINCT $1::uuid, k, $3 FROM unnest($2::text[]) k
			ON CONFLICT (user_id, kind) DO UPDATE SET level = EXCLUDED.level
		`, userID, kinds, string(level))
	}
	if err != nil {
		return fmt.Errorf("set activity rules: %w", err)
	}
	return nil
}

func (s *Service) Rules(ctx context.Context, userID uuid.UUID) (map[activityfeed.Kind]Level, error) {
	return s.repo.Rules(ctx, userID)
}

// SetRules chooses how much of these kinds reaches someone, from now on.
func (s *Service) SetRules(ctx context.Context, userID uuid.UUID, kinds []string, level Level) (map[activityfeed.Kind]Level, error) {
	if level != LevelAll && level != LevelQuiet && level != LevelOff {
		return nil, ErrInvalidRule
	}
	if len(kinds) == 0 || len(kinds) > maxKinds {
		return nil, ErrInvalidRule
	}
	for _, k := range kinds {
		if !choices[activityfeed.Kind(k)] {
			return nil, ErrInvalidRule
		}
	}
	if err := s.repo.SetRules(ctx, userID, kinds, level); err != nil {
		return nil, err
	}
	return s.repo.Rules(ctx, userID)
}

// chosen is what is left of some entries once each person's rules had their
// say. When the rules cannot be read, everything is told: too much is better
// than a missed call nobody hears of.
func (s *Service) chosen(ctx context.Context, items []activityfeed.Item) []activityfeed.Item {
	users, kinds := map[uuid.UUID]bool{}, map[string]bool{}
	for _, it := range items {
		if choices[it.Kind] {
			users[it.UserID], kinds[string(it.Kind)] = true, true
		}
	}
	if len(users) == 0 {
		return items
	}
	rules, err := s.repo.rulesFor(ctx, keys(users), keys(kinds))
	if err != nil {
		log.Warn().Err(err).Msg("activity rules not read")
		return items
	}
	if len(rules) == 0 {
		return items
	}
	out := make([]activityfeed.Item, 0, len(items))
	for _, it := range items {
		switch level := rules[ruleKey{it.UserID, it.Kind}]; {
		case level == LevelOff && (it.Member == nil || (!it.Member.Quiet && !it.Member.Gone)):
			continue
		case level != "":
			// Someone taking back a part in an entry that is there still does.
			it.Silent = true
		}
		out = append(out, it)
	}
	return out
}

// silenced says whether someone chose, meanwhile, not to be pushed about it.
func (s *Service) silenced(ctx context.Context, it activityfeed.Item) bool {
	left := s.chosen(ctx, []activityfeed.Item{it})
	return len(left) == 0 || left[0].Silent
}

func keys[K comparable](m map[K]bool) []K {
	out := make([]K, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	return out
}
