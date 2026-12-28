package channels

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
	platformreactions "github.com/CreadorLanda/zwosocial/server/internal/platform/reactions"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

var (
	ErrNotFound          = errors.New("channel_not_found")
	ErrHandleTaken       = errors.New("handle_taken")
	ErrInvalidHandle     = errors.New("invalid_handle")
	ErrInvalidName       = errors.New("invalid_name")
	ErrInvalidVisibility = errors.New("invalid_visibility")
	ErrInvalidPostPolicy = errors.New("invalid_post_policy")
	ErrInvalidJoinMode   = errors.New("invalid_join_mode")
	ErrForbidden         = errors.New("forbidden")
	ErrJoinApproval      = errors.New("join_requires_approval")
	ErrInviteOnly        = errors.New("channel_invite_only")
	ErrCannotPost        = errors.New("cannot_post")
	ErrCommentsOff       = errors.New("comments_disabled")
	ErrReactionsOff      = errors.New("reactions_disabled")
	ErrInvalidGame       = errors.New("invalid_game_payload")
	ErrInvalidParent     = errors.New("invalid_parent_comment")
	ErrNotFollowing      = errors.New("not_following")
	ErrImmutableGame     = errors.New("game_post_immutable")
	ErrInvalidEmoji      = platformreactions.ErrInvalidEmoji
	ErrTooManyReactions  = platformreactions.ErrTooMany
)

var handleRe = regexp.MustCompile(`^[a-z0-9_]{2,24}$`)

type Service struct {
	repo        *Repository
	broadcaster Broadcaster
	activity    activityfeed.Recorder
}

func NewService(repo *Repository) *Service { return &Service{repo: repo} }

// Broadcaster is deliberately small so channels does not depend on the
// websocket implementation. The server wires its realtime hub here.
type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
}

func (s *Service) WithBroadcaster(b Broadcaster) *Service {
	s.broadcaster = b
	return s
}

func (s *Service) toChannel(c channelRow) Channel {
	avatar, cover := "", ""
	if c.AvatarURL != nil {
		avatar = *c.AvatarURL
	}
	if c.CoverURL != nil {
		cover = *c.CoverURL
	}
	role := MemberRole(c.Role)
	if role == "" {
		role = RoleNone
	}
	return Channel{
		ID:                c.ID,
		OwnerID:           c.OwnerID,
		Name:              c.Name,
		Handle:            c.Handle,
		Description:       c.Description,
		Category:          c.Category,
		AvatarURL:         avatar,
		CoverURL:          cover,
		Visibility:        Visibility(c.Visibility),
		WhoCanPost:        PostPermission(c.WhoCanPost),
		CommentsEnabled:   c.CommentsEnabled,
		AllowAnonComments: c.AllowAnonComments,
		ReactionsEnabled:  c.ReactionsEnabled,
		JoinMode:          JoinMode(c.JoinMode),
		Verified:          c.Verified,
		Verification:      c.Verification,
		Members:           c.Members,
		Following:         c.Following,
		Role:              role,
		Notifications:     c.Notify,
		CreatedAt:         c.CreatedAt,
	}
}

func normalizeHandle(raw string) string {
	h := strings.ToLower(strings.TrimSpace(raw))
	h = strings.TrimPrefix(h, "@")
	h = strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '_' {
			return r
		}
		return -1
	}, h)
	if len(h) > 24 {
		h = h[:24]
	}
	return h
}

func (s *Service) Create(ctx context.Context, owner uuid.UUID, req CreateChannelRequest) (Channel, error) {
	name := strings.TrimSpace(req.Name)
	if len(name) < 2 || len(name) > 60 {
		return Channel{}, ErrInvalidName
	}
	handle := normalizeHandle(req.Handle)
	if !handleRe.MatchString(handle) {
		return Channel{}, ErrInvalidHandle
	}
	taken, err := s.repo.HandleTaken(ctx, handle, nil)
	if err != nil {
		return Channel{}, err
	}
	if taken {
		return Channel{}, ErrHandleTaken
	}
	vis := req.Visibility
	if vis == "" {
		vis = VisPublic
	}
	if vis != VisPublic && vis != VisPrivate {
		return Channel{}, ErrInvalidVisibility
	}
	who := req.WhoCanPost
	if who == "" {
		who = PostAdmins
	}
	if who != PostAdmins && who != PostPublishers && who != PostEveryone {
		return Channel{}, ErrInvalidPostPolicy
	}
	join := req.JoinMode
	if join == "" {
		join = JoinOpen
	}
	if join != JoinOpen && join != JoinRequest && join != JoinInvite {
		return Channel{}, ErrInvalidJoinMode
	}
	cat := req.Category
	if cat == "" {
		cat = "other"
	}
	comments, anon, reacts := true, true, true
	if req.CommentsEnabled != nil {
		comments = *req.CommentsEnabled
	}
	if req.AllowAnonComments != nil {
		anon = *req.AllowAnonComments
	}
	if req.ReactionsEnabled != nil {
		reacts = *req.ReactionsEnabled
	}
	id, err := s.repo.Create(ctx, owner, name, handle, strings.TrimSpace(req.Description), cat,
		req.AvatarURL, req.CoverURL, vis, who, join, comments, anon, reacts)
	if err != nil {
		return Channel{}, err
	}
	return s.Get(ctx, id, owner)
}

func (s *Service) List(ctx context.Context, viewer uuid.UUID, category string) ([]Channel, error) {
	rows, err := s.repo.List(ctx, viewer, category)
	if err != nil {
		return nil, err
	}
	out := make([]Channel, 0, len(rows))
	for _, r := range rows {
		out = append(out, s.toChannel(r))
	}
	return out, nil
}

func (s *Service) Get(ctx context.Context, id, viewer uuid.UUID) (Channel, error) {
	row, err := s.repo.Get(ctx, id, viewer)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Channel{}, ErrNotFound
		}
		return Channel{}, err
	}
	ch := s.toChannel(row)
	if ch.Visibility == VisPrivate && !ch.Following && ch.OwnerID != viewer {
		return Channel{}, ErrNotFound
	}
	posts, err := s.repo.ListPosts(ctx, id, viewer, 30)
	if err != nil {
		return Channel{}, err
	}
	ch.Posts = posts
	return ch, nil
}

// PreviewDescriptionMax is how much of a channel's description a link preview
// carries: enough to say what it is, not the page.
const PreviewDescriptionMax = 280

// Preview is what a shared link to a channel shows (#349): the channel without
// its posts. The same visibility rule as Get, so a private channel is not
// found by someone outside it, and nothing here is more than Get would give
// the same person.
func (s *Service) Preview(ctx context.Context, id, viewer uuid.UUID) (Channel, error) {
	row, err := s.repo.Get(ctx, id, viewer)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Channel{}, ErrNotFound
		}
		return Channel{}, err
	}
	ch := s.toChannel(row)
	if ch.Visibility == VisPrivate && !ch.Following && ch.OwnerID != viewer {
		return Channel{}, ErrNotFound
	}
	if r := []rune(ch.Description); len(r) > PreviewDescriptionMax {
		ch.Description = string(r[:PreviewDescriptionMax]) + "…"
	}
	ch.Posts = nil
	return ch, nil
}

func (s *Service) canManage(ch Channel, user uuid.UUID) bool {
	return ch.OwnerID == user || ch.Role == RoleOwner || ch.Role == RoleAdmin
}

func (s *Service) canPost(ch Channel, user uuid.UUID) bool {
	if ch.OwnerID == user || ch.Role == RoleOwner || ch.Role == RoleAdmin {
		return true
	}
	switch ch.WhoCanPost {
	case PostEveryone:
		return ch.Following
	case PostPublishers:
		return ch.Role == RolePublisher
	default:
		return false
	}
}

func (s *Service) Patch(ctx context.Context, id, user uuid.UUID, req PatchChannelRequest) (Channel, error) {
	ch, err := s.Get(ctx, id, user)
	if err != nil {
		return Channel{}, err
	}
	if !s.canManage(ch, user) {
		return Channel{}, ErrForbidden
	}
	if req.Visibility != nil && *req.Visibility != VisPublic && *req.Visibility != VisPrivate {
		return Channel{}, ErrInvalidVisibility
	}
	if req.WhoCanPost != nil && *req.WhoCanPost != PostAdmins && *req.WhoCanPost != PostPublishers && *req.WhoCanPost != PostEveryone {
		return Channel{}, ErrInvalidPostPolicy
	}
	if req.JoinMode != nil && *req.JoinMode != JoinOpen && *req.JoinMode != JoinRequest && *req.JoinMode != JoinInvite {
		return Channel{}, ErrInvalidJoinMode
	}
	var handle *string
	if req.Handle != nil {
		h := normalizeHandle(*req.Handle)
		if !handleRe.MatchString(h) {
			return Channel{}, ErrInvalidHandle
		}
		taken, err := s.repo.HandleTaken(ctx, h, &id)
		if err != nil {
			return Channel{}, err
		}
		if taken {
			return Channel{}, ErrHandleTaken
		}
		handle = &h
	}
	var name *string
	if req.Name != nil {
		n := strings.TrimSpace(*req.Name)
		if len(n) < 2 {
			return Channel{}, ErrInvalidName
		}
		name = &n
	}
	if err := s.repo.Patch(ctx, id, user, name, handle, req.Description, req.Category,
		req.AvatarURL, req.CoverURL, req.Visibility, req.WhoCanPost, req.JoinMode,
		req.CommentsEnabled, req.AllowAnonComments, req.ReactionsEnabled); err != nil {
		return Channel{}, err
	}
	return s.Get(ctx, id, user)
}

func (s *Service) Follow(ctx context.Context, id, user uuid.UUID) (Channel, error) {
	ch, err := s.Get(ctx, id, user)
	if err != nil {
		return Channel{}, err
	}
	if ch.Following {
		return ch, nil
	}
	switch ch.JoinMode {
	case JoinRequest:
		// There is no persisted request workflow yet. Refusing here is safer
		// than silently turning an approval-only channel into an open one.
		return Channel{}, ErrJoinApproval
	case JoinInvite:
		return Channel{}, ErrInviteOnly
	case JoinOpen:
		// continue
	default:
		return Channel{}, ErrForbidden
	}
	if err := s.repo.Follow(ctx, id, user, RoleMember); err != nil {
		return Channel{}, err
	}
	return s.Get(ctx, id, user)
}

func (s *Service) Unfollow(ctx context.Context, id, user uuid.UUID) (Channel, error) {
	if err := s.repo.Unfollow(ctx, id, user); err != nil {
		return Channel{}, err
	}
	return s.Get(ctx, id, user)
}

func (s *Service) CreatePost(ctx context.Context, channelID, user uuid.UUID, req CreatePostRequest) (Post, error) {
	ch, err := s.Get(ctx, channelID, user)
	if err != nil {
		return Post{}, err
	}
	if !s.canPost(ch, user) {
		return Post{}, ErrCannotPost
	}
	ptype := req.PostType
	if ptype == "" {
		if req.MediaURL != "" {
			ptype = PostImage
		} else {
			ptype = PostText
		}
	}
	if ptype == PostGame {
		if err := validateGamePayload(req.GamePayload, user); err != nil {
			return Post{}, err
		}
	} else if len(req.GamePayload) != 0 {
		return Post{}, ErrInvalidGame
	}
	text := strings.TrimSpace(req.Text)
	id, first, err := s.repo.InsertPostOnce(ctx, channelID, user, text, ptype, strings.TrimSpace(req.MediaURL), req.GamePayload, req.ClientID)
	if err != nil {
		return Post{}, err
	}
	if !first {
		return s.repo.GetPost(ctx, id)
	}
	// It is posted: the followers are told also when the phone drops now, since
	// trying again only gives back what is there.
	ctx = context.WithoutCancel(ctx)
	posts, err := s.repo.ListPosts(ctx, channelID, user, 1)
	if err != nil {
		return Post{}, err
	}
	for _, p := range posts {
		if p.ID == id {
			p.CardPending = req.CardPending
			s.announcePost(ctx, channelID, p)
			go s.postActivity(context.WithoutCancel(ctx), p)
			return p, nil
		}
	}
	p := Post{ID: id, ChannelID: channelID, AuthorID: user, Text: text, PostType: ptype, MediaURL: req.MediaURL, GamePayload: req.GamePayload, CardPending: req.CardPending}
	s.announcePost(ctx, channelID, p)
	// Off the request: a channel with many followers must not hold up the post.
	go s.postActivity(context.WithoutCancel(ctx), p)
	return p, nil
}

// SentPost is what this person posted in a channel under the name that a phone
// gave it, for a phone that never got the answer.
func (s *Service) SentPost(ctx context.Context, channelID, user uuid.UUID, clientID string) (Post, error) {
	id, err := s.repo.Named(ctx, channelID, user, clientID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Post{}, ErrNotFound
	}
	if err != nil {
		return Post{}, fmt.Errorf("channel post by client id: %w", err)
	}
	return s.repo.GetPost(ctx, id)
}

func (s *Service) announcePost(ctx context.Context, channelID uuid.UUID, post Post) {
	s.announce(ctx, channelID, "channel.post.new", post)
}

// announce sends a realtime event to everyone following channelID.
func (s *Service) announce(ctx context.Context, channelID uuid.UUID, typ string, payload any) {
	if s.broadcaster == nil {
		return
	}
	users, err := s.repo.MemberIDs(ctx, channelID)
	if err != nil || len(users) == 0 {
		return
	}
	s.broadcaster.PublishJSON(users, typ, channelID.String(), payload)
}

// maxViewsPerCall bounds one report; a screen never shows more posts.
const maxViewsPerCall = 50

// MarkViewed counts user's view of the posts that scrolled into view, once
// per person, and tells followers the new counts (#553).
func (s *Service) MarkViewed(ctx context.Context, channelID, user uuid.UUID, postIDs []uuid.UUID) error {
	if len(postIDs) == 0 {
		return nil
	}
	if len(postIDs) > maxViewsPerCall {
		postIDs = postIDs[:maxViewsPerCall]
	}
	if _, err := s.Get(ctx, channelID, user); err != nil {
		return err
	}
	counts, err := s.repo.MarkViewed(ctx, channelID, user, postIDs)
	if err != nil {
		return fmt.Errorf("mark viewed: %w", err)
	}
	if len(counts) > 0 {
		s.announce(ctx, channelID, "channel.post.views", counts)
	}
	return nil
}

// gameID is the game new clients emit: Verdade ou mentira (two truths and a
// lie). legacyGameID is the previous game, Truth or Dare: builds already on the
// stores still start and join it in channels, so the server keeps accepting its
// original event shape (validateLegacyGamePayload) until those builds are gone.
// The current client never emits it and ignores those events on replay.
const (
	gameID           = "two-truths"
	legacyGameID     = "truth-or-dare"
	gameStatementMax = 140
	gameMaxRounds    = 5
)

// validateGamePayload keeps channel events append-only and attributable. The
// client still replays the stream, but it cannot submit another user's move
// or an arbitrary JSON object as a game event. The commitment/reveal pair is
// only shape-checked here: the server never learns the lie, and every client
// verifies the reveal against the commitment itself.
func validateGamePayload(raw json.RawMessage, user uuid.UUID) error {
	if len(raw) == 0 || !json.Valid(raw) {
		return ErrInvalidGame
	}
	var p struct {
		Kind       string   `json:"kind"`
		Game       string   `json:"game"`
		Action     string   `json:"action"`
		Seed       string   `json:"seed"`
		MaxRounds  int      `json:"maxRounds"`
		PlayerID   string   `json:"playerId"`
		PlayerIDs  []string `json:"playerIds"`
		Round      int      `json:"round"`
		Statements []string `json:"statements"`
		Commit     string   `json:"commit"`
		Index      *int     `json:"index"`
		LieIndex   *int     `json:"lieIndex"`
		Nonce      string   `json:"nonce"`
	}
	if err := json.Unmarshal(raw, &p); err != nil || p.Kind != "game" {
		return ErrInvalidGame
	}
	if p.Game == legacyGameID {
		return validateLegacyGamePayload(raw, user)
	}
	if p.Game != gameID {
		return ErrInvalidGame
	}
	if p.Action == "start" {
		if p.Seed == "" || len(p.Seed) > 128 || p.MaxRounds < 1 || p.MaxRounds > gameMaxRounds || p.PlayerID != user.String() {
			return ErrInvalidGame
		}
		if len(p.PlayerIDs) > 12 {
			return ErrInvalidGame
		}
		for _, id := range p.PlayerIDs {
			if _, err := uuid.Parse(id); err != nil {
				return ErrInvalidGame
			}
		}
		return nil
	}
	// Every other move, "end" included, is attributed to the sender: nobody
	// else in the channel can end the game or play for someone.
	if p.PlayerID == "" || p.PlayerID != user.String() {
		return ErrInvalidGame
	}
	validRound := p.Round >= 1 && p.Round <= gameMaxRounds
	switch p.Action {
	case "join", "end":
		return nil
	case "next", "skip":
		if validRound {
			return nil
		}
	case "vote":
		if validRound && p.Index != nil && *p.Index >= 0 && *p.Index < 3 {
			return nil
		}
	case "statements":
		if !validRound || len(p.Statements) != 3 || !validCommit(p.Commit) {
			return ErrInvalidGame
		}
		for _, st := range p.Statements {
			if n := len([]rune(strings.TrimSpace(st))); n < 1 || n > gameStatementMax {
				return ErrInvalidGame
			}
		}
		return nil
	case "reveal":
		if validRound && p.LieIndex != nil && *p.LieIndex >= 0 && *p.LieIndex < 3 &&
			len(p.Nonce) >= 1 && len(p.Nonce) <= 128 {
			return nil
		}
	}
	return ErrInvalidGame
}

// validateLegacyGamePayload is the Truth or Dare validation, unchanged, for
// installed builds that have not updated yet.
func validateLegacyGamePayload(raw json.RawMessage, user uuid.UUID) error {
	var p struct {
		Action    string   `json:"action"`
		Seed      string   `json:"seed"`
		MaxRounds int      `json:"maxRounds"`
		PlayerID  string   `json:"playerId"`
		PlayerIDs []string `json:"playerIds"`
		Choice    string   `json:"choice"`
		Text      string   `json:"text"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return ErrInvalidGame
	}
	if p.Action == "start" {
		if p.Seed == "" || len(p.Seed) > 128 || p.MaxRounds < 1 || p.MaxRounds > gameMaxRounds || p.PlayerID != user.String() {
			return ErrInvalidGame
		}
		if len(p.PlayerIDs) > 12 {
			return ErrInvalidGame
		}
		for _, id := range p.PlayerIDs {
			if _, err := uuid.Parse(id); err != nil {
				return ErrInvalidGame
			}
		}
		return nil
	}
	if p.Action == "end" {
		return nil
	}
	if p.PlayerID == "" || p.PlayerID != user.String() {
		return ErrInvalidGame
	}
	switch p.Action {
	case "join", "done":
		return nil
	case "choose":
		if p.Choice == "truth" || p.Choice == "dare" {
			return nil
		}
	case "challenge":
		if n := len(strings.TrimSpace(p.Text)); n >= 1 && n <= 2000 {
			return nil
		}
	}
	return ErrInvalidGame
}

// validCommit accepts a lowercase hex digest of 256 bits (the client commits
// with SHA-512 truncated to 256 bits).
func validCommit(c string) bool {
	if len(c) != 64 {
		return false
	}
	for _, r := range c {
		if !(r >= '0' && r <= '9') && !(r >= 'a' && r <= 'f') {
			return false
		}
	}
	return true
}

func (s *Service) ListPosts(ctx context.Context, channelID, user uuid.UUID) ([]Post, error) {
	if _, err := s.Get(ctx, channelID, user); err != nil {
		return nil, err
	}
	return s.repo.ListPosts(ctx, channelID, user, 30)
}

func (s *Service) React(ctx context.Context, postID, user uuid.UUID, emoji string, clear bool) error {
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	ch, err := s.Get(ctx, post.ChannelID, user)
	if err != nil {
		return err
	}
	if !ch.ReactionsEnabled {
		return ErrReactionsOff
	}
	if clear {
		return s.repo.ClearReaction(ctx, postID, user)
	}
	emoji = strings.TrimSpace(emoji)
	if emoji == "" {
		return ErrNotFound
	}
	return s.ReactSet(ctx, postID, user, []string{emoji})
}

func (s *Service) ReactSet(ctx context.Context, postID, user uuid.UUID, emojis []string) error {
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	ch, err := s.Get(ctx, post.ChannelID, user)
	if err != nil {
		return err
	}
	if !ch.ReactionsEnabled {
		return ErrReactionsOff
	}
	normalized, err := platformreactions.NormalizeSet(emojis)
	if err != nil {
		return err
	}
	return s.repo.SetReactions(ctx, postID, user, normalized)
}

func (s *Service) Comment(ctx context.Context, postID, user uuid.UUID, req CommentRequest) (Comment, error) {
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Comment{}, ErrNotFound
		}
		return Comment{}, err
	}
	ch, err := s.Get(ctx, post.ChannelID, user)
	if err != nil {
		return Comment{}, err
	}
	if !ch.CommentsEnabled {
		return Comment{}, ErrCommentsOff
	}
	text := strings.TrimSpace(req.Text)
	if text == "" {
		return Comment{}, ErrInvalidName
	}
	var author *uuid.UUID
	if !req.Anonymous || !ch.AllowAnonComments {
		author = &user
		req.Anonymous = false
	}
	if req.ParentID != nil {
		parentPostID, parentParentID, err := s.repo.GetComment(ctx, *req.ParentID)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return Comment{}, ErrInvalidParent
			}
			return Comment{}, err
		}
		if parentPostID != postID {
			return Comment{}, ErrInvalidParent
		}
		if parentParentID != nil {
			return Comment{}, ErrInvalidParent
		}
	}
	id, err := s.repo.AddComment(ctx, postID, author, text, req.Anonymous, req.ParentID)
	if err != nil {
		return Comment{}, err
	}
	resp := Comment{ID: id, PostID: postID, ParentID: req.ParentID, AuthorID: author, Text: text, Anonymous: req.Anonymous}
	// A named comment is rendered with its author right away; previously the
	// created response had an empty author_name, so apps showed it as
	// Anonymous until reloading. Same `anonymous` flag the row was stored
	// with; anonymous comments stay nameless. (#466)
	if author != nil && !req.Anonymous {
		if name, err := s.repo.UserDisplayName(ctx, *author); err == nil {
			resp.AuthorName = name
		}
	}
	resp.CreatedAt = time.Now().UTC()
	// Everyone with the channel open sees it land and the count move (#553).
	if count, err := s.repo.CommentCount(ctx, postID); err == nil {
		s.announce(ctx, post.ChannelID, "channel.comment.new", CommentEvent{Comment: resp, CommentCount: count})
	}
	go s.commentActivity(context.WithoutCancel(ctx), post.ChannelID, resp)
	return resp, nil
}

// EditComment lets the author change a named comment's text and tells the
// followers (#555). Anonymous comments have no author on record, so nobody
// can edit them — the same reason nobody can tell who wrote them.
func (s *Service) EditComment(ctx context.Context, commentID, user uuid.UUID, req EditCommentRequest) (CommentEdit, error) {
	text := strings.TrimSpace(req.Text)
	if text == "" {
		return CommentEdit{}, ErrInvalidName
	}
	postID, author, err := s.repo.CommentAuthor(ctx, commentID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return CommentEdit{}, ErrNotFound
		}
		return CommentEdit{}, fmt.Errorf("comment author: %w", err)
	}
	if author == nil || *author != user {
		return CommentEdit{}, ErrForbidden
	}
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		return CommentEdit{}, fmt.Errorf("comment post: %w", err)
	}
	// Authorship is not enough: the same rule as commenting. Someone removed
	// from a private channel can no longer open it, nor edit there.
	if _, err := s.Get(ctx, post.ChannelID, user); err != nil {
		return CommentEdit{}, err
	}
	at, err := s.repo.EditComment(ctx, commentID, text)
	if err != nil {
		return CommentEdit{}, fmt.Errorf("edit comment: %w", err)
	}
	edit := CommentEdit{ID: commentID, PostID: postID, Text: text, EditedAt: at}
	s.announce(ctx, post.ChannelID, "channel.comment.edited", edit)
	return edit, nil
}

func (s *Service) ListComments(ctx context.Context, postID, user uuid.UUID) ([]Comment, error) {
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if _, err := s.Get(ctx, post.ChannelID, user); err != nil {
		return nil, err
	}
	return s.repo.ListComments(ctx, postID, user)
}

func (s *Service) ReactComment(ctx context.Context, commentID, user uuid.UUID, emoji string, clear bool) error {
	postID, err := s.repo.CommentPost(ctx, commentID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		return err
	}
	ch, err := s.Get(ctx, post.ChannelID, user)
	if err != nil {
		return err
	}
	if !ch.ReactionsEnabled {
		return ErrReactionsOff
	}
	if clear {
		return s.repo.ClearCommentReactions(ctx, commentID, user)
	}
	return s.ReactCommentSet(ctx, commentID, user, []string{emoji})
}

func (s *Service) ReactCommentSet(ctx context.Context, commentID, user uuid.UUID, emojis []string) error {
	postID, err := s.repo.CommentPost(ctx, commentID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		return err
	}
	ch, err := s.Get(ctx, post.ChannelID, user)
	if err != nil {
		return err
	}
	if !ch.ReactionsEnabled {
		return ErrReactionsOff
	}
	normalized, err := platformreactions.NormalizeSet(emojis)
	if err != nil {
		return err
	}
	return s.repo.SetCommentReactions(ctx, commentID, user, normalized)
}

func (s *Service) CheckHandle(ctx context.Context, handle string) (bool, error) {
	h := normalizeHandle(handle)
	if !handleRe.MatchString(h) {
		return false, nil
	}
	taken, err := s.repo.HandleTaken(ctx, h, nil)
	return !taken, err
}
