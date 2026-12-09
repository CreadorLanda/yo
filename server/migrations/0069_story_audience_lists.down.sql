DROP TABLE IF EXISTS story_audience;
UPDATE stories SET visibility = 'close' WHERE visibility = 'custom';
ALTER TABLE stories DROP CONSTRAINT IF EXISTS stories_visibility_check;
ALTER TABLE stories ADD CONSTRAINT stories_visibility_check
    CHECK (visibility IN ('public', 'contacts', 'close'));
