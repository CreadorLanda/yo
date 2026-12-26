package notifications

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/creations"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/pushfrom"
)

// Source is something a notification can come from: a person, a group, a
// channel or a game.
type Source struct {
	Kind string `json:"kind"`
	ID   string `json:"id"`
	// How it is shown in the list. Only read, never sent: empty for a game, for
	// something that is gone, or for a group the person has left.
	Name     string `json:"name,omitempty"`
	Username string `json:"username,omitempty"`
	Avatar   string `json:"avatar,omitempty"`
}

// OnlyRequest replaces who or what a category notifies of.
type OnlyRequest struct {
	Chosen []Source `json:"chosen"`
}

// maxChosen bounds one category's list. Past this, choosing is not choosing.
const maxChosen = 200

var (
	ErrInvalidCategory = errors.New("invalid_category")
	ErrInvalidSource   = errors.New("invalid_source")
	ErrTooManyChosen   = errors.New("too_many_chosen")
)

// choosable is what each category can be narrowed to. Security notices are not
// here: nobody gets to miss a sign-in that was not theirs.
var choosable = map[string][]string{
	"messages": {pushfrom.Person},
	"groups":   {pushfrom.Group},
	"calls":    {pushfrom.Person, pushfrom.Group},
	"stories":  {pushfrom.Person},
	"lives":    {pushfrom.Person, pushfrom.Group, pushfrom.Channel},
	"channels": {pushfrom.Channel},
	"games":    {pushfrom.Game},
}

// readChosen checks a list and puts it in the form it is kept in.
func readChosen(category string, chosen []Source) ([]string, error) {
	kinds, ok := choosable[category]
	if !ok {
		return nil, ErrInvalidCategory
	}
	if len(chosen) > maxChosen {
		return nil, ErrTooManyChosen
	}
	out := make([]string, 0, len(chosen))
	for _, c := range chosen {
		if !slices.Contains(kinds, c.Kind) {
			return nil, ErrInvalidSource
		}
		id := c.ID
		if c.Kind == pushfrom.Game {
			if !gameID(id) {
				return nil, ErrInvalidSource
			}
		} else {
			u, err := uuid.Parse(id)
			if err != nil {
				return nil, ErrInvalidSource
			}
			id = u.String()
		}
		if s := pushfrom.Of(c.Kind, id); !slices.Contains(out, s) {
			out = append(out, s)
		}
	}
	return out, nil
}

// gameID is a game's name as the play module writes it. Not checked against the
// games there are: a list may name one this server has turned off for now.
// A game that runs in a page is "web:" and the id that its creator gave it.
func gameID(id string) bool {
	if page, ok := strings.CutPrefix(id, "web:"); ok {
		return creations.ValidID(page) || creations.HouseID(page)
	}
	if id == "" || len(id) > 40 {
		return false
	}
	for _, r := range id {
		if (r < 'a' || r > 'z') && (r < '0' || r > '9') && r != '-' && r != '_' {
			return false
		}
	}
	return true
}

// SetOnly narrows a category to what was chosen, and turns it on: choosing
// somebody while it is off is asking to hear from them. An empty list goes back
// to everybody, and leaves the switch as it is.
func (s *Service) SetOnly(ctx context.Context, userID uuid.UUID, category string, chosen []Source) (Prefs, error) {
	list, err := readChosen(category, chosen)
	if err != nil {
		return Prefs{}, err
	}
	prefs, err := s.repo.EnsurePrefs(ctx, userID)
	if err != nil {
		return Prefs{}, err
	}
	if err := s.repo.ReplaceOnly(ctx, userID, category, list); err != nil {
		return Prefs{}, err
	}
	if len(list) > 0 && !categoryEnabled(prefs, category) {
		*prefs.category(category) = true
		if _, err := s.repo.UpsertPrefs(ctx, prefs); err != nil {
			return Prefs{}, err
		}
	}
	return s.GetPrefs(ctx, userID)
}

// Wants says whether a push with this data would reach the person: the switch is
// on, nothing is paused, and it comes from somebody they want to hear from. For whoever has to do
// something else when it will not.
func (s *Service) Wants(ctx context.Context, userID uuid.UUID, category string, data map[string]string) bool {
	prefs, err := s.repo.EnsurePrefs(ctx, userID)
	if err != nil || !wants(prefs, category) {
		return false
	}
	from, _ := pushfrom.Take(data)
	ok, err := s.wanted(ctx, userID, category, from)
	return err == nil && ok
}

// wanted says whether a push that comes from these is one the person asked for.
func (s *Service) wanted(ctx context.Context, userID uuid.UUID, category string, from []string) (bool, error) {
	// Events come from groups, so whoever chose some groups chose their events.
	if category == "events" {
		category = "groups"
	}
	if _, ok := choosable[category]; !ok || slices.Contains(from, pushfrom.Everyone) {
		return true, nil
	}
	return s.repo.OnlyAllows(ctx, userID, category, from)
}

// OnlyAllows is true when nothing was chosen in the category, or when one of
// these was. What does not say where it comes from was not chosen.
func (r *Repository) OnlyAllows(ctx context.Context, userID uuid.UUID, category string, from []string) (bool, error) {
	if from == nil {
		from = []string{}
	}
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT COALESCE(bool_or(source = ANY($3)), TRUE)
		FROM notification_only WHERE user_id = $1 AND category = $2
	`, userID, category, from).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("chosen sources: %w", err)
	}
	return ok, nil
}

// Only is every choice of a person, by category, in the order they were made.
func (r *Repository) Only(ctx context.Context, userID uuid.UUID) (map[string][]Source, error) {
	rows, err := r.db.Query(ctx, `
		SELECT o.category, o.kind, o.id,
		       COALESCE(NULLIF(u.display_name, ''), u.username, g.title, c.name, ''),
		       COALESCE(u.username, c.handle, ''),
		       COALESCE(NULLIF(`+contacts.Avatar("u", "$1")+`, ''), g.avatar_url, c.avatar_url, '')
		FROM (
			SELECT user_id, category, position, split_part(source, ':', 1) AS kind,
			       substr(source, strpos(source, ':') + 1) AS id
			FROM notification_only WHERE user_id = $1
		) o
		LEFT JOIN users u ON o.kind = 'person' AND u.id::text = o.id
		LEFT JOIN chats g ON o.kind = 'group' AND g.id::text = o.id
			AND EXISTS (SELECT 1 FROM chat_participants m WHERE m.chat_id = g.id AND m.user_id = $1)
		LEFT JOIN channels c ON o.kind = 'channel' AND c.id::text = o.id
			AND (c.visibility = 'public' OR c.owner_id = $1
				OR EXISTS (SELECT 1 FROM channel_members m WHERE m.channel_id = c.id AND m.user_id = $1))
		ORDER BY o.category, o.position
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("list chosen sources: %w", err)
	}
	defer rows.Close()
	out := map[string][]Source{}
	for rows.Next() {
		var category string
		var s Source
		if err := rows.Scan(&category, &s.Kind, &s.ID, &s.Name, &s.Username, &s.Avatar); err != nil {
			return nil, fmt.Errorf("read chosen source: %w", err)
		}
		out[category] = append(out[category], s)
	}
	return out, rows.Err()
}

func (r *Repository) ReplaceOnly(ctx context.Context, userID uuid.UUID, category string, sources []string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("replace chosen sources: %w", err)
	}
	defer tx.Rollback(ctx)
	// Two phones changing the same list at once: one after the other.
	if _, err := tx.Exec(ctx, `SELECT 1 FROM notification_prefs WHERE user_id = $1 FOR UPDATE`, userID); err != nil {
		return fmt.Errorf("lock chosen sources: %w", err)
	}
	if _, err := tx.Exec(ctx, `DELETE FROM notification_only WHERE user_id = $1 AND category = $2`, userID, category); err != nil {
		return fmt.Errorf("clear chosen sources: %w", err)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO notification_only (user_id, category, source, position)
		SELECT $1, $2, s, n FROM unnest($3::text[]) WITH ORDINALITY AS t(s, n)
	`, userID, category, sources); err != nil {
		return fmt.Errorf("save chosen sources: %w", err)
	}
	return tx.Commit(ctx)
}
