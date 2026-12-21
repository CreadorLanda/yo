package admin

import (
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
)

// Paid verification's SQL against a real database: prices, a reference paid
// through ProxyPay, a renewal by hand, the numbers, and badges running out.
func TestBillingAgainstPostgres(t *testing.T) {
	db, ctx := adminTestDB(t)
	repo := NewRepository(db)
	_, _ = db.Exec(ctx, `DELETE FROM verification_payments`)
	_, _ = db.Exec(ctx, `DELETE FROM verification_prices`)
	t.Cleanup(func() {
		_, _ = db.Exec(ctx, `DELETE FROM verification_payments`)
		_, _ = db.Exec(ctx, `DELETE FROM verification_prices`)
	})
	now := time.Now().UTC().Truncate(time.Second)

	// Prices: set, read, stop selling.
	if err := repo.SetPrices(ctx, []PriceInput{
		{Verification: VerificationBrand, Currency: CurrencyAOA, MonthlyMinor: 1500000},
		{Verification: VerificationBrand, Currency: CurrencyUSD, MonthlyMinor: 1999},
		{Verification: VerificationVerified, Currency: CurrencyAOA, MonthlyMinor: 300000},
	}); err != nil {
		t.Fatal(err)
	}
	if err := repo.SetPrices(ctx, []PriceInput{{Verification: VerificationVerified, Currency: CurrencyAOA, MonthlyMinor: 0}}); err != nil {
		t.Fatal(err)
	}
	if p, err := repo.Price(ctx, VerificationBrand, CurrencyAOA); err != nil || p != 1500000 {
		t.Fatalf("price = %d, %v", p, err)
	}
	if _, err := repo.Price(ctx, VerificationVerified, CurrencyAOA); !errors.Is(err, ErrNotSold) {
		t.Fatalf("stopped price: %v", err)
	}
	if ps, err := repo.Prices(ctx); err != nil || len(ps) != 2 {
		t.Fatalf("prices = %+v, %v", ps, err)
	}

	boss := adminTestUser(t, ctx, db, nil)
	var channel uuid.UUID
	if err := db.QueryRow(ctx, `INSERT INTO channels (owner_id, name, handle) VALUES ($1, 'Loja', $2) RETURNING id`,
		boss, "loja_"+uuid.NewString()[:8]).Scan(&channel); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(ctx, `DELETE FROM channels WHERE id = $1`, channel) })

	// A reference, paid through ProxyPay, matched by the reference number.
	exp := now.Add(48 * time.Hour)
	ref := "9" + uuid.NewString()[:8]
	pending, err := repo.CreatePending(ctx, Payment{
		TargetType: TargetChannel, TargetID: channel, TargetLabel: "Loja", Verification: VerificationBrand, Months: 1,
		AmountMinor: 1500000, Currency: CurrencyAOA, Method: MethodProxyPay, Reference: ref, ReferenceExpiresAt: &exp,
		CreatedByID: boss, CreatedByUsername: "boss",
	})
	if err != nil || pending.Status != StatusPending {
		t.Fatalf("pending = %+v, %v", pending, err)
	}
	for _, amount := range []int64{0, 1499999, 1500001} {
		if _, err := repo.ApplyProviderPayment(ctx, ProviderPayment{
			ProviderID: "pp-mismatch-" + uuid.NewString(), Reference: ref, AmountMinor: amount,
		}, AuditRecord{ActorUsername: actorProxyPay}, now); !errors.Is(err, ErrAmountMismatch) {
			t.Fatalf("provider amount %d: %v", amount, err)
		}
	}
	if unchanged, err := repo.Payment(ctx, pending.ID); err != nil || unchanged.Status != StatusPending || unchanged.AmountMinor != 1500000 {
		t.Fatalf("payment after amount mismatches = %+v, %v", unchanged, err)
	}
	paid, err := repo.ApplyProviderPayment(ctx, ProviderPayment{ProviderID: "pp-" + ref, Reference: ref, AmountMinor: 1500000, PaidAt: now},
		AuditRecord{ActorUsername: actorProxyPay}, now)
	if err != nil || paid.Status != StatusPaid || paid.PeriodEnd == nil {
		t.Fatalf("paid = %+v, %v", paid, err)
	}
	var v string
	var verified bool
	var until *time.Time
	if err := db.QueryRow(ctx, `SELECT verification, verified, verification_expires_at FROM channels WHERE id = $1`, channel).
		Scan(&v, &verified, &until); err != nil {
		t.Fatal(err)
	}
	if v != "brand" || !verified || until == nil || !until.Equal(now.AddDate(0, 1, 0)) {
		t.Fatalf("channel after payment: %s %v %v", v, verified, until)
	}
	var actor *uuid.UUID
	var actorName string
	if err := db.QueryRow(ctx, `SELECT actor_id, actor_username FROM admin_audit WHERE target_id = $1 AND action = 'verification_paid'`, channel).
		Scan(&actor, &actorName); err != nil || actor != nil || actorName != actorProxyPay {
		t.Fatalf("audit: %v %q %v", actor, actorName, err)
	}

	// The same payment again (callback and poll both saw it) changes nothing.
	if again, err := repo.ApplyProviderPayment(ctx, ProviderPayment{ProviderID: "pp-" + ref, Reference: ref, AmountMinor: 1500000},
		AuditRecord{ActorUsername: actorProxyPay}, now); err != nil || again.ID != uuid.Nil {
		t.Fatalf("again = %+v, %v", again, err)
	}
	if _, err := repo.ApplyProviderPayment(ctx, ProviderPayment{ProviderID: "pp-x", Reference: "000"},
		AuditRecord{ActorUsername: actorProxyPay}, now); !errors.Is(err, ErrUnknownPayment) {
		t.Fatalf("unknown: %v", err)
	}

	// A renewal in dollars, by hand, extends from where the badge runs out.
	manual, err := repo.RecordPaid(ctx, Payment{
		TargetType: TargetChannel, TargetID: channel, TargetLabel: "Loja", Verification: VerificationBrand, Months: 2,
		AmountMinor: 3998, Currency: CurrencyUSD, Reference: "TRF-9", CreatedByID: boss, CreatedByUsername: "boss",
	}, AuditRecord{ActorID: boss, ActorUsername: "boss"}, now)
	if err != nil || manual.Method != MethodManual || !manual.PeriodStart.Equal(now.AddDate(0, 1, 0)) {
		t.Fatalf("manual = %+v, %v", manual, err)
	}

	// The numbers.
	rev, err := repo.Revenue(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	if len(rev.Currencies) != 2 || rev.Currencies[0].ThisMonth != 1500000 || rev.Currencies[1].Total != 3998 {
		t.Fatalf("currencies = %+v", rev.Currencies)
	}
	if rev.Currencies[0].MRR != 1500000 || rev.Currencies[1].MRR != 0 {
		t.Fatalf("mrr counts only what covers today: %+v", rev.Currencies)
	}
	if len(rev.Months) != 12 || rev.Months[11].Amounts[CurrencyAOA] != 1500000 {
		t.Fatalf("months = %+v", rev.Months)
	}
	if rev.ActivePaid[VerificationBrand] < 1 || len(rev.ByVerification) != 2 {
		t.Fatalf("active %v, kinds %+v", rev.ActivePaid, rev.ByVerification)
	}

	if rn, err := repo.Renewals(ctx, now.AddDate(0, 4, 0)); err != nil || len(rn) == 0 || rn[0].TargetLabel == "" {
		t.Fatalf("renewals = %+v, %v", rn, err)
	}
	if page, err := repo.ListPayments(ctx, StatusPaid, 10, 0); err != nil || page.Total != 2 {
		t.Fatalf("payments = %+v, %v", page, err)
	}

	// An unpaid reference runs out.
	old := now.Add(-time.Hour)
	stale, err := repo.CreatePending(ctx, Payment{
		TargetType: TargetChannel, TargetID: channel, TargetLabel: "Loja", Verification: VerificationBrand, Months: 1,
		AmountMinor: 1500000, Currency: CurrencyAOA, Method: MethodProxyPay, Reference: ref, ReferenceExpiresAt: &old,
	})
	if err != nil {
		t.Fatal(err)
	}
	if n, err := repo.ExpirePending(ctx, now); err != nil || n != 1 {
		t.Fatalf("expire pending = %d, %v", n, err)
	}
	if p, _ := repo.Payment(ctx, stale.ID); p.Status != StatusExpired {
		t.Fatalf("stale = %s", p.Status)
	}
	if err := repo.SetStatus(ctx, stale.ID, StatusPending, StatusCanceled); !errors.Is(err, ErrNotPending) {
		t.Fatalf("cancel expired: %v", err)
	}

	// A paid badge past its end is taken off, and logged.
	if _, err := db.Exec(ctx, `UPDATE channels SET verification_expires_at = $2 WHERE id = $1`, channel, now.Add(-time.Minute)); err != nil {
		t.Fatal(err)
	}
	if n, err := repo.ExpireBadges(ctx, now, actorSystem); err != nil || n < 1 {
		t.Fatalf("expire badges = %d, %v", n, err)
	}
	if err := db.QueryRow(ctx, `SELECT verification, verified, verification_expires_at FROM channels WHERE id = $1`, channel).
		Scan(&v, &verified, &until); err != nil || v != "none" || verified || until != nil {
		t.Fatalf("channel after expiry: %s %v %v %v", v, verified, until, err)
	}
	var detail map[string]any
	if err := db.QueryRow(ctx, `SELECT detail FROM admin_audit WHERE target_id = $1 AND action = 'verification_expired'`, channel).
		Scan(&detail); err != nil || detail["from"] != "brand" {
		t.Fatalf("expiry audit: %v %v", detail, err)
	}

	// A badge given by hand does not run out.
	if _, err := db.Exec(ctx, `UPDATE channels SET verification = 'brand', verification_expires_at = $2 WHERE id = $1`, channel, now.AddDate(0, 0, 5)); err != nil {
		t.Fatal(err)
	}
	if err := repo.ApplyVerification(ctx, TargetChannel, channel, VerificationInstitution, AuditRecord{ActorID: boss, ActorUsername: "boss"}); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `SELECT verification_expires_at FROM channels WHERE id = $1`, channel).Scan(&until); err != nil || until != nil {
		t.Fatalf("manual badge expiry = %v, %v", until, err)
	}
	_, _ = db.Exec(ctx, `DELETE FROM admin_audit WHERE target_id = $1`, channel)
}
