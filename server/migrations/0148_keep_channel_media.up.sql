-- The photos and videos of channels stayed on the thirty days of an upload, and
-- were swept after them (#812). New ones are kept when they are published; this
-- keeps the ones that are still here. Files already purged cannot come back.
UPDATE media_objects m SET keep_forever = TRUE, expires_at = NULL, expected_recipients = 0
FROM channel_posts p
WHERE m.purged_at IS NULL AND NOT m.keep_forever
  AND m.owner_id = p.author_id
  AND m.id = substring(p.media_url FROM '/api/media/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})')::uuid;
