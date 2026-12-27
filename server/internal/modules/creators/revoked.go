package creators

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── what no phone runs any more ─────────────────────────────────────────────

// shortList is how long the list may be and still go to every phone at once.
const shortList = 8 << 10

// listChanged tells the apps that are open, so that what does harm stops now and not
// when each of them asks again. to is for what only a few people have, and nil is
// for everybody. A long list is not sent: they are told that there is a new one.
func (s *Service) listChanged(ctx context.Context, to []uuid.UUID) {
	if s.live == nil {
		return
	}
	list, signature, key, err := s.Revoked(ctx)
	if err != nil {
		log.Warn().Err(err).Msg("creators: open apps were not told of what is off")
		return
	}
	news := map[string]any{"type": "creations.revoked"}
	if len(list) <= shortList {
		news["list"], news["signature"], news["key"] = list, signature, key
	}
	if to == nil {
		s.live.PublishAll("creations.revoked", news)
		return
	}
	s.live.PublishJSON(to, "creations.revoked", "", news)
}

// Revoked is the list of what is off, signed. It is the same for everybody, and
// says when it was made, so that a phone can tell an old one that somebody keeps
// handing it.
func (s *Service) Revoked(ctx context.Context) (list string, signature, key string, err error) {
	if s.key == nil {
		return "", "", "", ErrOff
	}
	r, err := s.repo.Revoked(ctx, s.now())
	if err != nil {
		return "", "", "", err
	}
	r.At = s.now()
	text, err := r.Text()
	if err != nil {
		return "", "", "", err
	}
	return text, s.key.SignRevoked(text), s.key.ID(), nil
}

// Keys are the public halves that hold here, for a build of the app that brings
// none of its own.
func (s *Service) Keys() []string {
	if s.key == nil {
		return []string{}
	}
	return append([]string{s.key.Public()}, s.oldKeys...)
}

// ── what is kept ────────────────────────────────────────────────────────────

// takenBack is the reason of a test that its creator took back. Nobody of the team
// can give it: such an entry goes with the seal of the test, and there are only so
// many of one creator, because the list goes to every phone there is.
const (
	takenBack     = "withdrawn"
	mostTakenBack = 50
)

// off is something that no phone runs any more.
type off struct {
	Creation    string
	Build       *uuid.UUID
	Reason      string
	WithCreator bool
}

// switchOff writes it in the list that phones ask for, and stops the versions. The
// creation is held by whoever calls.
func (r *Repository) switchOff(ctx context.Context, tx pgx.Tx, o off, now time.Time) error {
	var there bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM creation_off WHERE creation_id = $1 AND build IS NOT DISTINCT FROM $2 AND lifted_at IS NULL)`, o.Creation, o.Build).Scan(&there); err != nil {
		return missing(err, "what is off")
	}
	if !there {
		if _, err := tx.Exec(ctx, `INSERT INTO creation_off (creation_id, build, reason, with_creator, created_at) VALUES ($1, $2, $3, $4, $5)`,
			o.Creation, o.Build, o.Reason, o.WithCreator, now); err != nil {
			return missing(err, "switch off")
		}
	} else if o.Reason != takenBack {
		// What the team says of it now takes the place of what was there: that its creator
		// took it back, or that it went off with their account and would come back with it.
		if _, err := tx.Exec(ctx, `UPDATE creation_off SET reason = $3, with_creator = $4, created_at = $5 WHERE creation_id = $1 AND build IS NOT DISTINCT FROM $2 AND lifted_at IS NULL`,
			o.Creation, o.Build, o.Reason, o.WithCreator, now); err != nil {
			return missing(err, "switch off for another reason")
		}
	}
	if o.Build == nil {
		if _, err := tx.Exec(ctx, `UPDATE creations SET off_at = COALESCE(off_at, $2), off_reason = $3 WHERE id = $1`, o.Creation, now, o.Reason); err != nil {
			return missing(err, "switch off a creation")
		}
		if _, err := tx.Exec(ctx, `
			UPDATE creation_versions SET state_before = state, state = 'off'
			WHERE creation_id = $1 AND channel <> 'dev' AND state IN ('review', 'approved', 'public', 'testing', 'replaced')`, o.Creation); err != nil {
			return missing(err, "switch off versions")
		}
	} else {
		if _, err := tx.Exec(ctx, `
			UPDATE creation_versions SET state_before = state, state = CASE WHEN state = 'withdrawn' THEN state ELSE 'off' END
			WHERE build = $1 AND state <> 'off'`, *o.Build); err != nil {
			return missing(err, "switch off a version")
		}
		if _, err := tx.Exec(ctx, `UPDATE creations SET build = NULL, updated_at = $3 WHERE id = $1 AND build = $2`, o.Creation, *o.Build, now); err != nil {
			return missing(err, "take it out of the gallery")
		}
	}
	return r.nextList(ctx, tx, now)
}

// nextList makes the list of what is off a new one. Its number is at least the
// time in seconds: a database that was restored from an old copy still goes on
// from a higher one than any phone has seen.
func (r *Repository) nextList(ctx context.Context, tx pgx.Tx, now time.Time) error {
	_, err := tx.Exec(ctx, `UPDATE creation_off_seq SET seq = GREATEST(seq + 1, $1)`, now.Unix())
	return missing(err, "number of the list")
}

// Revoked is what is off now. A version whose test is over is off by its own
// seal, and does not have to be said any more.
func (r *Repository) Revoked(ctx context.Context, now time.Time) (out creations.Revoked, err error) {
	// One look at both, so that a number never goes out with the list of another.
	err = pgx.BeginTxFunc(ctx, r.db, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `SELECT seq FROM creation_off_seq`).Scan(&out.Seq); err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return missing(err, "number of the list")
		}
		rows, err := tx.Query(ctx, `
			SELECT creation_id, build, reason FROM (
				SELECT o.id, o.creation_id, COALESCE(o.build::text, '*') AS build, o.reason,
				       ROW_NUMBER() OVER (PARTITION BY v.creator_id, o.reason = $2 ORDER BY o.id DESC) AS place
				FROM creation_off o LEFT JOIN creation_versions v ON v.build = o.build
				WHERE o.lifted_at IS NULL AND (v.expires_at IS NULL OR v.expires_at > $1) AND (o.reason <> $2 OR o.created_at > $3)
				  AND (o.build IS NULL OR NOT EXISTS (SELECT 1 FROM creation_off w WHERE w.creation_id = o.creation_id AND w.build IS NULL AND w.lifted_at IS NULL))
			) l WHERE reason <> $2 OR place <= $4 ORDER BY id`, now, takenBack, now.Add(-betaLasts), mostTakenBack)
		out.Items, err = collect(rows, err, "what is off", func(rows pgx.Rows) (o creations.Off, err error) {
			return o, rows.Scan(&o.ID, &o.Build, &o.Reason)
		})
		return err
	})
	return out, err
}
