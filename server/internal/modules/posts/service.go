package posts

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/audience"
)

var (
	ErrNotFound        = errors.New("post_not_found")
	ErrInvalidKind     = errors.New("invalid_kind")
	ErrInvalidVis      = errors.New("invalid_visibility")
	ErrNeedMedia       = errors.New("media_required")
	ErrTooManyMedia    = errors.New("too_many_media")
	ErrDuplicateMedia  = errors.New("duplicate_media")
	ErrMediaNotOwned   = errors.New("media_not_owned")
	ErrUnsupportedType = errors.New("unsupported_media_type")
	ErrReelNeedsVideo  = errors.New("reel_needs_one_video")
	ErrCaptionTooLong  = errors.New("caption_too_long")
	// ErrInvalidAudience is an "only share with" list that is empty or came
	// without visibility custom, a list over audience.MaxList, or someone on one
	// who has no account.
	ErrInvalidAudience = errors.New("invalid_post_audience")
	// ErrNoChange is a request to change what people may do that changes nothing.
	ErrNoChange = errors.New("no_policy_change")
)

// store is what the service needs from the database. An interface so the
// publishing rules can be tested without one.
type store interface {
	OwnedMedia(ctx context.Context, owner uuid.UUID, ids []uuid.UUID) (map[uuid.UUID]string, error)
	Insert(ctx context.Context, author uuid.UUID, p newPost) (uuid.UUID, error)
	Named(ctx context.Context, author uuid.UUID, clientID string) (uuid.UUID, error)
	Get(ctx context.Context, id, viewer uuid.UUID) (row, error)
	ListByAuthor(ctx context.Context, viewer uuid.UUID, q ListQuery) ([]row, error)
	Feed(ctx context.Context, viewer uuid.UUID, q ListQuery) ([]row, error)
	MediaFor(ctx context.Context, postIDs []uuid.UUID) (map[uuid.UUID][]Media, error)
	SetPolicy(ctx context.Context, id, author uuid.UUID, req PolicyRequest) error
	Delete(ctx context.Context, id, author uuid.UUID) error
	social
}

type Service struct {
	repo     store
	activity activityfeed.Recorder
	// telling keeps what is told about one person on one post in order.
	telling [32]sync.Mutex
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) Create(ctx context.Context, author uuid.UUID, req CreateRequest) (Post, error) {
	if req.ClientID != "" {
		if post, err := s.Sent(ctx, author, req.ClientID); !errors.Is(err, ErrNotFound) {
			return post, err
		}
	}
	switch req.Kind {
	case KindPost, KindReel:
	default:
		return Post{}, ErrInvalidKind
	}
	vis := req.Visibility
	if vis == "" {
		vis = VisContacts
	}
	switch vis {
	case VisPublic, VisContacts, VisClose, VisCustom:
	default:
		return Post{}, ErrInvalidVis
	}
	allow, hide, ok := audience.Lists(author, vis == VisCustom, req.OnlyShareWith, req.HideFrom)
	if !ok {
		return Post{}, ErrInvalidAudience
	}
	caption := strings.TrimSpace(req.Caption)
	// Rejected rather than cut: a caption silently losing its end is worse
	// than being told it is too long, and the client shows the limit.
	if utf8.RuneCountInString(caption) > MaxCaptionRunes {
		return Post{}, ErrCaptionTooLong
	}

	ids := req.MediaIDs
	if len(ids) == 0 {
		return Post{}, ErrNeedMedia
	}
	if len(ids) > MaxMedia {
		return Post{}, ErrTooManyMedia
	}
	if req.Kind == KindReel && len(ids) != 1 {
		return Post{}, ErrReelNeedsVideo
	}
	seen := make(map[uuid.UUID]struct{}, len(ids))
	for _, id := range ids {
		if _, dup := seen[id]; dup {
			return Post{}, ErrDuplicateMedia
		}
		seen[id] = struct{}{}
	}

	// Ownership is read from the database, never taken from the request:
	// publishing someone else's media id would hand its bytes to this
	// author's whole audience.
	owned, err := s.repo.OwnedMedia(ctx, author, ids)
	if err != nil {
		return Post{}, err
	}
	for _, id := range ids {
		kind, ok := owned[id]
		if !ok {
			return Post{}, ErrMediaNotOwned
		}
		switch {
		case req.Kind == KindReel && kind != "video":
			return Post{}, ErrReelNeedsVideo
		case kind != "image" && kind != "video":
			return Post{}, ErrUnsupportedType
		}
	}

	hours := req.StoriesHours
	if hours == 0 {
		hours = StoriesDefaultHours
	}
	hours = min(max(hours, StoriesMinHours), StoriesMaxHours)

	id, err := s.repo.Insert(ctx, author, newPost{
		Kind: req.Kind, Caption: caption, Visibility: vis, Media: ids, Allow: allow, Hide: hide,
		Policy:       req.PolicyRequest.over(Policy{AllowComments: true, AllowReactions: true}),
		StoriesHours: hours, ClientID: req.ClientID,
	})
	if err != nil {
		return Post{}, err
	}
	return s.Get(ctx, id, author)
}

// Sent is what this author published under the name that a phone gave it, for a
// phone that never got the answer.
func (s *Service) Sent(ctx context.Context, author uuid.UUID, clientID string) (Post, error) {
	id, err := s.repo.Named(ctx, author, clientID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Post{}, ErrNotFound
	}
	if err != nil {
		return Post{}, fmt.Errorf("post by client id: %w", err)
	}
	return s.Get(ctx, id, author)
}

func (s *Service) Get(ctx context.Context, id, viewer uuid.UUID) (Post, error) {
	x, err := s.repo.Get(ctx, id, viewer)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Post{}, ErrNotFound
		}
		return Post{}, err
	}
	list, err := s.fill(ctx, []row{x}, viewer)
	if err != nil {
		return Post{}, err
	}
	return list[0], nil
}

// ListByAuthor is one page of a profile grid. Posts the viewer may not see
// are simply absent, so a stranger and a contact get different lengths and
// neither learns what the other has.
func (s *Service) ListByAuthor(ctx context.Context, viewer uuid.UUID, q ListQuery) ([]Post, error) {
	return s.page(ctx, viewer, q, s.repo.ListByAuthor)
}

// Feed is one page of the posts of the viewer and of the people they know that
// are still among the stories, for the Stories tab.
func (s *Service) Feed(ctx context.Context, viewer uuid.UUID, q ListQuery) ([]Post, error) {
	return s.page(ctx, viewer, q, s.repo.Feed)
}

func (s *Service) page(ctx context.Context, viewer uuid.UUID, q ListQuery, from func(context.Context, uuid.UUID, ListQuery) ([]row, error)) ([]Post, error) {
	switch q.Kind {
	case "", KindPost, KindReel:
	default:
		return nil, ErrInvalidKind
	}
	if q.Limit <= 0 {
		q.Limit = DefaultPageSize
	}
	if q.Limit > MaxPageSize {
		q.Limit = MaxPageSize
	}
	rows, err := from(ctx, viewer, q)
	if err != nil {
		return nil, err
	}
	return s.fill(ctx, rows, viewer)
}

// SetPolicy lets the author open or close the comments and the reactions of a
// post that is already out. Anyone else gets "not found".
func (s *Service) SetPolicy(ctx context.Context, id, author uuid.UUID, req PolicyRequest) (Post, error) {
	if req.empty() {
		return Post{}, ErrNoChange
	}
	if err := s.repo.SetPolicy(ctx, id, author, req); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Post{}, ErrNotFound
		}
		return Post{}, err
	}
	return s.Get(ctx, id, author)
}

func (s *Service) Delete(ctx context.Context, id, author uuid.UUID) error {
	err := s.repo.Delete(ctx, id, author)
	if errors.Is(err, pgx.ErrNoRows) {
		// Someone else's post reads as missing, not forbidden: "you may not
		// delete this" confirms it exists.
		return ErrNotFound
	}
	return err
}

// fill adds what is kept elsewhere to a page of posts: the slides, and what
// people left on them. One query for the page each, rather than one per post.
func (s *Service) fill(ctx context.Context, rows []row, viewer uuid.UUID) ([]Post, error) {
	ids := make([]uuid.UUID, 0, len(rows))
	for _, x := range rows {
		ids = append(ids, x.ID)
	}
	media, err := s.repo.MediaFor(ctx, ids)
	if err != nil {
		return nil, err
	}
	left, err := s.repo.ReactionsFor(ctx, ids, viewer)
	if err != nil {
		return nil, err
	}
	comments, err := s.repo.CommentCounts(ctx, ids, viewer)
	if err != nil {
		return nil, err
	}
	out := make([]Post, 0, len(rows))
	for _, x := range rows {
		p := Post{
			ID:           x.ID,
			AuthorID:     x.AuthorID,
			AuthorName:   x.AuthorName,
			AuthorUser:   x.AuthorUser,
			AuthorAvatar: x.AuthorAvatar,
			Kind:         Kind(x.Kind),
			Caption:      x.Caption,
			Visibility:   Visibility(x.Visibility),
			Media:        media[x.ID],
			IsOwn:        x.AuthorID == viewer,
			CreatedAt:    x.CreatedAt,
			StoriesUntil: x.StoriesUntil,
			Policy:       x.Policy,
			OnlyCount:    x.OnlyCount,
			HideCount:    x.HideCount,
			CommentCount: comments[x.ID],
		}
		// Off, they are nobody's to see, and are back as they were once on.
		if x.Policy.AllowReactions {
			p.Reactions, p.MyReactions = left[x.ID].all, left[x.ID].mine
		}
		// Empty rather than absent: a client reading `media.length` should not
		// have to check for null first.
		p.Media, p.Reactions, p.MyReactions = some(p.Media), some(p.Reactions), some(p.MyReactions)
		out = append(out, p)
	}
	return out, nil
}

// some is list, and never null once in JSON.
func some[T any](list []T) []T {
	if list == nil {
		return []T{}
	}
	return list
}
