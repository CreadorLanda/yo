package stories

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// ErrReshareNotAllowed refuses a reshare (#655) of a story that does not
// mention the person resharing it, whose author switched resharing off, that
// is anonymous, is itself a reshare, has no picture or video, or has ended.
// It is also what a reshare that asks to be anonymous, a moment or part of a
// collaborative story gets.
var ErrReshareNotAllowed = errors.New("reshare_not_allowed")

// Where a story names the reader. A mention sticker (or the older single
// mention field) is the author pointing at them; a typed @handle is in the
// caption; a comment is someone else naming them under the story.
const (
	MentionSticker = "sticker"
	MentionCaption = "caption"
	MentionComment = "comment"
)

// ResharedFrom is where a reshare came from. StoryID is set only while the
// original exists and the reader may still watch it; the author stays.
type ResharedFrom struct {
	StoryID        *uuid.UUID `json:"story_id,omitempty"`
	AuthorID       uuid.UUID  `json:"author_id"`
	AuthorName     string     `json:"author_name,omitempty"`
	AuthorUsername string     `json:"author_username,omitempty"`
	AuthorAvatar   string     `json:"author_avatar,omitempty"`
}

// mentionKindOf is where caption names username (lowercase, no @), or ""
// when it does not. A sticker wins over the text: it is the deliberate one.
func mentionKindOf(kind Kind, caption, username string) string {
	username = strings.ToLower(strings.TrimPrefix(strings.TrimSpace(username), "@"))
	if username == "" {
		return ""
	}
	same := func(name string) bool {
		return strings.ToLower(strings.TrimRight(strings.TrimPrefix(strings.TrimSpace(name), "@"), ".")) == username
	}
	inText := func(text string) bool {
		for _, m := range mentionPattern.FindAllStringSubmatch(text, -1) {
			if same(m[1]) {
				return true
			}
		}
		return false
	}
	raw := strings.TrimSpace(caption)
	if !strings.HasPrefix(raw, "{") {
		if inText(raw) {
			return MentionCaption
		}
		return ""
	}
	var fields struct {
		Text     string `json:"text"`
		Question string `json:"q"`
		Mention  string `json:"mention"`
	}
	if json.Unmarshal([]byte(raw), &fields) != nil {
		if inText(raw) {
			return MentionCaption
		}
		return ""
	}
	if fields.Mention != "" && same(fields.Mention) {
		return MentionSticker
	}
	captioned := inText(fields.Text) || inText(fields.Question)
	for _, st := range stickersOf(kind, raw) {
		if st.Type == StickerMention && same(st.Username) {
			return MentionSticker
		}
		captioned = captioned || inText(st.Question)
	}
	if captioned {
		return MentionCaption
	}
	return ""
}

// reshareable is whether st may be added by someone it mentions to their
// own status at time now.
func reshareable(st Story, now time.Time) bool {
	return st.AllowMentionReshare && !st.IsAnonymous && st.ResharedFrom == nil &&
		(st.Kind == KindImage || st.Kind == KindVideo) && st.ExpiresAt.After(now)
}

// reshareSource checks that author may reshare story id and returns where
// the reshare comes from. A story author cannot see is not found.
func (s *Service) reshareSource(ctx context.Context, author uuid.UUID, id uuid.UUID, req CreateRequest) (*reshareRef, error) {
	if req.CollabID != nil || req.IsAnonymous || req.MomentVisibility != "" {
		return nil, ErrReshareNotAllowed
	}
	x, err := s.repo.Get(ctx, id, author)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if x.AuthorID == author || !reshareable(s.toStory(x, author), time.Now()) {
		return nil, ErrReshareNotAllowed
	}
	name, err := s.repo.Username(ctx, author)
	if err != nil {
		return nil, err
	}
	switch mentionKindOf(Kind(x.Kind), x.Caption, name) {
	case MentionSticker, MentionCaption:
	default:
		return nil, ErrReshareNotAllowed
	}
	return &reshareRef{StoryID: x.ID, AuthorID: x.AuthorID}, nil
}

// attachMentions marks the stories that name viewer, and where, and which
// of them viewer may add to their own status. It also clears the link to an
// original story that is gone or that viewer may no longer watch.
func (s *Service) attachMentions(ctx context.Context, list []Story, viewer uuid.UUID) error {
	if len(list) == 0 {
		return nil
	}
	var origins []uuid.UUID
	var others []uuid.UUID
	for _, st := range list {
		if st.ResharedFrom != nil && st.ResharedFrom.StoryID != nil {
			origins = append(origins, *st.ResharedFrom.StoryID)
		}
		if !st.IsOwn {
			others = append(others, st.ID)
		}
	}
	if len(origins) > 0 {
		visible, err := s.repo.VisibleStories(ctx, origins, viewer)
		if err != nil {
			return err
		}
		for i := range list {
			if rf := list[i].ResharedFrom; rf != nil && rf.StoryID != nil && !visible[*rf.StoryID] {
				rf.StoryID = nil
			}
		}
	}
	if len(others) == 0 {
		return nil
	}
	name, err := s.repo.Username(ctx, viewer)
	if err != nil || name == "" {
		return err
	}
	var unnamed []uuid.UUID
	now := time.Now()
	for i := range list {
		st := &list[i]
		if st.IsOwn {
			continue
		}
		st.MentionKind = mentionKindOf(st.Kind, st.Caption, name)
		if st.MentionKind == "" {
			unnamed = append(unnamed, st.ID)
			continue
		}
		st.MentionsMe = true
		st.CanReshare = reshareable(*st, now)
	}
	if len(unnamed) == 0 {
		return nil
	}
	inComments, err := s.repo.MentionedInComments(ctx, unnamed, name)
	if err != nil {
		return err
	}
	for i := range list {
		if inComments[list[i].ID] {
			list[i].MentionsMe, list[i].MentionKind = true, MentionComment
		}
	}
	return nil
}

// notifyReshare tells the original's author that someone they mentioned
// added the story to their own.
func (s *Service) notifyReshare(ctx context.Context, st Story, from reshareRef) {
	if s.activity != nil {
		actor, id := st.AuthorID, st.ID
		s.activity.Record(ctx, activityfeed.Item{
			UserID: from.AuthorID, ActorID: &actor, Kind: activityfeed.StoryReshared, StoryID: &id,
		})
		return
	}
	if s.push == nil {
		return
	}
	title := st.AuthorName
	if title == "" {
		title = "@" + st.AuthorUser
	}
	if err := s.push.NotifyUser(ctx, from.AuthorID, "stories", title, "Added your story to their status", map[string]string{
		"type":     "story.reshared",
		"story_id": st.ID.String(),
	}); err != nil {
		log.Warn().Err(err).Str("story", st.ID.String()).Msg("reshare push not sent")
	}
}

// Username is the account's handle, lowercased; "" when it has none.
func (r *Repository) Username(ctx context.Context, id uuid.UUID) (string, error) {
	var name *string
	err := r.db.QueryRow(ctx, `SELECT username FROM users WHERE id = $1`, id).Scan(&name)
	if errors.Is(err, pgx.ErrNoRows) || name == nil {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("story reader username: %w", err)
	}
	return strings.ToLower(*name), nil
}

// MentionReshareDefault is the author's "let the people I mention reshare"
// setting, for a publish that does not say.
func (r *Repository) MentionReshareDefault(ctx context.Context, id uuid.UUID) (bool, error) {
	var on bool
	err := r.db.QueryRow(ctx, `SELECT story_mention_reshare FROM users WHERE id = $1`, id).Scan(&on)
	if err != nil {
		return true, fmt.Errorf("story mention reshare default: %w", err)
	}
	return on, nil
}

// VisibleStories is which of ids viewer may watch now: live in its
// audience, or a moment in the moment's.
func (r *Repository) VisibleStories(ctx context.Context, ids []uuid.UUID, viewer uuid.UUID) (map[uuid.UUID]bool, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id FROM stories s
		WHERE s.id = ANY($1::uuid[])
		  AND (
		    (s.expires_at > NOW() AND `+storyAudience("$2")+`)
		    OR `+momentAudience("$2")+`
		  )
	`, uuidStrings(ids), viewer)
	if err != nil {
		return nil, fmt.Errorf("visible stories: %w", err)
	}
	defer rows.Close()
	out := map[uuid.UUID]bool{}
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out[id] = true
	}
	return out, rows.Err()
}

// MentionedInComments is which of ids have a comment naming username. The
// query narrows by text; the mention rule itself is checked here, so an
// email address or a longer handle that starts the same does not count.
func (r *Repository) MentionedInComments(ctx context.Context, ids []uuid.UUID, username string) (map[uuid.UUID]bool, error) {
	rows, err := r.db.Query(ctx, `
		SELECT c.story_id, c.body FROM story_comments c
		WHERE c.story_id = ANY($1::uuid[])
		  AND strpos(lower(c.body), '@' || $2) > 0
		LIMIT 500
	`, uuidStrings(ids), username)
	if err != nil {
		return nil, fmt.Errorf("story comment mentions: %w", err)
	}
	defer rows.Close()
	out := map[uuid.UUID]bool{}
	for rows.Next() {
		var id uuid.UUID
		var body string
		if err := rows.Scan(&id, &body); err != nil {
			return nil, err
		}
		for _, name := range activityfeed.Mentions(body) {
			if name == username {
				out[id] = true
			}
		}
	}
	return out, rows.Err()
}
