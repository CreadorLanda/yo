-- A table can be for a version under test (#770): 'beta' for whoever its creator
-- let into the test, 'dev' for one that is still on their computer. Empty for the
-- ones of the gallery and for ours. web_by is who makes it, to be asked.
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS web_channel TEXT NOT NULL DEFAULT '';
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS web_by TEXT NOT NULL DEFAULT '';
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_web_test_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_web_test_check
    CHECK (web_channel IN ('', 'beta', 'dev') AND (web_build IS NOT NULL OR (web_channel = '' AND web_by = '')));
