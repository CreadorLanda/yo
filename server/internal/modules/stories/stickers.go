package stories

import (
	"encoding/json"
	"strings"

	"github.com/google/uuid"
)

// MaxStickers bounds the stickers on one story. More than this would cover
// the picture they sit on.
const MaxStickers = 6

// Sticker types a story caption may carry.
const (
	StickerPoll     = "poll"
	StickerQuestion = "question"
	StickerMention  = "mention"
	// StickerAnswer is an answer to a question, shared by the question's
	// author on a story of their own: the question and the answer, without
	// who wrote it.
	StickerAnswer = "answer"
	// StickerPlay is a game table (#260): whoever sees the story can sit
	// down, or ask to. The table's own rules decide which.
	StickerPlay = "play"
	// StickerRank is the author's place in a game's ranking, as it was when
	// they shared it. The author's own words about themselves, like the rest
	// of the caption: the ranking itself is under /play.
	StickerRank = "rank"
)

// Sticker is one interactive element placed on a story. The stickers live in
// the caption JSON, in the order the author added them; a sticker's index in
// that list is how votes and answers point at it.
type Sticker struct {
	Type     string   `json:"type"`
	Question string   `json:"q,omitempty"`
	Options  []string `json:"options,omitempty"`
	Username string   `json:"username,omitempty"`
	Answer   string   `json:"answer,omitempty"`
	TableID  string   `json:"table_id,omitempty"`
	Game     string   `json:"game,omitempty"`
	Look     string   `json:"look,omitempty"`
	Place    int      `json:"place,omitempty"`
	Points   int      `json:"points,omitempty"`
}

// composedCaption is the caption of a story with a list of stickers
// (v 2). It also keeps the older single-sticker fields, filled from its
// first poll or question, so clients from before the list still draw one.
type composedCaption struct {
	V        int       `json:"v"`
	Stickers []Sticker `json:"stickers"`
}

// stickersOf lists a story's stickers. A caption written before the list
// held one sticker reads as a list of one, at index 0 — the index the votes
// on those stories were stored under.
func stickersOf(kind Kind, caption string) []Sticker {
	raw := strings.TrimSpace(caption)
	if !strings.HasPrefix(raw, "{") {
		return nil
	}
	var composed composedCaption
	if json.Unmarshal([]byte(raw), &composed) == nil && composed.V == 2 {
		return composed.Stickers
	}
	switch kind {
	case KindPoll:
		if !validatePollCaption(raw) {
			return nil
		}
		var poll pollCaption
		_ = json.Unmarshal([]byte(raw), &poll)
		options := poll.Options
		if options == nil {
			options = []string{poll.LegacyA, poll.LegacyB}
		}
		return []Sticker{{Type: StickerPoll, Question: poll.Question, Options: options}}
	case KindQuestion:
		var q pollCaption
		if json.Unmarshal([]byte(raw), &q) != nil || strings.TrimSpace(q.Question) == "" {
			return nil
		}
		return []Sticker{{Type: StickerQuestion, Question: q.Question}}
	}
	return nil
}

// validSticker is a sticker the app can draw and answer.
func validSticker(st Sticker) bool {
	switch st.Type {
	case StickerPoll:
		if strings.TrimSpace(st.Question) == "" || len(st.Options) < 2 || len(st.Options) > 3 {
			return false
		}
		for _, o := range st.Options {
			if strings.TrimSpace(o) == "" {
				return false
			}
		}
		return true
	case StickerQuestion:
		return strings.TrimSpace(st.Question) != ""
	case StickerMention:
		return strings.TrimSpace(strings.TrimPrefix(st.Username, "@")) != ""
	case StickerAnswer:
		return strings.TrimSpace(st.Question) != "" && strings.TrimSpace(st.Answer) != "" &&
			len([]rune(st.Answer)) <= MaxAnswerLen
	case StickerPlay:
		_, err := uuid.Parse(st.TableID)
		return err == nil && st.Game != "" && len(st.Game) <= 20
	case StickerRank:
		return st.Game != "" && len(st.Game) <= 20 && st.Look != "" && len(st.Look) <= 20 &&
			st.Place >= 1 && st.Points >= 0 && st.Points <= 1_000_000
	}
	return false
}

// validateStickers checks a caption that carries a sticker list. Captions
// without one are left to the older per-kind checks.
func validateStickers(caption string) bool {
	var composed composedCaption
	if json.Unmarshal([]byte(caption), &composed) != nil || composed.V != 2 {
		return true
	}
	if len(composed.Stickers) == 0 || len(composed.Stickers) > MaxStickers {
		return false
	}
	for _, st := range composed.Stickers {
		if !validSticker(st) {
			return false
		}
	}
	return true
}

// pollSticker is where a poll sits in the sticker list and how many options
// it has.
type pollSticker struct {
	Index   int
	Options int
}

// pollsOf lists the story's polls in sticker order.
func pollsOf(kind Kind, caption string) []pollSticker {
	var out []pollSticker
	for i, st := range stickersOf(kind, caption) {
		if st.Type == StickerPoll && validSticker(st) {
			out = append(out, pollSticker{Index: i, Options: len(st.Options)})
		}
	}
	return out
}
