package stories

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// WithActivity puts story mentions and comment replies in people's activity
// tab (#547), which also sends the push.
func (s *Service) WithActivity(r activityfeed.Recorder) *Service {
	s.activity = r
	return s
}

// commentMentionTargets is who a comment can name: anyone the story is
// shown to, its author included (unlike MentionTargets, for the story itself).
func (r *Repository) commentMentionTargets(ctx context.Context, storyID uuid.UUID, usernames []string) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id
		FROM users u
		JOIN stories s ON s.id = $1
		WHERE lower(u.username) = ANY($2::text[])
		  AND `+storyAudience("u.id")+`
	`, storyID, usernames)
	if err != nil {
		return nil, fmt.Errorf("comment mention targets: %w", err)
	}
	defer rows.Close()
	var out []uuid.UUID
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

// commentActivity tells the person replied to, anyone the comment names, and the
// story's author. replyTo is the comment actually answered, before it was folded into its
// thread. Someone told about the reply is not told again about the mention.
func (s *Service) commentActivity(ctx context.Context, story Story, author uuid.UUID, replyTo *int64, commentID int64, body string, anon bool) {
	if s.activity == nil {
		return
	}
	var actor *uuid.UUID
	if !anon {
		a := author
		actor = &a
	}
	storyID := story.ID
	item := func(user uuid.UUID, kind activityfeed.Kind) activityfeed.Item {
		id := commentID
		return activityfeed.Item{
			UserID: user, ActorID: actor, Kind: kind,
			StoryID: &storyID, StoryCommentID: &id, Preview: body,
		}
	}
	told := map[uuid.UUID]bool{author: true}
	var items []activityfeed.Item
	if replyTo != nil {
		if to, _, err := s.repo.commentByID(ctx, *replyTo); err == nil && !told[to] {
			told[to] = true
			items = append(items, item(to, activityfeed.StoryCommentReply))
		}
	}
	if names := activityfeed.Mentions(body); len(names) > 0 {
		targets, err := s.repo.commentMentionTargets(ctx, story.ID, names)
		if err != nil {
			log.Warn().Err(err).Msg("comment mentions not resolved")
		}
		for _, uid := range targets {
			if !told[uid] {
				told[uid] = true
				items = append(items, item(uid, activityfeed.StoryCommentMention))
			}
		}
	}
	// The author is the last to be told, and only when the comment did not reach
	// them already as a reply or a mention.
	owner, err := s.repo.authorOf(ctx, story.ID)
	if err != nil {
		log.Warn().Err(err).Msg("story author not told of a comment")
	} else if !told[owner] {
		it := item(owner, activityfeed.StoryComment)
		it.Member = &activityfeed.Member{Key: commenterKey(story.ID, author, anon)}
		items = append(items, it)
	}
	s.activity.Record(ctx, items...)
}

// commenterKey tells commenters apart in the author's entry. An anonymous one
// must not be countable as the person they are when they also comment by name.
func commenterKey(story, author uuid.UUID, anon bool) uuid.UUID {
	if anon {
		return activityfeed.StandIn(story, author)
	}
	return author
}

// authorOf is who posted a story, anonymous or not.
func (r *Repository) authorOf(ctx context.Context, story uuid.UUID) (uuid.UUID, error) {
	var id uuid.UUID
	if err := r.db.QueryRow(ctx, `SELECT author_id FROM stories WHERE id = $1`, story).Scan(&id); err != nil {
		return uuid.Nil, fmt.Errorf("story author: %w", err)
	}
	return id, nil
}

// reactionActivity tells a story's author what someone's reactions to it are
// now, in the one entry the story has. It reads them back rather than being
// told: two taps in a row run at the same time, and whichever ends last must
// leave the entry as the story is.
func (s *Service) reactionActivity(ctx context.Context, story, user uuid.UUID) {
	lock := &s.telling[(int(story[15])^int(user[15]))%len(s.telling)]
	lock.Lock()
	defer lock.Unlock()
	owner, err := s.repo.authorOf(ctx, story)
	if err != nil {
		log.Warn().Err(err).Msg("story author not told of a reaction")
		return
	}
	mine, err := s.repo.MyReactionsFor(ctx, []uuid.UUID{story}, user)
	if err != nil {
		log.Warn().Err(err).Msg("story author not told of a reaction")
		return
	}
	s.activity.Record(ctx, activityfeed.Item{
		UserID: owner, ActorID: &user, Kind: activityfeed.StoryReaction, StoryID: &story,
		// Preview is for released apps, which have no words of their own for it.
		Detail: strings.Join(mine[story], " "), Preview: strings.Join(mine[story], " "),
		Member: &activityfeed.Member{Key: user, Once: true, Gone: len(mine[story]) == 0},
	})
}

// commenter is someone with comments on a story, under their name or not.
type commenter struct {
	id   uuid.UUID
	anon bool
}

// commentersUnder is who wrote a comment and the replies that go with it.
func (r *Repository) commentersUnder(ctx context.Context, comment int64) (story uuid.UUID, out []commenter, err error) {
	rows, err := r.db.Query(ctx, `
		SELECT DISTINCT story_id, author_id, is_anonymous FROM story_comments WHERE id = $1 OR parent_id = $1
	`, comment)
	if err != nil {
		return uuid.Nil, nil, fmt.Errorf("commenters: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var c commenter
		if err := rows.Scan(&story, &c.id, &c.anon); err != nil {
			return uuid.Nil, nil, fmt.Errorf("commenters: %w", err)
		}
		out = append(out, c)
	}
	return story, out, rows.Err()
}

// lastComment is the newest comment someone still has on a story; 0 for none.
func (r *Repository) lastComment(ctx context.Context, story uuid.UUID, c commenter) (id int64, body string, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT id, body FROM story_comments
		WHERE story_id = $1 AND author_id = $2 AND is_anonymous = $3
		ORDER BY id DESC LIMIT 1
	`, story, c.id, c.anon).Scan(&id, &body)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, "", nil
	}
	return id, body, err
}

// uncommentActivity takes deleted comments out of the author's entry: their
// words go, and so does whoever has none left.
func (s *Service) uncommentActivity(ctx context.Context, story, owner uuid.UUID, who []commenter) {
	for _, c := range who {
		id, body, err := s.repo.lastComment(ctx, story, c)
		if err != nil {
			log.Warn().Err(err).Msg("deleted comment still in the activity")
			continue
		}
		s.activity.Record(ctx, activityfeed.Item{
			UserID: owner, Kind: activityfeed.StoryComment, StoryID: &story, StoryCommentID: &id, Preview: body,
			Member: &activityfeed.Member{Key: commenterKey(story, c.id, c.anon), Quiet: true, Gone: id == 0},
		})
	}
}
