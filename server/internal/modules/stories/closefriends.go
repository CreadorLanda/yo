package stories

import (
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// MaxCloseFriends bounds one list. A list of everyone is "contacts".
const MaxCloseFriends = 1000

// CloseFriendColors are the ring colours a list starts with, one at random.
// The author may pick any other colour afterwards.
var CloseFriendColors = []string{
	"#22C55E", "#A855F7", "#F43F5E", "#F59E0B",
	"#06B6D4", "#3B82F6", "#EC4899", "#14B8A6",
}

var (
	// ErrInvalidCloseFriends is a list too long, a bad colour, or a name or
	// emoji past its length.
	ErrInvalidCloseFriends = errors.New("invalid_close_friends")

	closeColorRE = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)
)

type CloseFriend struct {
	ID          uuid.UUID `json:"id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
	AvatarURI   string    `json:"avatar_uri"`
}

// CloseFriendsList is the author's own view of their list.
type CloseFriendsList struct {
	Name    string        `json:"name"`
	Emoji   string        `json:"emoji"`
	Color   string        `json:"color"`
	Friends []CloseFriend `json:"friends"`
}

type PutCloseFriendsRequest struct {
	FriendIDs []uuid.UUID `json:"friend_ids"`
}

// CloseFriendsLookRequest changes only the fields it carries.
type CloseFriendsLookRequest struct {
	Name  *string `json:"name"`
	Emoji *string `json:"emoji"`
	Color *string `json:"color"`
}

func randomCloseColor() string {
	return CloseFriendColors[rand.IntN(len(CloseFriendColors))]
}

// CloseFriends returns owner's list, creating its look (with a random
// colour) the first time.
func (s *Service) CloseFriends(ctx context.Context, owner uuid.UUID) (CloseFriendsList, error) {
	if err := s.repo.EnsureCloseList(ctx, owner, randomCloseColor()); err != nil {
		return CloseFriendsList{}, err
	}
	out, err := s.repo.CloseList(ctx, owner)
	if err != nil {
		return CloseFriendsList{}, err
	}
	out.Friends, err = s.repo.CloseFriendRows(ctx, owner)
	return out, err
}

// SetCloseFriends replaces owner's list. Unknown ids and owner are dropped.
func (s *Service) SetCloseFriends(ctx context.Context, owner uuid.UUID, ids []uuid.UUID) (CloseFriendsList, error) {
	if len(ids) > MaxCloseFriends {
		return CloseFriendsList{}, ErrInvalidCloseFriends
	}
	if err := s.repo.EnsureCloseList(ctx, owner, randomCloseColor()); err != nil {
		return CloseFriendsList{}, err
	}
	if err := s.repo.ReplaceCloseFriends(ctx, owner, ids); err != nil {
		return CloseFriendsList{}, err
	}
	return s.CloseFriends(ctx, owner)
}

// SetCloseFriendsLook changes the list's colour, name or emoji.
func (s *Service) SetCloseFriendsLook(ctx context.Context, owner uuid.UUID, req CloseFriendsLookRequest) (CloseFriendsList, error) {
	cur, err := s.CloseFriends(ctx, owner)
	if err != nil {
		return CloseFriendsList{}, err
	}
	name, emoji, color := cur.Name, cur.Emoji, cur.Color
	if req.Name != nil {
		name = strings.TrimSpace(*req.Name)
	}
	if req.Emoji != nil {
		emoji = strings.TrimSpace(*req.Emoji)
	}
	if req.Color != nil {
		color = strings.ToUpper(strings.TrimSpace(*req.Color))
	}
	if utf8.RuneCountInString(name) > 40 || utf8.RuneCountInString(emoji) > 16 || !closeColorRE.MatchString(color) {
		return CloseFriendsList{}, ErrInvalidCloseFriends
	}
	if err := s.repo.UpdateCloseLook(ctx, owner, name, emoji, color); err != nil {
		return CloseFriendsList{}, err
	}
	cur.Name, cur.Emoji, cur.Color = name, emoji, color
	return cur, nil
}

func (r *Repository) EnsureCloseList(ctx context.Context, owner uuid.UUID, color string) error {
	if _, err := r.db.Exec(ctx, `
		INSERT INTO close_friend_lists (owner_id, color) VALUES ($1, $2)
		ON CONFLICT (owner_id) DO NOTHING
	`, owner, color); err != nil {
		return fmt.Errorf("ensure close list: %w", err)
	}
	return nil
}

func (r *Repository) CloseList(ctx context.Context, owner uuid.UUID) (CloseFriendsList, error) {
	var out CloseFriendsList
	err := r.db.QueryRow(ctx, `
		SELECT name, emoji, color FROM close_friend_lists WHERE owner_id = $1
	`, owner).Scan(&out.Name, &out.Emoji, &out.Color)
	if err != nil {
		return out, fmt.Errorf("close list: %w", err)
	}
	return out, nil
}

func (r *Repository) CloseFriendRows(ctx context.Context, owner uuid.UUID) ([]CloseFriend, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id, COALESCE(u.username, ''), COALESCE(u.display_name, ''), COALESCE(u.avatar_uri, '')
		FROM close_friends cf
		JOIN users u ON u.id = cf.friend_id
		WHERE cf.owner_id = $1
		ORDER BY lower(COALESCE(NULLIF(u.display_name, ''), u.username, '')), u.id
	`, owner)
	if err != nil {
		return nil, fmt.Errorf("close friends: %w", err)
	}
	defer rows.Close()
	out := []CloseFriend{}
	for rows.Next() {
		var f CloseFriend
		if err := rows.Scan(&f.ID, &f.Username, &f.DisplayName, &f.AvatarURI); err != nil {
			return nil, fmt.Errorf("scan close friend: %w", err)
		}
		out = append(out, f)
	}
	return out, rows.Err()
}

func (r *Repository) ReplaceCloseFriends(ctx context.Context, owner uuid.UUID, ids []uuid.UUID) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("replace close friends: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `DELETE FROM close_friends WHERE owner_id = $1`, owner); err != nil {
		return fmt.Errorf("clear close friends: %w", err)
	}
	if len(ids) > 0 {
		// pgx has no encoder for []uuid.UUID; Postgres casts the text.
		strs := make([]string, len(ids))
		for i, id := range ids {
			strs[i] = id.String()
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO close_friends (owner_id, friend_id)
			SELECT $1, u.id FROM users u WHERE u.id = ANY($2::uuid[]) AND u.id <> $1
			ON CONFLICT DO NOTHING
		`, owner, strs); err != nil {
			return fmt.Errorf("insert close friends: %w", err)
		}
	}
	if err := tx.Commit(ctx); err != nil && !errors.Is(err, pgx.ErrTxClosed) {
		return fmt.Errorf("replace close friends: %w", err)
	}
	return nil
}

func (r *Repository) UpdateCloseLook(ctx context.Context, owner uuid.UUID, name, emoji, color string) error {
	if _, err := r.db.Exec(ctx, `
		UPDATE close_friend_lists SET name = $2, emoji = $3, color = $4, updated_at = NOW()
		WHERE owner_id = $1
	`, owner, name, emoji, color); err != nil {
		return fmt.Errorf("update close look: %w", err)
	}
	return nil
}
