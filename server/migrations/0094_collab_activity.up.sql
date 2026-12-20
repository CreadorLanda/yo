-- Collaborative stories tell people what happens to them (#654).
--
--   activity_items.collab_id          the collab an entry is about, so the
--                                     app can open it; no foreign key, as
--                                     for the other targets: an ended collab
--                                     reads "no longer available".
--   push_devices.locale               the app's language on that device, so
--                                     a push reads in it ("pt", "en").
--   story_collab_members.reminded_at  when someone who accepted and has not
--                                     added yet was told the story is ending.
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS collab_id UUID;
ALTER TABLE push_devices ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT '';
ALTER TABLE story_collab_members ADD COLUMN IF NOT EXISTS reminded_at TIMESTAMPTZ;
