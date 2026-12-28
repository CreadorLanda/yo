package stories

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/audience"
	platformreactions "github.com/CreadorLanda/zwosocial/server/internal/platform/reactions"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

var (
	// ErrOver is a story that was published, and whose time has passed.
	ErrOver         = errors.New("story_over")
	ErrNotFound     = errors.New("story_not_found")
	ErrNotAuthor    = errors.New("not_story_author")
	ErrInvalidKind  = errors.New("invalid_kind")
	ErrInvalidVis   = errors.New("invalid_visibility")
	ErrNeedMedia    = errors.New("media_required")
	ErrEmptyCaption = errors.New("empty_caption")
	ErrInvalidPoll  = errors.New("invalid_poll_options")
	// ErrInvalidMoment is an unknown moment audience.
	ErrInvalidMoment = errors.New("invalid_moment_visibility")
	// ErrAnonMoment refuses to keep an anonymous story on a profile, which
	// would name its author.
	ErrAnonMoment = errors.New("anonymous_story_cannot_be_moment")
	// ErrInvalidMusic is a track that is not the author's own audio upload,
	// starts before zero, or sits on a voice story, which has a sound of its own.
	ErrInvalidMusic = errors.New("invalid_music")
	// ErrInvalidAudience is an "only share with" list that is empty, given
	// without visibility custom, or a list over audience.MaxList.
	ErrInvalidAudience = errors.New("invalid_story_audience")
)

// requestedAudience checks the two lists against the visibility and drops
// the author and repeats. Someone on both lists is hidden: when the author
// has said both, the safer reading wins.
// MaxStorySeconds is the longest a single story plays (#535).
const MaxStorySeconds = 300

func requestedAudience(author uuid.UUID, vis Visibility, req CreateRequest) (Audience, error) {
	allow, hide, ok := audience.Lists(author, vis == VisCustom, req.OnlyShareWith, req.HideFrom)
	if !ok {
		return Audience{}, ErrInvalidAudience
	}
	return Audience{Allow: allow, Hide: hide}, nil
}

type Service struct {
	repo     *Repository
	chats    DirectChatOpener
	push     Notifier
	activity activityfeed.Recorder
	// telling keeps what is told about one person on one story in order.
	telling [32]sync.Mutex

	broadcaster Broadcaster
	locales     Locales
}

// DirectChatOpener finds or creates the one-to-one chat between two people.
//
// An interface rather than the messages service itself: modules here do not
// import each other, and this is the only thing stories needs from chats.
type DirectChatOpener interface {
	OpenDirectChat(ctx context.Context, a, b uuid.UUID) (uuid.UUID, error)
}

// NewService takes an optional chat opener. Nil means blind threads simply
// never graduate, which is the right degradation for a build that has not
// wired it: nothing breaks, the button just does not finish.
func NewService(repo *Repository, chats DirectChatOpener) *Service {
	return &Service{repo: repo, chats: chats}
}

func (s *Service) toStory(x row, me uuid.UUID) Story {
	media := ""
	if x.MediaURL != nil {
		media = *x.MediaURL
	}
	name, user, avatar := x.AuthorName, x.AuthorUser, x.AuthorAvatar
	authorID := x.AuthorID
	closeColor, closeName, closeEmoji := x.CloseColor, x.CloseName, x.CloseEmoji
	if x.IsAnonymous && x.AuthorID != me {
		name, user, avatar = "Anonymous", "", ""
		authorID = uuid.Nil
		// The list's look would name whose list it is.
		closeColor, closeName, closeEmoji = "", "", ""
	}
	return Story{
		ID:                    x.ID,
		AuthorID:              authorID,
		AuthorName:            name,
		AuthorUser:            user,
		AuthorAvatar:          avatar,
		Kind:                  Kind(x.Kind),
		Caption:               x.Caption,
		MediaURL:              media,
		Accent:                x.Accent,
		Visibility:            Visibility(x.Visibility),
		IsAnonymous:           x.IsAnonymous,
		MomentVisibility:      MomentVisibility(x.MomentVisibility),
		CloseColor:            closeColor,
		CloseName:             closeName,
		CloseEmoji:            closeEmoji,
		AllowComments:         x.AllowComments,
		AllowAnonymousReplies: x.AllowAnonymousReplies,
		CommentsPrivate:       x.CommentsPrivate,
		DurationSec:           x.DurationSec,
		ExpiresAt:             x.ExpiresAt,
		CreatedAt:             x.CreatedAt,
		Viewers:               x.Viewers,
		IsViewed:              x.IsViewed,
		IsOwn:                 x.AuthorID == me,
		Music:                 musicOf(x),
		CollabID:              x.CollabID,
		AllowMentionReshare:   x.AllowMentionReshare,
		ResharedFrom:          resharedFromOf(x),
	}
}

// resharedFromOf is where a reshare came from, with the original's id as
// stored; attachMentions drops the id when the reader may not watch it.
func resharedFromOf(x row) *ResharedFrom {
	if x.ResharedAuthorID == nil {
		return nil
	}
	return &ResharedFrom{
		StoryID:        x.ResharedFromStoryID,
		AuthorID:       *x.ResharedAuthorID,
		AuthorName:     x.ResharedName,
		AuthorUsername: x.ResharedUser,
		AuthorAvatar:   x.ResharedAvatar,
	}
}

func musicOf(x row) *Music {
	if x.MusicURL == nil || *x.MusicURL == "" {
		return nil
	}
	title := ""
	if x.MusicTitle != nil {
		title = *x.MusicTitle
	}
	return &Music{URL: *x.MusicURL, Title: title, StartMs: x.MusicStartMs}
}

// requestedMusic is the track a publish asked for, or nil for none.
func requestedMusic(kind Kind, req CreateRequest) (*Music, error) {
	url := strings.TrimSpace(req.MusicURL)
	if url == "" {
		return nil, nil
	}
	if kind == KindAudio || req.MusicStartMs < 0 {
		return nil, ErrInvalidMusic
	}
	title := []rune(strings.TrimSpace(req.MusicTitle))
	if len(title) > MusicTitleMax {
		title = title[:MusicTitleMax]
	}
	return &Music{URL: url, Title: string(title), StartMs: req.MusicStartMs}, nil
}

func (s *Service) Create(ctx context.Context, author uuid.UUID, req CreateRequest) (Story, error) {
	if req.ClientID != "" {
		if st, err := s.Sent(ctx, author, req.ClientID); !errors.Is(err, ErrNotFound) {
			return st, err
		}
	}
	kind := req.Kind
	switch kind {
	case KindImage, KindVideo, KindText, KindAudio, KindPoll, KindQuestion:
	default:
		return Story{}, ErrInvalidKind
	}
	vis := req.Visibility
	if vis == "" {
		vis = VisContacts
	}
	switch vis {
	case VisPublic, VisContacts, VisClose, VisCustom:
	default:
		return Story{}, ErrInvalidVis
	}
	// A story added to a collaborative one takes its audience and its end
	// from the collab.
	var collab *collabRef
	var collabEnds time.Time
	if req.CollabID != nil {
		c, err := s.collabForPost(ctx, *req.CollabID, author, req)
		if err != nil {
			return Story{}, err
		}
		vis, collabEnds = c.Visibility, c.ExpiresAt
		collab = &collabRef{ID: c.ID, Owner: c.OwnerID}
	}
	audience, err := requestedAudience(author, vis, req)
	if err != nil {
		return Story{}, err
	}
	caption := strings.TrimSpace(req.Caption)
	// Text-like kinds need a caption (poll/question store options in caption).
	if (kind == KindText || kind == KindPoll || kind == KindQuestion) && caption == "" {
		return Story{}, ErrEmptyCaption
	}
	if !validateStickers(caption) {
		return Story{}, ErrInvalidPoll
	}
	if kind == KindPoll && len(pollsOf(kind, caption)) == 0 {
		return Story{}, ErrInvalidPoll
	}
	if (kind == KindImage || kind == KindVideo || kind == KindAudio) && strings.TrimSpace(req.MediaURL) == "" {
		return Story{}, ErrNeedMedia
	}
	music, err := requestedMusic(kind, req)
	if err != nil {
		return Story{}, err
	}
	accent := req.Accent
	if accent == "" {
		accent = "#2D5BFF"
	}
	dur := req.DurationSec
	if dur <= 0 {
		dur = 5
	}
	// A story is at most five minutes; the app cuts longer videos into parts.
	if dur > MaxStorySeconds {
		dur = MaxStorySeconds
	}
	// 1h to 72h, defaulting to a day.
	//
	// Clamped rather than rejected: the bound is a product decision, not
	// something a caller can get wrong in a way worth failing a publish
	// over. A story the author waited to upload should not be lost to a
	// number being out of range.
	ttl := req.TTLHours
	if ttl <= 0 {
		ttl = StoryTTLDefaultHours
	}
	if ttl < StoryTTLMinHours {
		ttl = StoryTTLMinHours
	}
	if ttl > StoryTTLMaxHours {
		ttl = StoryTTLMaxHours
	}
	expires := time.Now().UTC().Add(time.Duration(ttl) * time.Hour)
	if collab != nil {
		expires = collabEnds
	}

	// Absent means "leave it on": a client that predates these fields must
	// not silently publish every story with comments disabled.
	allowComments := req.AllowComments == nil || *req.AllowComments
	allowAnon := req.AllowAnonymousReplies == nil || *req.AllowAnonymousReplies

	if err := validMoment(req.MomentVisibility); err != nil {
		return Story{}, err
	}
	if req.MomentVisibility != "" && req.IsAnonymous {
		return Story{}, ErrAnonMoment
	}

	// Checked last of all: these read the database.
	var reshare *reshareRef
	if req.ResharedFromStoryID != nil {
		if reshare, err = s.reshareSource(ctx, author, *req.ResharedFromStoryID, req); err != nil {
			return Story{}, err
		}
	}
	allowReshare := true
	if req.AllowMentionReshare != nil {
		allowReshare = *req.AllowMentionReshare
	} else if allowReshare, err = s.repo.MentionReshareDefault(ctx, author); err != nil {
		return Story{}, err
	}

	// The list's colour is picked the first time it is used, so its stories
	// have a ring from the start.
	if vis == VisClose && collab == nil {
		if err := s.repo.EnsureCloseList(ctx, author, randomCloseColor()); err != nil {
			return Story{}, err
		}
	}
	id, first, err := s.repo.Insert(ctx, author, kind, caption, strings.TrimSpace(req.MediaURL),
		accent, vis, req.IsAnonymous, dur, expires, allowComments, allowAnon, req.MomentVisibility, audience, music, collab,
		reshare, allowReshare, req.ClientID)
	if err != nil {
		return Story{}, err
	}
	if !first {
		return s.Sent(ctx, author, req.ClientID)
	}
	if req.CommentsPrivate != nil && *req.CommentsPrivate {
		if err := s.repo.SetCommentSettings(ctx, id, author, nil, req.CommentsPrivate); err != nil {
			return Story{}, fmt.Errorf("set comments private: %w", err)
		}
	}
	st, err := s.Get(ctx, id, author)
	if err != nil {
		return Story{}, err
	}
	// After the response is decided, off the request: a slow push must not
	// hold up publishing, nor fail it.
	go s.notifyMentions(context.WithoutCancel(ctx), st, caption)
	if collab != nil {
		s.collabContributed(ctx, collab.ID, author, id)
	}
	if reshare != nil {
		go s.notifyReshare(context.WithoutCancel(ctx), st, *reshare)
	}
	return st, nil
}

// Sent is what this author published under the name that a phone gave it, for a
// phone that never got the answer. ErrOver when it was, and is no longer up.
func (s *Service) Sent(ctx context.Context, author uuid.UUID, clientID string) (Story, error) {
	id, err := s.repo.Named(ctx, author, clientID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Story{}, ErrNotFound
	}
	if err != nil {
		return Story{}, fmt.Errorf("story by client id: %w", err)
	}
	st, err := s.Get(ctx, id, author)
	if errors.Is(err, ErrNotFound) {
		return Story{}, ErrOver
	}
	return st, err
}

// validMoment accepts the known audiences, and empty for "not a moment".
func validMoment(v MomentVisibility) error {
	switch v {
	case "", MomentPublic, MomentContacts, MomentPrivate:
		return nil
	}
	return ErrInvalidMoment
}

// Moments is one page of author's moments as viewer may see them, newest
// first. Someone who may see none gets an empty page, never an error: an
// error would tell them the author has moments they are not shown.
func (s *Service) Moments(ctx context.Context, viewer, author uuid.UUID, before time.Time, limit int) ([]Story, error) {
	if limit <= 0 {
		limit = MomentsDefaultPageSize
	}
	if limit > MomentsMaxPageSize {
		limit = MomentsMaxPageSize
	}
	rows, err := s.repo.Moments(ctx, viewer, author, before, limit)
	if err != nil {
		return nil, err
	}
	out := make([]Story, 0, len(rows))
	for _, x := range rows {
		out = append(out, s.toStory(x, viewer))
	}
	if err := s.attach(ctx, out, viewer); err != nil {
		return nil, err
	}
	return out, nil
}

// SetMoment keeps the author's story on their profile, changes who sees it
// there, or takes it off with an empty visibility. Returns the story as it
// now reads.
func (s *Service) SetMoment(ctx context.Context, id, author uuid.UUID, vis MomentVisibility) (Story, error) {
	if err := validMoment(vis); err != nil {
		return Story{}, err
	}
	if err := s.repo.SetMoment(ctx, id, author, vis); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			// Someone else's story, an anonymous one or none at all: the
			// same answer for each, so it confirms nothing.
			return Story{}, ErrNotFound
		}
		return Story{}, err
	}
	if vis == "" {
		// Off the profile and possibly expired: the author may no longer be
		// able to read it back, and the client only needs to drop it.
		return Story{ID: id, IsOwn: true}, nil
	}
	return s.Get(ctx, id, author)
}

func (s *Service) Get(ctx context.Context, id, viewer uuid.UUID) (Story, error) {
	x, err := s.repo.Get(ctx, id, viewer)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Story{}, ErrNotFound
		}
		return Story{}, err
	}
	list := []Story{s.toStory(x, viewer)}
	if err := s.attach(ctx, list, viewer); err != nil {
		return Story{}, err
	}
	return list[0], nil
}

// attach fills in what is read alongside a story: its reactions and, for a
// poll, its results.
func (s *Service) attach(ctx context.Context, list []Story, viewer uuid.UUID) error {
	if err := s.attachReactions(ctx, list, viewer); err != nil {
		return err
	}
	if err := s.attachCollabs(ctx, list, viewer); err != nil {
		return err
	}
	if err := s.attachMentions(ctx, list, viewer); err != nil {
		return err
	}
	return s.attachPolls(ctx, list, viewer)
}

// attachReactions fills in each story's reaction counts and the reader's own
// picks, in place.
//
// One pair of queries for the whole slice rather than a pair per story: the
// feed returns up to a hundred.
func (s *Service) attachReactions(ctx context.Context, list []Story, viewer uuid.UUID) error {
	if len(list) == 0 {
		return nil
	}
	ids := make([]uuid.UUID, 0, len(list))
	for _, st := range list {
		ids = append(ids, st.ID)
	}
	counts, err := s.repo.ReactionsFor(ctx, ids)
	if err != nil {
		return err
	}
	mine, err := s.repo.MyReactionsFor(ctx, ids, viewer)
	if err != nil {
		return err
	}
	for i := range list {
		// Empty rather than absent: a client reading `reactions.length`
		// should not have to check for null first.
		list[i].Reactions = []Reaction{}
		if got := counts[list[i].ID]; got != nil {
			list[i].Reactions = got
		}
		list[i].MyReactions = []string{}
		if got := mine[list[i].ID]; got != nil {
			list[i].MyReactions = got
		}
	}
	return nil
}

func (s *Service) Feed(ctx context.Context, viewer uuid.UUID) ([]Story, error) {
	rows, err := s.repo.Feed(ctx, viewer)
	if err != nil {
		return nil, err
	}
	out := make([]Story, 0, len(rows))
	for _, x := range rows {
		out = append(out, s.toStory(x, viewer))
	}
	if err := s.attach(ctx, out, viewer); err != nil {
		return nil, err
	}
	return out, nil
}

func (s *Service) View(ctx context.Context, id, viewer uuid.UUID) (Story, error) {
	st, err := s.Get(ctx, id, viewer)
	if err != nil {
		return Story{}, err
	}
	if !st.IsOwn {
		_ = s.repo.MarkViewed(ctx, id, viewer)
		st, _ = s.Get(ctx, id, viewer)
	}
	return st, nil
}

func (s *Service) Delete(ctx context.Context, id, author uuid.UUID) error {
	err := s.repo.Delete(ctx, id, author)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

// React replaces the caller's reactions on a story and returns the story as
// it now reads, counts included.
//
// Replacing rather than adding is what the client's reaction bar shows: the
// caller's own picks are filled in, so it already holds the whole set. An
// empty `reactions` array takes them all back.
//
// Returning the story saves the client a second call for the new counts, and
// keeps the numbers it draws the server's numbers rather than its own guess
// at what its tap did.
func (s *Service) React(ctx context.Context, id, user uuid.UUID, req ReactRequest) (Story, error) {
	story, err := s.Get(ctx, id, user)
	if err != nil {
		return Story{}, err
	}
	emojis, err := requestedReactions(req)
	if err != nil {
		return Story{}, err
	}
	if err := s.repo.SetReactions(ctx, id, user, emojis); err != nil {
		return Story{}, err
	}
	// Off the request, like a comment's.
	if !story.IsOwn && s.activity != nil {
		go s.reactionActivity(context.WithoutCancel(ctx), id, user)
	}
	return s.Get(ctx, id, user)
}

// ReactionCatalogue is the emoji this server accepts as reactions.
//
// Served so the set has one definition. A client carrying its own copy drifts
// from it, and the drift shows up as a reaction the app offers and the server
// then refuses.
func (s *Service) ReactionCatalogue() ReactionCatalogue {
	return ReactionCatalogue{
		Standard: append([]string(nil), StandardReactions...),
		Extended: append([]string(nil), ExtendedReactions...),
		All:      platformreactions.Catalogue(),
	}
}

// Viewers returns who has seen a story. Author only.
//
// Anyone else asking would learn the audience of a story they merely
// received, which is a different thing from being allowed to watch it.
func (s *Service) Viewers(ctx context.Context, id, user uuid.UUID) ([]Viewer, error) {
	story, err := s.Get(ctx, id, user)
	if err != nil {
		return nil, err
	}
	if !story.IsOwn {
		return nil, ErrNotAuthor
	}
	viewers, err := s.repo.Viewers(ctx, id)
	if err != nil {
		return nil, err
	}
	// PollVote, for clients from before several stickers, is the vote on the
	// story's first poll.
	if polls := pollsOf(story.Kind, story.Caption); len(polls) > 0 {
		for i := range viewers {
			for _, pv := range viewers[i].PollVotes {
				if pv.Sticker == polls[0].Index {
					option := pv.Option
					viewers[i].PollVote = &option
				}
			}
		}
	}
	return viewers, nil
}

// SetCommentSettings lets a story's author block or reopen its comments and
// make them private, after publishing. Anyone else gets "not found".
func (s *Service) SetCommentSettings(ctx context.Context, id, author uuid.UUID, req CommentSettingsRequest) (Story, error) {
	if req.AllowComments == nil && req.CommentsPrivate == nil {
		return Story{}, ErrNoCommentChange
	}
	if err := s.repo.SetCommentSettings(ctx, id, author, req.AllowComments, req.CommentsPrivate); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Story{}, ErrNotFound
		}
		return Story{}, err
	}
	return s.Get(ctx, id, author)
}
