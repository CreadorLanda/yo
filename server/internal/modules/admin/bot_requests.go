package admin

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/activityfeed"
)

// The review of bots that ask for the badge (#327): the queue, and a decision
// that gives the badge, fills the bot's page in the directory, writes the audit
// log and tells the owner.

var (
	ErrNotOpen             = errors.New("request_not_pending")
	ErrInvalidStatus       = errors.New("invalid_status")
	ErrChecklistIncomplete = errors.New("checklist_incomplete")
	ErrReasonRequired      = errors.New("reason_required")
)

// BotChecklist is what a reviewer confirms before approving a bot.
var BotChecklist = []string{
	"identity",       // the developer is who they say
	"privacy_policy", // the policy opens, and is about this bot
	"works",          // the bot answers, and does what it says
	"scopes",         // it asks for no more than it needs
	"no_confusion",   // its name and picture do not pass for someone else
}

// BotRequest is one request in the queue, with what a reviewer needs to see.
type BotRequest struct {
	ID              uuid.UUID    `json:"id"`
	Status          string       `json:"status"`
	BotID           uuid.UUID    `json:"bot_id"`
	Username        string       `json:"username"`
	DisplayName     string       `json:"display_name"`
	AvatarURL       string       `json:"avatar_url,omitempty"`
	Description     string       `json:"description"`
	PrivacyMode     bool         `json:"privacy_mode"`
	Suspended       bool         `json:"suspended"`
	Verification    Verification `json:"verification"`
	BotCreatedAt    time.Time    `json:"bot_created_at"`
	OwnerUsername   string       `json:"owner_username"`
	Groups          int          `json:"groups"`
	Commands        []string     `json:"commands"`
	Rejections      int          `json:"rejections"`
	Category        string       `json:"category"`
	DeveloperName   string       `json:"developer_name"`
	ContactEmail    string       `json:"contact_email"`
	Website         string       `json:"website"`
	PrivacyURL      string       `json:"privacy_url"`
	RequestedScopes []string     `json:"requested_scopes"`
	Note            string       `json:"note"`
	Checklist       []string     `json:"checklist"`
	Reason          string       `json:"reason"`
	ReviewerName    string       `json:"reviewer_username,omitempty"`
	CreatedAt       time.Time    `json:"created_at"`
	DecidedAt       *time.Time   `json:"decided_at,omitempty"`
}

// DecideRequest is the body of a decision. Verification is the badge to give,
// "verified" when empty; a bot that has one already keeps it unless another is
// named. The reason of a refusal is shown to the owner.
type DecideRequest struct {
	Approve      bool         `json:"approve"`
	Verification Verification `json:"verification"`
	Checklist    []string     `json:"checklist"`
	Reason       string       `json:"reason" binding:"max=500"`
}

// Decision is what the repository applies.
type Decision struct {
	RequestID    uuid.UUID
	Approve      bool
	Verification Verification
	Checklist    []string
	Reason       string
}

// RequestTarget is the little a decision needs to know of a request.
type RequestTarget struct {
	BotID    uuid.UUID
	OwnerID  uuid.UUID
	Username string
	Current  Verification
	Status   string
}

// ── Service ─────────────────────────────────────────────────────────────────

// WithActivity tells a bot's owner what the team decided.
func (s *Service) WithActivity(a activityfeed.Recorder) *Service {
	s.activity = a
	return s
}

// BotRequests lists requests of one status, the pending ones when none is
// named. Those waiting come oldest first, the others newest first.
func (s *Service) BotRequests(ctx context.Context, status string, limit, offset int) (Page[BotRequest], error) {
	if status == "" {
		status = "pending"
	}
	if !slices.Contains([]string{"pending", "approved", "rejected", "withdrawn"}, status) {
		return Page[BotRequest]{}, ErrInvalidStatus
	}
	limit, offset = clampPage(limit, offset)
	return s.store.ListBotRequests(ctx, status, limit, offset)
}

// DecideBotRequest approves or refuses a request.
func (s *Service) DecideBotRequest(ctx context.Context, actor Me, id uuid.UUID, req DecideRequest) error {
	if !actor.Role.AtLeast(RoleAdmin) {
		return ErrForbidden
	}
	req.Reason = strings.TrimSpace(req.Reason)
	checked := []string{}
	for _, item := range BotChecklist {
		if slices.Contains(req.Checklist, item) {
			checked = append(checked, item)
		}
	}
	if req.Approve && len(checked) != len(BotChecklist) {
		return ErrChecklistIncomplete
	}
	if !req.Approve && req.Reason == "" {
		return ErrReasonRequired
	}
	target, err := s.store.BotRequestTarget(ctx, id)
	if err != nil {
		return err
	}
	if target.Status != "pending" {
		return ErrNotOpen
	}
	// Nobody judges a bot of their own, but the team's owners: they run the
	// platform's bots, and can hand out badges anyway.
	if target.OwnerID == actor.ID && !actor.Role.AtLeast(RoleOwner) {
		return ErrForbidden
	}
	to := target.Current
	action := ActionBotRequestRejected
	kind := activityfeed.BotRejected
	if req.Approve {
		action, kind = ActionBotRequestApproved, activityfeed.BotVerified
		if req.Verification != "" {
			to = req.Verification
		} else if to == VerificationNone {
			to = VerificationVerified
		}
		if !to.valid() || to == VerificationNone {
			return ErrInvalidVerification
		}
		if to != target.Current && (to == VerificationOfficial || target.Current == VerificationOfficial) && !actor.Role.AtLeast(RoleOwner) {
			return ErrForbidden
		}
	}
	detail := map[string]any{"request": id.String(), "from": string(target.Current), "to": string(to), "checklist": checked}
	if req.Reason != "" {
		detail["reason"] = req.Reason
	}
	err = s.store.ApplyBotDecision(ctx, target.BotID, Decision{
		RequestID: id, Approve: req.Approve, Verification: to, Checklist: checked, Reason: req.Reason,
	}, AuditRecord{
		ActorID: actor.ID, ActorUsername: actor.Username, Action: action,
		TargetLabel: "@" + target.Username, Detail: detail,
	})
	if err != nil {
		return err
	}
	if s.activity != nil {
		s.activity.Record(ctx, activityfeed.Item{
			UserID: target.OwnerID, Kind: kind, Detail: target.BotID.String(), Preview: "@" + target.Username,
		})
	}
	return nil
}

// ── Repository ──────────────────────────────────────────────────────────────

func (r *Repository) ListBotRequests(ctx context.Context, status string, limit, offset int) (Page[BotRequest], error) {
	var total int
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM bot_verification_requests WHERE status = $1`, status).Scan(&total); err != nil {
		return Page[BotRequest]{}, fmt.Errorf("admin count bot requests: %w", err)
	}
	order := "q.decided_at DESC"
	if status == "pending" {
		order = "q.created_at"
	}
	rows, err := r.db.Query(ctx, `
		SELECT q.id, q.status, b.user_id, u.username, u.display_name, COALESCE(u.avatar_uri, ''),
			b.description, b.privacy_mode, b.suspended_at IS NOT NULL, b.verification, b.created_at, o.username,
			(SELECT COUNT(*) FROM bot_installations i JOIN chats c ON c.id = i.chat_id
				WHERE i.bot_id = b.user_id AND c.type = 'group'),
			ARRAY(SELECT name FROM bot_commands WHERE bot_id = b.user_id AND chat_id IS NULL ORDER BY position),
			(SELECT COUNT(*) FROM bot_verification_requests p WHERE p.bot_id = b.user_id AND p.status = 'rejected'),
			q.category, q.developer_name, q.contact_email, q.website, q.privacy_url, q.requested_scopes, q.note,
			q.checklist, q.reason, q.reviewer_username, q.created_at, q.decided_at
		FROM bot_verification_requests q
		JOIN bots b ON b.user_id = q.bot_id
		JOIN users u ON u.id = b.user_id
		JOIN users o ON o.id = b.owner_id
		WHERE q.status = $1
		ORDER BY `+order+`, q.id LIMIT $2 OFFSET $3`, status, limit, offset)
	if err != nil {
		return Page[BotRequest]{}, fmt.Errorf("admin list bot requests: %w", err)
	}
	defer rows.Close()
	page := Page[BotRequest]{Items: []BotRequest{}, Total: total}
	for rows.Next() {
		var q BotRequest
		var v string
		if err := rows.Scan(&q.ID, &q.Status, &q.BotID, &q.Username, &q.DisplayName, &q.AvatarURL,
			&q.Description, &q.PrivacyMode, &q.Suspended, &v, &q.BotCreatedAt, &q.OwnerUsername,
			&q.Groups, &q.Commands, &q.Rejections,
			&q.Category, &q.DeveloperName, &q.ContactEmail, &q.Website, &q.PrivacyURL, &q.RequestedScopes, &q.Note,
			&q.Checklist, &q.Reason, &q.ReviewerName, &q.CreatedAt, &q.DecidedAt); err != nil {
			return Page[BotRequest]{}, fmt.Errorf("admin scan bot request: %w", err)
		}
		q.Verification = Verification(v)
		page.Items = append(page.Items, q)
	}
	return page, rows.Err()
}

func (r *Repository) BotRequestTarget(ctx context.Context, id uuid.UUID) (RequestTarget, error) {
	var t RequestTarget
	var v string
	err := r.db.QueryRow(ctx, `
		SELECT b.user_id, b.owner_id, u.username, b.verification, q.status
		FROM bot_verification_requests q
		JOIN bots b ON b.user_id = q.bot_id JOIN users u ON u.id = b.user_id
		WHERE q.id = $1`, id).Scan(&t.BotID, &t.OwnerID, &t.Username, &v, &t.Status)
	if errors.Is(err, pgx.ErrNoRows) {
		return RequestTarget{}, ErrNotFound
	}
	if err != nil {
		return RequestTarget{}, fmt.Errorf("admin bot request: %w", err)
	}
	t.Current = Verification(v)
	return t, nil
}

// ApplyBotDecision closes a request and, when approved, puts what was reviewed
// on the bot. All or nothing, and only once: two reviewers, or a reviewer and
// the owner withdrawing, cannot both close it.
func (r *Repository) ApplyBotDecision(ctx context.Context, botID uuid.UUID, d Decision, rec AuditRecord) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		status := "rejected"
		if d.Approve {
			status = "approved"
		}
		tag, err := tx.Exec(ctx, `
			UPDATE bot_verification_requests
			SET status = $2, reviewer_id = $3, reviewer_username = $4, checklist = $5, reason = $6, decided_at = NOW()
			WHERE id = $1 AND status = 'pending'`,
			d.RequestID, status, rec.ActorID, rec.ActorUsername, d.Checklist, d.Reason)
		if err != nil {
			return fmt.Errorf("admin decide bot request: %w", err)
		}
		if tag.RowsAffected() == 0 {
			return ErrNotOpen
		}
		if d.Approve {
			// A paid badge that stays the same keeps the day it runs out.
			if _, err := tx.Exec(ctx, `
				UPDATE bots b SET
					category = q.category, developer_name = q.developer_name, website = q.website,
					privacy_url = q.privacy_url, requested_scopes = q.requested_scopes,
					verification_expires_at = CASE WHEN b.verification = $2 THEN b.verification_expires_at END,
					verification = $2, verified = TRUE, updated_at = NOW()
				FROM bot_verification_requests q
				WHERE q.id = $1 AND b.user_id = q.bot_id`, d.RequestID, string(d.Verification)); err != nil {
				return fmt.Errorf("admin verify bot: %w", err)
			}
		}
		return writeAudit(ctx, tx, TargetBot, botID, rec)
	})
}

// ── Controller ──────────────────────────────────────────────────────────────

// GetBotRequests — GET /admin/bot-requests?status=&limit=&offset=
func (c *Controller) GetBotRequests(ctx *gin.Context) {
	q := listQuery(ctx)
	page, err := c.svc.BotRequests(ctx.Request.Context(), ctx.Query("status"), q.Limit, q.Offset)
	if err != nil {
		writeRequestErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, page)
}

// PostBotDecision — POST /admin/bot-requests/:id/decision
func (c *Controller) PostBotDecision(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
		return
	}
	var req DecideRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	if err := c.svc.DecideBotRequest(ctx.Request.Context(), member(ctx), id, req); err != nil {
		writeRequestErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func writeRequestErr(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrNotOpen):
		ctx.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	case errors.Is(err, ErrInvalidStatus), errors.Is(err, ErrChecklistIncomplete), errors.Is(err, ErrReasonRequired):
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		writeErr(ctx, err)
	}
}
