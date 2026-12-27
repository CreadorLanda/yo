-- Calendar events in groups (#336).
--
-- What an event is about travels in its message, end-to-end encrypted: the
-- title, the place, the link, the description. The server is only told when,
-- because reminding people is its job, and what each person answered, because
-- somebody has to count.
--
-- fire_at is the next moment something has to be said, and fire_kind what:
-- the reminder, or that it is starting. Null once there is nothing left to say.
CREATE TABLE message_events (
    message_id       BIGINT PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,
    starts_at        TIMESTAMPTZ NOT NULL,
    ends_at          TIMESTAMPTZ NOT NULL,
    time_zone        TEXT NOT NULL,
    repeat           TEXT NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'daily', 'weekly', 'monthly')),
    reminder_minutes INTEGER CHECK (reminder_minutes BETWEEN 1 AND 10080),
    fire_at          TIMESTAMPTZ,
    fire_kind        TEXT CHECK (fire_kind IN ('reminder', 'start')),
    CHECK (ends_at > starts_at)
);

CREATE INDEX message_events_fire ON message_events (fire_at) WHERE fire_at IS NOT NULL;

CREATE TABLE message_event_rsvps (
    message_id BIGINT NOT NULL REFERENCES message_events(message_id) ON DELETE CASCADE,
    user_id    UUID   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    answer     TEXT   NOT NULL CHECK (answer IN ('going', 'maybe', 'no')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (message_id, user_id)
);

CREATE INDEX message_event_rsvps_user ON message_event_rsvps (user_id);

-- A person's calendar link. The link is this id with a signature, so it can be
-- shown again without keeping it anywhere, and deleting the row ends it.
CREATE TABLE calendar_feeds (
    user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    id         UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
