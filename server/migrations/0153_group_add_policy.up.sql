-- Who may put a person in a group (#877).
--
-- 'everyone' is what happened before the setting existed. 'invite' means nobody
-- adds the person: they join on their own, through an invite link.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS group_add_policy TEXT NOT NULL DEFAULT 'everyone'
        CHECK (group_add_policy IN ('everyone', 'contacts', 'invite'));
