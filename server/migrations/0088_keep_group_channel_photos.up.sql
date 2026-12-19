-- Group photos and channel photos and covers were left on the 30-day upload
-- deadline, so the sweeper deleted them and the picture turned into a
-- generated face. New ones are kept when they are set; this keeps the ones
-- still referenced and not yet swept. Files already purged cannot come back.
UPDATE media_objects SET keep_forever = TRUE, expires_at = NULL, expected_recipients = 0
WHERE purged_at IS NULL AND keep_forever = FALSE AND id::text IN (
    SELECT substring(url from '/api/media/([0-9a-fA-F-]{36})') FROM (
        SELECT avatar_url AS url FROM chats WHERE type = 'group' AND avatar_url IS NOT NULL
        UNION ALL SELECT avatar_url FROM channels WHERE avatar_url IS NOT NULL
        UNION ALL SELECT cover_url FROM channels WHERE cover_url IS NOT NULL
    ) refs
);
