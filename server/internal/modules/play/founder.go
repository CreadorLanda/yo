package play

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/livekit"
)

// Helio is a founder of Zwo, played by a chess program. It is nobody's account:
// it has no chat, no profile and no place in the ranking.
const Helio = "helio"

const (
	// founderWaits is the most a move waits, with others before it in the queue.
	founderWaits = 5 * time.Second
	// founderMoves is longer than any game of chess is.
	founderMoves = 1200
)

// Mover plays chess: its move after these ones, written like "e2e4".
type Mover interface {
	Best(ctx context.Context, moves []string) (string, error)
}

// WithFounder lets people play against Helio. Without it he is not offered.
func (s *Service) WithFounder(m Mover) *Service { s.mover = m; return s }

// WithOpenings gives him a way of his own to begin. Without it the engine plays from the first move.
func (s *Service) WithOpenings(o *Openings) *Service { s.openings = o; return s }

func (s *Service) founders() []string {
	if s.mover == nil {
		return nil
	}
	return []string{Helio}
}

// FounderGame is a game against a founder after his move.
type FounderGame struct {
	// Moves is the whole game, for the next request.
	Moves []string `json:"moves"`
	Match Match    `json:"match"`
	// ThoughtMS is how long he took.
	ThoughtMS int64 `json:"thought_ms"`
}

// PlayFounder reads the game from its start and plays his move when it is his
// turn. The phone keeps the game and sends all of it each time: there is nothing
// to win by lying, and here there is nothing to store.
func (s *Service) PlayFounder(ctx context.Context, user uuid.UUID, name string, white bool, moves []string) (FounderGame, error) {
	if s.mover == nil || name != Helio {
		return FounderGame{}, ErrFounderAway
	}
	if len(moves) > founderMoves {
		return FounderGame{}, ErrInvalid
	}
	me := user.String()
	players := [2]string{me, Helio}
	if !white {
		players = [2]string{Helio, me}
	}
	now := s.now()
	read := func() (json.RawMessage, engine.Status, error) {
		state, err := engine.ChessFrom(players, moves, now)
		if err != nil {
			return nil, engine.Status{}, err
		}
		status, err := chess.Status(state)
		return state, status, err
	}
	state, status, err := read()
	if err != nil {
		return FounderGame{}, err
	}
	var thought time.Duration
	if !status.Over && status.Turn == Helio {
		began := time.Now()
		wait, cancel := context.WithTimeout(ctx, founderWaits)
		defer cancel()
		move, err := s.openings.next(state, s.rnd), error(nil)
		if move == "" {
			move, err = s.mover.Best(wait, moves)
		}
		if err != nil {
			// Somebody who closed the game is no news.
			if !errors.Is(err, context.Canceled) {
				log.Ctx(ctx).Error().Err(err).Msg("chess engine did not answer")
			}
			return FounderGame{}, ErrFounderAway
		}
		thought = time.Since(began)
		moves = append(moves[:len(moves):len(moves)], move)
		if state, status, err = read(); err != nil {
			return FounderGame{}, fmt.Errorf("move of the engine, %s: %w", move, err)
		}
	}
	view, err := chess.View(state, me)
	if err != nil {
		return FounderGame{}, err
	}
	if moves == nil {
		moves = []string{}
	}
	return FounderGame{
		Moves: moves, ThoughtMS: thought.Milliseconds(),
		Match: Match{View: view, Turn: status.Turn, Over: status.Over, Winner: status.Winner, Reason: status.Reason},
	}, nil
}

var chess = func() engine.Rules {
	r, err := engine.Get(engine.GameChess)
	if err != nil {
		panic(err)
	}
	return r
}()

func (c *Controller) PostFounder(ctx *gin.Context) {
	var req struct {
		White bool     `json:"white"`
		Moves []string `json:"moves"`
	}
	if bind(ctx, &req) {
		g, err := c.svc.PlayFounder(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("name"), req.White, req.Moves)
		reply(ctx, g, err)
	}
}

// chatRoomName is the voice of a game that is played in the messages of a chat,
// and has no table.
func chatRoomName(chat uuid.UUID) string { return "play-chat:" + chat.String() }

// ChatVoice lets someone talk with the others of a chat while they play in it.
// Voice alone: nobody asked to be seen.
func (s *Service) ChatVoice(ctx context.Context, chat, user uuid.UUID) (MediaGrant, error) {
	if s.signer == nil || !s.signer.Enabled() {
		return MediaGrant{}, ErrMediaOff
	}
	in, err := s.repo.MayTalk(ctx, chat, user)
	if err != nil {
		return MediaGrant{}, err
	}
	if !in {
		return MediaGrant{}, ErrNoTable
	}
	role := livekit.Broadcaster.Audio()
	token, _, err := s.signer.Sign(user.String(), s.name(ctx, user), chatRoomName(chat), role)
	if err != nil {
		return MediaGrant{}, fmt.Errorf("sign voice token: %w", err)
	}
	return MediaGrant{URL: s.signer.URL(), Token: token, Publish: true}, nil
}

func (c *Controller) GetChatVoice(ctx *gin.Context) {
	withTable(ctx, func(chat, user uuid.UUID) {
		g, err := c.svc.ChatVoice(ctx.Request.Context(), chat, user)
		reply(ctx, g, err)
	})
}
