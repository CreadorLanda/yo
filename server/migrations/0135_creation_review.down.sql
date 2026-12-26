-- The version before this one cannot read these.
DELETE FROM admin_audit WHERE target_type IN ('creator', 'creation');
DELETE FROM activity_items WHERE kind IN (
    'creation_approved', 'creation_refused', 'creation_off', 'creation_test_invite',
    'creation_feedback', 'creation_error', 'creator_strike', 'creator_closed', 'creator_opened'
);
ALTER TABLE admin_audit DROP CONSTRAINT IF EXISTS admin_audit_target_type_check;
ALTER TABLE admin_audit ADD CONSTRAINT admin_audit_target_type_check
    CHECK (target_type IN ('user', 'channel', 'bot'));
