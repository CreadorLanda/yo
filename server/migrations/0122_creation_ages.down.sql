DELETE FROM creation_reports p WHERE NOT EXISTS (SELECT 1 FROM creations n WHERE n.id = p.creation_id);
ALTER TABLE creation_reports DROP COLUMN name;
ALTER TABLE creation_reports ADD CONSTRAINT creation_reports_creation_id_fkey FOREIGN KEY (creation_id) REFERENCES creations(id) ON DELETE CASCADE;
DROP TRIGGER trg_creation_version_state_at ON creation_versions;
DROP FUNCTION creation_version_state_at();
ALTER TABLE creation_versions DROP COLUMN state_at;
