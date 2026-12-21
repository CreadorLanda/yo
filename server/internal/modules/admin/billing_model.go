package admin

import (
	"time"

	"github.com/google/uuid"
)

// Currency is what a price or a payment is in. Amounts are always in minor
// units: cêntimos for AOA, cents for USD.
type Currency string

const (
	CurrencyAOA Currency = "AOA"
	CurrencyUSD Currency = "USD"
)

func (c Currency) valid() bool { return c == CurrencyAOA || c == CurrencyUSD }

// Currencies lists every currency, in the order the panel shows them.
var Currencies = []Currency{CurrencyAOA, CurrencyUSD}

// sellable reports whether v is a badge that can be paid for. The official
// badge is never sold, and "none" is not a badge.
func (v Verification) sellable() bool {
	return v == VerificationVerified || v == VerificationBrand || v == VerificationInstitution
}

// PaymentMethod is how a payment came in.
type PaymentMethod string

const (
	MethodProxyPay PaymentMethod = "proxypay" // a Multicaixa reference
	MethodManual   PaymentMethod = "manual"   // recorded by the team
)

// PaymentStatus is where a payment stands.
type PaymentStatus string

const (
	StatusPending  PaymentStatus = "pending" // a reference waiting to be paid
	StatusPaid     PaymentStatus = "paid"
	StatusExpired  PaymentStatus = "expired"  // the reference ran out unpaid
	StatusCanceled PaymentStatus = "canceled" // taken down by the team
)

func (s PaymentStatus) valid() bool {
	switch s {
	case StatusPending, StatusPaid, StatusExpired, StatusCanceled:
		return true
	}
	return false
}

// Price is what a month of a badge costs in one currency.
type Price struct {
	Verification Verification `json:"verification"`
	Currency     Currency     `json:"currency"`
	MonthlyMinor int64        `json:"monthly_minor"`
	UpdatedAt    time.Time    `json:"updated_at"`
}

// PriceInput sets one price. MonthlyMinor 0 stops selling the badge in
// that currency.
type PriceInput struct {
	Verification Verification `json:"verification"`
	Currency     Currency     `json:"currency"`
	MonthlyMinor int64        `json:"monthly_minor"`
}

// SetPricesRequest is the body of PUT /admin/billing/prices.
type SetPricesRequest struct {
	Prices []PriceInput `json:"prices" binding:"required,max=20"`
}

// Payment is a payment for a badge, or one asked for.
type Payment struct {
	ID                 uuid.UUID     `json:"id"`
	TargetType         TargetType    `json:"target_type"`
	TargetID           uuid.UUID     `json:"target_id"`
	TargetLabel        string        `json:"target_label"`
	Verification       Verification  `json:"verification"`
	Months             int           `json:"months"`
	AmountMinor        int64         `json:"amount_minor"`
	Currency           Currency      `json:"currency"`
	Method             PaymentMethod `json:"method"`
	Status             PaymentStatus `json:"status"`
	Reference          string        `json:"reference"`
	ReferenceExpiresAt *time.Time    `json:"reference_expires_at,omitempty"`
	PaidAt             *time.Time    `json:"paid_at,omitempty"`
	PeriodStart        *time.Time    `json:"period_start,omitempty"`
	PeriodEnd          *time.Time    `json:"period_end,omitempty"`
	CreatedByID        uuid.UUID     `json:"-"`
	CreatedByUsername  string        `json:"created_by_username"`
	Note               string        `json:"note,omitempty"`
	CreatedAt          time.Time     `json:"created_at"`
}

// PaymentReference is a Multicaixa reference to hand to whoever pays: the
// entity, the reference number and the amount.
type PaymentReference struct {
	Payment Payment `json:"payment"`
	Entity  string  `json:"entity"`
}

// CreateReferenceRequest is the body of POST …/:id/payment-reference.
type CreateReferenceRequest struct {
	Verification Verification `json:"verification" binding:"required"`
	Months       int          `json:"months"`
}

// RecordPaymentRequest is the body of POST …/:id/payments: a payment the
// team received some other way (a transfer, dollars).
type RecordPaymentRequest struct {
	Verification Verification `json:"verification" binding:"required"`
	Months       int          `json:"months"`
	AmountMinor  int64        `json:"amount_minor"`
	Currency     Currency     `json:"currency" binding:"required"`
	Reference    string       `json:"reference" binding:"max=100"`
	Note         string       `json:"note" binding:"max=500"`
}

// ProviderPayment is a payment ProxyPay reports, matched to ours by the id
// we put in the reference's custom fields or else by the reference number.
type ProviderPayment struct {
	ProviderID  string
	Reference   string
	PaymentID   uuid.UUID // ours, from custom_fields; uuid.Nil if absent
	AmountMinor int64
	PaidAt      time.Time
}

// CurrencyRevenue is the money in one currency.
type CurrencyRevenue struct {
	Currency  Currency `json:"currency"`
	ThisMonth int64    `json:"this_month"`
	LastMonth int64    `json:"last_month"`
	Total     int64    `json:"total"`
	// MRR is the monthly value of the badges paid for right now.
	MRR int64 `json:"mrr"`
}

// MonthRevenue is one calendar month (UTC) of money received.
type MonthRevenue struct {
	Month   string             `json:"month"` // 2026-12
	Amounts map[Currency]int64 `json:"amounts"`
}

// KindRevenue is the money from one badge in one currency, all time.
type KindRevenue struct {
	Verification Verification `json:"verification"`
	Currency     Currency     `json:"currency"`
	Amount       int64        `json:"amount"`
	Payments     int          `json:"payments"`
}

// Revenue is what the panel's revenue page shows.
type Revenue struct {
	Currencies     []CurrencyRevenue    `json:"currencies"`
	Months         []MonthRevenue       `json:"months"`
	ByVerification []KindRevenue        `json:"by_verification"`
	ActivePaid     map[Verification]int `json:"active_paid"`
	ExpiringSoon   int                  `json:"expiring_soon"` // within 7 days
	Pending        int                  `json:"pending"`
	ProxyPay       bool                 `json:"proxypay"` // references can be made
}

// Renewal is a paid badge that runs out soon, or already did and is in its
// grace period.
type Renewal struct {
	TargetType   TargetType   `json:"target_type"`
	TargetID     uuid.UUID    `json:"target_id"`
	TargetLabel  string       `json:"target_label"`
	Verification Verification `json:"verification"`
	ExpiresAt    time.Time    `json:"expires_at"`
}

// expiryGrace is how long a paid badge stays after its period ends, so a
// renewal paid a day late does not blink the badge off and on.
const expiryGrace = 3 * 24 * time.Hour

// nextPeriod is the time a payment for months of v buys. Renewing the badge
// a target already has extends it from where it runs out; anything else
// starts now.
func nextPeriod(now time.Time, current Verification, currentEnd *time.Time, v Verification, months int) (time.Time, time.Time) {
	start := now
	if current == v && currentEnd != nil && currentEnd.After(now) {
		start = *currentEnd
	}
	return start, start.AddDate(0, months, 0)
}
