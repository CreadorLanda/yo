-- Paid verification: a monthly price for each badge that is sold, the
-- payments made for it (a Multicaixa reference through ProxyPay, or one the
-- team records by hand), and until when a paid badge lasts.

-- What a month of each badge costs, per currency, in minor units (cêntimos,
-- cents). A badge with no row in a currency is not sold in it. The official
-- badge is never sold.
CREATE TABLE verification_prices (
    verification  TEXT NOT NULL CHECK (verification IN ('verified', 'brand', 'institution')),
    currency      TEXT NOT NULL CHECK (currency IN ('AOA', 'USD')),
    monthly_minor BIGINT NOT NULL CHECK (monthly_minor > 0),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (verification, currency)
);

-- Until when a paid badge lasts. NULL: it does not run out (given by the
-- team without payment, or the official badge).
ALTER TABLE users    ADD COLUMN verification_expires_at TIMESTAMPTZ;
ALTER TABLE channels ADD COLUMN verification_expires_at TIMESTAMPTZ;
ALTER TABLE bots     ADD COLUMN verification_expires_at TIMESTAMPTZ;

CREATE INDEX users_verification_expires_idx    ON users (verification_expires_at)    WHERE verification_expires_at IS NOT NULL;
CREATE INDEX channels_verification_expires_idx ON channels (verification_expires_at) WHERE verification_expires_at IS NOT NULL;
CREATE INDEX bots_verification_expires_idx     ON bots (verification_expires_at)     WHERE verification_expires_at IS NOT NULL;

-- One payment, or one asked for. The target is kept as a label too, so the
-- record still reads after it is deleted.
CREATE TABLE verification_payments (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type          TEXT NOT NULL CHECK (target_type IN ('user', 'channel', 'bot')),
    target_id            UUID NOT NULL,
    target_label         TEXT NOT NULL DEFAULT '',
    verification         TEXT NOT NULL CHECK (verification IN ('verified', 'brand', 'institution')),
    months               INT NOT NULL DEFAULT 1 CHECK (months BETWEEN 1 AND 12),
    amount_minor         BIGINT NOT NULL CHECK (amount_minor > 0),
    currency             TEXT NOT NULL CHECK (currency IN ('AOA', 'USD')),
    method               TEXT NOT NULL CHECK (method IN ('proxypay', 'manual')),
    status               TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'expired', 'canceled')),
    -- The ProxyPay reference number, or the receipt of a manual payment.
    reference            TEXT NOT NULL DEFAULT '',
    reference_expires_at TIMESTAMPTZ,
    provider_payment_id  TEXT UNIQUE,
    paid_at              TIMESTAMPTZ,
    period_start         TIMESTAMPTZ,
    period_end           TIMESTAMPTZ,
    created_by           UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_username  TEXT NOT NULL DEFAULT '',
    note                 TEXT NOT NULL DEFAULT '',
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A reference number is only ever waiting on one payment at a time.
CREATE UNIQUE INDEX verification_payments_pending_ref_idx
    ON verification_payments (reference) WHERE method = 'proxypay' AND status = 'pending';
CREATE INDEX verification_payments_paid_idx    ON verification_payments (paid_at DESC) WHERE status = 'paid';
CREATE INDEX verification_payments_created_idx ON verification_payments (created_at DESC);
CREATE INDEX verification_payments_target_idx  ON verification_payments (target_type, target_id);
