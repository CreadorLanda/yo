-- One view per person per channel post.
--
-- Views were a bare counter nothing ever incremented, so every post read 0
-- (or whatever it was seeded with) forever. A row per (post, person) lets a
-- post scrolled past twice, or opened on two phones, count once; the counter
-- on channel_posts stays the number read with the post and moves only when a
-- row here is new.
CREATE TABLE IF NOT EXISTS channel_post_views (
    post_id   UUID NOT NULL REFERENCES channel_posts(id) ON DELETE CASCADE,
    user_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (post_id, user_id)
);
