-- A message with a link goes out at once, and its card follows: the sender's
-- phone reads the page after sending and seals the card with the same words.
-- card_at says when that happened. It is not an edit, so edited_at stays empty,
-- and a phone that has the first version knows by it to fetch the second.
ALTER TABLE messages ADD COLUMN card_at TIMESTAMPTZ;

-- A channel's posts are public to whoever sees the channel, so the card is
-- stored as it is: {url, title, site, description?, image?}. The picture is one
-- of this server's own media paths, never another site's address.
ALTER TABLE channel_posts ADD COLUMN link_preview JSONB;
