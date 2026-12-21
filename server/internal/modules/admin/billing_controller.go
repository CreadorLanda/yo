package admin

import (
	"errors"
	"io"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/proxypay"
)

// WithBilling turns on paid verification's routes.
func (c *Controller) WithBilling(b *Billing) *Controller {
	c.billing = b
	return c
}

// GetPrices — GET /admin/billing/prices
func (c *Controller) GetPrices(ctx *gin.Context) {
	prices, err := c.billing.Prices(ctx.Request.Context())
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"prices": prices})
}

// PutPrices — PUT /admin/billing/prices
func (c *Controller) PutPrices(ctx *gin.Context) {
	var req SetPricesRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
		return
	}
	if err := c.billing.SetPrices(ctx.Request.Context(), member(ctx), req.Prices); err != nil {
		writeErr(ctx, err)
		return
	}
	c.GetPrices(ctx)
}

// GetRevenue — GET /admin/billing/revenue
func (c *Controller) GetRevenue(ctx *gin.Context) {
	r, err := c.billing.Revenue(ctx.Request.Context())
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, r)
}

// GetPayments — GET /admin/billing/payments?status=&limit=&offset=
func (c *Controller) GetPayments(ctx *gin.Context) {
	q := listQuery(ctx)
	page, err := c.billing.Payments(ctx.Request.Context(), PaymentStatus(ctx.Query("status")), q.Limit, q.Offset)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, page)
}

// GetRenewals — GET /admin/billing/renewals?days=
func (c *Controller) GetRenewals(ctx *gin.Context) {
	days, _ := strconv.Atoi(ctx.Query("days"))
	items, err := c.billing.Renewals(ctx.Request.Context(), days)
	if err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"items": items})
}

// PostCancelPayment — POST /admin/billing/payments/:id/cancel
func (c *Controller) PostCancelPayment(ctx *gin.Context) {
	id, err := uuid.Parse(ctx.Param("id"))
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
		return
	}
	if err := c.billing.CancelPayment(ctx.Request.Context(), member(ctx), id); err != nil {
		writeErr(ctx, err)
		return
	}
	ctx.Status(http.StatusNoContent)
}

func (c *Controller) createReference(t TargetType) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		id, err := uuid.Parse(ctx.Param("id"))
		if err != nil {
			ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
			return
		}
		var req CreateReferenceRequest
		if err := ctx.ShouldBindJSON(&req); err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
			return
		}
		ref, err := c.billing.CreateReference(ctx.Request.Context(), member(ctx), t, id, req)
		if err != nil {
			writeErr(ctx, err)
			return
		}
		ctx.JSON(http.StatusCreated, ref)
	}
}

func (c *Controller) recordPayment(t TargetType) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		id, err := uuid.Parse(ctx.Param("id"))
		if err != nil {
			ctx.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
			return
		}
		var req RecordPaymentRequest
		if err := ctx.ShouldBindJSON(&req); err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_body"})
			return
		}
		p, err := c.billing.RecordPayment(ctx.Request.Context(), member(ctx), t, id, req)
		if err != nil {
			writeErr(ctx, err)
			return
		}
		ctx.JSON(http.StatusCreated, p)
	}
}

// PostProxyPayCallback — POST /webhooks/proxypay. ProxyPay posts each
// payment here, signed with the API key. A 5xx makes it try again.
func (c *Controller) PostProxyPayCallback(ctx *gin.Context) {
	body, err := io.ReadAll(io.LimitReader(ctx.Request.Body, 64<<10))
	if err != nil {
		ctx.Status(http.StatusBadRequest)
		return
	}
	err = c.billing.HandleCallback(ctx.Request.Context(), body, ctx.GetHeader("X-Signature"))
	switch {
	case err == nil:
		ctx.Status(http.StatusOK)
	case errors.Is(err, proxypay.ErrInvalidSignature):
		ctx.Status(http.StatusUnauthorized)
	case errors.Is(err, ErrNotFound):
		ctx.Status(http.StatusNotFound)
	default:
		log.Warn().Err(err).Msg("proxypay callback failed")
		ctx.Status(http.StatusInternalServerError)
	}
}
