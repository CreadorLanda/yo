package channels

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/mediakeep"
)

// ErrInvalidCard is a link card this server will not store.
var ErrInvalidCard = errors.New("invalid_link_card")

// LinkCard is the preview under a post with a link. The author's phone reads
// the page and builds it, so this server never fetches an address somebody
// typed, and neither does anyone who reads the channel.
type LinkCard struct {
	URL         string `json:"url"`
	Title       string `json:"title"`
	Site        string `json:"site,omitempty"`
	Description string `json:"description,omitempty"`
	// Image is one of this server's media paths, never another site's address:
	// that would tell the site who reads the channel.
	Image string `json:"image,omitempty"`
}

const (
	maxCardURL         = 2048
	maxCardTitle       = 200
	maxCardSite        = 80
	maxCardDescription = 300
)

var cardImageRe = regexp.MustCompile(`^/api/media/[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}(/file)?$`)

func (c LinkCard) valid() bool {
	u, err := url.Parse(c.URL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || u.User != nil || len(c.URL) > maxCardURL {
		return false
	}
	return c.Title != "" &&
		utf8.RuneCountInString(c.Title) <= maxCardTitle &&
		utf8.RuneCountInString(c.Site) <= maxCardSite &&
		utf8.RuneCountInString(c.Description) <= maxCardDescription &&
		(c.Image == "" || cardImageRe.MatchString(c.Image))
}

// PostCard is what followers hear when a post gets its card.
type PostCard struct {
	PostID uuid.UUID `json:"post_id"`
	// Card is null when the page turned out to have none: nobody waits for it.
	Card *LinkCard `json:"link_preview"`
}

// SetPostCard puts the link card on a post. Whoever may edit the post may do
// it, and a second card takes the place of the first: the link can be edited. An
// empty card says that the page has none.
func (s *Service) SetPostCard(ctx context.Context, postID, user uuid.UUID, card LinkCard) error {
	post, err := s.repo.GetPost(ctx, postID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	if err := s.assertCanMutatePost(ctx, post, user); err != nil {
		return err
	}
	if post.PostType == PostGame || len(post.GamePayload) > 0 {
		return ErrImmutableGame
	}
	card.Title, card.Site, card.Description = strings.TrimSpace(card.Title), strings.TrimSpace(card.Site), strings.TrimSpace(card.Description)
	var put *LinkCard
	if card != (LinkCard{}) {
		if !card.valid() {
			return ErrInvalidCard
		}
		put = &card
	}
	if err := s.repo.SetPostCard(ctx, postID, user, put); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrInvalidCard
		}
		return err
	}
	s.announce(ctx, post.ChannelID, "channel.post.card", PostCard{PostID: postID, Card: put})
	return nil
}

// SetPostCard stores the card, or clears it when there is none. Everyone in the channel may read its picture, so
// it has to be the actor's own upload: naming somebody else's file must not open
// it to them. pgx.ErrNoRows when it is not.
func (r *Repository) SetPostCard(ctx context.Context, postID, actor uuid.UUID, card *LinkCard) error {
	if card == nil {
		if _, err := r.db.Exec(ctx, `UPDATE channel_posts SET link_preview = NULL WHERE id = $1`, postID); err != nil {
			return fmt.Errorf("clear link card: %w", err)
		}
		return nil
	}
	raw, err := json.Marshal(card)
	if err != nil {
		return fmt.Errorf("encode link card: %w", err)
	}
	var picture *uuid.UUID
	if ids := mediakeep.IDs(card.Image); len(ids) > 0 {
		picture = &ids[0]
	}
	tag, err := r.db.Exec(ctx, `
		UPDATE channel_posts SET link_preview = $2
		WHERE id = $1
		  AND ($3::uuid IS NULL OR EXISTS (
		    SELECT 1 FROM media_objects m
		    WHERE m.id = $3 AND m.owner_id = $4 AND m.kind = 'image' AND m.purged_at IS NULL
		  ))
	`, postID, json.RawMessage(raw), picture, actor)
	if err != nil {
		return fmt.Errorf("save link card: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	// The picture lasts as long as the post, not the thirty days of an upload.
	return mediakeep.Keep(ctx, r.db, actor, card.Image)
}
