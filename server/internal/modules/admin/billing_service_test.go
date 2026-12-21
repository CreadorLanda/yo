package admin

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/proxypay"
)

type fakeBillingStore struct {
	targets  map[uuid.UUID]Verification
	prices   map[string]int64
	payments map[uuid.UUID]*Payment
	recorded []Payment
	provider []ProviderPayment
	unknown  bool
	mismatch bool
	cutoff   time.Time
	actor    string
	expired  time.Time
}

func newBillingFake() *fakeBillingStore {
	return &fakeBillingStore{targets: map[uuid.UUID]Verification{}, prices: map[string]int64{}, payments: map[uuid.UUID]*Payment{}}
}

func (f *fakeBillingStore) Target(_ context.Context, _ TargetType, id uuid.UUID) (string, Verification, error) {
	v, ok := f.targets[id]
	if !ok {
		return "", "", ErrNotFound
	}
	return "@target", v, nil
}
func (f *fakeBillingStore) Prices(context.Context) ([]Price, error) { return []Price{}, nil }
func (f *fakeBillingStore) Price(_ context.Context, v Verification, c Currency) (int64, error) {
	p, ok := f.prices[string(v)+string(c)]
	if !ok {
		return 0, ErrNotSold
	}
	return p, nil
}
func (f *fakeBillingStore) SetPrices(_ context.Context, in []PriceInput) error {
	for _, p := range in {
		f.prices[string(p.Verification)+string(p.Currency)] = p.MonthlyMinor
	}
	return nil
}
func (f *fakeBillingStore) CreatePending(_ context.Context, p Payment) (Payment, error) {
	p.ID, p.Status = uuid.New(), StatusPending
	f.payments[p.ID] = &p
	return p, nil
}
func (f *fakeBillingStore) Payment(_ context.Context, id uuid.UUID) (Payment, error) {
	p, ok := f.payments[id]
	if !ok {
		return Payment{}, ErrNotFound
	}
	return *p, nil
}
func (f *fakeBillingStore) SetStatus(_ context.Context, id uuid.UUID, from, to PaymentStatus) error {
	p, ok := f.payments[id]
	if !ok || p.Status != from {
		return ErrNotPending
	}
	p.Status = to
	return nil
}
func (f *fakeBillingStore) RecordPaid(_ context.Context, p Payment, _ AuditRecord, _ time.Time) (Payment, error) {
	p.Status = StatusPaid
	f.recorded = append(f.recorded, p)
	return p, nil
}
func (f *fakeBillingStore) ApplyProviderPayment(_ context.Context, pp ProviderPayment, _ AuditRecord, _ time.Time) (Payment, error) {
	if f.unknown {
		return Payment{}, ErrUnknownPayment
	}
	if f.mismatch {
		return Payment{}, ErrAmountMismatch
	}
	f.provider = append(f.provider, pp)
	return Payment{}, nil
}
func (f *fakeBillingStore) ListPayments(context.Context, PaymentStatus, int, int) (Page[Payment], error) {
	return Page[Payment]{}, nil
}
func (f *fakeBillingStore) Revenue(context.Context, time.Time) (Revenue, error) {
	return Revenue{}, nil
}
func (f *fakeBillingStore) Renewals(context.Context, time.Time) ([]Renewal, error) {
	return nil, nil
}
func (f *fakeBillingStore) ExpirePending(_ context.Context, before time.Time) (int64, error) {
	f.expired = before
	return 0, nil
}
func (f *fakeBillingStore) ExpireBadges(_ context.Context, cutoff time.Time, actor string) (int64, error) {
	f.cutoff, f.actor = cutoff, actor
	return 0, nil
}

type fakeGateway struct {
	putErr   error
	put      proxypay.Reference
	putID    string
	deleted  string
	acked    []string
	payments []proxypay.Payment
}

func (g *fakeGateway) NewReferenceID(context.Context) (string, error) { return "900000001", nil }
func (g *fakeGateway) PutReference(_ context.Context, id string, r proxypay.Reference) error {
	g.putID, g.put = id, r
	return g.putErr
}
func (g *fakeGateway) DeleteReference(_ context.Context, id string) error {
	g.deleted = id
	return nil
}
func (g *fakeGateway) Payments(context.Context) ([]proxypay.Payment, error) { return g.payments, nil }
func (g *fakeGateway) Acknowledge(_ context.Context, id string) error {
	g.acked = append(g.acked, id)
	return nil
}
func (g *fakeGateway) ParseCallback(body []byte, sig string) (proxypay.Payment, error) {
	if sig != "good" {
		return proxypay.Payment{}, proxypay.ErrInvalidSignature
	}
	return proxypay.Payment{ID: "pp1", ReferenceID: string(body), AmountMinor: 500000}, nil
}

var (
	owner = Me{ID: uuid.New(), Username: "boss", Role: RoleOwner}
	adm   = Me{ID: uuid.New(), Username: "adm", Role: RoleAdmin}
	mod   = Me{ID: uuid.New(), Username: "mod", Role: RoleModerator}
)

var fixedNow = time.Date(2026, 12, 21, 12, 0, 0, 0, time.UTC)

func newTestBilling(gw Gateway) (*Billing, *fakeBillingStore) {
	f := newBillingFake()
	b := NewBilling(f, gw, "01234", 7)
	b.now = func() time.Time { return fixedNow }
	return b, f
}

func TestNextPeriod(t *testing.T) {
	now := fixedNow
	later := now.AddDate(0, 0, 10)
	past := now.AddDate(0, 0, -2)

	s, e := nextPeriod(now, VerificationBrand, &later, VerificationBrand, 1)
	if !s.Equal(later) || !e.Equal(later.AddDate(0, 1, 0)) {
		t.Fatalf("renewing extends from the end: %v %v", s, e)
	}
	s, _ = nextPeriod(now, VerificationVerified, &later, VerificationBrand, 1)
	if !s.Equal(now) {
		t.Fatalf("another badge starts now: %v", s)
	}
	s, e = nextPeriod(now, VerificationBrand, &past, VerificationBrand, 3)
	if !s.Equal(now) || !e.Equal(now.AddDate(0, 3, 0)) {
		t.Fatalf("a lapsed badge starts now: %v %v", s, e)
	}
	s, _ = nextPeriod(now, VerificationBrand, nil, VerificationBrand, 1)
	if !s.Equal(now) {
		t.Fatalf("a free badge becomes paid from now: %v", s)
	}
}

func TestSetPricesIsForOwners(t *testing.T) {
	b, f := newTestBilling(nil)
	ctx := context.Background()
	in := []PriceInput{{Verification: VerificationBrand, Currency: CurrencyAOA, MonthlyMinor: 1500000}}
	if err := b.SetPrices(ctx, adm, in); !errors.Is(err, ErrForbidden) {
		t.Fatalf("admin: %v", err)
	}
	if err := b.SetPrices(ctx, owner, in); err != nil || f.prices["brandAOA"] != 1500000 {
		t.Fatalf("owner: %v %v", err, f.prices)
	}
	for _, bad := range []PriceInput{
		{Verification: VerificationOfficial, Currency: CurrencyAOA, MonthlyMinor: 1},
		{Verification: VerificationBrand, Currency: "EUR", MonthlyMinor: 1},
		{Verification: VerificationBrand, Currency: CurrencyUSD, MonthlyMinor: -1},
	} {
		if err := b.SetPrices(ctx, owner, []PriceInput{bad}); !errors.Is(err, ErrInvalidPayment) {
			t.Errorf("%+v: %v", bad, err)
		}
	}
}

func TestCreateReference(t *testing.T) {
	ctx := context.Background()
	target := uuid.New()

	b, _ := newTestBilling(nil)
	if _, err := b.CreateReference(ctx, adm, TargetChannel, target, CreateReferenceRequest{Verification: VerificationBrand}); !errors.Is(err, ErrPaymentsUnavailable) {
		t.Fatalf("without ProxyPay: %v", err)
	}

	gw := &fakeGateway{}
	b, f := newTestBilling(gw)
	f.targets[target] = VerificationNone
	req := CreateReferenceRequest{Verification: VerificationBrand, Months: 3}
	if _, err := b.CreateReference(ctx, mod, TargetChannel, target, req); !errors.Is(err, ErrForbidden) {
		t.Fatalf("moderator: %v", err)
	}
	if _, err := b.CreateReference(ctx, adm, TargetChannel, target, req); !errors.Is(err, ErrNotSold) {
		t.Fatalf("no price: %v", err)
	}
	f.prices["brandAOA"] = 1500000
	if _, err := b.CreateReference(ctx, adm, TargetChannel, target, CreateReferenceRequest{Verification: VerificationOfficial}); !errors.Is(err, ErrInvalidVerification) {
		t.Fatalf("official is not sold: %v", err)
	}
	if _, err := b.CreateReference(ctx, adm, TargetChannel, target, CreateReferenceRequest{Verification: VerificationBrand, Months: 13}); !errors.Is(err, ErrInvalidPayment) {
		t.Fatalf("13 months: %v", err)
	}

	ref, err := b.CreateReference(ctx, adm, TargetChannel, target, req)
	if err != nil {
		t.Fatal(err)
	}
	p := ref.Payment
	if ref.Entity != "01234" || p.Reference != "900000001" || p.AmountMinor != 4500000 || p.Currency != CurrencyAOA || p.Months != 3 || p.Status != StatusPending {
		t.Fatalf("reference = %+v", ref)
	}
	if gw.putID != "900000001" || gw.put.AmountMinor != 4500000 || gw.put.CustomFields["payment_id"] != p.ID.String() {
		t.Fatalf("put = %s %+v", gw.putID, gw.put)
	}
	if want := fixedNow.AddDate(0, 0, 7); !gw.put.EndDate.Equal(want) {
		t.Fatalf("end date = %v, want %v", gw.put.EndDate, want)
	}
	if p.ReferenceExpiresAt == nil || !p.ReferenceExpiresAt.After(gw.put.EndDate) {
		t.Fatalf("ours must outlast ProxyPay's last day: %v", p.ReferenceExpiresAt)
	}

	f.targets[target] = VerificationOfficial
	if _, err := b.CreateReference(ctx, owner, TargetChannel, target, req); !errors.Is(err, ErrForbidden) {
		t.Fatalf("selling over the official badge: %v", err)
	}

	f.targets[target] = VerificationNone
	gw.putErr = errors.New("down")
	if _, err := b.CreateReference(ctx, adm, TargetChannel, target, req); !errors.Is(err, ErrPaymentsUnavailable) {
		t.Fatalf("ProxyPay down: %v", err)
	}
	canceled := 0
	for _, p := range f.payments {
		if p.Status == StatusCanceled {
			canceled++
		}
	}
	if canceled != 1 {
		t.Fatalf("a reference ProxyPay refused is cancelled, got %d", canceled)
	}
}

func TestCancelPayment(t *testing.T) {
	ctx := context.Background()
	gw := &fakeGateway{}
	b, f := newTestBilling(gw)
	target := uuid.New()
	f.targets[target] = VerificationNone
	f.prices["verifiedAOA"] = 300000
	ref, err := b.CreateReference(ctx, adm, TargetUser, target, CreateReferenceRequest{Verification: VerificationVerified})
	if err != nil {
		t.Fatal(err)
	}
	if err := b.CancelPayment(ctx, mod, ref.Payment.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("moderator: %v", err)
	}
	if err := b.CancelPayment(ctx, adm, ref.Payment.ID); err != nil || gw.deleted != "900000001" {
		t.Fatalf("cancel: %v, deleted %q", err, gw.deleted)
	}
	if err := b.CancelPayment(ctx, adm, ref.Payment.ID); !errors.Is(err, ErrNotPending) {
		t.Fatalf("twice: %v", err)
	}
}

func TestRecordPayment(t *testing.T) {
	ctx := context.Background()
	b, f := newTestBilling(nil)
	target := uuid.New()
	f.targets[target] = VerificationNone
	good := RecordPaymentRequest{Verification: VerificationBrand, AmountMinor: 9900, Currency: CurrencyUSD, Reference: " TRF-1 "}
	for _, bad := range []RecordPaymentRequest{
		{Verification: VerificationBrand, AmountMinor: 0, Currency: CurrencyUSD},
		{Verification: VerificationBrand, AmountMinor: 100, Currency: "EUR"},
		{Verification: VerificationBrand, AmountMinor: 100, Currency: CurrencyUSD, Months: 13},
	} {
		if _, err := b.RecordPayment(ctx, adm, TargetBot, target, bad); !errors.Is(err, ErrInvalidPayment) {
			t.Errorf("%+v: %v", bad, err)
		}
	}
	if _, err := b.RecordPayment(ctx, mod, TargetBot, target, good); !errors.Is(err, ErrForbidden) {
		t.Fatalf("moderator: %v", err)
	}
	p, err := b.RecordPayment(ctx, adm, TargetBot, target, good)
	if err != nil {
		t.Fatal(err)
	}
	if p.Method != MethodManual || p.Months != 1 || p.Reference != "TRF-1" || p.CreatedByUsername != "adm" || len(f.recorded) != 1 {
		t.Fatalf("recorded = %+v", p)
	}
}

func TestCallbackAppliesAndAcknowledges(t *testing.T) {
	ctx := context.Background()
	gw := &fakeGateway{}
	b, f := newTestBilling(gw)
	if err := b.HandleCallback(ctx, []byte("900000001"), "bad"); !errors.Is(err, proxypay.ErrInvalidSignature) {
		t.Fatalf("bad signature: %v", err)
	}
	if err := b.HandleCallback(ctx, []byte("900000001"), "good"); err != nil {
		t.Fatal(err)
	}
	if len(f.provider) != 1 || f.provider[0].Reference != "900000001" || f.provider[0].ProviderID != "pp1" || len(gw.acked) != 1 {
		t.Fatalf("applied %+v, acked %v", f.provider, gw.acked)
	}
	// One that matches nothing of ours stays in ProxyPay's list.
	f.unknown = true
	if err := b.HandleCallback(ctx, []byte("1"), "good"); err != nil || len(gw.acked) != 1 {
		t.Fatalf("unknown: %v, acked %v", err, gw.acked)
	}
	// So does one whose amount is not the reference's, and ProxyPay is not
	// asked to send it again.
	f.unknown, f.mismatch = false, true
	if err := b.HandleCallback(ctx, []byte("900000001"), "good"); err != nil || len(gw.acked) != 1 || len(f.provider) != 1 {
		t.Fatalf("amount mismatch: %v, applied %+v, acked %v", err, f.provider, gw.acked)
	}

	b, _ = newTestBilling(nil)
	if err := b.HandleCallback(ctx, nil, "good"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("without ProxyPay: %v", err)
	}
}

func TestSweep(t *testing.T) {
	id := uuid.New()
	gw := &fakeGateway{payments: []proxypay.Payment{{ID: "p9", ReferenceID: "900000009", AmountMinor: 100, CustomFields: map[string]string{"payment_id": id.String()}}}}
	b, f := newTestBilling(gw)
	b.Sweep(context.Background())
	if len(f.provider) != 1 || f.provider[0].PaymentID != id || len(gw.acked) != 1 {
		t.Fatalf("missed callback not caught: %+v", f.provider)
	}
	if !f.expired.Equal(fixedNow) || !f.cutoff.Equal(fixedNow.Add(-expiryGrace)) || f.actor != actorSystem {
		t.Fatalf("expiry: %v %v %q", f.expired, f.cutoff, f.actor)
	}
}

func TestWebhookRoute(t *testing.T) {
	gin.SetMode(gin.TestMode)
	b, _ := newTestBilling(&fakeGateway{})
	c := NewController(NewService(newFake())).WithBilling(b)
	r := gin.New()
	RegisterWebhooks(r.Group("/api"), c)
	for sig, want := range map[string]int{"bad": http.StatusUnauthorized, "good": http.StatusOK} {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodPost, "/api/webhooks/proxypay", strings.NewReader("900000001"))
		req.Header.Set("X-Signature", sig)
		r.ServeHTTP(w, req)
		if w.Code != want {
			t.Errorf("%s: %d, want %d", sig, w.Code, want)
		}
	}
	// Off without billing.
	r = gin.New()
	RegisterWebhooks(r.Group("/api"), NewController(NewService(newFake())))
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/webhooks/proxypay", nil))
	if w.Code != http.StatusNotFound {
		t.Errorf("without billing: %d", w.Code)
	}

	r = gin.New()
	b, _ = newTestBilling(nil)
	RegisterWebhooks(r.Group("/api"), NewController(NewService(newFake())).WithBilling(b))
	for _, route := range r.Routes() {
		if route.Path == "/api/webhooks/proxypay" {
			t.Fatal("webhook registered without a ProxyPay gateway")
		}
	}
}
