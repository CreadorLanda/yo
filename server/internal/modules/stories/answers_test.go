package stories

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// TestQuestionAnswers covers the answers loop: a viewer answers, the author
// reads the answers with the question they belong to, nobody else can, and
// an answer can be shared on a story as a sticker.
func TestQuestionAnswers(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(pool), nil)

	author := createUser(t, pool, "qa_"+uuid.NewString()[:8])
	alice := createUser(t, pool, "qv_"+uuid.NewString()[:8])

	st, err := svc.Create(ctx, author, CreateRequest{
		Kind:       KindText,
		Caption:    `{"v":2,"text":"","stickers":[{"type":"poll","q":"A or B?","options":["A","B"]},{"type":"question","q":"Plans for today?"}]}`,
		Visibility: VisPublic,
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}

	answer := func(user uuid.UUID, sticker *int, body string) error {
		return svc.AnswerQuestion(ctx, st.ID, user, AnswerRequest{Sticker: sticker, Body: body})
	}
	one := 1
	zero := 0
	if err := answer(alice, &one, "  Beach  "); err != nil {
		t.Fatalf("alice answers: %v", err)
	}
	// No sticker named: the first question.
	if err := answer(alice, nil, "Then dinner"); err != nil {
		t.Fatalf("alice answers again: %v", err)
	}
	if err := answer(alice, &zero, "A poll is not a question"); !errors.Is(err, ErrNotQuestion) {
		t.Fatalf("answer to a poll: %v, want ErrNotQuestion", err)
	}
	if err := answer(alice, &one, "   "); !errors.Is(err, ErrEmptyBody) {
		t.Fatalf("empty answer: %v, want ErrEmptyBody", err)
	}
	if err := answer(alice, &one, strings.Repeat("x", MaxAnswerLen+1)); !errors.Is(err, ErrAnswerTooLong) {
		t.Fatalf("long answer: %v, want ErrAnswerTooLong", err)
	}
	if err := answer(author, &one, "Myself"); !errors.Is(err, ErrOwnStory) {
		t.Fatalf("author answers: %v, want ErrOwnStory", err)
	}

	list, err := svc.Answers(ctx, st.ID, author)
	if err != nil {
		t.Fatalf("Answers: %v", err)
	}
	if len(list) != 2 || list[0].Body != "Then dinner" || list[1].Body != "Beach" {
		t.Fatalf("answers = %+v", list)
	}
	if list[1].Question != "Plans for today?" || list[1].Sticker != 1 || list[1].UserID != alice {
		t.Fatalf("answer fields = %+v", list[1])
	}
	if _, err := svc.Answers(ctx, st.ID, alice); !errors.Is(err, ErrNotAuthor) {
		t.Fatalf("Answers by a viewer: %v, want ErrNotAuthor", err)
	}

	// Shared on a story: the question and the answer, no one's name.
	if _, err := svc.Create(ctx, author, CreateRequest{
		Kind:       KindText,
		Caption:    `{"v":2,"text":"","stickers":[{"type":"answer","q":"Plans for today?","answer":"Beach"}]}`,
		Visibility: VisPublic,
	}); err != nil {
		t.Fatalf("share an answer: %v", err)
	}
	if _, err := svc.Create(ctx, author, CreateRequest{
		Kind:       KindText,
		Caption:    `{"v":2,"text":"","stickers":[{"type":"answer","q":"Plans for today?","answer":""}]}`,
		Visibility: VisPublic,
	}); err == nil {
		t.Fatal("an answer sticker without an answer was accepted")
	}
}
