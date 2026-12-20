// Package mediakeep takes uploads off the relay deadline when they become
// something's long-lived picture.
//
// Every upload expires after 30 days unless something keeps it. A user's
// avatar is kept when it is set; group photos and channel photos and covers
// were not, so after a month the sweeper deleted the file and the picture
// turned into a generated face. Whoever stores a media URL as a picture that
// should last calls Keep.
package mediakeep

import (
	"context"
	"fmt"
	"regexp"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
)

var mediaRe = regexp.MustCompile(`/api/media/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})`)

// Execer is satisfied by a pool and by a transaction.
type Execer interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// IDs picks the media ids out of URLs that point at our own media endpoint.
// Anything else, such as an external image address, has nothing to keep.
func IDs(urls ...string) []uuid.UUID {
	var out []uuid.UUID
	for _, u := range urls {
		if m := mediaRe.FindStringSubmatch(u); m != nil {
			if id, err := uuid.Parse(m[1]); err == nil {
				out = append(out, id)
			}
		}
	}
	return out
}

// Keep exempts the actor's own live uploads named by urls from expiry. Media
// that is not the actor's, is already gone, or is not ours is left alone: the
// worst a caller can do by naming something else is nothing.
func Keep(ctx context.Context, db Execer, actor uuid.UUID, urls ...string) error {
	ids := IDs(urls...)
	if len(ids) == 0 {
		return nil
	}
	text := make([]string, len(ids))
	for i, id := range ids {
		text[i] = id.String()
	}
	if _, err := db.Exec(ctx, `
		UPDATE media_objects
		SET keep_forever = TRUE, expires_at = NULL, expected_recipients = 0
		WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND purged_at IS NULL
	`, text, actor); err != nil {
		return fmt.Errorf("keep media: %w", err)
	}
	return nil
}
