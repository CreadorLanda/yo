package admin

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// BillingStore is what paid verification needs from the database.
// *Repository is the real one; the tests use a fake.
type BillingStore interface {
	Target(ctx context.Context, t TargetType, id uuid.UUID) (label string, v Verification, err error)
	Prices(ctx context.Context) ([]Price, error)
	// Price returns a month of v in c, or ErrNotSold.
	Price(ctx context.Context, v Verification, c Currency) (int64, error)
	SetPrices(ctx context.Context, in []PriceInput) error
	CreatePending(ctx context.Context, p Payment) (Payment, error)
	Payment(ctx context.Context, id uuid.UUID) (Payment, error)
	SetStatus(ctx context.Context, id uuid.UUID, from, to PaymentStatus) error
	// RecordPaid stores a payment received by hand and applies it.
	RecordPaid(ctx context.Context, p Payment, rec AuditRecord, now time.Time) (Payment, error)
	// ApplyProviderPayment matches a ProxyPay payment to ours and applies it.
	// It does nothing for one already applied, returns ErrUnknownPayment for
	// one it cannot match, and ErrAmountMismatch for one whose amount is not
	// the amount the reference was made for.
	ApplyProviderPayment(ctx context.Context, pp ProviderPayment, rec AuditRecord, now time.Time) (Payment, error)
	ListPayments(ctx context.Context, status PaymentStatus, limit, offset int) (Page[Payment], error)
	Revenue(ctx context.Context, now time.Time) (Revenue, error)
	Renewals(ctx context.Context, until time.Time) ([]Renewal, error)
	// ExpirePending marks references not paid by before as expired.
	ExpirePending(ctx context.Context, before time.Time) (int64, error)
	// ExpireBadges takes off paid badges that ran out before cutoff.
	ExpireBadges(ctx context.Context, cutoff time.Time, actor string) (int64, error)
}

var _ BillingStore = (*Repository)(nil)

func (r *Repository) Prices(ctx context.Context) ([]Price, error) {
	rows, err := r.db.Query(ctx, `SELECT verification, currency, monthly_minor, updated_at FROM verification_prices ORDER BY verification, currency`)
	if err != nil {
		return nil, fmt.Errorf("admin prices: %w", err)
	}
	defer rows.Close()
	out := []Price{}
	for rows.Next() {
		var p Price
		var v, c string
		if err := rows.Scan(&v, &c, &p.MonthlyMinor, &p.UpdatedAt); err != nil {
			return nil, fmt.Errorf("admin scan price: %w", err)
		}
		p.Verification, p.Currency = Verification(v), Currency(c)
		out = append(out, p)
	}
	return out, rows.Err()
}

func (r *Repository) Price(ctx context.Context, v Verification, c Currency) (int64, error) {
	var minor int64
	err := r.db.QueryRow(ctx, `SELECT monthly_minor FROM verification_prices WHERE verification = $1 AND currency = $2`,
		string(v), string(c)).Scan(&minor)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrNotSold
	}
	if err != nil {
		return 0, fmt.Errorf("admin price: %w", err)
	}
	return minor, nil
}

func (r *Repository) SetPrices(ctx context.Context, in []PriceInput) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		for _, p := range in {
			var err error
			if p.MonthlyMinor == 0 {
				_, err = tx.Exec(ctx, `DELETE FROM verification_prices WHERE verification = $1 AND currency = $2`,
					string(p.Verification), string(p.Currency))
			} else {
				_, err = tx.Exec(ctx, `
					INSERT INTO verification_prices (verification, currency, monthly_minor) VALUES ($1, $2, $3)
					ON CONFLICT (verification, currency) DO UPDATE SET monthly_minor = EXCLUDED.monthly_minor, updated_at = NOW()`,
					string(p.Verification), string(p.Currency), p.MonthlyMinor)
			}
			if err != nil {
				return fmt.Errorf("admin set price: %w", err)
			}
		}
		return nil
	})
}

const paymentCols = `id, target_type, target_id, target_label, verification, months, amount_minor, currency,
	method, status, reference, reference_expires_at, paid_at, period_start, period_end,
	created_by_username, note, created_at`

func scanPayment(row pgx.Row) (Payment, error) {
	var p Payment
	var tt, v, c, m, st string
	err := row.Scan(&p.ID, &tt, &p.TargetID, &p.TargetLabel, &v, &p.Months, &p.AmountMinor, &c,
		&m, &st, &p.Reference, &p.ReferenceExpiresAt, &p.PaidAt, &p.PeriodStart, &p.PeriodEnd,
		&p.CreatedByUsername, &p.Note, &p.CreatedAt)
	p.TargetType, p.Verification, p.Currency = TargetType(tt), Verification(v), Currency(c)
	p.Method, p.Status = PaymentMethod(m), PaymentStatus(st)
	return p, err
}

func createdBy(id uuid.UUID) any {
	if id == uuid.Nil {
		return nil
	}
	return id
}

func (r *Repository) CreatePending(ctx context.Context, p Payment) (Payment, error) {
	out, err := scanPayment(r.db.QueryRow(ctx, `
		INSERT INTO verification_payments (target_type, target_id, target_label, verification, months, amount_minor,
			currency, method, status, reference, reference_expires_at, created_by, created_by_username, note)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9, $10, $11, $12, $13)
		RETURNING `+paymentCols,
		string(p.TargetType), p.TargetID, p.TargetLabel, string(p.Verification), p.Months, p.AmountMinor,
		string(p.Currency), string(p.Method), p.Reference, p.ReferenceExpiresAt,
		createdBy(p.CreatedByID), p.CreatedByUsername, p.Note))
	if err != nil {
		return Payment{}, fmt.Errorf("admin create payment: %w", err)
	}
	return out, nil
}

func (r *Repository) Payment(ctx context.Context, id uuid.UUID) (Payment, error) {
	p, err := scanPayment(r.db.QueryRow(ctx, `SELECT `+paymentCols+` FROM verification_payments WHERE id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return Payment{}, ErrNotFound
	}
	if err != nil {
		return Payment{}, fmt.Errorf("admin payment: %w", err)
	}
	return p, nil
}

func (r *Repository) SetStatus(ctx context.Context, id uuid.UUID, from, to PaymentStatus) error {
	tag, err := r.db.Exec(ctx, `UPDATE verification_payments SET status = $3 WHERE id = $1 AND status = $2`,
		id, string(from), string(to))
	if err != nil {
		return fmt.Errorf("admin payment status: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotPending
	}
	return nil
}

// targetTable says where a target's badge lives.
func targetTable(t TargetType) (table, key string, err error) {
	switch t {
	case TargetUser:
		return "users", "id", nil
	case TargetChannel:
		return "channels", "id", nil
	case TargetBot:
		return "bots", "user_id", nil
	}
	return "", "", ErrNotFound
}

// applyPaid extends the target's badge by the payment's months and marks
// the payment paid, in tx. A target that is gone still leaves the payment
// paid: the money came in.
func applyPaid(ctx context.Context, tx pgx.Tx, p *Payment, providerID string, paidAt time.Time, rec AuditRecord, now time.Time) error {
	table, key, err := targetTable(p.TargetType)
	if err != nil {
		return err
	}
	var curV string
	var curEnd *time.Time
	err = tx.QueryRow(ctx, fmt.Sprintf(`SELECT verification, verification_expires_at FROM %s WHERE %s = $1 FOR UPDATE`, table, key),
		p.TargetID).Scan(&curV, &curEnd)
	gone := errors.Is(err, pgx.ErrNoRows)
	if err != nil && !gone {
		return fmt.Errorf("admin lock target: %w", err)
	}
	start, end := nextPeriod(now, Verification(curV), curEnd, p.Verification, p.Months)
	var provider any
	if providerID != "" {
		provider = providerID
	}
	if _, err := tx.Exec(ctx, `
		UPDATE verification_payments
		SET status = 'paid', paid_at = $2, provider_payment_id = $3, period_start = $4, period_end = $5, amount_minor = $6
		WHERE id = $1`, p.ID, paidAt, provider, start, end, p.AmountMinor); err != nil {
		return fmt.Errorf("admin mark paid: %w", err)
	}
	p.Status, p.PaidAt, p.PeriodStart, p.PeriodEnd = StatusPaid, &paidAt, &start, &end
	// The official badge is never replaced by a paid one.
	if gone || Verification(curV) == VerificationOfficial {
		return nil
	}
	set := "verification = $2, verification_expires_at = $3"
	if table != "users" {
		set += ", verified = TRUE"
	}
	if _, err := tx.Exec(ctx, fmt.Sprintf(`UPDATE %s SET %s WHERE %s = $1`, table, set, key),
		p.TargetID, string(p.Verification), end); err != nil {
		return fmt.Errorf("admin extend badge: %w", err)
	}
	rec.Action = ActionVerificationPaid
	rec.TargetLabel = p.TargetLabel
	rec.Detail = map[string]any{
		"from": curV, "to": string(p.Verification), "until": end.UTC().Format(time.RFC3339),
		"amount_minor": p.AmountMinor, "currency": string(p.Currency), "method": string(p.Method),
		"months": p.Months,
	}
	if p.Reference != "" {
		rec.Detail["reference"] = p.Reference
	}
	if p.Note != "" {
		rec.Detail["note"] = p.Note
	}
	return writeAudit(ctx, tx, p.TargetType, p.TargetID, rec)
}

func (r *Repository) RecordPaid(ctx context.Context, p Payment, rec AuditRecord, now time.Time) (Payment, error) {
	var out Payment
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		created, err := scanPayment(tx.QueryRow(ctx, `
			INSERT INTO verification_payments (target_type, target_id, target_label, verification, months, amount_minor,
				currency, method, status, reference, created_by, created_by_username, note)
			VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual', 'pending', $8, $9, $10, $11)
			RETURNING `+paymentCols,
			string(p.TargetType), p.TargetID, p.TargetLabel, string(p.Verification), p.Months, p.AmountMinor,
			string(p.Currency), p.Reference, createdBy(p.CreatedByID), p.CreatedByUsername, p.Note))
		if err != nil {
			return fmt.Errorf("admin record payment: %w", err)
		}
		if err := applyPaid(ctx, tx, &created, "", now, rec, now); err != nil {
			return err
		}
		out = created
		return nil
	})
	return out, err
}

func (r *Repository) ApplyProviderPayment(ctx context.Context, pp ProviderPayment, rec AuditRecord, now time.Time) (Payment, error) {
	var out Payment
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		// Already applied: ProxyPay sends a payment again until it is
		// acknowledged, and the callback and the poll can both see it.
		var seen bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM verification_payments WHERE provider_payment_id = $1)`,
			pp.ProviderID).Scan(&seen); err != nil {
			return fmt.Errorf("admin seen payment: %w", err)
		}
		if seen {
			return errAlreadyApplied
		}
		// Ours by id first, else the newest unpaid one on that reference. A
		// reference that ran out or was cancelled can still be paid if
		// ProxyPay took the payment; the money is counted.
		p, err := scanPayment(tx.QueryRow(ctx, `
			SELECT `+paymentCols+` FROM verification_payments
			WHERE method = 'proxypay' AND status IN ('pending', 'expired', 'canceled')
			  AND (id = $1 OR reference = $2)
			ORDER BY (id = $1) DESC, created_at DESC
			LIMIT 1 FOR UPDATE`, pp.PaymentID, pp.Reference))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrUnknownPayment
		}
		if err != nil {
			return fmt.Errorf("admin match payment: %w", err)
		}
		// The reference was made for p.AmountMinor. Anything else, a zero
		// included, is not applied: it stays unacknowledged in ProxyPay for a
		// team member to sort out, so an underpayment never buys a period.
		if pp.AmountMinor != p.AmountMinor {
			return fmt.Errorf("%w: payment %s got %d, want %d", ErrAmountMismatch, p.ID, pp.AmountMinor, p.AmountMinor)
		}
		paidAt := pp.PaidAt
		if paidAt.IsZero() {
			paidAt = now
		}
		if err := applyPaid(ctx, tx, &p, pp.ProviderID, paidAt, rec, now); err != nil {
			return err
		}
		out = p
		return nil
	})
	if errors.Is(err, errAlreadyApplied) {
		return Payment{}, nil
	}
	return out, err
}

var errAlreadyApplied = errors.New("already applied")

func (r *Repository) ListPayments(ctx context.Context, status PaymentStatus, limit, offset int) (Page[Payment], error) {
	page := Page[Payment]{Items: []Payment{}}
	var st any
	if status != "" {
		st = string(status)
	}
	if err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM verification_payments WHERE $1::text IS NULL OR status = $1`, st).
		Scan(&page.Total); err != nil {
		return page, fmt.Errorf("admin count payments: %w", err)
	}
	rows, err := r.db.Query(ctx, `
		SELECT `+paymentCols+` FROM verification_payments
		WHERE $1::text IS NULL OR status = $1
		ORDER BY COALESCE(paid_at, created_at) DESC
		LIMIT $2 OFFSET $3`, st, limit, offset)
	if err != nil {
		return page, fmt.Errorf("admin list payments: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		p, err := scanPayment(rows)
		if err != nil {
			return page, fmt.Errorf("admin scan payment: %w", err)
		}
		page.Items = append(page.Items, p)
	}
	return page, rows.Err()
}

func monthStart(t time.Time) time.Time {
	t = t.UTC()
	return time.Date(t.Year(), t.Month(), 1, 0, 0, 0, 0, time.UTC)
}

// activeBadges is every target with a paid badge, as one relation.
const activeBadges = `(
	SELECT verification, verification_expires_at AS exp FROM users WHERE verification_expires_at IS NOT NULL
	UNION ALL SELECT verification, verification_expires_at FROM channels WHERE verification_expires_at IS NOT NULL
	UNION ALL SELECT verification, verification_expires_at FROM bots WHERE verification_expires_at IS NOT NULL
) badges`

func (r *Repository) Revenue(ctx context.Context, now time.Time) (Revenue, error) {
	this := monthStart(now)
	last := this.AddDate(0, -1, 0)
	first := this.AddDate(0, -11, 0)
	out := Revenue{ActivePaid: map[Verification]int{}}

	byCur := map[Currency]*CurrencyRevenue{}
	for _, c := range Currencies {
		byCur[c] = &CurrencyRevenue{Currency: c}
	}
	rows, err := r.db.Query(ctx, `
		SELECT currency,
		       COALESCE(SUM(amount_minor) FILTER (WHERE paid_at >= $1), 0),
		       COALESCE(SUM(amount_minor) FILTER (WHERE paid_at >= $2 AND paid_at < $1), 0),
		       COALESCE(SUM(amount_minor), 0),
		       COALESCE(SUM(amount_minor / months) FILTER (WHERE period_start <= $3 AND period_end > $3), 0)
		FROM verification_payments WHERE status = 'paid' GROUP BY currency`, this, last, now)
	if err != nil {
		return out, fmt.Errorf("admin revenue: %w", err)
	}
	for rows.Next() {
		var c string
		var cr CurrencyRevenue
		if err := rows.Scan(&c, &cr.ThisMonth, &cr.LastMonth, &cr.Total, &cr.MRR); err != nil {
			rows.Close()
			return out, fmt.Errorf("admin scan revenue: %w", err)
		}
		cr.Currency = Currency(c)
		byCur[cr.Currency] = &cr
	}
	rows.Close()
	for _, c := range Currencies {
		out.Currencies = append(out.Currencies, *byCur[c])
	}

	months := map[string]map[Currency]int64{}
	for m := first; !m.After(this); m = m.AddDate(0, 1, 0) {
		key := m.Format("2006-01")
		months[key] = map[Currency]int64{CurrencyAOA: 0, CurrencyUSD: 0}
		out.Months = append(out.Months, MonthRevenue{Month: key})
	}
	rows, err = r.db.Query(ctx, `
		SELECT to_char(paid_at AT TIME ZONE 'UTC', 'YYYY-MM'), currency, SUM(amount_minor)
		FROM verification_payments WHERE status = 'paid' AND paid_at >= $1
		GROUP BY 1, 2`, first)
	if err != nil {
		return out, fmt.Errorf("admin revenue months: %w", err)
	}
	for rows.Next() {
		var m, c string
		var n int64
		if err := rows.Scan(&m, &c, &n); err != nil {
			rows.Close()
			return out, fmt.Errorf("admin scan month: %w", err)
		}
		if mm, ok := months[m]; ok {
			mm[Currency(c)] = n
		}
	}
	rows.Close()
	for i := range out.Months {
		out.Months[i].Amounts = months[out.Months[i].Month]
	}

	out.ByVerification = []KindRevenue{}
	rows, err = r.db.Query(ctx, `
		SELECT verification, currency, SUM(amount_minor), COUNT(*)
		FROM verification_payments WHERE status = 'paid' GROUP BY 1, 2 ORDER BY 3 DESC`)
	if err != nil {
		return out, fmt.Errorf("admin revenue kinds: %w", err)
	}
	for rows.Next() {
		var k KindRevenue
		var v, c string
		if err := rows.Scan(&v, &c, &k.Amount, &k.Payments); err != nil {
			rows.Close()
			return out, fmt.Errorf("admin scan kind: %w", err)
		}
		k.Verification, k.Currency = Verification(v), Currency(c)
		out.ByVerification = append(out.ByVerification, k)
	}
	rows.Close()

	rows, err = r.db.Query(ctx, `SELECT verification, COUNT(*) FROM `+activeBadges+` WHERE exp > $1 GROUP BY 1`, now)
	if err != nil {
		return out, fmt.Errorf("admin active badges: %w", err)
	}
	for rows.Next() {
		var v string
		var n int
		if err := rows.Scan(&v, &n); err != nil {
			rows.Close()
			return out, fmt.Errorf("admin scan active: %w", err)
		}
		out.ActivePaid[Verification(v)] = n
	}
	rows.Close()

	if err := r.db.QueryRow(ctx, `
		SELECT (SELECT COUNT(*) FROM `+activeBadges+` WHERE exp > $1 AND exp <= $2),
		       (SELECT COUNT(*) FROM verification_payments WHERE status = 'pending')`,
		now, now.Add(7*24*time.Hour)).Scan(&out.ExpiringSoon, &out.Pending); err != nil {
		return out, fmt.Errorf("admin revenue counts: %w", err)
	}
	return out, nil
}

func (r *Repository) Renewals(ctx context.Context, until time.Time) ([]Renewal, error) {
	rows, err := r.db.Query(ctx, `
		SELECT 'user', id, '@' || username, verification, verification_expires_at FROM users
		WHERE verification_expires_at <= $1 AND verification <> 'none'
		UNION ALL
		SELECT 'channel', id, name || ' (@' || handle || ')', verification, verification_expires_at FROM channels
		WHERE verification_expires_at <= $1 AND verification <> 'none'
		UNION ALL
		SELECT 'bot', b.user_id, '@' || u.username, b.verification, b.verification_expires_at
		FROM bots b JOIN users u ON u.id = b.user_id
		WHERE b.verification_expires_at <= $1 AND b.verification <> 'none'
		ORDER BY 5 LIMIT 200`, until)
	if err != nil {
		return nil, fmt.Errorf("admin renewals: %w", err)
	}
	defer rows.Close()
	out := []Renewal{}
	for rows.Next() {
		var rn Renewal
		var tt, v string
		if err := rows.Scan(&tt, &rn.TargetID, &rn.TargetLabel, &v, &rn.ExpiresAt); err != nil {
			return nil, fmt.Errorf("admin scan renewal: %w", err)
		}
		rn.TargetType, rn.Verification = TargetType(tt), Verification(v)
		out = append(out, rn)
	}
	return out, rows.Err()
}

func (r *Repository) ExpirePending(ctx context.Context, before time.Time) (int64, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE verification_payments SET status = 'expired'
		WHERE status = 'pending' AND method = 'proxypay' AND reference_expires_at < $1`, before)
	if err != nil {
		return 0, fmt.Errorf("admin expire references: %w", err)
	}
	return tag.RowsAffected(), nil
}

// ExpireBadges takes the badge off every target whose paid period ended
// before cutoff, and writes each to the audit log, one statement per table.
// The cutoff is checked again on the updated row itself, so a renewal that
// commits while this runs keeps its badge.
func (r *Repository) ExpireBadges(ctx context.Context, cutoff time.Time, actor string) (int64, error) {
	stmts := []string{
		`WITH expired AS MATERIALIZED (
			SELECT id, verification AS old FROM users
			WHERE verification_expires_at < $1 AND verification NOT IN ('none', 'official')
			FOR UPDATE
		), gone AS (
			UPDATE users u SET verification = 'none', verification_expires_at = NULL, updated_at = NOW()
			FROM expired o
			WHERE u.id = o.id AND u.verification_expires_at < $1
			RETURNING u.id, '@' || u.username AS label)
		INSERT INTO admin_audit (actor_id, actor_username, action, target_type, target_id, target_label, detail)
		SELECT NULL, $2, $3, 'user', gone.id, gone.label, jsonb_build_object('from', expired.old, 'to', 'none')
		FROM gone JOIN expired USING (id)`,
		`WITH expired AS MATERIALIZED (
			SELECT id, verification AS old FROM channels
			WHERE verification_expires_at < $1 AND verification NOT IN ('none', 'official')
			FOR UPDATE
		), gone AS (
			UPDATE channels c SET verification = 'none', verified = FALSE, verification_expires_at = NULL
			FROM expired o
			WHERE c.id = o.id AND c.verification_expires_at < $1
			RETURNING c.id, c.name || ' (@' || c.handle || ')' AS label)
		INSERT INTO admin_audit (actor_id, actor_username, action, target_type, target_id, target_label, detail)
		SELECT NULL, $2, $3, 'channel', gone.id, gone.label, jsonb_build_object('from', expired.old, 'to', 'none')
		FROM gone JOIN expired USING (id)`,
		`WITH expired AS MATERIALIZED (
			SELECT b2.user_id, b2.verification AS old, '@' || u.username AS label
			FROM bots b2 JOIN users u ON u.id = b2.user_id
			WHERE b2.verification_expires_at < $1 AND b2.verification NOT IN ('none', 'official')
			FOR UPDATE OF b2
		), gone AS (
			UPDATE bots b SET verification = 'none', verified = FALSE, verification_expires_at = NULL, updated_at = NOW()
			FROM expired o
			WHERE b.user_id = o.user_id AND b.verification_expires_at < $1
			RETURNING b.user_id)
		INSERT INTO admin_audit (actor_id, actor_username, action, target_type, target_id, target_label, detail)
		SELECT NULL, $2, $3, 'bot', gone.user_id, expired.label, jsonb_build_object('from', expired.old, 'to', 'none')
		FROM gone JOIN expired USING (user_id)`,
	}
	var total int64
	for _, q := range stmts {
		tag, err := r.db.Exec(ctx, q, cutoff, actor, ActionVerificationExpired)
		if err != nil {
			return total, fmt.Errorf("admin expire badges: %w", err)
		}
		total += tag.RowsAffected()
	}
	return total, nil
}
