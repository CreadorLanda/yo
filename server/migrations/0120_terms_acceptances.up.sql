-- Which version of the terms each account has accepted, and when.
--
-- The app asks before anything else, so the first acceptance happens before
-- there is an account; the app sends it once there is one. One row per
-- version: a later version adds to what was accepted, it does not replace it.
CREATE TABLE terms_acceptances (
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    version     DATE        NOT NULL,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, version)
);
