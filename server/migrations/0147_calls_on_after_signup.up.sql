-- The last step of the sign-up has one switch, off until somebody turns it on,
-- that speaks of messages, reactions and stories. It also turned the calls off
-- on the server, without saying so, and those accounts never heard a call
-- outside the app (#810).
--
-- Calls go back on for whoever still has exactly what that step saved, and has
-- not changed anything since. Whoever turned them off in Settings, at any time,
-- keeps them off.
UPDATE notification_prefs p
SET calls = TRUE
FROM users u
WHERE u.id = p.user_id
  AND NOT p.calls AND NOT p.messages AND NOT p.groups AND NOT p.stories
  AND p.lives AND p.channels AND p.games
  AND p.updated_at < u.created_at + INTERVAL '1 hour';
