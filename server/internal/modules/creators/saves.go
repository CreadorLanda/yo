package creators

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/crypto"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
)

// ── progress ────────────────────────────────────────────────────────────────
//
// What a game keeps for somebody lives on their phone, and here too, so that
// another phone goes on from there. It is encrypted on disk with a key of the
// server: the server can read it, which the documents say. A table of who keeps
// what in which game would be a list of who plays what, so there is none: the
// person and the game are written as hashes that only the server can make.

// Save is what a game keeps, and how many times it was changed.
type Save struct {
	Data json.RawMessage `json:"data"`
	Turn int64           `json:"turn"`
}

const maxSave = 64 << 10

// Older is a save that came after a later one, with that one.
type Older struct{ Kept Save }

func (e *Older) Error() string { return "older" }

func (s *Service) mayKeep(ctx context.Context, user uuid.UUID, id string) error {
	if _, ok := s.houseGame(id); ok {
		return nil
	}
	list, err := s.playable(ctx, user, id)
	if err != nil {
		return err
	}
	if !slices.ContainsFunc(list, func(m *creations.Manifest) bool { return m.Kind == creations.Game && m.Asks("storage") }) {
		return ErrNotAsked
	}
	return nil
}

func (s *Service) saveMarks(user uuid.UUID, id string) (person, creation []byte) {
	return s.secrets.mark("save-person", user.String()), s.secrets.mark("save-game", user.String(), id)
}

// saveKey is of one person in one game: what is kept opens nowhere else.
func (s *Service) saveKey(user uuid.UUID, id string) []byte {
	return s.secrets.mark("save-key", user.String(), id)
}

// Load is what a game kept for somebody. It is there for as long as the game is
// something they may open.
func (s *Service) Load(ctx context.Context, user uuid.UUID, id string) (Save, error) {
	if err := s.mayKeep(ctx, user, id); err != nil {
		return Save{}, err
	}
	person, creation := s.saveMarks(user, id)
	sealed, turn, err := s.repo.Save(ctx, person, creation)
	if errors.Is(err, ErrNotFound) {
		return Save{Data: json.RawMessage(`null`)}, nil
	}
	if err != nil {
		return Save{}, err
	}
	data, err := crypto.Decrypt(sealed, s.saveKey(user, id))
	if err != nil {
		return Save{}, fmt.Errorf("open a save: %w", err)
	}
	// It goes after two years without playing, and whoever opens it is playing.
	return Save{Data: json.RawMessage(data), Turn: turn}, s.repo.StillPlays(ctx, person, creation, s.now())
}

// Keep writes it down when it is later than what is here. Two phones at once do
// not lose the later one, whichever comes first.
func (s *Service) Keep(ctx context.Context, user uuid.UUID, id string, save Save) error {
	if len(save.Data) > maxSave {
		return ErrTooBig
	}
	if save.Turn < 1 || !json.Valid(save.Data) {
		return ErrInvalid
	}
	if err := s.mayKeep(ctx, user, id); err != nil {
		return err
	}
	sealed, err := crypto.Encrypt(string(save.Data), s.saveKey(user, id))
	if err != nil {
		return fmt.Errorf("seal a save: %w", err)
	}
	person, creation := s.saveMarks(user, id)
	kept, err := s.repo.PutSave(ctx, person, creation, sealed, save.Turn, s.now())
	if err != nil || kept {
		return err
	}
	now, err := s.Load(ctx, user, id)
	if err != nil {
		return err
	}
	if now.Turn == save.Turn && string(now.Data) == string(save.Data) {
		return nil // the same one again, because the answer was lost
	}
	return &Older{now}
}

// ── what is kept ────────────────────────────────────────────────────────────

func (r *Repository) Save(ctx context.Context, person, creation []byte) (data string, turn int64, err error) {
	err = r.db.QueryRow(ctx, `SELECT data, turn FROM creation_saves WHERE person = $1 AND creation = $2`, person, creation).Scan(&data, &turn)
	return data, turn, missing(err, "save")
}

func (r *Repository) StillPlays(ctx context.Context, person, creation []byte, now time.Time) error {
	_, err := r.db.Exec(ctx, `UPDATE creation_saves SET updated_at = $3 WHERE person = $1 AND creation = $2 AND updated_at < $3::timestamptz - INTERVAL '30 days'`, person, creation, now)
	return missing(err, "still plays")
}

func (r *Repository) PutSave(ctx context.Context, person, creation []byte, data string, turn int64, now time.Time) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		INSERT INTO creation_saves AS s (person, creation, data, turn, updated_at) VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (person, creation) DO UPDATE SET data = EXCLUDED.data, turn = EXCLUDED.turn, updated_at = EXCLUDED.updated_at WHERE s.turn < EXCLUDED.turn`,
		person, creation, data, turn, now)
	return err == nil && tag.RowsAffected() > 0, missing(err, "keep a save")
}

func (r *Repository) DropSaves(ctx context.Context, person []byte) error {
	_, err := r.db.Exec(ctx, `DELETE FROM creation_saves WHERE person = $1`, person)
	return missing(err, "drop saves")
}
