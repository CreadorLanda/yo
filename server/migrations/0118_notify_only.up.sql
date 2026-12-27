-- Being notified only of some people, groups, channels or games. A category with
-- no rows here notifies of everybody, as before.
--
-- source is "person:<id>", "group:<id>", "channel:<id>" or "game:<name>", and on
-- purpose not a reference: if the one group somebody chose were deleted along
-- with its row, they would start hearing from every group.
CREATE TABLE notification_only (
    user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL CHECK (category IN ('messages', 'groups', 'calls', 'stories', 'lives', 'channels', 'games')),
    source   TEXT NOT NULL CHECK (length(source) <= 80),
    position INT  NOT NULL,
    PRIMARY KEY (user_id, category, source)
);

-- Channels and games had no switch of their own.
ALTER TABLE notification_prefs
    ADD COLUMN channels BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN games    BOOLEAN NOT NULL DEFAULT TRUE;
