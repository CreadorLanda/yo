package admin

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/proxypay"
)

var (
	ErrNotSold             = errors.New("not_sold")
	ErrPaymentsUnavailable = errors.New("payments_unavailable")
	ErrNotPending          = errors.New("not_pending")
	ErrInvalidPayment      = errors.New("invalid_payment")
	ErrUnknownPayment      = errors.New("unknown_payment")
	ErrAmountMismatch      = errors.New("amount_mismatch")
)

// systemActor is the name the audit log shows for changes the server makes
// on its own: a payment coming in, a badge running out.
const (
	actorProxyPay = "proxypay"
	actorSystem   = "zwo"
)

// maxPriceMinor keeps a typo from setting a price no one can pay.
const maxPriceMinor = 1_000_000_000_00

// Gateway is ProxyPay as paid verification uses it. *proxypay.Client is the
// real one; the tests use a fake.
type Gateway interface {
	NewReferenceID(ctx context.Context) (string, error)
	PutReference(ctx context.Context, id string, r proxypay.Reference) error
	DeleteReference(ctx context.Context, id string) error
	Payments(ctx context.Context) ([]proxypay.Payment, error)
	Acknowledge(ctx context.Context, paymentID string) error
	ParseCallback(body []byte, signature string) (proxypay.Payment, error)
}

// Billing sells badges by the month. Without a gateway it still records
// payments taken by hand; references need ProxyPay.
type Billing struct {
	store   BillingStore
	gw      Gateway
	entity  string
	refDays int
	now     func() time.Time
}

// NewBilling returns paid verification. gw may be nil; refDays is how many
// days a reference can be paid (7 if 0).
func NewBilling(store BillingStore, gw Gateway, entity string, refDays int) *Billing {
	if refDays <= 0 {
		refDays = 7
	}
	return &Billing{store: store, gw: gw, entity: entity, refDays: refDays, now: time.Now}
}

func (b *Billing) Prices(ctx context.Context) ([]Price, error) {
	return b.store.Prices(ctx)
}

// SetPrices changes what badges cost. Only owners set prices.
func (b *Billing) SetPrices(ctx context.Context, actor Me, in []PriceInput) error {
	if !actor.Role.AtLeast(RoleOwner) {
		return ErrForbidden
	}
	for _, p := range in {
		if !p.Verification.sellable() || !p.Currency.valid() || p.MonthlyMinor < 0 || p.MonthlyMinor > maxPriceMinor {
			return ErrInvalidPayment
		}
	}
	return b.store.SetPrices(ctx, in)
}

func validMonths(m int) int {
	if m == 0 {
		return 1
	}
	if m < 1 || m > 12 {
		return -1
	}
	return m
}

// sellTo checks that v can be sold to the target and returns its label.
func (b *Billing) sellTo(ctx context.Context, actor Me, t TargetType, id uuid.UUID, v Verification) (string, error) {
	if !actor.Role.AtLeast(RoleAdmin) {
		return "", ErrForbidden
	}
	if !v.sellable() {
		return "", ErrInvalidVerification
	}
	label, current, err := b.store.Target(ctx, t, id)
	if err != nil {
		return "", err
	}
	if current == VerificationOfficial {
		return "", ErrForbidden
	}
	return label, nil
}

// CreateReference makes a Multicaixa reference for months of v, at the
// price in kwanzas, for the team to send to whoever pays. Paying it gives
// or extends the badge on its own.
func (b *Billing) CreateReference(ctx context.Context, actor Me, t TargetType, id uuid.UUID, req CreateReferenceRequest) (PaymentReference, error) {
	if b.gw == nil {
		return PaymentReference{}, ErrPaymentsUnavailable
	}
	months := validMonths(req.Months)
	if months < 0 {
		return PaymentReference{}, ErrInvalidPayment
	}
	label, err := b.sellTo(ctx, actor, t, id, req.Verification)
	if err != nil {
		return PaymentReference{}, err
	}
	monthly, err := b.store.Price(ctx, req.Verification, CurrencyAOA)
	if err != nil {
		return PaymentReference{}, err
	}
	refID, err := b.gw.NewReferenceID(ctx)
	if err != nil {
		return PaymentReference{}, fmt.Errorf("%w: %v", ErrPaymentsUnavailable, err)
	}
	now := b.now().UTC()
	lastDay := now.AddDate(0, 0, b.refDays)
	// ProxyPay takes the last day as a date; it stays payable through that
	// day in Luanda, so ours runs out at the end of the day after.
	expires := time.Date(lastDay.Year(), lastDay.Month(), lastDay.Day(), 0, 0, 0, 0, time.UTC).AddDate(0, 0, 2)
	p, err := b.store.CreatePending(ctx, Payment{
		TargetType: t, TargetID: id, TargetLabel: label, Verification: req.Verification, Months: months,
		AmountMinor: monthly * int64(months), Currency: CurrencyAOA, Method: MethodProxyPay,
		Reference: refID, ReferenceExpiresAt: &expires,
		CreatedByID: actor.ID, CreatedByUsername: actor.Username,
	})
	if err != nil {
		return PaymentReference{}, err
	}
	if err := b.gw.PutReference(ctx, refID, proxypay.Reference{
		AmountMinor: p.AmountMinor,
		EndDate:     lastDay,
		CustomFields: map[string]string{
			"payment_id": p.ID.String(),
			"badge":      string(req.Verification),
			"target":     truncate(label, 60),
		},
	}); err != nil {
		_ = b.store.SetStatus(ctx, p.ID, StatusPending, StatusCanceled)
		return PaymentReference{}, fmt.Errorf("%w: %v", ErrPaymentsUnavailable, err)
	}
	return PaymentReference{Payment: p, Entity: b.entity}, nil
}

func truncate(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

// CancelPayment takes down a reference that was not paid.
func (b *Billing) CancelPayment(ctx context.Context, actor Me, id uuid.UUID) error {
	if !actor.Role.AtLeast(RoleAdmin) {
		return ErrForbidden
	}
	p, err := b.store.Payment(ctx, id)
	if err != nil {
		return err
	}
	if p.Status != StatusPending {
		return ErrNotPending
	}
	if p.Method == MethodProxyPay && b.gw != nil {
		// If ProxyPay keeps it and it is paid anyway, the payment is still
		// matched and counted.
		if err := b.gw.DeleteReference(ctx, p.Reference); err != nil {
			log.Warn().Err(err).Str("reference", p.Reference).Msg("proxypay delete reference failed")
		}
	}
	return b.store.SetStatus(ctx, id, StatusPending, StatusCanceled)
}

// RecordPayment stores a payment the team received some other way, in
// kwanzas or dollars, and gives or extends the badge at once.
func (b *Billing) RecordPayment(ctx context.Context, actor Me, t TargetType, id uuid.UUID, req RecordPaymentRequest) (Payment, error) {
	months := validMonths(req.Months)
	if months < 0 || req.AmountMinor <= 0 || req.AmountMinor > maxPriceMinor*12 || !req.Currency.valid() {
		return Payment{}, ErrInvalidPayment
	}
	label, err := b.sellTo(ctx, actor, t, id, req.Verification)
	if err != nil {
		return Payment{}, err
	}
	return b.store.RecordPaid(ctx, Payment{
		TargetType: t, TargetID: id, TargetLabel: label, Verification: req.Verification, Months: months,
		AmountMinor: req.AmountMinor, Currency: req.Currency, Method: MethodManual,
		Reference: strings.TrimSpace(req.Reference), Note: strings.TrimSpace(req.Note),
		CreatedByID: actor.ID, CreatedByUsername: actor.Username,
	}, AuditRecord{ActorID: actor.ID, ActorUsername: actor.Username}, b.now().UTC())
}

func (b *Billing) Payments(ctx context.Context, status PaymentStatus, limit, offset int) (Page[Payment], error) {
	if status != "" && !status.valid() {
		return Page[Payment]{}, ErrInvalidPayment
	}
	limit, offset = clampPage(limit, offset)
	return b.store.ListPayments(ctx, status, limit, offset)
}

func (b *Billing) Revenue(ctx context.Context) (Revenue, error) {
	r, err := b.store.Revenue(ctx, b.now().UTC())
	r.ProxyPay = b.gw != nil
	return r, err
}

// Renewals lists paid badges that run out within days (14 if 0), and those
// already past their end but still in the grace period.
func (b *Billing) Renewals(ctx context.Context, days int) ([]Renewal, error) {
	if days <= 0 || days > 90 {
		days = 14
	}
	return b.store.Renewals(ctx, b.now().UTC().AddDate(0, 0, days))
}

// HandleCallback takes a payment ProxyPay posts. ErrInvalidSignature means
// the body did not come from ProxyPay.
func (b *Billing) HandleCallback(ctx context.Context, body []byte, signature string) error {
	if b.gw == nil {
		return ErrNotFound
	}
	p, err := b.gw.ParseCallback(body, signature)
	if err != nil {
		return err
	}
	return b.take(ctx, p)
}

// take applies one ProxyPay payment and acknowledges it. A payment that
// matches nothing of ours, or whose amount is not the reference's, is left
// unacknowledged and logged, so no money silently drops out of ProxyPay's
// list and no badge is granted for the wrong amount.
func (b *Billing) take(ctx context.Context, p proxypay.Payment) error {
	pp := ProviderPayment{ProviderID: p.ID, Reference: p.ReferenceID, AmountMinor: p.AmountMinor, PaidAt: p.Datetime}
	if pp.ProviderID == "" {
		pp.ProviderID = "ref:" + p.ReferenceID
	}
	if id, err := uuid.Parse(p.CustomFields["payment_id"]); err == nil {
		pp.PaymentID = id
	}
	_, err := b.store.ApplyProviderPayment(ctx, pp, AuditRecord{ActorUsername: actorProxyPay}, b.now().UTC())
	if errors.Is(err, ErrUnknownPayment) {
		log.Warn().Str("payment", p.ID).Str("reference", p.ReferenceID).Msg("proxypay payment matches no badge payment")
		return nil
	}
	if errors.Is(err, ErrAmountMismatch) {
		log.Warn().Err(err).Str("payment", p.ID).Str("reference", p.ReferenceID).Int64("amount_minor", p.AmountMinor).
			Msg("proxypay payment amount does not match the reference; left for manual handling")
		return nil
	}
	if err != nil {
		return err
	}
	if p.ID != "" {
		if err := b.gw.Acknowledge(ctx, p.ID); err != nil {
			log.Warn().Err(err).Str("payment", p.ID).Msg("proxypay acknowledge failed")
		}
	}
	return nil
}

// Sweep catches payments whose callback never came, expires references
// that were not paid, and takes off paid badges past their grace period.
func (b *Billing) Sweep(ctx context.Context) {
	now := b.now().UTC()
	if b.gw != nil {
		payments, err := b.gw.Payments(ctx)
		if err != nil {
			log.Warn().Err(err).Msg("proxypay list payments failed")
		}
		for _, p := range payments {
			if err := b.take(ctx, p); err != nil {
				log.Warn().Err(err).Str("payment", p.ID).Msg("proxypay payment not applied")
			}
		}
	}
	if n, err := b.store.ExpirePending(ctx, now); err != nil {
		log.Warn().Err(err).Msg("expire payment references failed")
	} else if n > 0 {
		log.Info().Int64("count", n).Msg("payment references expired")
	}
	if n, err := b.store.ExpireBadges(ctx, now.Add(-expiryGrace), actorSystem); err != nil {
		log.Warn().Err(err).Msg("expire paid badges failed")
	} else if n > 0 {
		log.Info().Int64("count", n).Msg("paid badges expired")
	}
}

// BillingSweeper runs Sweep on a timer.
type BillingSweeper struct {
	b     *Billing
	every time.Duration
	stop  chan struct{}
	once  sync.Once
	wg    sync.WaitGroup
}

func NewBillingSweeper(b *Billing, every time.Duration) *BillingSweeper {
	return &BillingSweeper{b: b, every: every, stop: make(chan struct{})}
}

func (s *BillingSweeper) Start() {
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		timer := time.NewTimer(time.Minute)
		defer timer.Stop()
		for {
			select {
			case <-s.stop:
				return
			case <-timer.C:
				ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
				s.b.Sweep(ctx)
				cancel()
				timer.Reset(s.every)
			}
		}
	}()
}

// Stop is safe to call more than once.
func (s *BillingSweeper) Stop() {
	s.once.Do(func() { close(s.stop) })
	s.wg.Wait()
}
