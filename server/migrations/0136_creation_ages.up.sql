-- Since when a version is what it is. What is let go of after a while is counted from
-- here, and not from when it was sent or looked at: a version of half a year that is
-- switched off today is switched off since today.
ALTER TABLE creation_versions ADD COLUMN state_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Here and not in each statement that changes a state, so that none forgets it.
CREATE FUNCTION creation_version_state_at() RETURNS trigger AS $$
BEGIN
    NEW.state_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_creation_version_state_at BEFORE UPDATE OF state ON creation_versions
    FOR EACH ROW WHEN (NEW.state IS DISTINCT FROM OLD.state) EXECUTE FUNCTION creation_version_state_at();

-- A report stays when the creation is gone with the account of its creator: phones
-- still have it, and the team still has to answer.
ALTER TABLE creation_reports DROP CONSTRAINT creation_reports_creation_id_fkey;
ALTER TABLE creation_reports ADD COLUMN name TEXT NOT NULL DEFAULT '';
