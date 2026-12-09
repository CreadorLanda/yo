package stories

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
)

// MaxAnswerLen bounds one answer to a question sticker, in characters.
const MaxAnswerLen = 500

var (
	// ErrNotQuestion is an answer to a story, or a sticker, that is not a
	// question.
	ErrNotQuestion = errors.New("story_has_no_question")
	// ErrAnswerTooLong is an answer past MaxAnswerLen.
	ErrAnswerTooLong = errors.New("answer_too_long")
)

// AnswerRequest answers one question sticker on a story.
type AnswerRequest struct {
	// Sticker is the question's index in the sticker list. Absent means the
	// story's first question.
	Sticker *int   `json:"sticker"`
	Body    string `json:"body" binding:"required"`
}

// Answer is one answer to a question on a story, as its author reads it.
type Answer struct {
	ID          int64     `json:"id"`
	Sticker     int       `json:"sticker"`
	Question    string    `json:"question"`
	Body        string    `json:"body"`
	UserID      uuid.UUID `json:"user_id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name,omitempty"`
	AvatarURI   string    `json:"avatar_uri,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
}

// questionsOf maps each question sticker's index to its question.
func questionsOf(kind Kind, caption string) map[int]string {
	out := map[int]string{}
	for i, st := range stickersOf(kind, caption) {
		if st.Type == StickerQuestion && strings.TrimSpace(st.Question) != "" {
			out[i] = st.Question
		}
	}
	return out
}

// AnswerQuestion records the caller's answer to a question on a story.
//
// Reading the story first applies its audience: someone who may not see it
// gets ErrNotFound. The author cannot answer their own question.
func (s *Service) AnswerQuestion(ctx context.Context, id, user uuid.UUID, req AnswerRequest) error {
	st, err := s.Get(ctx, id, user)
	if err != nil {
		return err
	}
	if st.IsOwn {
		return ErrOwnStory
	}
	questions := questionsOf(st.Kind, st.Caption)
	if len(questions) == 0 {
		return ErrNotQuestion
	}
	sticker := -1
	if req.Sticker != nil {
		if _, ok := questions[*req.Sticker]; !ok {
			return ErrNotQuestion
		}
		sticker = *req.Sticker
	} else {
		for i := range questions {
			if sticker < 0 || i < sticker {
				sticker = i
			}
		}
	}
	body := strings.TrimSpace(req.Body)
	if body == "" {
		return ErrEmptyBody
	}
	if len([]rune(body)) > MaxAnswerLen {
		return ErrAnswerTooLong
	}
	return s.repo.AddAnswer(ctx, id, user, sticker, body)
}

// Answers lists the answers to a story's questions, newest first. For the
// author only: who answered what is as private as who watched.
func (s *Service) Answers(ctx context.Context, id, user uuid.UUID) ([]Answer, error) {
	st, err := s.Get(ctx, id, user)
	if err != nil {
		return nil, err
	}
	if !st.IsOwn {
		return nil, ErrNotAuthor
	}
	list, err := s.repo.Answers(ctx, id)
	if err != nil {
		return nil, err
	}
	questions := questionsOf(st.Kind, st.Caption)
	for i := range list {
		list[i].Question = questions[list[i].Sticker]
	}
	return list, nil
}
