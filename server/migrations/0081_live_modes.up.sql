-- Live modes (#575): what kind of live it is decides the layout and how many
-- people besides the host can be on it, and the seat policy decides how they
-- get there.

ALTER TABLE lives
    -- solo: the host, with a few guests in a grid. guests: the host with a
    -- column of seats. voice: audio only, round seats. screen: screen share.
    ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'solo'
        CHECK (mode IN ('solo', 'guests', 'voice', 'screen')),
    -- Seats besides the host. The ceiling per mode is the service's; this is
    -- the absolute one.
    ADD COLUMN IF NOT EXISTS seats SMALLINT NOT NULL DEFAULT 3
        CHECK (seats BETWEEN 1 AND 11),
    -- request: + asks and a moderator accepts. free: + takes the seat.
    -- invite: only the hosts call people up.
    ADD COLUMN IF NOT EXISTS seat_policy TEXT NOT NULL DEFAULT 'request'
        CHECK (seat_policy IN ('request', 'free', 'invite'));

ALTER TABLE live_members
    -- Which seat someone on stage holds, 1-based. A number rather than an
    -- order so the layout does not shuffle when someone in the middle leaves.
    ADD COLUMN IF NOT EXISTS seat SMALLINT,
    -- Hearts sent to this person while on a seat.
    ADD COLUMN IF NOT EXISTS hearts BIGINT NOT NULL DEFAULT 0;

-- Two people cannot hold one seat: the database settles a race for the last
-- free seat.
CREATE UNIQUE INDEX IF NOT EXISTS idx_live_members_seat
    ON live_members (live_id, seat) WHERE seat IS NOT NULL;
