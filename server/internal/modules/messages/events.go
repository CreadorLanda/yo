package messages

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/eventtime"
)

// Calendar events in groups (#336). The message holds what the event is, sealed;
// next to it the server keeps when it is and who answered what.

var (
	// ErrInvalidEvent: a schedule no calendar would hold, or one on a message
	// that is not a group's event.
	ErrInvalidEvent = errors.New("invalid_event")
	ErrInvalidRSVP  = errors.New("invalid_rsvp")
)

// EventTally is who is going, in numbers, and what the caller answered.
type EventTally struct {
	Counts EventCounts `json:"counts"`
	// Mine is "going", "maybe", "no", or "" before any answer.
	Mine string `json:"mine"`
}

type EventCounts struct {
	Going int `json:"going"`
	Maybe int `json:"maybe"`
	No    int `json:"no"`
}

func checkEvent(req SendMessageRequest, msgType MessageType, chatType ChatType) error {
	if req.Event == nil {
		return nil
	}
	if msgType != MsgEvent || chatType != ChatGroup || req.Event.Validate(time.Now()) != nil {
		return ErrInvalidEvent
	}
	return nil
}

// AnswerEvent records whether the caller is going. An empty answer takes back
// the one given.
func (s *Service) AnswerEvent(ctx context.Context, chatID, userID uuid.UUID, msgID int64, answer string) (*EventTally, error) {
	switch answer {
	case "", "going", "maybe", "no":
	default:
		return nil, ErrInvalidRSVP
	}
	if err := s.requireParticipant(ctx, chatID, userID); err != nil {
		return nil, err
	}
	if err := s.repo.SetEventAnswer(ctx, chatID, msgID, userID, answer); err != nil {
		return nil, err
	}
	tallies, err := s.repo.EventTallies(ctx, []int64{msgID}, userID)
	if err != nil {
		return nil, err
	}
	t := tallies[msgID]
	if t == nil {
		return nil, ErrMessageNotFound
	}
	s.tellAnswer(ctx, chatID, userID, msgID, *t)
	return t, nil
}

// tellAnswer sends everyone the new numbers. What somebody answered goes only
// to that person's own devices.
func (s *Service) tellAnswer(ctx context.Context, chatID, userID uuid.UUID, msgID int64, t EventTally) {
	if s.hub == nil {
		return
	}
	ids, err := s.repo.ParticipantIDs(ctx, chatID)
	if err != nil {
		return
	}
	others := make([]uuid.UUID, 0, len(ids))
	for _, id := range ids {
		if id != userID {
			others = append(others, id)
		}
	}
	if len(others) > 0 {
		s.hub.PublishJSON(others, "event.rsvp", chatID.String(), map[string]any{
			"message_id": msgID, "counts": t.Counts,
		})
	}
	s.tellMine(chatID, userID, msgID, t)
}

func (s *Service) tellMine(chatID, userID uuid.UUID, msgID int64, t EventTally) {
	if s.hub == nil {
		return
	}
	s.hub.PublishJSON([]uuid.UUID{userID}, "event.rsvp", chatID.String(), map[string]any{
		"message_id": msgID, "counts": t.Counts, "mine": t.Mine,
	})
}

// eventTally is one event's numbers, nil when they cannot be read: the message
// is worth sending without them.
func (s *Service) eventTally(ctx context.Context, msgID int64, userID uuid.UUID) *EventTally {
	tallies, err := s.repo.EventTallies(ctx, []int64{msgID}, userID)
	if err != nil {
		return nil
	}
	return tallies[msgID]
}

func (s *Service) attachEventTallies(ctx context.Context, userID uuid.UUID, msgs []Message) {
	var ids []int64
	for i := range msgs {
		if msgs[i].MessageType == MsgEvent {
			ids = append(ids, msgs[i].ID)
		}
	}
	if len(ids) == 0 {
		return
	}
	tallies, err := s.repo.EventTallies(ctx, ids, userID)
	if err != nil {
		return // like a poll's: never fail a history load over them
	}
	for i := range msgs {
		if t := tallies[msgs[i].ID]; t != nil {
			msgs[i].EventRSVP = t
		}
	}
}

// insertEvent keeps an event's times with its message, and whoever made it is
// going.
func insertEvent(ctx context.Context, tx pgx.Tx, msgID int64, senderID uuid.UUID, s eventtime.Schedule) error {
	var fireAt *time.Time
	var fireKind *string
	if at, kind, ok := s.NextFire(time.Now()); ok {
		k := string(kind)
		fireAt, fireKind = &at, &k
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO message_events (message_id, starts_at, ends_at, time_zone, repeat, reminder_minutes, fire_at, fire_kind)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, msgID, s.StartsAt, s.EndsAt, s.TimeZone, string(s.Repeat), s.ReminderMinutes, fireAt, fireKind); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO message_event_rsvps (message_id, user_id, answer) VALUES ($1, $2, 'going')
	`, msgID, senderID)
	return err
}

// SetEventAnswer writes the answer, or ErrMessageNotFound when there is no such
// event for this person to answer.
func (r *Repository) SetEventAnswer(ctx context.Context, chatID uuid.UUID, msgID int64, userID uuid.UUID, answer string) error {
	var found bool
	if err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM message_events e
			JOIN messages m ON m.id = e.message_id
			JOIN chat_participants cpv ON cpv.chat_id = m.chat_id AND cpv.user_id = $1
			WHERE m.id = $2 AND m.chat_id = $3 AND m.deleted_at IS NULL
			  AND (m.expires_at IS NULL OR m.expires_at > NOW())
			  `+visibleToReader+`)
	`, userID, msgID, chatID).Scan(&found); err != nil {
		return err
	}
	if !found {
		return ErrMessageNotFound
	}
	if answer == "" {
		_, err := r.db.Exec(ctx, `DELETE FROM message_event_rsvps WHERE message_id = $1 AND user_id = $2`, msgID, userID)
		return err
	}
	_, err := r.db.Exec(ctx, `
		INSERT INTO message_event_rsvps (message_id, user_id, answer) VALUES ($1, $2, $3)
		ON CONFLICT (message_id, user_id) DO UPDATE SET answer = EXCLUDED.answer, updated_at = NOW()
	`, msgID, userID, answer)
	return err
}

// EventTallies counts the answers of whoever is still in the group. An event
// nobody answered is there with zeros; a message without times is not.
func (r *Repository) EventTallies(ctx context.Context, messageIDs []int64, userID uuid.UUID) (map[int64]*EventTally, error) {
	rows, err := r.db.Query(ctx, `
		SELECT e.message_id,
		       count(*) FILTER (WHERE a.answer = 'going'),
		       count(*) FILTER (WHERE a.answer = 'maybe'),
		       count(*) FILTER (WHERE a.answer = 'no'),
		       COALESCE(max(a.answer) FILTER (WHERE a.user_id = $2), '')
		FROM message_events e
		JOIN messages m ON m.id = e.message_id
		LEFT JOIN (message_event_rsvps a JOIN chat_participants cp ON cp.user_id = a.user_id)
		       ON a.message_id = e.message_id AND cp.chat_id = m.chat_id
		WHERE e.message_id = ANY($1)
		GROUP BY e.message_id
	`, messageIDs, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[int64]*EventTally{}
	for rows.Next() {
		var id int64
		var t EventTally
		if err := rows.Scan(&id, &t.Counts.Going, &t.Counts.Maybe, &t.Counts.No, &t.Mine); err != nil {
			return nil, err
		}
		out[id] = &t
	}
	return out, rows.Err()
}

// PutEventAnswer: PUT /chats/:id/messages/:mid/rsvp
func (c *Controller) PutEventAnswer(ctx *gin.Context) {
	chatID, msgID, ok := parseChatMsg(ctx)
	if !ok {
		return
	}
	var req struct {
		Answer string `json:"answer"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_payload"})
		return
	}
	tally, err := c.svc.AnswerEvent(ctx.Request.Context(), chatID, middleware.UserIDFrom(ctx), msgID, req.Answer)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, tally)
}
