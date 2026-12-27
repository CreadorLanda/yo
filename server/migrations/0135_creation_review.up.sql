-- The team decides about creators and what they make, and each decision is in the
-- record of the panel.
ALTER TABLE admin_audit DROP CONSTRAINT IF EXISTS admin_audit_target_type_check;
ALTER TABLE admin_audit ADD CONSTRAINT admin_audit_target_type_check
    CHECK (target_type IN ('user', 'channel', 'bot', 'creator', 'creation'));
