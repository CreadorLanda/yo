package creators

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/packstore"
)

type Controller struct {
	svc *Service
	// member is who of the team is asking, on the routes of the panel.
	member  func(*gin.Context) Member
	sending few
}

// few counts what each creator has going on at this moment.
type few struct {
	mu sync.Mutex
	of map[uuid.UUID]int
}

func (f *few) enter(who uuid.UUID, most int) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.of[who] >= most {
		return false
	}
	if f.of == nil {
		f.of = map[uuid.UUID]int{}
	}
	f.of[who]++
	return true
}

func (f *few) leave(who uuid.UUID) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.of[who]--; f.of[who] == 0 {
		delete(f.of, who)
	}
}

func NewController(svc *Service, member func(*gin.Context) Member) *Controller {
	return &Controller{svc: svc, member: member}
}

// ── answers ─────────────────────────────────────────────────────────────────

var statuses = map[error]int{
	ErrOff:      http.StatusServiceUnavailable,
	ErrNotFound: http.StatusNotFound, ErrInvalid: http.StatusBadRequest, ErrForbidden: http.StatusForbidden, ErrLimited: http.StatusTooManyRequests,
	ErrNotCreator: http.StatusForbidden, ErrClosed: http.StatusForbidden, ErrNotOpen: http.StatusForbidden, ErrAlready: http.StatusConflict,
	ErrHandle: http.StatusBadRequest, ErrHandleTaken: http.StatusConflict, ErrTerms: http.StatusConflict, ErrAvatar: http.StatusBadRequest,
	ErrToken: http.StatusUnauthorized, ErrDenied: http.StatusForbidden, ErrExpired: http.StatusGone, ErrTooMany: http.StatusConflict,
	ErrTaken: http.StatusConflict, ErrKind: http.StatusConflict, ErrBusy: http.StatusConflict, ErrStorage: http.StatusInsufficientStorage,
	ErrState: http.StatusConflict, ErrFilesGone: http.StatusGone, ErrOffForGood: http.StatusConflict, ErrTestingOff: http.StatusForbidden, ErrNotTesting: http.StatusForbidden,
	ErrNotAsked: http.StatusForbidden, ErrImpossible: http.StatusUnprocessableEntity, ErrTooBig: http.StatusRequestEntityTooLarge, ErrReasonNeeded: http.StatusBadRequest,

	packstore.ErrTooMuch: http.StatusRequestEntityTooLarge, packstore.ErrHash: http.StatusUnprocessableEntity, packstore.ErrDisk: http.StatusInsufficientStorage,
	// What is asked for by a hash that is no hash is not there.
	packstore.ErrName: http.StatusNotFound,
}

// notText is how the database says that some letters are none, such as a zero byte or
// half of one. They can only have come from outside.
var notText = []string{"22021", "22P05"}

// writeErr says what went wrong in one word, and with what there is to know to
// put it right.
func writeErr(ctx *gin.Context, err error) {
	var (
		refused    *RefusedByChecks
		incomplete *Incomplete
		low        *TooLow
		older      *Older
		tooLong    *http.MaxBytesError
		odd        *pgconn.PgError
	)
	switch {
	case errors.As(err, &refused):
		ctx.AbortWithStatusJSON(http.StatusUnprocessableEntity, gin.H{"error": "refused", "findings": refused.Findings})
		return
	case errors.As(err, &incomplete):
		ctx.AbortWithStatusJSON(http.StatusConflict, gin.H{"error": "incomplete", "missing": incomplete.Missing})
		return
	case errors.As(err, &low):
		ctx.AbortWithStatusJSON(http.StatusConflict, gin.H{"error": "release_too_low", "last": low.Last})
		return
	case errors.As(err, &older):
		ctx.AbortWithStatusJSON(http.StatusConflict, gin.H{"error": "older", "data": older.Kept.Data, "turn": older.Kept.Turn})
		return
	case errors.As(err, &tooLong):
		err = ErrTooBig
	case errors.As(err, &odd) && slices.Contains(notText, odd.Code):
		err = ErrInvalid
	}
	for known, status := range statuses {
		if errors.Is(err, known) {
			ctx.AbortWithStatusJSON(status, gin.H{"error": known.Error()})
			return
		}
	}
	if ctx.Request.Context().Err() == nil {
		log.Error().Err(err).Str("path", ctx.FullPath()).Msg("creators: request failed")
	}
	ctx.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "internal_error"})
}

func reply(ctx *gin.Context, status int, body any, err error) {
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(status, body)
}

func done(ctx *gin.Context, err error) {
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

// bind reads a body of up to most bytes.
func bind(ctx *gin.Context, most int64, into any) bool {
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, most)
	if err := json.NewDecoder(ctx.Request.Body).Decode(into); err != nil {
		var tooLong *http.MaxBytesError
		if errors.As(err, &tooLong) {
			writeErr(ctx, ErrTooBig)
		} else {
			writeErr(ctx, ErrInvalid)
		}
		return false
	}
	return true
}

const (
	little = 16 << 10
	// A list of two thousand files with their hashes.
	long = 1 << 20
)

func id(ctx *gin.Context, name string) (uuid.UUID, bool) {
	raw := ctx.Param(name)
	v, err := uuid.Parse(raw)
	if err != nil || len(raw) != 36 {
		writeErr(ctx, ErrNotFound)
		return uuid.Nil, false
	}
	return v, true
}

func number(ctx *gin.Context, name string) int {
	n, _ := strconv.Atoi(ctx.Query(name))
	return n
}

// ── who is asking ───────────────────────────────────────────────────────────

const (
	ctxCreator  = "creators.creator"
	ctxComputer = "creators.computer"
	// A game of two thousand files is as many requests, and more when they are big.
	writesPerMinute = 6000
	// blocksAtOnce is how many files somebody may be in the middle of sending. A block
	// has ten minutes to arrive, so without it one account could hold every line.
	blocksAtOnce = 24
)

func creator(ctx *gin.Context) Creator { return ctx.MustGet(ctxCreator).(Creator) }

// WithToken lets a computer that is signed in through as its creator. Anybody else
// goes on to person, which is how people sign in everywhere.
func (c *Controller) WithToken(person gin.HandlerFunc) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		header := ctx.GetHeader("Authorization")
		if !strings.HasPrefix(header, "Creator ") {
			person(ctx)
			return
		}
		who, computer, err := c.svc.Authenticate(ctx.Request.Context(), header)
		if err != nil {
			writeErr(ctx, err)
			return
		}
		ctx.Set(ctxCreator, who)
		ctx.Set(ctxComputer, computer)
		ctx.Next()
	}
}

// OnlyCreators comes after it.
func (c *Controller) OnlyCreators(ctx *gin.Context) {
	if !c.svc.On() {
		writeErr(ctx, ErrOff)
		return
	}
	if _, ok := ctx.Get(ctxCreator); !ok {
		who, _, err := c.svc.Me(ctx.Request.Context(), middleware.UserIDFrom(ctx))
		if err == nil && who == nil {
			err = ErrNotCreator
		}
		if err != nil {
			writeErr(ctx, err)
			return
		}
		ctx.Set(ctxCreator, *who)
	}
	who := creator(ctx)
	if who.ClosedAt != nil {
		writeErr(ctx, ErrClosed)
		return
	}
	if ctx.Request.Method != http.MethodGet && c.svc.limited(ctx.Request.Context(), "writes:"+who.ID.String(), writesPerMinute, time.Minute) {
		ctx.Header("Retry-After", "60")
		writeErr(ctx, ErrLimited)
		return
	}
	ctx.Next()
}

// OnlyWhenOn is for the side of creators on a server that cannot sign.
func (c *Controller) OnlyWhenOn(ctx *gin.Context) {
	if !c.svc.On() {
		writeErr(ctx, ErrOff)
		return
	}
	ctx.Next()
}

// ── the account ─────────────────────────────────────────────────────────────

func (c *Controller) GetMe(ctx *gin.Context) {
	who, open, err := c.svc.Me(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	out := gin.H{"creator": nil, "open": open, "terms": Terms}
	if who != nil {
		out["creator"] = who.own()
	}
	ctx.JSON(http.StatusOK, out)
}

func (c *Controller) PostMe(ctx *gin.Context) {
	var req Join
	if !bind(ctx, little, &req) {
		return
	}
	who, err := c.svc.Become(ctx.Request.Context(), middleware.UserIDFrom(ctx), req)
	reply(ctx, http.StatusCreated, gin.H{"creator": who.own()}, err)
}

func (c *Controller) PatchMe(ctx *gin.Context) {
	var req struct {
		Change
		Avatar json.RawMessage `json:"avatar_media_id"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	ch := req.Change
	switch {
	case string(req.Avatar) == "null":
		ch.NoAvatar = true
	case len(req.Avatar) > 0:
		if json.Unmarshal(req.Avatar, &ch.AvatarID) != nil {
			writeErr(ctx, ErrAvatar)
			return
		}
	}
	who, _, err := c.svc.Me(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	if err == nil && who == nil {
		err = ErrNotCreator
	}
	if err != nil {
		writeErr(ctx, err)
		return
	}
	if who.ClosedAt != nil {
		writeErr(ctx, ErrClosed)
		return
	}
	now, err := c.svc.Update(ctx.Request.Context(), *who, ch)
	reply(ctx, http.StatusOK, gin.H{"creator": now.own()}, err)
}

// GetSaid is what somebody wrote to the team.
func (c *Controller) GetSaid(ctx *gin.Context) {
	list, err := c.svc.SaidBy(ctx.Request.Context(), middleware.UserIDFrom(ctx))
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) PostSaid(ctx *gin.Context) {
	var req Say
	if !bind(ctx, little, &req) {
		return
	}
	done(ctx, c.svc.Say(ctx.Request.Context(), middleware.UserIDFrom(ctx), req))
}

func (c *Controller) GetByHandle(ctx *gin.Context) {
	who, items, blocked, err := c.svc.Of(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("handle"))
	reply(ctx, http.StatusOK, gin.H{"creator": who, "items": items, "blocked": blocked}, err)
}

func (c *Controller) PutCreatorBlock(ctx *gin.Context) {
	done(ctx, c.svc.BlockCreator(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("handle"), true))
}

func (c *Controller) DeleteCreatorBlock(ctx *gin.Context) {
	done(ctx, c.svc.BlockCreator(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("handle"), false))
}

// ── computers ───────────────────────────────────────────────────────────────

func (c *Controller) PostLogin(ctx *gin.Context) {
	var req struct {
		Name string `json:"name"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	a, err := c.svc.Ask(ctx.Request.Context(), req.Name, ctx.ClientIP())
	ctx.Header("Cache-Control", "no-store")
	reply(ctx, http.StatusOK, a, err)
}

func (c *Controller) PostPoll(ctx *gin.Context) {
	var req struct {
		Secret string `json:"secret"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	in, err := c.svc.Poll(ctx.Request.Context(), req.Secret)
	ctx.Header("Cache-Control", "no-store")
	if errors.Is(err, errWaiting) {
		ctx.JSON(http.StatusAccepted, gin.H{})
		return
	}
	reply(ctx, http.StatusOK, in, err)
}

func (c *Controller) GetAsking(ctx *gin.Context) {
	a, err := c.svc.Asking(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("code"), ctx.ClientIP())
	reply(ctx, http.StatusOK, a, err)
}

func (c *Controller) PostAnswer(ctx *gin.Context) {
	var req struct {
		Allow *bool `json:"allow"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	if req.Allow == nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	done(ctx, c.svc.Answer(ctx.Request.Context(), middleware.UserIDFrom(ctx), ctx.Param("code"), *req.Allow))
}

func (c *Controller) GetComputers(ctx *gin.Context) {
	list, err := c.svc.Computers(ctx.Request.Context(), creator(ctx).ID)
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) DeleteComputer(ctx *gin.Context) {
	if computer, ok := id(ctx, "id"); ok {
		done(ctx, c.svc.SignOut(ctx.Request.Context(), creator(ctx).ID, computer))
	}
}

// GetThis tells a computer who it is signed in as.
func (c *Controller) GetThis(ctx *gin.Context) {
	computer, _ := ctx.Get(ctxComputer)
	ctx.JSON(http.StatusOK, gin.H{"creator": creator(ctx).own(), "computer": computer})
}

// DeleteThis signs out the computer that asks.
func (c *Controller) DeleteThis(ctx *gin.Context) {
	computer, ok := ctx.Get(ctxComputer)
	if !ok {
		writeErr(ctx, ErrNotFound)
		return
	}
	done(ctx, c.svc.SignOut(ctx.Request.Context(), creator(ctx).ID, computer.(uuid.UUID)))
}

// ── sending ─────────────────────────────────────────────────────────────────

func (c *Controller) PostUpload(ctx *gin.Context) {
	var req Start
	if !bind(ctx, long, &req) {
		return
	}
	s, err := c.svc.Begin(ctx.Request.Context(), creator(ctx), req)
	reply(ctx, http.StatusCreated, s, err)
}

// PutFile takes a block. What it answers is always how much there is, so that a
// client that lost its place finds it.
func (c *Controller) PutFile(ctx *gin.Context) {
	upload, ok := id(ctx, "id")
	if !ok {
		return
	}
	offset, err := strconv.ParseInt(ctx.DefaultQuery("offset", "0"), 10, 64)
	if err != nil || offset < 0 {
		writeErr(ctx, ErrInvalid)
		return
	}
	if ctx.ContentType() != "application/octet-stream" {
		// As anything else it would be held to the size of a small text.
		ctx.AbortWithStatusJSON(http.StatusUnsupportedMediaType, gin.H{"error": "octet_stream"})
		return
	}
	if ctx.Request.ContentLength > Block {
		writeErr(ctx, ErrTooBig)
		return
	}
	who := creator(ctx).ID
	if !c.sending.enter(who, blocksAtOnce) {
		ctx.Header("Retry-After", "2")
		writeErr(ctx, ErrLimited)
		return
	}
	defer c.sending.leave(who)
	// Eight megabytes on a slow line take longer than a request has.
	const slowest = 10 * time.Minute
	rc := http.NewResponseController(ctx.Writer)
	_ = rc.SetReadDeadline(time.Now().Add(slowest))
	_ = rc.SetWriteDeadline(time.Now().Add(slowest + time.Minute))
	// Read to its end also when it does not fit where the file is: a line that is cut while a block goes up says nothing to whoever sent
	// it, and the answer has where to go on from.
	defer func() { _, _ = io.CopyN(io.Discard, ctx.Request.Body, Block) }()
	body := http.MaxBytesReader(ctx.Writer, ctx.Request.Body, Block)
	received, size, err := c.svc.Put(ctx.Request.Context(), creator(ctx), upload, ctx.Param("sha256"), offset, body)
	if errors.Is(err, packstore.ErrOffset) {
		ctx.JSON(http.StatusConflict, gin.H{"error": "offset", "received": received})
		return
	}
	reply(ctx, http.StatusOK, gin.H{"received": received, "size": size}, err)
}

func (c *Controller) PostComplete(ctx *gin.Context) {
	upload, ok := id(ctx, "id")
	if !ok {
		return
	}
	// Looking through a hundred megabytes takes seconds, and more when others are sending too.
	_ = http.NewResponseController(ctx.Writer).SetWriteDeadline(time.Now().Add(5 * time.Minute))
	v, err := c.svc.Finish(ctx.Request.Context(), creator(ctx), upload)
	reply(ctx, http.StatusOK, gin.H{"version": v, "findings": v.Findings}, err)
}

// ── what was sent ───────────────────────────────────────────────────────────

func (c *Controller) GetMine(ctx *gin.Context) {
	list, err := c.svc.Mine(ctx.Request.Context(), creator(ctx))
	reply(ctx, http.StatusOK, gin.H{"items": list}, err)
}

func (c *Controller) GetOneOfMine(ctx *gin.Context) {
	m, err := c.svc.One(ctx.Request.Context(), creator(ctx), ctx.Param("id"))
	reply(ctx, http.StatusOK, m, err)
}

func (c *Controller) PostWithdraw(ctx *gin.Context) {
	if build, ok := id(ctx, "build"); ok {
		done(ctx, c.svc.Withdraw(ctx.Request.Context(), creator(ctx), build))
	}
}

func (c *Controller) PostPublish(ctx *gin.Context) {
	if build, ok := id(ctx, "build"); ok {
		done(ctx, c.svc.Publish(ctx.Request.Context(), creator(ctx), build))
	}
}

func (c *Controller) PostListed(ctx *gin.Context) {
	var req struct {
		Listed *bool `json:"listed"`
	}
	if !bind(ctx, little, &req) {
		return
	}
	if req.Listed == nil {
		writeErr(ctx, ErrInvalid)
		return
	}
	done(ctx, c.svc.List(ctx.Request.Context(), creator(ctx), ctx.Param("id"), *req.Listed))
}
