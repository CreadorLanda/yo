-- Connected apps (#337). A person's account at a third-party service, linked
-- through a connector provider. Only the provider's id for the account is
-- kept: the credentials stay with the provider, never here.
CREATE TABLE IF NOT EXISTS integration_connections (
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    toolkit             TEXT NOT NULL,
    provider            TEXT NOT NULL,
    provider_account_id TEXT NOT NULL,
    -- 'pending' until the person finishes the provider's consent screen.
    status              TEXT NOT NULL DEFAULT 'pending',
    -- Who they are at the service, e.g. a GitHub login. Shown, never trusted.
    account_label       TEXT NOT NULL DEFAULT '',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    connected_at        TIMESTAMPTZ,
    last_used_at        TIMESTAMPTZ,
    PRIMARY KEY (user_id, toolkit)
);

-- Which bots may act with that account. Only verified (official) bots can be
-- granted, and only by the account's owner.
CREATE TABLE IF NOT EXISTS integration_grants (
    user_id    UUID NOT NULL,
    toolkit    TEXT NOT NULL,
    bot_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, toolkit, bot_id),
    FOREIGN KEY (user_id, toolkit) REFERENCES integration_connections(user_id, toolkit) ON DELETE CASCADE
);
