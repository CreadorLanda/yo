package messages

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// ErrCardNotTaken means the message can no longer get a card: it has one
// already, it was edited since, it is too old, or it is not a text.
var ErrCardNotTaken = errors.New("card_not_taken")

// AddCard gives a text message that was sent without its link card the same
// message with the card in it (sender only).
//
// It goes once, within a day, and only to a message nobody has edited. The
// server cannot read either version, so it cannot check that the words are the
// same; the reading app keeps the words it already had and takes only the card.
// Nobody is notified a second time.
func (s *Service) AddCard(ctx context.Context, chatID, userID uuid.UUID, msgID int64, content string) (Message, error) {
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return Message{}, err
	}
	existing, err := s.repo.GetMessage(ctx, chatID, msgID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrMessageNotFound
		}
		return Message{}, err
	}
	if existing.DeletedAt != nil {
		return Message{}, ErrMessageNotFound
	}
	if existing.SenderID == nil || *existing.SenderID != userID {
		return Message{}, ErrNotSender
	}
	chat, err := s.repo.GetChat(ctx, chatID)
	if err != nil {
		return Message{}, err
	}
	if !validateEnvelopeForChat(content, userID, chat.Type) {
		return Message{}, envelopeError(content)
	}
	if err := s.repo.AddCard(ctx, chatID, userID, msgID, content); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Message{}, ErrCardNotTaken
		}
		return Message{}, err
	}
	msg, err := s.getMessage(ctx, chatID, msgID)
	if err != nil {
		return Message{}, err
	}
	// The event an app from before this already knows: it draws what came.
	s.broadcast(ctx, chatID, "message.edited", msg)
	return msg, nil
}
