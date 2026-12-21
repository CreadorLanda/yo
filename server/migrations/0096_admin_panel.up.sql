-- The admin panel: who on the team may use it, what kind of verification an
-- account, channel or bot has, and a record of every change made from it.

-- A person on the ZwoSocial team. NULL for everyone else. The first owner is
-- named by hand (see docs/tech/admin-panel.md); owners name the rest.
ALTER TABLE users
    ADD COLUMN staff_role TEXT
        CHECK (staff_role IN ('owner', 'admin', 'moderator'));

CREATE INDEX users_staff_role_idx ON users (staff_role) WHERE staff_role IS NOT NULL;

-- The kind of verification, one badge each: a confirmed person, a brand, a
-- public institution, or ZwoSocial itself.
ALTER TABLE users
    ADD COLUMN verification TEXT NOT NULL DEFAULT 'none'
        CHECK (verification IN ('none', 'verified', 'brand', 'institution', 'official'));

CREATE INDEX users_verification_idx ON users (verification) WHERE verification <> 'none';

-- Channels and bots already carry a verified flag that the app reads. It
-- stays, kept equal to verification <> 'none' by the admin module.
ALTER TABLE channels
    ADD COLUMN verification TEXT NOT NULL DEFAULT 'none'
        CHECK (verification IN ('none', 'verified', 'brand', 'institution', 'official'));
UPDATE channels SET verification = 'verified' WHERE verified;

ALTER TABLE bots
    ADD COLUMN verification TEXT NOT NULL DEFAULT 'none'
        CHECK (verification IN ('none', 'verified', 'brand', 'institution', 'official'));
UPDATE bots SET verification = 'verified' WHERE verified;

-- Every change made from the panel. The actor is kept as a name too, so the
-- record still reads after that account is deleted.
CREATE TABLE admin_audit (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_username TEXT NOT NULL,
    action         TEXT NOT NULL,
    target_type    TEXT NOT NULL CHECK (target_type IN ('user', 'channel', 'bot')),
    target_id      UUID NOT NULL,
    target_label   TEXT NOT NULL DEFAULT '',
    detail         JSONB NOT NULL DEFAULT '{}',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX admin_audit_created_idx ON admin_audit (created_at DESC);
