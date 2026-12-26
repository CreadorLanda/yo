package posts

import (
	"context"
	"errors"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	platformreactions "github.com/CreadorLanda/zwosocial/server/internal/platform/reactions"
)

// Comments and reactions on a post, under the same rules as on a story.

var (
	ErrNotAuthor         = errors.New("not_post_author")
	ErrReactionsDisabled = errors.New("reactions_disabled")
	ErrCommentsDisabled  = errors.New("comments_disabled")
	ErrCommentNotFound   = errors.New("comment_not_found")
	ErrEmptyComment      = errors.New("empty_comment")
	ErrCommentTooLong    = errors.New("comment_too_long")
	ErrAnonNotAllowed    = errors.New("anonymous_not_allowed")
)

// WithActivity tells people what happens on their posts and their comments.
func (s *Service) WithActivity(r activityfeed.Recorder) *Service {
	s.activity = r
	return s
}

// React makes emojis everything this person leaves on a post, and answers with
// the post as it is now.
func (s *Service) React(ctx context.Context, id, user uuid.UUID, emojis []string) (Post, error) {
	post, err := s.Get(ctx, id, user)
	if err != nil {
		return Post{}, err
	}
	if !post.AllowReactions {
		return Post{}, ErrReactionsDisabled
	}
	if emojis, err = platformreactions.NormalizeSet(emojis); err != nil {
		return Post{}, err
	}
	if err := s.repo.SetReactions(ctx, id, user, emojis); err != nil {
		return Post{}, err
	}
	if !post.IsOwn && s.activity != nil {
		// Off the request: telling people must not slow it down or fail it.
		go s.reactionActivity(context.WithoutCancel(ctx), post, user)
	}
	return s.Get(ctx, id, user)
}

// Reactors is who reacted to a post. Its author alone may ask, as with who has
// seen a story.
func (s *Service) Reactors(ctx context.Context, id, user uuid.UUID) ([]Reactor, error) {
	post, err := s.Get(ctx, id, user)
	if err != nil {
		return nil, err
	}
	if !post.IsOwn {
		return nil, ErrNotAuthor
	}
	return s.repo.Reactors(ctx, id, user)
}

// Comments is what of a post's comments this person may read: all of them, their
// own threads where they are private, and none where they are off. The author
// reads them all whatever the rules, to be able to delete them.
func (s *Service) Comments(ctx context.Context, id, viewer uuid.UUID) ([]Comment, error) {
	post, err := s.Get(ctx, id, viewer)
	if err != nil {
		return nil, err
	}
	if !post.AllowComments && !post.IsOwn {
		return []Comment{}, nil
	}
	return s.repo.Comments(ctx, id, viewer, post.CommentsPrivate && !post.IsOwn)
}

// readable is a comment this person may read, with its post. Any other is
// ErrCommentNotFound, so that nothing says it exists.
func (s *Service) readable(ctx context.Context, comment int64, user uuid.UUID) (commentRef, Post, error) {
	c, err := s.repo.CommentByID(ctx, comment)
	if errors.Is(err, pgx.ErrNoRows) {
		return c, Post{}, ErrCommentNotFound
	}
	if err != nil {
		return c, Post{}, err
	}
	post, err := s.Get(ctx, c.post, user)
	if errors.Is(err, ErrNotFound) {
		return c, Post{}, ErrCommentNotFound
	}
	if err != nil {
		return c, Post{}, err
	}
	hidden := !post.AllowComments || (post.CommentsPrivate && c.author != user && c.threadAuthor != user)
	if hidden && !post.IsOwn {
		return c, Post{}, ErrCommentNotFound
	}
	return c, post, nil
}

// AddComment writes a comment, or a reply to one. A reply to a reply goes next to
// it: there is no third level.
func (s *Service) AddComment(ctx context.Context, id, author uuid.UUID, req CommentRequest) (Comment, error) {
	post, err := s.Get(ctx, id, author)
	if err != nil {
		return Comment{}, err
	}
	body := strings.TrimSpace(req.Body)
	switch {
	case !post.AllowComments:
		return Comment{}, ErrCommentsDisabled
	case body == "":
		return Comment{}, ErrEmptyComment
	case utf8.RuneCountInString(body) > MaxCommentRunes:
		return Comment{}, ErrCommentTooLong
	case req.IsAnonymous && !post.AllowAnonymousReplies:
		// Refused rather than published with the name they meant to hide.
		return Comment{}, ErrAnonNotAllowed
	}
	var answered *commentRef
	var thread *int64
	if req.ParentID != nil {
		c, _, err := s.readable(ctx, *req.ParentID, author)
		if err != nil {
			return Comment{}, err
		}
		if c.post != id {
			return Comment{}, ErrCommentNotFound
		}
		answered, thread = &c, &c.thread
	}
	comment, err := s.repo.InsertComment(ctx, id, author, thread, body, req.IsAnonymous)
	if err != nil {
		return Comment{}, err
	}
	if s.activity != nil {
		go s.commentActivity(context.WithoutCancel(ctx), post, author, answered, comment, body, req.IsAnonymous)
	}
	all, err := s.repo.Comments(ctx, id, author, post.CommentsPrivate && !post.IsOwn)
	if err != nil {
		return Comment{}, err
	}
	for _, c := range all {
		if c.ID == comment {
			return c, nil
		}
	}
	return Comment{}, ErrCommentNotFound
}

// DeleteComment is for whoever wrote it, and for the author of the post, who has
// to live with what is under it. The replies go with it.
func (s *Service) DeleteComment(ctx context.Context, comment int64, user uuid.UUID) error {
	c, err := s.repo.CommentByID(ctx, comment)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrCommentNotFound
	}
	if err != nil {
		return err
	}
	if user != c.author && user != c.postAuthor {
		return ErrCommentNotFound
	}
	who, err := s.repo.CommentersUnder(ctx, comment)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteComment(ctx, comment); err != nil {
		return err
	}
	if s.activity != nil {
		go s.uncommentActivity(context.WithoutCancel(ctx), c, who)
	}
	return nil
}

// ReactComment makes emojis everything this person leaves on a comment.
func (s *Service) ReactComment(ctx context.Context, comment int64, user uuid.UUID, emojis []string) error {
	if _, _, err := s.readable(ctx, comment, user); err != nil {
		return err
	}
	emojis, err := platformreactions.NormalizeSet(emojis)
	if err != nil {
		return err
	}
	return s.repo.SetCommentReactions(ctx, comment, user, emojis)
}

// commentActivity tells whoever was answered, anyone the comment names, and the
// post's author, each of them once. Where comments are private it names nobody:
// they could not read it.
func (s *Service) commentActivity(ctx context.Context, post Post, author uuid.UUID, answered *commentRef, comment int64, body string, anon bool) {
	told := map[uuid.UUID]bool{author: true}
	var items []activityfeed.Item
	tell := func(user uuid.UUID, kind activityfeed.Kind, m *activityfeed.Member) {
		if told[user] {
			return
		}
		told[user] = true
		it := activityfeed.Item{
			UserID: user, Kind: kind, PostID: &post.ID, PostCommentID: &comment, Preview: body, Member: m,
		}
		if !anon {
			it.ActorID = &author
		}
		items = append(items, it)
	}
	if answered != nil {
		tell(answered.author, activityfeed.PostCommentReply, nil)
	}
	if names := activityfeed.Mentions(body); len(names) > 0 && !post.CommentsPrivate {
		targets, err := s.repo.MentionTargets(ctx, post.ID, names)
		if err != nil {
			log.Warn().Err(err).Msg("comment mentions not resolved")
		}
		for _, uid := range targets {
			tell(uid, activityfeed.PostCommentMention, nil)
		}
	}
	tell(post.AuthorID, activityfeed.PostComment, &activityfeed.Member{Key: commenterKey(post.ID, commenter{author, anon})})
	s.activity.Record(ctx, items...)
}

// commenterKey tells commenters apart in the author's entry. An anonymous one
// must not be countable as the person they are when they also comment by name.
func commenterKey(post uuid.UUID, c commenter) uuid.UUID {
	if c.anon {
		return activityfeed.StandIn(post, c.id)
	}
	return c.id
}

// reactionActivity tells a post's author what someone's reactions to it are now.
// It reads them back rather than being told: two taps in a row run at the same
// time, and whichever ends last must leave the entry as the post is.
func (s *Service) reactionActivity(ctx context.Context, post Post, user uuid.UUID) {
	lock := &s.telling[(int(post.ID[15])^int(user[15]))%len(s.telling)]
	lock.Lock()
	defer lock.Unlock()
	now, err := s.repo.ReactionsFor(ctx, []uuid.UUID{post.ID}, user)
	if err != nil {
		log.Warn().Err(err).Msg("post author not told of a reaction")
		return
	}
	mine := strings.Join(now[post.ID].mine, " ")
	s.activity.Record(ctx, activityfeed.Item{
		UserID: post.AuthorID, ActorID: &user, Kind: activityfeed.PostReaction, PostID: &post.ID,
		// Preview is for released apps, which have no words of their own for it.
		Detail: mine, Preview: mine,
		Member: &activityfeed.Member{Key: user, Once: true, Gone: mine == ""},
	})
}

// uncommentActivity takes deleted comments out of the author's entry: their words
// go, and so does whoever has none left.
func (s *Service) uncommentActivity(ctx context.Context, c commentRef, who []commenter) {
	for _, by := range who {
		id, body, err := s.repo.LastComment(ctx, c.post, by)
		if err != nil {
			log.Warn().Err(err).Msg("deleted comment still in the activity")
			continue
		}
		s.activity.Record(ctx, activityfeed.Item{
			UserID: c.postAuthor, Kind: activityfeed.PostComment, PostID: &c.post, PostCommentID: &id, Preview: body,
			Member: &activityfeed.Member{Key: commenterKey(c.post, by), Quiet: true, Gone: id == 0},
		})
	}
}
