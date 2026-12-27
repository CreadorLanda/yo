package bots

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/mail"
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
)

// The bot directory (#327): the verified bots anyone can browse, what a bot's
// profile says, and an owner's request to be verified. The team's side of a
// request, the queue and the decision, is in the admin module.
//
// Only verified bots are listed. Any other bot is reached by its link, and the
// app warns before adding it.

// Categories a bot can be listed under.
var categories = map[string]bool{"productivity": true, "moderation": true, "fun": true, "dev_tools": true}

var (
	ErrInvalidCategory = errors.New("invalid_category")
	ErrInvalidRequest  = errors.New("invalid_verification_request")
	ErrRequestPending  = errors.New("verification_pending")
	ErrNoRequest       = errors.New("verification_request_not_found")
)

const (
	directoryPage    = 30
	maxDirectoryPage = 50
	maxDeveloperName = 80
	maxLink          = 300
	maxRequestNote   = 1000
)

// DirectoryEntry is a bot as the directory lists it.
type DirectoryEntry struct {
	Bot
	Category string `json:"category"`
	// Groups is how many groups the bot is in.
	Groups int `json:"groups"`
}

// Profile is everything a person reads before trusting a bot. For a bot that
// is not verified the developer fields are empty: nobody has checked them.
type Profile struct {
	DirectoryEntry
	DeveloperName   string    `json:"developer_name"`
	Website         string    `json:"website"`
	PrivacyURL      string    `json:"privacy_url"`
	RequestedScopes []Scope   `json:"requested_scopes"`
	Commands        []Command `json:"commands"`
}

// VerificationRequest is an owner asking for the badge. The owner sees the
// answer and its reason, not who on the team gave it.
type VerificationRequest struct {
	ID              uuid.UUID  `json:"id"`
	Status          string     `json:"status"`
	Category        string     `json:"category"`
	DeveloperName   string     `json:"developer_name"`
	ContactEmail    string     `json:"contact_email"`
	Website         string     `json:"website"`
	PrivacyURL      string     `json:"privacy_url"`
	RequestedScopes []Scope    `json:"requested_scopes"`
	Note            string     `json:"note"`
	Reason          string     `json:"reason"`
	CreatedAt       time.Time  `json:"created_at"`
	DecidedAt       *time.Time `json:"decided_at,omitempty"`
}

// VerificationRequestBody is what an owner sends.
type VerificationRequestBody struct {
	Category        string  `json:"category"`
	DeveloperName   string  `json:"developer_name"`
	ContactEmail    string  `json:"contact_email"`
	Website         string  `json:"website"`
	PrivacyURL      string  `json:"privacy_url"`
	RequestedScopes []Scope `json:"requested_scopes"`
	Note            string  `json:"note"`
}

// ── Repository ──────────────────────────────────────────────────────────────

// Direct chats are installations too, but say nothing about how widely a bot
// is used that its developer could not make up alone.
const groupCount = `(SELECT COUNT(*) FROM bot_installations i JOIN chats c ON c.id = i.chat_id
	WHERE i.bot_id = b.user_id AND c.type = 'group')`

func botDest(b *Bot) []any {
	return []any{&b.ID, &b.Username, &b.DisplayName, &b.AvatarURL,
		&b.Description, &b.PrivacyMode, &b.Verified, &b.Verification, &b.OwnerID, &b.CreatedAt,
		&b.Suspended, &b.SuspendedReason}
}

// Directory lists verified bots that work, the most used first.
func (r *Repository) Directory(ctx context.Context, q, category string, limit, offset int) ([]DirectoryEntry, error) {
	pattern := ""
	if q != "" {
		pattern = "%" + strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(q) + "%"
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+botColumns+`, b.category, `+groupCount+` AS groups
		FROM bots b JOIN users u ON u.id = b.user_id
		WHERE b.verification <> 'none' AND b.suspended_at IS NULL
		  AND ($1::text = '' OR u.username ILIKE $1 OR u.display_name ILIKE $1 OR b.description ILIKE $1)
		  AND ($2::text = '' OR b.category = $2)
		ORDER BY groups DESC, u.username
		LIMIT $3 OFFSET $4
	`, pattern, category, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("bot directory: %w", err)
	}
	defer rows.Close()
	out := []DirectoryEntry{}
	for rows.Next() {
		var e DirectoryEntry
		if err := rows.Scan(append(botDest(&e.Bot), &e.Category, &e.Groups)...); err != nil {
			return nil, fmt.Errorf("scan bot directory: %w", err)
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

func (r *Repository) profile(ctx context.Context, id uuid.UUID) (Profile, error) {
	var p Profile
	var scopes []string
	err := r.db.QueryRow(ctx, `
		SELECT `+botColumns+`, b.category, `+groupCount+`,
			b.developer_name, b.website, b.privacy_url, b.requested_scopes
		FROM bots b JOIN users u ON u.id = b.user_id
		WHERE b.user_id = $1
	`, id).Scan(append(botDest(&p.Bot), &p.Category, &p.Groups,
		&p.DeveloperName, &p.Website, &p.PrivacyURL, &scopes)...)
	if errors.Is(err, pgx.ErrNoRows) {
		return Profile{}, ErrNotFound
	}
	if err != nil {
		return Profile{}, fmt.Errorf("bot profile: %w", err)
	}
	p.RequestedScopes = toScopes(scopes)
	return p, nil
}

const requestColumns = `id, status, category, developer_name, contact_email, website, privacy_url,
	requested_scopes, note, reason, created_at, decided_at`

func scanRequest(row pgx.Row) (VerificationRequest, error) {
	var v VerificationRequest
	var scopes []string
	err := row.Scan(&v.ID, &v.Status, &v.Category, &v.DeveloperName, &v.ContactEmail, &v.Website,
		&v.PrivacyURL, &scopes, &v.Note, &v.Reason, &v.CreatedAt, &v.DecidedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return VerificationRequest{}, ErrNoRequest
	}
	if err != nil {
		return VerificationRequest{}, fmt.Errorf("verification request: %w", err)
	}
	v.RequestedScopes = toScopes(scopes)
	return v, nil
}

func (r *Repository) insertRequest(ctx context.Context, botID uuid.UUID, b VerificationRequestBody) (VerificationRequest, error) {
	v, err := scanRequest(r.db.QueryRow(ctx, `
		INSERT INTO bot_verification_requests
			(bot_id, category, developer_name, contact_email, website, privacy_url, requested_scopes, note)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		RETURNING `+requestColumns,
		botID, b.Category, b.DeveloperName, b.ContactEmail, b.Website, b.PrivacyURL,
		scopeStrings(b.RequestedScopes), b.Note))
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return VerificationRequest{}, ErrRequestPending
	}
	return v, err
}

func (r *Repository) latestRequest(ctx context.Context, botID uuid.UUID) (VerificationRequest, error) {
	return scanRequest(r.db.QueryRow(ctx, `
		SELECT `+requestColumns+` FROM bot_verification_requests
		WHERE bot_id = $1 ORDER BY created_at DESC LIMIT 1
	`, botID))
}

func (r *Repository) withdrawRequest(ctx context.Context, botID uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE bot_verification_requests SET status = 'withdrawn', decided_at = NOW()
		WHERE bot_id = $1 AND status = 'pending'
	`, botID)
	if err != nil {
		return fmt.Errorf("withdraw verification request: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNoRequest
	}
	return nil
}

// ── Service ─────────────────────────────────────────────────────────────────

func (s *Service) Directory(ctx context.Context, q, category string, limit, offset int) ([]DirectoryEntry, error) {
	if category != "" && !categories[category] {
		return nil, ErrInvalidCategory
	}
	if limit <= 0 {
		limit = directoryPage
	}
	q = strings.TrimPrefix(strings.TrimSpace(q), "@")
	if utf8.RuneCountInString(q) > maxDeveloperName {
		return []DirectoryEntry{}, nil
	}
	return s.repo.Directory(ctx, q, category, min(limit, maxDirectoryPage), max(offset, 0))
}

// Profile is a bot's page, by id or username.
func (s *Service) Profile(ctx context.Context, idOrUsername string) (Profile, error) {
	bot, err := s.Public(ctx, idOrUsername)
	if err != nil {
		return Profile{}, err
	}
	p, err := s.repo.profile(ctx, bot.ID)
	if err != nil {
		return Profile{}, err
	}
	// The badge was taken away: what it vouched for goes with it.
	if !p.Verified {
		p.Category, p.DeveloperName, p.Website, p.PrivacyURL, p.RequestedScopes = "", "", "", "", []Scope{}
	}
	if p.Commands, err = s.repo.BotCommands(ctx, bot.ID, nil); err != nil {
		return Profile{}, err
	}
	return p, nil
}

// RequestVerification asks the team to verify a bot. A bot that already has
// the badge may ask again, to change what its profile says.
func (s *Service) RequestVerification(ctx context.Context, owner, botID uuid.UUID, body VerificationRequestBody) (VerificationRequest, error) {
	bot, err := s.owned(ctx, owner, botID)
	if err != nil {
		return VerificationRequest{}, err
	}
	if bot.Suspended {
		return VerificationRequest{}, ErrBotSuspended
	}
	body, err = cleanRequest(body)
	if err != nil {
		return VerificationRequest{}, err
	}
	return s.repo.insertRequest(ctx, botID, body)
}

// Request is the owner's latest request, or ErrNoRequest.
func (s *Service) Request(ctx context.Context, owner, botID uuid.UUID) (VerificationRequest, error) {
	if _, err := s.owned(ctx, owner, botID); err != nil {
		return VerificationRequest{}, err
	}
	return s.repo.latestRequest(ctx, botID)
}

func (s *Service) WithdrawRequest(ctx context.Context, owner, botID uuid.UUID) error {
	if _, err := s.owned(ctx, owner, botID); err != nil {
		return err
	}
	return s.repo.withdrawRequest(ctx, botID)
}

func cleanRequest(b VerificationRequestBody) (VerificationRequestBody, error) {
	b.DeveloperName = strings.TrimSpace(b.DeveloperName)
	b.ContactEmail = strings.TrimSpace(b.ContactEmail)
	b.Website = strings.TrimSpace(b.Website)
	b.PrivacyURL = strings.TrimSpace(b.PrivacyURL)
	b.Note = strings.TrimSpace(b.Note)
	bad := func(field string) (VerificationRequestBody, error) {
		return VerificationRequestBody{}, fmt.Errorf("%w: %s", ErrInvalidRequest, field)
	}
	if !categories[b.Category] {
		return bad("category")
	}
	if n := utf8.RuneCountInString(b.DeveloperName); n < 2 || n > maxDeveloperName {
		return bad("developer_name")
	}
	if a, err := mail.ParseAddress(b.ContactEmail); err != nil || a.Address != b.ContactEmail || len(b.ContactEmail) > 254 {
		return bad("contact_email")
	}
	if !publicLink(b.PrivacyURL) {
		return bad("privacy_url")
	}
	if b.Website != "" && !publicLink(b.Website) {
		return bad("website")
	}
	if utf8.RuneCountInString(b.Note) > maxRequestNote {
		return bad("note")
	}
	scopes, err := normalizeScopes(b.RequestedScopes)
	if err != nil {
		return bad("requested_scopes")
	}
	b.RequestedScopes = scopes
	return b, nil
}

// publicLink is an https address people can open: a named host, nothing hidden
// in front of it. The server never fetches it.
func publicLink(raw string) bool {
	if len(raw) > maxLink {
		return false
	}
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "https" && u.User == nil && strings.Contains(strings.Trim(u.Hostname(), "."), ".")
}

// hideOwner leaves out who owns the bot for anyone but its owner, so that the
// directory is not a list of everyone who wrote a verified bot.
func (b *Bot) hideOwner(viewer uuid.UUID) {
	if b.OwnerID != viewer {
		b.OwnerID = uuid.Nil
	}
}

// ── Controller ──────────────────────────────────────────────────────────────

// GetDirectory — GET /bots/directory?q=&category=&limit=&offset=
func (c *Controller) GetDirectory(ctx *gin.Context) {
	limit, _ := strconv.Atoi(ctx.Query("limit"))
	offset, _ := strconv.Atoi(ctx.Query("offset"))
	list, err := c.svc.Directory(ctx.Request.Context(), ctx.Query("q"), ctx.Query("category"), limit, offset)
	if err != nil {
		writeDirectoryErr(ctx, err)
		return
	}
	viewer := middleware.UserIDFrom(ctx)
	for i := range list {
		list[i].hideOwner(viewer)
	}
	ctx.JSON(http.StatusOK, gin.H{"items": list})
}

// GetProfile — GET /bots/:id/profile, by id or username.
func (c *Controller) GetProfile(ctx *gin.Context) {
	p, err := c.svc.Profile(ctx.Request.Context(), ctx.Param("id"))
	if err != nil {
		writeErr(ctx, err)
		return
	}
	p.hideOwner(middleware.UserIDFrom(ctx))
	ctx.JSON(http.StatusOK, p)
}

// GetRequest — GET /bots/:id/verification-request: the latest, or null.
func (c *Controller) GetRequest(ctx *gin.Context) {
	id, ok := paramUUID(ctx, "id")
	if !ok {
		return
	}
	v, err := c.svc.Request(ctx.Request.Context(), middleware.UserIDFrom(ctx), id)
	if errors.Is(err, ErrNoRequest) {
		ctx.JSON(http.StatusOK, gin.H{"request": nil})
		return
	}
	if err != nil {
		writeDirectoryErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"request": v})
}

// PostRequest — POST /bots/:id/verification-request
func (c *Controller) PostRequest(ctx *gin.Context) {
	id, ok := paramUUID(ctx, "id")
	if !ok {
		return
	}
	var body VerificationRequestBody
	if err := ctx.ShouldBindJSON(&body); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}
	v, err := c.svc.RequestVerification(ctx.Request.Context(), middleware.UserIDFrom(ctx), id, body)
	if err != nil {
		writeDirectoryErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusCreated, gin.H{"request": v})
}

// DeleteRequest — DELETE /bots/:id/verification-request
func (c *Controller) DeleteRequest(ctx *gin.Context) {
	id, ok := paramUUID(ctx, "id")
	if !ok {
		return
	}
	if err := c.svc.WithdrawRequest(ctx.Request.Context(), middleware.UserIDFrom(ctx), id); err != nil {
		writeDirectoryErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func writeDirectoryErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrInvalidRequest):
		// The field that is wrong, after the code.
		_, field, _ := strings.Cut(err.Error(), ": ")
		ctx.JSON(http.StatusBadRequest, gin.H{"error": ErrInvalidRequest.Error(), "field": field})
	case errors.Is(err, ErrInvalidCategory):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, ErrRequestPending):
		ctx.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	case errors.Is(err, ErrNoRequest):
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	default:
		writeErr(ctx, err)
	}
}
