-- The bot directory and the way into it (#327): what a bot's profile says about
-- who runs it, and the requests the team reviews before giving the badge.

-- Filled from an approved request, never by the owner directly, so what people
-- read about a verified bot is what somebody on the team looked at.
ALTER TABLE bots
    ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT ''
        CHECK (category IN ('', 'productivity', 'moderation', 'fun', 'dev_tools')),
    ADD COLUMN IF NOT EXISTS developer_name   TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS website          TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS privacy_url      TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS requested_scopes TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_bots_directory ON bots (category) WHERE verification <> 'none';

CREATE TABLE IF NOT EXISTS bot_verification_requests (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bot_id           UUID NOT NULL REFERENCES bots(user_id) ON DELETE CASCADE,
    status           TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
    category         TEXT NOT NULL
        CHECK (category IN ('productivity', 'moderation', 'fun', 'dev_tools')),
    developer_name   TEXT NOT NULL,
    -- Only the owner and the team ever see the contact and the note.
    contact_email    TEXT NOT NULL,
    website          TEXT NOT NULL DEFAULT '',
    privacy_url      TEXT NOT NULL,
    requested_scopes TEXT[] NOT NULL DEFAULT '{}',
    note             TEXT NOT NULL DEFAULT '',
    -- The decision. The reviewer's name is kept beside the id, so the record
    -- still reads after that account is gone; the owner is never told it.
    reviewer_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewer_username TEXT NOT NULL DEFAULT '',
    checklist         TEXT[] NOT NULL DEFAULT '{}',
    reason            TEXT NOT NULL DEFAULT '',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at       TIMESTAMPTZ
);

-- One open request for each bot.
CREATE UNIQUE INDEX IF NOT EXISTS idx_bot_requests_open
    ON bot_verification_requests (bot_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_bot_requests_bot ON bot_verification_requests (bot_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bot_requests_queue ON bot_verification_requests (status, created_at);
